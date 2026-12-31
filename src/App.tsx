/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type {
  AppStage,
  ComputedMetrics,
  InterviewContext,
  OutputFormat,
  QuietWrappedRecap,
  QuietWrappedSlide,
  RecapScope,
  SlideImageAsset,
  UploadedSourceFile,
} from './types/quietwrapped';
import { buildSynthesisPayload } from './lib/parsers';
import { DEMO_RECAP, DEMO_SOURCE_META } from './lib/demoData';
import { attachInitialSlideImages, extractUploadedImages } from './lib/slideMedia';
import {
  deleteWrapFromCloud,
  listUserWraps,
  saveWrapToCloud,
} from './lib/firebaseWraps';
import type { SavedWrapRecord } from './lib/firebaseSanitize';
import { useFirebaseAuth } from './contexts/FirebaseContext';
import { Header } from './components/Header';
import { IntakeStage } from './components/IntakeStage';
import { SynthesizingStage } from './components/SynthesizingStage';
import { StudioStage } from './components/StudioStage';
import { SavedWrapsModal } from './components/SavedWrapsModal';
import { WrappaLoader } from './components/WrappaLoader';
import { useLanguage } from './contexts/LanguageContext';

const EMPTY_INTERVIEW: InterviewContext = {
  role: '',
  proudestMoment: '',
  highlights: '',
};

function cloneRecap(recap: QuietWrappedRecap): QuietWrappedRecap {
  return {
    profile: { ...recap.profile },
    metrics: { ...recap.metrics },
    slides: recap.slides.map((s) => ({ ...s })),
    standout_post: recap.standout_post,
  };
}

function summarizeArtifactLabels(files: UploadedSourceFile[]): string {
  const labels = new Set<string>();
  for (const f of files) {
    if (f.category === 'docs_notes' || f.source === 'docs') {
      labels.add('DOCS & NOTES');
    } else if (f.category === 'design_media' || f.source === 'media') {
      labels.add('DESIGN & MEDIA');
    } else {
      labels.add(f.source.toUpperCase());
    }
  }
  return Array.from(labels).join(' + ');
}

function formatReadableCloudError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('Quota exceeded')) {
    return 'Cloud Firestore daily free-tier quota reached (resets midnight Pacific). You can still edit and export wraps locally.';
  }
  if (raw.includes('Missing or insufficient permissions') || raw.includes('permission-denied')) {
    return 'Could not access Cloud Firestore. Make sure your Google account email is verified and try again.';
  }
  return 'Could not reach Cloud Firestore right now. Please try again.';
}

export default function App() {
  const {
    user,
    authReady,
    signingIn,
    authError,
    clearAuthError,
    signInWithGoogle,
    signOutUser,
  } = useFirebaseAuth();
  const { language, t } = useLanguage();

  const [stage, setStage] = useState<AppStage>('INTAKE');
  const [bootDone, setBootDone] = useState(() => {
    if (typeof window === 'undefined') return true;
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1';
  });
  const [uploadedFiles, setUploadedFiles] = useState<UploadedSourceFile[]>([]);
  const [studioExtraImages, setStudioExtraImages] = useState<SlideImageAsset[]>([]);
  const [scope, setScope] = useState<RecapScope>('project');
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('slides');
  const [projectQuery, setProjectQuery] = useState('');
  const [contextUrl, setContextUrl] = useState('');
  const [interviewContext, setInterviewContext] = useState<InterviewContext>(EMPTY_INTERVIEW);

  const [activeMetrics, setActiveMetrics] = useState<ComputedMetrics | null>(null);
  const [synthesisError, setSynthesisError] = useState<string | null>(null);

  const [recap, setRecap] = useState<QuietWrappedRecap | null>(null);
  const [originalRecap, setOriginalRecap] = useState<QuietWrappedRecap | null>(null);
  const [sourcesLabel, setSourcesLabel] = useState('');
  const [isDemo, setIsDemo] = useState(false);
  const [wrapSessionId, setWrapSessionId] = useState('demo-edition-1');

  // Cloud Firestore Saved Wraps state
  const [savedWraps, setSavedWraps] = useState<SavedWrapRecord[]>([]);
  const [savedModalOpen, setSavedModalOpen] = useState(false);
  const [loadingWraps, setLoadingWraps] = useState(false);
  const [wrapsError, setWrapsError] = useState<string | null>(null);
  const [activeCloudWrapId, setActiveCloudWrapId] = useState<string | null>(null);
  const [savingToCloud, setSavingToCloud] = useState(false);
  const [cloudJustSaved, setCloudJustSaved] = useState(false);
  const [cloudSaveError, setCloudSaveError] = useState<string | null>(null);
  const [deletingWrapId, setDeletingWrapId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const wrapCounterRef = useRef(1);
  const uploadedFilesRef = useRef<UploadedSourceFile[]>(uploadedFiles);
  uploadedFilesRef.current = uploadedFiles;

  const availableImages = useMemo(() => {
    const fromIntake = extractUploadedImages(uploadedFiles);
    const seen = new Set(fromIntake.map((a) => a.dataUrl));
    const extras = studioExtraImages.filter((a) => !seen.has(a.dataUrl));
    return [...fromIntake, ...extras];
  }, [uploadedFiles, studioExtraImages]);

  // Revoke any local object URLs cleanly on unmount
  useEffect(() => {
    return () => {
      for (const file of uploadedFilesRef.current) {
        if (file.mediaMeta?.previewUrl) {
          URL.revokeObjectURL(file.mediaMeta.previewUrl);
        }
      }
    };
  }, []);

  const refreshSavedWraps = useCallback(async (uid: string) => {
    setLoadingWraps(true);
    setWrapsError(null);
    try {
      const items = await listUserWraps(uid);
      setSavedWraps(items);
    } catch (err) {
      setWrapsError(formatReadableCloudError(err));
    } finally {
      setLoadingWraps(false);
    }
  }, []);

  // Brief initial boot reveal while Firebase Auth resolves (capped so it never blocks)
  useEffect(() => {
    if (bootDone) return;
    const maxTimer = window.setTimeout(() => setBootDone(true), 850);
    let readyTimer: number | undefined;
    if (authReady) {
      readyTimer = window.setTimeout(() => setBootDone(true), 320);
    }
    return () => {
      window.clearTimeout(maxTimer);
      if (readyTimer !== undefined) window.clearTimeout(readyTimer);
    };
  }, [authReady, bootDone]);

  // Load user's saved wraps once auth is ready and user is signed in
  const currentUid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady) return;
    if (!currentUid) {
      setSavedWraps([]);
      setActiveCloudWrapId(null);
      setWrapsError(null);
      return;
    }
    void refreshSavedWraps(currentUid);
  }, [authReady, currentUid, refreshSavedWraps]);

  // Support ?autostart=1 to jump directly into the Demo Studio for rapid testing
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const demo = cloneRecap(DEMO_RECAP);
      setRecap(demo);
      setOriginalRecap(cloneRecap(DEMO_RECAP));
      setSourcesLabel(DEMO_SOURCE_META.sourcesLabel);
      setIsDemo(true);
      setActiveCloudWrapId(null);
      setWrapSessionId('demo-edition');
      setStage('STUDIO');
    }
  }, []);

  function navigateToSection(sectionId: string) {
    if (stage !== 'INTAKE') {
      abortRef.current?.abort();
      setSynthesisError(null);
      setStage('INTAKE');
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
      return;
    }
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleAddArtifactFile(newFile: UploadedSourceFile) {
    setUploadedFiles((prev) => [...prev, newFile].slice(0, 6));
  }

  function handleRemoveArtifactFile(id: string) {
    setUploadedFiles((prev) => {
      const target = prev.find((item) => (item.id ?? `${item.source}-${item.fileName}`) === id);
      if (target?.mediaMeta?.previewUrl) {
        URL.revokeObjectURL(target.mediaMeta.previewUrl);
      }
      return prev.filter((item) => (item.id ?? `${item.source}-${item.fileName}`) !== id);
    });
  }

  function handleAddUploadedImage(asset: SlideImageAsset) {
    setStudioExtraImages((prev) => [asset, ...prev].slice(0, 8));
  }

  function handleTryDemo() {
    abortRef.current?.abort();
    const demoBase = cloneRecap(DEMO_RECAP);
    const demoWithImages: QuietWrappedRecap = {
      ...demoBase,
      slides: attachInitialSlideImages(demoBase.slides, availableImages),
    };
    setRecap(demoWithImages);
    setOriginalRecap(cloneRecap(demoWithImages));
    setSourcesLabel(DEMO_SOURCE_META.sourcesLabel);
    setIsDemo(true);
    setActiveCloudWrapId(null);
    setCloudSaveError(null);
    setWrapSessionId('demo-edition');
    setSynthesisError(null);
    setStage('STUDIO');
    window.scrollTo({ top: 0 });
  }

  async function runSynthesis() {
    if (uploadedFiles.length === 0) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const { payload, metrics } = buildSynthesisPayload(uploadedFiles, {
      scope,
      language,
      outputFormat,
      projectQuery,
      contextUrl,
      interviewContext,
    });

    setActiveMetrics(metrics);
    setSynthesisError(null);
    setStage('SYNTHESIZING');
    window.scrollTo({ top: 0 });

    try {
      const res = await fetch('/api/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const message =
          data && typeof data.error === 'string'
            ? data.error
            : `Synthesis failed with status ${res.status}.`;
        setSynthesisError(message);
        return;
      }

      const generated = data as QuietWrappedRecap;
      const withUploadedVisuals: QuietWrappedRecap = {
        ...cloneRecap(generated),
        slides: attachInitialSlideImages(generated.slides, availableImages),
      };
      wrapCounterRef.current += 1;
      setRecap(withUploadedVisuals);
      setOriginalRecap(cloneRecap(withUploadedVisuals));
      setSourcesLabel(summarizeArtifactLabels(uploadedFiles));
      setIsDemo(false);
      setActiveCloudWrapId(null);
      setCloudSaveError(null);
      setWrapSessionId(
        `live-${wrapCounterRef.current}-${generated.profile.scope_label}-${generated.metrics.total_threads}`,
      );
      setStage('STUDIO');
      window.scrollTo({ top: 0 });
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      setSynthesisError(
        'Could not reach the synthesis server. Check your connection and try again.',
      );
    }
  }

  async function handleSaveCurrentWrapToCloud() {
    if (!recap || savingToCloud) return;
    setCloudSaveError(null);

    let activeUser = user;
    if (!activeUser) {
      activeUser = await signInWithGoogle();
      if (!activeUser) return;
    }

    if (!activeUser.emailVerified) {
      setCloudSaveError('Please verify your Google account email before saving to Cloud Firestore.');
      return;
    }

    setSavingToCloud(true);
    try {
      const saved = await saveWrapToCloud({
        existingWrapId: activeCloudWrapId,
        ownerId: activeUser.uid,
        recap,
        sourcesLabel: sourcesLabel || 'Saved Wrap',
        outputFormat,
      });
      setActiveCloudWrapId(saved.id);
      setSavedWraps((prev) => [saved, ...prev.filter((w) => w.id !== saved.id)].slice(0, 25));
      setCloudJustSaved(true);
      window.setTimeout(() => setCloudJustSaved(false), 2200);
    } catch (err) {
      setCloudSaveError(formatReadableCloudError(err));
    } finally {
      setSavingToCloud(false);
    }
  }

  function handleOpenSavedWrap(record: SavedWrapRecord) {
    const loadedRecap: QuietWrappedRecap = {
      profile: { ...record.profile },
      metrics: { ...record.metrics },
      slides: record.slides.map((s) => ({ ...s })),
      standout_post: record.standout_post,
    };
    setRecap(loadedRecap);
    setOriginalRecap(cloneRecap(loadedRecap));
    setSourcesLabel(record.sourcesLabel);
    setOutputFormat(record.outputFormat);
    setIsDemo(false);
    setActiveCloudWrapId(record.id);
    setCloudSaveError(null);
    setWrapSessionId(`cloud-${record.id}`);
    setSavedModalOpen(false);
    setStage('STUDIO');
    window.scrollTo({ top: 0 });
  }

  async function handleDeleteSavedWrap(wrapId: string) {
    if (!user || deletingWrapId) return;
    setDeletingWrapId(wrapId);
    setWrapsError(null);
    try {
      await deleteWrapFromCloud(wrapId);
      setSavedWraps((prev) => prev.filter((w) => w.id !== wrapId));
      if (activeCloudWrapId === wrapId) {
        setActiveCloudWrapId(null);
      }
    } catch (err) {
      setWrapsError(formatReadableCloudError(err));
    } finally {
      setDeletingWrapId(null);
    }
  }

  function handleBackToIntake() {
    abortRef.current?.abort();
    setSynthesisError(null);
    setStage('INTAKE');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleUpdateSlide(index: number, updated: QuietWrappedSlide) {
    setRecap((prev) => {
      if (!prev) return prev;
      const nextSlides = prev.slides.map((s, idx) => (idx === index ? updated : s));
      return { ...prev, slides: nextSlides };
    });
  }

  function handleResetSlide(index: number) {
    if (!originalRecap) return;
    const orig = originalRecap.slides[index];
    if (!orig) return;
    handleUpdateSlide(index, { ...orig });
  }

  function handleUpdateStandoutPost(text: string) {
    setRecap((prev) => (prev ? { ...prev, standout_post: text } : prev));
  }

  return (
    <div
      className="min-h-screen bg-[#F7F7F5] text-[#0A0A0A] transition-colors duration-150 dark:bg-[#0A0A0A] dark:text-[#F7F7F5]"
      data-stage={stage}
    >
      <AnimatePresence>
        {!bootDone && (
          <motion.div
            key="wrappa-boot-overlay"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0A0A] px-6"
          >
            <WrappaLoader
              surface="dark"
              messages={t.loader.bootMessages}
              intervalMs={600}
              caption={t.loader.bootCaption}
              className="w-full max-w-[340px]"
            />
          </motion.div>
        )}
      </AnimatePresence>

      <Header
        user={user}
        authReady={authReady}
        signingIn={signingIn}
        savedCount={savedWraps.length}
        onBrandClick={handleBackToIntake}
        onHowItWorksClick={() => navigateToSection('how-it-works')}
        onTryDemoClick={handleTryDemo}
        onStartRecapClick={() => navigateToSection('intake')}
        onOpenSavedClick={() => setSavedModalOpen(true)}
        onSignInClick={() => void signInWithGoogle()}
        onSignOutClick={() => void signOutUser()}
      />

      {authError && (
        <div
          role="alert"
          className="border-b border-[#0A0A0A] bg-[#D4FF00] px-5 py-2.5 text-center text-xs font-medium text-[#0A0A0A]"
        >
          <span>{authError}</span>
          <button
            type="button"
            onClick={clearAuthError}
            className="font-mono-label ml-3 underline underline-offset-4 cursor-pointer"
          >
            DISMISS
          </button>
        </div>
      )}

      <AnimatePresence mode="wait">
        {stage === 'INTAKE' && (
          <motion.div
            key="INTAKE"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            <IntakeStage
              uploadedFiles={uploadedFiles}
              onAddArtifactFile={handleAddArtifactFile}
              onRemoveArtifactFile={handleRemoveArtifactFile}
              scope={scope}
              onScopeChange={setScope}
              outputFormat={outputFormat}
              onOutputFormatChange={setOutputFormat}
              projectQuery={projectQuery}
              onProjectQueryChange={setProjectQuery}
              contextUrl={contextUrl}
              onContextUrlChange={setContextUrl}
              interviewContext={interviewContext}
              onInterviewContextChange={setInterviewContext}
              onGenerate={() => void runSynthesis()}
              onTryDemo={handleTryDemo}
            />
          </motion.div>
        )}

        {stage === 'SYNTHESIZING' && (
          <motion.div
            key="SYNTHESIZING"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            <SynthesizingStage
              metrics={activeMetrics}
              scope={scope}
              projectQuery={projectQuery}
              error={synthesisError}
              onRetry={() => void runSynthesis()}
              onBackToIntake={handleBackToIntake}
              onTryDemo={handleTryDemo}
            />
          </motion.div>
        )}

        {stage === 'STUDIO' && recap && (
          <motion.div
            key="STUDIO"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          >
            <StudioStage
              recap={recap}
              sourcesLabel={sourcesLabel}
              isDemo={isDemo}
              wrapSessionId={wrapSessionId}
              outputFormat={outputFormat}
              onOutputFormatChange={setOutputFormat}
              uploadedImages={availableImages}
              onAddUploadedImage={handleAddUploadedImage}
              onUpdateSlide={handleUpdateSlide}
              onResetSlide={handleResetSlide}
              onUpdateStandoutPost={handleUpdateStandoutPost}
              onNewRecap={handleBackToIntake}
              isSignedIn={Boolean(user)}
              isCloudSaved={Boolean(activeCloudWrapId)}
              savingToCloud={savingToCloud}
              cloudJustSaved={cloudJustSaved}
              cloudSaveError={cloudSaveError}
              onSaveToCloud={() => void handleSaveCurrentWrapToCloud()}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <SavedWrapsModal
        open={savedModalOpen}
        isSignedIn={Boolean(user)}
        loading={loadingWraps}
        error={wrapsError}
        wraps={savedWraps}
        activeCloudWrapId={activeCloudWrapId}
        deletingId={deletingWrapId}
        onClose={() => setSavedModalOpen(false)}
        onSignIn={() => void signInWithGoogle()}
        onRefresh={() => {
          if (user?.uid) void refreshSavedWraps(user.uid);
        }}
        onOpenWrap={handleOpenSavedWrap}
        onDeleteWrap={(id) => void handleDeleteSavedWrap(id)}
      />
    </div>
  );
}
