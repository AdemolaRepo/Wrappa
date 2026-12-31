import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Cloud,
  Copy,
  Download,
  EyeOff,
  FileText,
  Film,
  Image as ImageIcon,
  LayoutGrid,
  MessageSquare,
  Pause,
  Play,
  Presentation,
  RefreshCw,
  RotateCcw,
  Rows3,
  Share2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  OutputFormat,
  QuietWrappedRecap,
  QuietWrappedSlide,
  SlideImageAsset,
  SlidePolarity,
} from '../types/quietwrapped';
import { downloadCarouselPdf, downloadSlidePng } from '../lib/slideExporter';
import { formatImageCaption, readRasterFileAsDataUrl } from '../lib/slideMedia';
import { useLanguage } from '../contexts/LanguageContext';
import { FeedbackModal } from './FeedbackModal';
import { ShareWrapModal } from './ShareWrapModal';
import { SlideCard } from './SlideCard';

const FEEDBACK_STORAGE_KEY = 'wrappa_feedback_seen_v1';

const STUDIO_FORMATS: Array<{
  id: OutputFormat;
  label: string;
  badge?: string;
  Icon: typeof Presentation;
}> = [
  { id: 'slides', label: 'SLIDES / DECK', Icon: Presentation },
  { id: 'social_cards', label: 'SOCIAL CARDS', Icon: LayoutGrid },
  { id: 'infographic', label: 'INFOGRAPHIC', Icon: Rows3 },
  { id: 'video_storyboard', label: 'VIDEO STORYBOARD', badge: 'MP4 SOON', Icon: Film },
];

function hasSeenFeedbackForWrap(wrapId: string): boolean {
  try {
    const raw = window.localStorage.getItem(FEEDBACK_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.includes(wrapId);
  } catch {
    return false;
  }
}

function markFeedbackSeenForWrap(wrapId: string): void {
  try {
    const raw = window.localStorage.getItem(FEEDBACK_STORAGE_KEY);
    const existing = raw ? JSON.parse(raw) : [];
    const list = Array.isArray(existing) ? existing.filter((v) => typeof v === 'string') : [];
    if (!list.includes(wrapId)) {
      const updated = [...list.slice(-19), wrapId];
      window.localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(updated));
    }
  } catch {
    // Ignore storage quota or private-mode failures cleanly
  }
}

interface StudioStageProps {
  recap: QuietWrappedRecap;
  sourcesLabel: string;
  isDemo: boolean;
  wrapSessionId: string;
  outputFormat: OutputFormat;
  onOutputFormatChange: (fmt: OutputFormat) => void;
  uploadedImages: SlideImageAsset[];
  onAddUploadedImage: (asset: SlideImageAsset) => void;
  onUpdateSlide: (index: number, updated: QuietWrappedSlide) => void;
  onResetSlide: (index: number) => void;
  onUpdateStandoutPost: (text: string) => void;
  onNewRecap: () => void;
  isSignedIn: boolean;
  isCloudSaved: boolean;
  savingToCloud: boolean;
  cloudJustSaved: boolean;
  cloudSaveError: string | null;
  onSaveToCloud: () => void;
}

export function StudioStage({
  recap,
  sourcesLabel,
  isDemo,
  wrapSessionId,
  outputFormat,
  onOutputFormatChange,
  uploadedImages,
  onAddUploadedImage,
  onUpdateSlide,
  onResetSlide,
  onUpdateStandoutPost,
  onNewRecap,
  isSignedIn,
  isCloudSaved,
  savingToCloud,
  cloudJustSaved,
  cloudSaveError,
  onSaveToCloud,
}: StudioStageProps) {
  const { t } = useLanguage();
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [activeTab, setActiveTab] = useState<'post' | 'edit'>('post');
  const [copiedPost, setCopiedPost] = useState(false);
  const [copiedSlide, setCopiedSlide] = useState(false);
  const [exportingAll, setExportingAll] = useState(false);
  const [exportingOne, setExportingOne] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [isPlayingStoryboard, setIsPlayingStoryboard] = useState(true);
  const [isPlayingRecap, setIsPlayingRecap] = useState(false);
  const [isRecapMuted, setIsRecapMuted] = useState(true);
  const [shareOpen, setShareOpen] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const autoTimerRef = useRef<number | null>(null);
  const exportTriggeredRef = useRef(false);
  const shareOpenRef = useRef(false);
  const studioImageInputRef = useRef<HTMLInputElement | null>(null);
  const ambientAudioRef = useRef<{
    ctx: AudioContext;
    oscA: OscillatorNode;
    oscB: OscillatorNode;
    gain: GainNode;
  } | null>(null);

  const slides = recap.slides;
  const safeIndex = Math.min(activeIndex, Math.max(slides.length - 1, 0));
  const currentSlide = slides[safeIndex];

  useEffect(() => {
    shareOpenRef.current = shareOpen;
  }, [shareOpen]);

  const cancelAutoFeedbackTimer = useCallback(() => {
    if (autoTimerRef.current !== null) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
  }, []);

  // Auto-open optional post-wrap feedback modal 4 seconds after landing on STUDIO
  useEffect(() => {
    exportTriggeredRef.current = false;
    cancelAutoFeedbackTimer();

    if (hasSeenFeedbackForWrap(wrapSessionId)) {
      return;
    }

    autoTimerRef.current = window.setTimeout(() => {
      autoTimerRef.current = null;
      if (!hasSeenFeedbackForWrap(wrapSessionId) && !shareOpenRef.current) {
        setFeedbackOpen(true);
      }
    }, 4000);

    return () => {
      cancelAutoFeedbackTimer();
    };
  }, [wrapSessionId, cancelAutoFeedbackTimer]);

  // Animate Video Storyboard preview beats automatically when playing
  useEffect(() => {
    if (outputFormat !== 'video_storyboard' || !isPlayingStoryboard || slides.length <= 1) {
      return;
    }
    const id = window.setInterval(() => {
      setDirection(1);
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 2600);
    return () => window.clearInterval(id);
  }, [outputFormat, isPlayingStoryboard, slides.length]);

  // Pause Slides Recap preview automatically if user switches away from Slides view
  useEffect(() => {
    if (outputFormat !== 'slides' && isPlayingRecap) {
      setIsPlayingRecap(false);
    }
  }, [outputFormat, isPlayingRecap]);

  // Auto-advance Slides Deck when PLAY RECAP is active
  useEffect(() => {
    if (
      outputFormat !== 'slides' ||
      !isPlayingRecap ||
      shareOpen ||
      feedbackOpen ||
      slides.length <= 1
    ) {
      return;
    }
    const id = window.setInterval(() => {
      setDirection(1);
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 2800);
    return () => window.clearInterval(id);
  }, [outputFormat, isPlayingRecap, shareOpen, feedbackOpen, slides.length]);

  // Optional muted-by-default ambient synth drone while PLAY RECAP is active and unmuted
  useEffect(() => {
    const stopAmbient = () => {
      const current = ambientAudioRef.current;
      ambientAudioRef.current = null;
      if (!current) return;
      try {
        current.gain.gain.setTargetAtTime(0.0001, current.ctx.currentTime, 0.08);
        window.setTimeout(() => {
          try {
            current.oscA.stop();
            current.oscB.stop();
            void current.ctx.close();
          } catch {
            // Ignore cleanup errors on already-closed contexts
          }
        }, 160);
      } catch {
        // Ignore Web Audio teardown issues cleanly
      }
    };

    const shouldPlayAudio =
      outputFormat === 'slides' && isPlayingRecap && !isRecapMuted && !shareOpen && !feedbackOpen;

    if (!shouldPlayAudio) {
      stopAmbient();
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.025, ctx.currentTime + 0.45);

      const oscA = ctx.createOscillator();
      oscA.type = 'sine';
      oscA.frequency.value = 110;

      const oscB = ctx.createOscillator();
      oscB.type = 'triangle';
      oscB.frequency.value = 164.81;

      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      oscA.start();
      oscB.start();
      ambientAudioRef.current = { ctx, oscA, oscB, gain };
    } catch {
      // Gracefully skip audio if browser blocks autoplay
    }

    return () => {
      stopAmbient();
    };
  }, [outputFormat, isPlayingRecap, isRecapMuted, shareOpen, feedbackOpen]);

  function triggerFeedbackAfterFirstExport() {
    if (exportTriggeredRef.current || hasSeenFeedbackForWrap(wrapSessionId)) {
      return;
    }
    exportTriggeredRef.current = true;
    cancelAutoFeedbackTimer();
    window.setTimeout(() => {
      if (!hasSeenFeedbackForWrap(wrapSessionId)) {
        setFeedbackOpen(true);
      }
    }, 350);
  }

  const handleCloseFeedback = useCallback(() => {
    markFeedbackSeenForWrap(wrapSessionId);
    cancelAutoFeedbackTimer();
    setFeedbackOpen(false);
  }, [wrapSessionId, cancelAutoFeedbackTimer]);

  const handleSubmittedFeedback = useCallback(() => {
    markFeedbackSeenForWrap(wrapSessionId);
    cancelAutoFeedbackTimer();
  }, [wrapSessionId, cancelAutoFeedbackTimer]);

  function handleOpenFeedbackManual() {
    cancelAutoFeedbackTimer();
    setIsPlayingRecap(false);
    setFeedbackOpen(true);
  }

  function handleOpenShareModal() {
    cancelAutoFeedbackTimer();
    setIsPlayingRecap(false);
    setShareOpen(true);
  }

  function goToSlide(nextIdx: number) {
    setIsPlayingRecap(false);
    setDirection(nextIdx >= safeIndex ? 1 : -1);
    setActiveIndex(nextIdx);
  }

  function stepSlide(delta: number) {
    setIsPlayingRecap(false);
    setDirection(delta >= 0 ? 1 : -1);
    setActiveIndex((prev) => (prev + delta + slides.length) % slides.length);
  }

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (feedbackOpen || shareOpen) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setIsPlayingRecap(false);
        setDirection(1);
        setActiveIndex((prev) => (prev + 1) % slides.length);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setIsPlayingRecap(false);
        setDirection(-1);
        setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [slides.length, feedbackOpen, shareOpen]);

  async function copyTextToClipboard(text: string, which: 'post' | 'slide') {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }

    if (which === 'post') {
      setCopiedPost(true);
      window.setTimeout(() => setCopiedPost(false), 2000);
    } else {
      setCopiedSlide(true);
      window.setTimeout(() => setCopiedSlide(false), 2000);
    }
  }

  async function handleDownloadSlide(slide: QuietWrappedSlide, indexNum: number) {
    if (exportingOne) return;
    setExportingOne(true);
    try {
      await downloadSlidePng(slide, recap.profile.scope_label, indexNum);
      triggerFeedbackAfterFirstExport();
    } finally {
      setExportingOne(false);
    }
  }

  async function handleDownloadCurrent() {
    if (!currentSlide) return;
    await handleDownloadSlide(currentSlide, safeIndex + 1);
  }

  async function handleDownloadAll() {
    if (exportingAll) return;
    setExportingAll(true);
    try {
      for (let i = 0; i < slides.length; i++) {
        await downloadSlidePng(slides[i], recap.profile.scope_label, i + 1);
        await new Promise((r) => setTimeout(r, 180));
      }
      triggerFeedbackAfterFirstExport();
    } finally {
      setExportingAll(false);
    }
  }

  async function handleDownloadPdf() {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      await downloadCarouselPdf(slides, recap.profile.scope_label);
      triggerFeedbackAfterFirstExport();
    } finally {
      setExportingPdf(false);
    }
  }

  function updateField<K extends keyof QuietWrappedSlide>(
    field: K,
    value: QuietWrappedSlide[K],
  ) {
    if (!currentSlide) return;
    onUpdateSlide(safeIndex, {
      ...currentSlide,
      [field]: value,
    });
  }

  function applyImageAssetToSlide(asset: SlideImageAsset) {
    if (!currentSlide) return;
    setImageError(null);
    onUpdateSlide(safeIndex, {
      ...currentSlide,
      image_url: asset.dataUrl,
      image_caption: asset.caption || formatImageCaption(asset.name),
    });
  }

  function handleHideSlideImage() {
    if (!currentSlide) return;
    setImageError(null);
    onUpdateSlide(safeIndex, {
      ...currentSlide,
      image_url: undefined,
      image_caption: undefined,
    });
  }

  function handleSwapOrAddSlideImage() {
    if (!currentSlide) return;
    setImageError(null);

    if (uploadedImages.length === 0) {
      studioImageInputRef.current?.click();
      return;
    }

    if (!currentSlide.image_url) {
      applyImageAssetToSlide(uploadedImages[0]);
      return;
    }

    if (uploadedImages.length === 1) {
      const onlyAsset = uploadedImages[0];
      if (currentSlide.image_url !== onlyAsset.dataUrl) {
        applyImageAssetToSlide(onlyAsset);
      } else {
        studioImageInputRef.current?.click();
      }
      return;
    }

    const currentIdx = uploadedImages.findIndex(
      (img) => img.dataUrl === currentSlide.image_url,
    );
    const nextAsset =
      uploadedImages[(currentIdx + 1) % uploadedImages.length];
    applyImageAssetToSlide(nextAsset);
  }

  async function handleStudioImageUpload(files: FileList | null) {
    if (!files || files.length === 0 || !currentSlide) return;
    const file = files[0];
    setImageError(null);

    try {
      const dataUrl = await readRasterFileAsDataUrl(file);
      if (!dataUrl) {
        setImageError('Please choose a PNG, JPG, or WEBP image (max 12 MB).');
        return;
      }

      const asset: SlideImageAsset = {
        id: `studio-img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        dataUrl,
        caption: formatImageCaption(file.name),
      };
      onAddUploadedImage(asset);
      applyImageAssetToSlide(asset);
    } catch {
      setImageError('Could not read that image file locally. Try another PNG, JPG, or WEBP.');
    } finally {
      if (studioImageInputRef.current) {
        studioImageInputRef.current.value = '';
      }
    }
  }

  const postWordCount = recap.standout_post.trim()
    ? recap.standout_post.trim().split(/\s+/).length
    : 0;

  return (
    <main className="mx-auto w-full max-w-[1200px] px-5 py-10 sm:px-6 lg:px-10 lg:py-14">
      {/* Studio Archetype Header + Format-Clear Export Bar */}
      <section className="flex flex-col gap-6 border-b border-[#E5E5E5] pb-8 dark:border-[#262626]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 font-mono-label text-[11px] text-[#525252] dark:text-[#A3A3A3]">
            <span className="border border-[#0A0A0A] bg-[#D4FF00] px-2 py-0.5 font-medium text-[#0A0A0A] dark:border-[#D4FF00] whitespace-nowrap">
              {recap.profile.scope_label}
            </span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">{sourcesLabel}</span>
            {isDemo && (
              <>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap">{t.studio.sampleEdition}</span>
              </>
            )}
          </div>
          <h1 className="headline-tight mt-3 text-4xl font-bold text-[#0A0A0A] dark:text-[#F7F7F5] sm:text-5xl">
            {recap.profile.archetype_title}
          </h1>
          <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-[#525252] dark:text-[#A3A3A3]">
            {recap.profile.archetype_tagline}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleOpenShareModal}
            className="btn-tactile inline-flex items-center gap-2 border border-[#0A0A0A] bg-[#D4FF00] px-4 py-2.5 font-mono-label text-[11px] font-bold text-[#0A0A0A] hover:bg-[#C6F000] dark:border-[#D4FF00] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00]"
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>SHARE WRAP →</span>
          </button>

          <button
            type="button"
            onClick={onNewRecap}
            className="btn-tactile inline-flex items-center gap-2 border border-[#0A0A0A] bg-[#FFFFFF] px-3.5 py-2.5 font-mono-label text-[11px] font-medium text-[#0A0A0A] hover:bg-[#F7F7F5] dark:border-[#262626] dark:bg-[#141414] dark:text-[#F7F7F5] dark:hover:border-[#D4FF00] dark:hover:bg-[#1C1C1C] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.studio.newWrap}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleDownloadCurrent()}
            disabled={exportingOne}
            className="btn-tactile inline-flex items-center gap-2 border border-[#0A0A0A] bg-[#FFFFFF] px-3.5 py-2.5 font-mono-label text-[11px] font-medium text-[#0A0A0A] hover:bg-[#D4FF00] dark:border-[#262626] dark:bg-[#141414] dark:text-[#F7F7F5] dark:hover:border-[#D4FF00] dark:hover:bg-[#D4FF00] dark:hover:text-[#0A0A0A] disabled:opacity-60 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{exportingOne ? t.studio.saving : t.studio.downloadPng}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleDownloadPdf()}
            disabled={exportingPdf}
            className="btn-tactile inline-flex items-center gap-2 border border-[#0A0A0A] bg-[#FFFFFF] px-3.5 py-2.5 font-mono-label text-[11px] font-medium text-[#0A0A0A] hover:bg-[#D4FF00] dark:border-[#262626] dark:bg-[#141414] dark:text-[#F7F7F5] dark:hover:border-[#D4FF00] dark:hover:bg-[#D4FF00] dark:hover:text-[#0A0A0A] disabled:opacity-60 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00]"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{exportingPdf ? t.studio.buildingPdf : t.studio.exportPdf}</span>
          </button>

          <button
            type="button"
            onClick={() => void copyTextToClipboard(recap.standout_post, 'post')}
            className="btn-tactile inline-flex items-center gap-2 border border-[#0A0A0A] bg-[#0A0A0A] px-3.5 py-2.5 font-mono-label text-[11px] font-medium text-[#FFFFFF] dark:border-[#262626] dark:bg-[#1C1C1C] dark:text-[#F7F7F5] dark:hover:border-[#D4FF00] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00]"
          >
            {copiedPost ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#D4FF00]" aria-hidden="true" />
                <span>{t.studio.postCopied}</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.studio.copyPost}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onSaveToCloud}
            disabled={savingToCloud}
            className={`btn-tactile inline-flex items-center gap-2 border border-[#0A0A0A] px-3.5 py-2.5 font-mono-label text-[11px] font-medium transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00] ${
              cloudJustSaved
                ? 'bg-[#D4FF00] text-[#0A0A0A] dark:border-[#D4FF00]'
                : 'bg-[#FFFFFF] text-[#0A0A0A] hover:bg-[#D4FF00] dark:border-[#262626] dark:bg-[#141414] dark:text-[#F7F7F5] dark:hover:border-[#D4FF00] dark:hover:bg-[#D4FF00] dark:hover:text-[#0A0A0A]'
            }`}
          >
            {cloudJustSaved ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.studio.savedToCloud}</span>
              </>
            ) : (
              <>
                <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {savingToCloud
                    ? t.studio.saving
                    : isCloudSaved
                      ? t.studio.updateCloudSave
                      : isSignedIn
                        ? t.studio.saveToCloud
                        : t.studio.signInAndSave}
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleOpenFeedbackManual}
            className="inline-flex items-center gap-1.5 border border-[#E5E5E5] bg-[#FFFFFF] px-3 py-2.5 font-mono-label text-[11px] font-medium text-[#525252] transition-colors hover:border-[#0A0A0A] hover:bg-[#D4FF00] hover:text-[#0A0A0A] dark:border-[#262626] dark:bg-[#141414] dark:text-[#A3A3A3] dark:hover:border-[#D4FF00] dark:hover:bg-[#D4FF00] dark:hover:text-[#0A0A0A] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00]"
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.studio.giveFeedback}</span>
          </button>
        </div>

        {cloudSaveError && (
          <div
            role="alert"
            className="border border-[#0A0A0A] bg-[#FFFFFF] px-4 py-2.5 text-xs font-medium text-[#0A0A0A] dark:border-[#D4FF00] dark:bg-[#141414] dark:text-[#F7F7F5]"
          >
            {cloudSaveError}
          </div>
        )}
      </section>

      {/* 4-Column Archive Metrics Strip */}
      <section
        aria-label="Wrap metrics"
        className="grid grid-cols-2 border-x border-b border-[#E5E5E5] bg-[#FFFFFF] dark:border-[#262626] dark:bg-[#141414] lg:grid-cols-4"
      >
        <div className="border-r border-b border-[#E5E5E5] p-6 dark:border-[#262626] lg:border-b-0">
          <p className="font-mono-label text-[10px] text-[#525252] dark:text-[#A3A3A3]">
            {t.studio.totalArtifacts}
          </p>
          <p className="font-display mt-2 text-3xl font-bold tracking-[-0.04em] text-[#0A0A0A] dark:text-[#F7F7F5] tabular-nums sm:text-4xl">
            {recap.metrics.total_threads.toLocaleString()}
          </p>
        </div>
        <div className="border-b border-[#E5E5E5] p-6 dark:border-[#262626] lg:border-r lg:border-b-0">
          <p className="font-mono-label text-[10px] text-[#525252] dark:text-[#A3A3A3]">
            {t.studio.activeMonths}
          </p>
          <p className="font-display mt-2 text-3xl font-bold tracking-[-0.04em] text-[#0A0A0A] dark:text-[#F7F7F5] tabular-nums sm:text-4xl">
            {recap.metrics.active_months}
          </p>
        </div>
        <div className="border-r border-[#E5E5E5] p-6 dark:border-[#262626]">
          <p className="font-mono-label text-[10px] text-[#525252] dark:text-[#A3A3A3]">
            {t.studio.estDeepWorkHrs}
          </p>
          <p className="font-display mt-2 text-3xl font-bold tracking-[-0.04em] text-[#0A0A0A] dark:text-[#F7F7F5] tabular-nums sm:text-4xl">
            {recap.metrics.est_deep_work_hours.toLocaleString()}
          </p>
        </div>
        <div className="p-6">
          <p className="font-mono-label text-[10px] text-[#525252] dark:text-[#A3A3A3]">
            {t.studio.peakMonth}
          </p>
          <p className="font-display mt-2 text-2xl font-bold tracking-[-0.03em] text-[#0A0A0A] dark:text-[#D4FF00] sm:text-3xl">
            {recap.metrics.peak_month}
          </p>
        </div>
      </section>

      {/* Output Format Switcher Bar */}
      <section aria-label="Studio output view" className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="Wrap format view"
            className="grid w-full grid-cols-2 border border-[#0A0A0A] bg-[#FFFFFF] dark:border-[#262626] dark:bg-[#141414] sm:flex sm:w-auto"
          >
            {STUDIO_FORMATS.map(({ id, Icon }, idx) => {
              const active = outputFormat === id;
              const fmtCopy = t.intake.formats[id];
              const badge = id === 'video_storyboard' && 'badge' in fmtCopy ? fmtCopy.badge : undefined;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onOutputFormatChange(id)}
                  className={`inline-flex items-center justify-center gap-2 px-4 py-3 font-mono-label text-[10.5px] font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00] ${
                    idx > 0 ? 'sm:border-l sm:border-[#0A0A0A] dark:sm:border-[#262626]' : ''
                  } ${
                    active
                      ? 'bg-[#0A0A0A] text-[#D4FF00] dark:bg-[#D4FF00] dark:text-[#0A0A0A]'
                      : 'bg-[#FFFFFF] text-[#0A0A0A] hover:bg-[#F7F7F5] dark:bg-[#141414] dark:text-[#F7F7F5] dark:hover:bg-[#1C1C1C]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{fmtCopy.label}</span>
                  {badge && (
                    <span
                      className={`hidden px-1.5 py-0.5 text-[8.5px] sm:inline-block ${
                        active
                          ? 'bg-[#D4FF00] text-[#0A0A0A] dark:bg-[#0A0A0A] dark:text-[#D4FF00]'
                          : 'border border-[#0A0A0A]/30 bg-[#F7F7F5] text-[#0A0A0A] dark:border-[#262626] dark:bg-[#0A0A0A] dark:text-[#A3A3A3]'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => void handleDownloadAll()}
            disabled={exportingAll}
            className="font-mono-label inline-flex items-center gap-1.5 text-[11px] text-[#525252] underline-offset-4 hover:text-[#0A0A0A] hover:underline dark:text-[#A3A3A3] dark:hover:text-[#D4FF00] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{exportingAll ? t.studio.exportingAllPngs : t.studio.batchDownloadPngs}</span>
          </button>
        </div>
      </section>

      {/* FORMAT VIEW 1: SLIDES / DECK (Interactive Stage + Live Editor) */}
      {outputFormat === 'slides' && (
        <section className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
          {/* Left: Story Deck Stage */}
          <div className="lg:col-span-6">
            <div className="mx-auto max-w-[460px]">
              {/* Subtle Lightweight Slide Animation Preview Bar (PLAY RECAP + Muted-by-Default Sound Toggle) */}
              <div className="mb-3 flex items-center justify-between gap-2 border border-[#E5E5E5] bg-[#FFFFFF] px-3 py-2 dark:border-[#262626] dark:bg-[#141414]">
                <button
                  type="button"
                  aria-pressed={isPlayingRecap}
                  onClick={() => {
                    cancelAutoFeedbackTimer();
                    setIsPlayingRecap((prev) => !prev);
                  }}
                  className={`inline-flex items-center gap-1.5 border px-3 py-1.5 font-mono-label text-[10.5px] font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00] ${
                    isPlayingRecap
                      ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#D4FF00] dark:border-[#D4FF00] dark:bg-[#D4FF00] dark:text-[#0A0A0A]'
                      : 'border-[#0A0A0A] bg-[#F7F7F5] text-[#0A0A0A] hover:bg-[#D4FF00] dark:border-[#262626] dark:bg-[#0A0A0A] dark:text-[#F7F7F5] dark:hover:border-[#D4FF00] dark:hover:text-[#D4FF00]'
                  }`}
                >
                  {isPlayingRecap ? (
                    <>
                      <Pause className="h-3 w-3" aria-hidden="true" />
                      <span>PAUSE RECAP</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3 w-3" aria-hidden="true" />
                      <span>PLAY RECAP</span>
                    </>
                  )}
                </button>

                <div className="flex items-center gap-2">
                  <span
                    className="font-mono-label text-[10px] text-[#525252] dark:text-[#A3A3A3] tabular-nums"
                    data-testid="recap-slide-counter"
                  >
                    {String(safeIndex + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
                  </span>
                  <button
                    type="button"
                    aria-pressed={!isRecapMuted}
                    aria-label={isRecapMuted ? 'Unmute ambient recap sound' : 'Mute ambient recap sound'}
                    onClick={() => setIsRecapMuted((prev) => !prev)}
                    className={`inline-flex items-center gap-1 border px-2 py-1.5 font-mono-label text-[10px] font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00] ${
                      !isRecapMuted
                        ? 'border-[#0A0A0A] bg-[#D4FF00] text-[#0A0A0A] dark:border-[#D4FF00]'
                        : 'border-[#E5E5E5] bg-[#FFFFFF] text-[#525252] hover:border-[#0A0A0A] hover:text-[#0A0A0A] dark:border-[#262626] dark:bg-[#0A0A0A] dark:text-[#A3A3A3] dark:hover:border-[#D4FF00] dark:hover:text-[#F7F7F5]'
                    }`}
                  >
                    {isRecapMuted ? (
                      <>
                        <VolumeX className="h-3 w-3" aria-hidden="true" />
                        <span>MUTED</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3 w-3" aria-hidden="true" />
                        <span>SOUND ON</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="relative overflow-hidden shadow-[6px_6px_0px_#0A0A0A] dark:shadow-[6px_6px_0px_#262626]">
                {isPlayingRecap && (
                  <div
                    className="pointer-events-none absolute top-0 left-0 right-0 z-20 h-[3px] bg-[#0A0A0A]/25"
                    aria-hidden="true"
                  >
                    <motion.div
                      key={`recap-progress-${safeIndex}`}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 2.8, ease: 'linear' }}
                      style={{ transformOrigin: 'left center' }}
                      className="h-full w-full bg-[#D4FF00]"
                    />
                  </div>
                )}

                <AnimatePresence mode="wait" initial={false}>
                  {currentSlide && (
                    <motion.div
                      key={currentSlide.id}
                      initial={
                        isPlayingRecap
                          ? { opacity: 0, y: 18, scale: 0.985 }
                          : { opacity: 0, x: direction * 24 }
                      }
                      animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                      exit={
                        isPlayingRecap
                          ? { opacity: 0, y: -14, scale: 1.01 }
                          : { opacity: 0, x: direction * -24 }
                      }
                      transition={
                        isPlayingRecap
                          ? { duration: 0.36, ease: [0.16, 1, 0.3, 1] }
                          : { duration: 0.2, ease: [0.16, 1, 0.3, 1] }
                      }
                    >
                      <SlideCard
                        slide={currentSlide}
                        scopeLabel={recap.profile.scope_label}
                        size="stage"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Deck Pagination & Arrows */}
              <div className="mt-5 flex items-center justify-between gap-2 border border-[#0A0A0A] bg-[#FFFFFF] p-2 dark:border-[#262626] dark:bg-[#141414]">
                <button
                  type="button"
                  onClick={() => stepSlide(-1)}
                  aria-label="Previous card"
                  className="inline-flex items-center gap-1.5 px-3 py-2 font-mono-label text-[11px] text-[#0A0A0A] transition-colors hover:bg-[#F7F7F5] dark:text-[#F7F7F5] dark:hover:bg-[#1C1C1C] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.studio.prev}</span>
                </button>

                <div className="flex items-center gap-1" role="tablist" aria-label="Story deck selector">
                  {slides.map((s, idx) => {
                    const active = idx === safeIndex;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        aria-label={`Go to card ${idx + 1}: ${s.headline}`}
                        onClick={() => goToSlide(idx)}
                        className={`h-8 w-8 font-mono-label text-[11px] font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00] ${
                          active
                            ? 'border border-[#0A0A0A] bg-[#D4FF00] text-[#0A0A0A] dark:border-[#D4FF00]'
                            : 'bg-transparent text-[#525252] hover:bg-[#F7F7F5] hover:text-[#0A0A0A] dark:text-[#A3A3A3] dark:hover:bg-[#1C1C1C] dark:hover:text-[#F7F7F5]'
                        }`}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => stepSlide(1)}
                  aria-label="Next card"
                  className="inline-flex items-center gap-1.5 px-3 py-2 font-mono-label text-[11px] text-[#0A0A0A] transition-colors hover:bg-[#F7F7F5] dark:text-[#F7F7F5] dark:hover:bg-[#1C1C1C] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00]"
                >
                  <span>{t.studio.next}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              {/* Active Card Quick Actions */}
              <div className="mt-3 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => void handleDownloadCurrent()}
                  disabled={exportingOne}
                  className="btn-tactile inline-flex items-center justify-center gap-2 border border-[#0A0A0A] bg-[#FFFFFF] px-4 py-2.5 font-mono-label text-[11px] text-[#0A0A0A] hover:bg-[#D4FF00] dark:border-[#262626] dark:bg-[#141414] dark:text-[#F7F7F5] dark:hover:border-[#D4FF00] dark:hover:bg-[#D4FF00] dark:hover:text-[#0A0A0A] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00]"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{exportingOne ? t.studio.saving : t.studio.downloadPng}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!currentSlide) return;
                    const formatted = [
                      currentSlide.eyebrow,
                      currentSlide.highlight_stat,
                      currentSlide.headline,
                      currentSlide.body,
                      currentSlide.footer_note,
                    ]
                      .filter(Boolean)
                      .join('\n');
                    void copyTextToClipboard(formatted, 'slide');
                  }}
                  className="btn-tactile inline-flex items-center justify-center gap-2 border border-[#E5E5E5] bg-[#FFFFFF] px-4 py-2.5 font-mono-label text-[11px] text-[#0A0A0A] hover:border-[#0A0A0A] hover:bg-[#F7F7F5] dark:border-[#262626] dark:bg-[#141414] dark:text-[#F7F7F5] dark:hover:border-[#D4FF00] dark:hover:bg-[#1C1C1C] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00]"
                >
                  {copiedSlide ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.studio.cardCopied}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.studio.copyCardText}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Right: Standout Post & Card Editor Tabs */}
          <div className="border border-[#0A0A0A] bg-[#FFFFFF] dark:border-[#262626] dark:bg-[#141414] lg:col-span-6">
            <div className="grid grid-cols-2 border-b border-[#0A0A0A] dark:border-[#262626]" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'post'}
                onClick={() => setActiveTab('post')}
                className={`px-5 py-4 font-mono-label text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'post'
                    ? 'bg-[#0A0A0A] text-[#D4FF00] dark:bg-[#D4FF00] dark:text-[#0A0A0A]'
                    : 'bg-[#FFFFFF] text-[#525252] hover:bg-[#F7F7F5] hover:text-[#0A0A0A] dark:bg-[#141414] dark:text-[#A3A3A3] dark:hover:bg-[#1C1C1C] dark:hover:text-[#F7F7F5]'
                }`}
              >
                {t.studio.standoutPostTab}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'edit'}
                onClick={() => {
                  setIsPlayingRecap(false);
                  setActiveTab('edit');
                }}
                className={`border-l border-[#0A0A0A] dark:border-[#262626] px-5 py-4 font-mono-label text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'edit'
                    ? 'bg-[#0A0A0A] text-[#D4FF00] dark:bg-[#D4FF00] dark:text-[#0A0A0A]'
                    : 'bg-[#FFFFFF] text-[#525252] hover:bg-[#F7F7F5] hover:text-[#0A0A0A] dark:bg-[#141414] dark:text-[#A3A3A3] dark:hover:bg-[#1C1C1C] dark:hover:text-[#F7F7F5]'
                }`}
              >
                {t.studio.editCardPrefix} {String(safeIndex + 1).padStart(2, '0')}
              </button>
            </div>

            {/* Subtle Slide Image / Resource Slot Toggle Strip */}
            {currentSlide && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E5E5] bg-[#F7F7F5] px-5 py-3 dark:border-[#262626] dark:bg-[#0A0A0A]">
                <input
                  ref={studioImageInputRef}
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                  aria-label="Upload image for current slide"
                  className="hidden"
                  onChange={(e) => void handleStudioImageUpload(e.target.files)}
                />
                <div className="flex min-w-0 items-center gap-2">
                  <ImageIcon className="h-3.5 w-3.5 shrink-0 text-[#0A0A0A] dark:text-[#D4FF00]" aria-hidden="true" />
                  <span className="font-mono-label truncate text-[10px] text-[#525252] dark:text-[#A3A3A3]">
                    #{String(safeIndex + 1).padStart(2, '0')} {t.studio.visualSlotPrefix}
                  </span>
                  <span className="font-mono-label text-[10px] font-medium text-[#0A0A0A] dark:text-[#F7F7F5]">
                    {currentSlide.image_url ? t.studio.visualEmbedded : t.studio.visualTextOnly}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {currentSlide.image_url ? (
                    <>
                      <button
                        type="button"
                        onClick={handleSwapOrAddSlideImage}
                        className="inline-flex items-center gap-1 border border-[#0A0A0A] bg-[#FFFFFF] px-2.5 py-1 font-mono-label text-[10px] font-medium text-[#0A0A0A] transition-colors hover:bg-[#D4FF00] dark:border-[#262626] dark:bg-[#141414] dark:text-[#F7F7F5] dark:hover:border-[#D4FF00] dark:hover:bg-[#D4FF00] dark:hover:text-[#0A0A0A] cursor-pointer whitespace-nowrap"
                      >
                        <RefreshCw className="h-3 w-3" aria-hidden="true" />
                        <span>{t.studio.swapImage}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleHideSlideImage}
                        className="inline-flex items-center gap-1 border border-[#E5E5E5] bg-[#FFFFFF] px-2.5 py-1 font-mono-label text-[10px] font-medium text-[#525252] transition-colors hover:border-[#0A0A0A] hover:text-[#0A0A0A] dark:border-[#262626] dark:bg-[#141414] dark:text-[#A3A3A3] dark:hover:border-[#F7F7F5] dark:hover:text-[#F7F7F5] cursor-pointer whitespace-nowrap"
                      >
                        <EyeOff className="h-3 w-3" aria-hidden="true" />
                        <span>{t.studio.hideImage}</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSwapOrAddSlideImage}
                      className="inline-flex items-center gap-1 border border-[#0A0A0A] bg-[#D4FF00] px-2.5 py-1 font-mono-label text-[10px] font-medium text-[#0A0A0A] transition-colors hover:bg-[#C6F000] dark:border-[#D4FF00] cursor-pointer whitespace-nowrap"
                    >
                      <ImageIcon className="h-3 w-3" aria-hidden="true" />
                      <span>{t.studio.addImage}</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {imageError && (
              <div
                role="alert"
                className="border-b border-[#0A0A0A] bg-[#FFFFFF] px-5 py-2.5 text-xs font-medium text-[#0A0A0A] dark:border-[#262626] dark:bg-[#0A0A0A] dark:text-[#D4FF00]"
              >
                {imageError}
              </div>
            )}

            {activeTab === 'post' ? (
              <div className="p-6 sm:p-8">
                <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <label
                    htmlFor="standout-post-editor"
                    className="font-mono-label text-[11px] text-[#525252] dark:text-[#A3A3A3]"
                  >
                    {t.studio.proofOfWorkPost}
                  </label>
                  <span className="font-mono-label text-[11px] text-[#525252] dark:text-[#A3A3A3] whitespace-nowrap shrink-0">
                    {postWordCount} {t.studio.words} · {recap.standout_post.length} {t.studio.chars}
                  </span>
                </div>

                <textarea
                  id="standout-post-editor"
                  rows={13}
                  value={recap.standout_post}
                  onChange={(e) => onUpdateStandoutPost(e.target.value)}
                  className="w-full resize-y border border-[#E5E5E5] bg-[#F7F7F5] p-5 text-[15px] leading-relaxed text-[#0A0A0A] focus:border-[#0A0A0A] focus:bg-[#FFFFFF] focus:outline-none dark:border-[#262626] dark:bg-[#0A0A0A] dark:text-[#F7F7F5] dark:focus:border-[#D4FF00]"
                />

                <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
                  <p className="font-mono text-[11px] text-[#525252] dark:text-[#A3A3A3]">
                    {t.studio.editableNote}
                  </p>

                  <button
                    type="button"
                    onClick={() => void copyTextToClipboard(recap.standout_post, 'post')}
                    className="btn-tactile inline-flex items-center gap-2 border border-[#0A0A0A] bg-[#D4FF00] px-5 py-3 font-mono-label text-xs font-medium text-[#0A0A0A] hover:bg-[#C6F000] dark:border-[#D4FF00] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00]"
                  >
                    {copiedPost ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t.studio.copiedPost}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t.studio.copyPost}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              currentSlide && (
                <div className="space-y-5 p-6 sm:p-8">
                  <div className="flex items-center justify-between gap-4">
                    <span className="font-mono-label text-[11px] text-[#525252] dark:text-[#A3A3A3]">
                      CARD {currentSlide.index_label} // {currentSlide.type.toUpperCase()}
                    </span>
                    <button
                      type="button"
                      onClick={() => onResetSlide(safeIndex)}
                      className="inline-flex items-center gap-1.5 font-mono-label text-[11px] text-[#525252] hover:text-[#0A0A0A] dark:text-[#A3A3A3] dark:hover:text-[#D4FF00] cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      <span>{t.studio.resetCard}</span>
                    </button>
                  </div>

                  {/* 3-Way Polarity Switcher */}
                  <div>
                    <span className="font-mono-label mb-2 block text-[11px] text-[#525252] dark:text-[#A3A3A3]">
                      {t.studio.cardPolarity}
                    </span>
                    <div className="grid grid-cols-3 border border-[#0A0A0A] dark:border-[#262626]">
                      {(
                        [
                          { id: 'dark', label: t.studio.polarityDark },
                          { id: 'light', label: t.studio.polarityLight },
                          { id: 'accent', label: t.studio.polarityAccent },
                        ] as { id: SlidePolarity; label: string }[]
                      ).map((pol, idx) => {
                        const active = currentSlide.polarity === pol.id;
                        const activeClass =
                          pol.id === 'accent'
                            ? 'bg-[#D4FF00] text-[#0A0A0A]'
                            : pol.id === 'dark'
                              ? 'bg-[#0A0A0A] text-[#FFFFFF] dark:bg-[#F7F7F5] dark:text-[#0A0A0A]'
                              : 'bg-[#0A0A0A] text-[#D4FF00] dark:bg-[#D4FF00] dark:text-[#0A0A0A]';
                        return (
                          <button
                            key={pol.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => updateField('polarity', pol.id)}
                            className={`px-3 py-2.5 font-mono-label text-[10.5px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                              idx > 0 ? 'border-l border-[#0A0A0A] dark:border-[#262626]' : ''
                            } ${
                              active
                                ? activeClass
                                : 'bg-[#FFFFFF] text-[#0A0A0A] hover:bg-[#F7F7F5] dark:bg-[#0A0A0A] dark:text-[#F7F7F5] dark:hover:bg-[#1C1C1C]'
                            }`}
                          >
                            {pol.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="slide-eyebrow"
                      className="font-mono-label mb-1.5 block text-[11px] text-[#525252] dark:text-[#A3A3A3]"
                    >
                      EYEBROW LABEL
                    </label>
                    <input
                      id="slide-eyebrow"
                      type="text"
                      value={currentSlide.eyebrow}
                      onChange={(e) => updateField('eyebrow', e.target.value)}
                      className="w-full border border-[#E5E5E5] bg-[#FFFFFF] px-3.5 py-2.5 font-mono text-xs uppercase text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none dark:border-[#262626] dark:bg-[#0A0A0A] dark:text-[#F7F7F5] dark:focus:border-[#D4FF00]"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="slide-headline"
                        className="font-mono-label mb-1.5 block text-[11px] text-[#525252] dark:text-[#A3A3A3]"
                      >
                        HEADLINE
                      </label>
                      <input
                        id="slide-headline"
                        type="text"
                        value={currentSlide.headline}
                        onChange={(e) => updateField('headline', e.target.value)}
                        className="w-full border border-[#E5E5E5] bg-[#FFFFFF] px-3.5 py-2.5 font-display text-sm font-bold text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none dark:border-[#262626] dark:bg-[#0A0A0A] dark:text-[#F7F7F5] dark:focus:border-[#D4FF00]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="slide-stat"
                        className="font-mono-label mb-1.5 block text-[11px] text-[#525252] dark:text-[#A3A3A3]"
                      >
                        HIGHLIGHT STAT
                      </label>
                      <input
                        id="slide-stat"
                        type="text"
                        value={currentSlide.highlight_stat ?? ''}
                        onChange={(e) =>
                          updateField('highlight_stat', e.target.value || undefined)
                        }
                        placeholder="Optional"
                        className="w-full border border-[#E5E5E5] bg-[#FFFFFF] px-3.5 py-2.5 font-display text-sm font-bold text-[#0A0A0A] placeholder:font-sans placeholder:font-normal placeholder:text-[#A3A3A3] focus:border-[#0A0A0A] focus:outline-none dark:border-[#262626] dark:bg-[#0A0A0A] dark:text-[#F7F7F5] dark:placeholder:text-[#737373] dark:focus:border-[#D4FF00]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="slide-body"
                      className="font-mono-label mb-1.5 block text-[11px] text-[#525252] dark:text-[#A3A3A3]"
                    >
                      BODY COPY
                    </label>
                    <textarea
                      id="slide-body"
                      rows={3}
                      value={currentSlide.body}
                      onChange={(e) => updateField('body', e.target.value)}
                      className="w-full resize-none border border-[#E5E5E5] bg-[#FFFFFF] px-3.5 py-2.5 text-sm leading-relaxed text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none dark:border-[#262626] dark:bg-[#0A0A0A] dark:text-[#F7F7F5] dark:focus:border-[#D4FF00]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="slide-footer"
                      className="font-mono-label mb-1.5 block text-[11px] text-[#525252] dark:text-[#A3A3A3]"
                    >
                      FOOTER NOTE (OPTIONAL)
                    </label>
                    <input
                      id="slide-footer"
                      type="text"
                      value={currentSlide.footer_note ?? ''}
                      onChange={(e) =>
                        updateField('footer_note', e.target.value || undefined)
                      }
                      placeholder="e.g. PEAK VELOCITY: OCTOBER 2026"
                      className="w-full border border-[#E5E5E5] bg-[#FFFFFF] px-3.5 py-2.5 font-mono text-xs uppercase text-[#0A0A0A] placeholder:normal-case placeholder:text-[#A3A3A3] focus:border-[#0A0A0A] focus:outline-none dark:border-[#262626] dark:bg-[#0A0A0A] dark:text-[#F7F7F5] dark:placeholder:text-[#737373] dark:focus:border-[#D4FF00]"
                    />
                  </div>

                  {/* Image / Resource Slot Controls inside Card Editor */}
                  <div className="border-t border-[#E5E5E5] pt-5 dark:border-[#262626]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono-label text-[11px] text-[#525252] dark:text-[#A3A3A3]">
                        EMBEDDED IMAGE / RESOURCE SLOT
                      </span>
                      <button
                        type="button"
                        onClick={() => studioImageInputRef.current?.click()}
                        className="inline-flex items-center gap-1 font-mono-label text-[10px] font-medium text-[#0A0A0A] underline-offset-4 hover:underline dark:text-[#D4FF00] cursor-pointer"
                      >
                        <Upload className="h-3 w-3" aria-hidden="true" />
                        <span>UPLOAD NEW PNG/JPG</span>
                      </button>
                    </div>

                    {uploadedImages.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2" aria-label="Uploaded slide visuals">
                        {uploadedImages.map((asset) => {
                          const isSelected = currentSlide.image_url === asset.dataUrl;
                          return (
                            <button
                              key={asset.id}
                              type="button"
                              onClick={() => applyImageAssetToSlide(asset)}
                              aria-label={`Embed ${asset.name} on card ${safeIndex + 1}`}
                              aria-pressed={isSelected}
                              className={`group flex items-center gap-2 border p-1.5 pr-2.5 text-left transition-all cursor-pointer ${
                                isSelected
                                  ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#D4FF00] dark:border-[#D4FF00]'
                                  : 'border-[#E5E5E5] bg-[#F7F7F5] text-[#0A0A0A] hover:border-[#0A0A0A] dark:border-[#262626] dark:bg-[#0A0A0A] dark:text-[#F7F7F5] dark:hover:border-[#D4FF00]'
                              }`}
                            >
                              <img
                                src={asset.dataUrl}
                                alt=""
                                className="h-8 w-8 shrink-0 border border-[#0A0A0A]/20 object-cover"
                              />
                              <span className="font-mono-label max-w-[110px] truncate text-[9.5px]">
                                {asset.name}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {currentSlide.image_url && (
                      <div className="mt-3">
                        <label
                          htmlFor="slide-image-caption"
                          className="font-mono-label mb-1.5 block text-[10.5px] text-[#525252] dark:text-[#A3A3A3]"
                        >
                          FIGURE CAPTION
                        </label>
                        <input
                          id="slide-image-caption"
                          type="text"
                          maxLength={60}
                          value={currentSlide.image_caption ?? ''}
                          onChange={(e) =>
                            updateField('image_caption', e.target.value || undefined)
                          }
                          placeholder="e.g. FIGMA HANDOFF V3"
                          className="w-full border border-[#E5E5E5] bg-[#FFFFFF] px-3.5 py-2 font-mono text-xs uppercase text-[#0A0A0A] placeholder:normal-case placeholder:text-[#A3A3A3] focus:border-[#0A0A0A] focus:outline-none dark:border-[#262626] dark:bg-[#0A0A0A] dark:text-[#F7F7F5] dark:placeholder:text-[#737373] dark:focus:border-[#D4FF00]"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )
            )}
          </div>
        </section>
      )}

      {/* FORMAT VIEW 2: SOCIAL CARDS (PNG Print Grid) */}
      {outputFormat === 'social_cards' && (
        <section className="mt-8" aria-label="Social cards export grid">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E5E5] pb-4 dark:border-[#262626]">
            <div>
              <p className="font-mono-label text-xs font-medium text-[#0A0A0A] dark:text-[#F7F7F5]">
                {t.intake.formats.social_cards.label} (1080 × 1350 PNG)
              </p>
              <p className="mt-1 text-sm text-[#525252] dark:text-[#A3A3A3]">
                {t.studio.contactSheetSub}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleDownloadAll()}
              disabled={exportingAll}
              className="btn-tactile inline-flex items-center gap-2 border border-[#0A0A0A] bg-[#D4FF00] px-4 py-2.5 font-mono-label text-[11px] font-medium text-[#0A0A0A] dark:border-[#D4FF00] cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{exportingAll ? t.studio.exportingAllPngs : t.studio.batchDownloadPngs}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {slides.map((slide, idx) => (
              <div key={slide.id} className="flex flex-col gap-2.5">
                <SlideCard
                  slide={slide}
                  scopeLabel={recap.profile.scope_label}
                  size="thumb"
                  selected={idx === safeIndex}
                  onClick={() => {
                    goToSlide(idx);
                    setActiveTab('edit');
                    onOutputFormatChange('slides');
                  }}
                />
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => void handleDownloadSlide(slide, idx + 1)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 border border-[#0A0A0A] bg-[#FFFFFF] px-3 py-2 font-mono-label text-[10px] font-medium text-[#0A0A0A] hover:bg-[#D4FF00] dark:border-[#262626] dark:bg-[#141414] dark:text-[#F7F7F5] dark:hover:border-[#D4FF00] dark:hover:bg-[#D4FF00] dark:hover:text-[#0A0A0A] cursor-pointer"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                    <span>
                      {t.studio.downloadPng} #{String(idx + 1).padStart(2, '0')}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      goToSlide(idx);
                      setActiveTab('edit');
                      onOutputFormatChange('slides');
                    }}
                    className="border border-[#E5E5E5] bg-[#FFFFFF] px-3 py-2 font-mono-label text-[10px] text-[#525252] hover:border-[#0A0A0A] hover:text-[#0A0A0A] dark:border-[#262626] dark:bg-[#141414] dark:text-[#A3A3A3] dark:hover:border-[#D4FF00] dark:hover:text-[#F7F7F5] cursor-pointer"
                  >
                    EDIT
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* FORMAT VIEW 3: INFOGRAPHIC (Vertical Summary Sheet) */}
      {outputFormat === 'infographic' && (
        <section className="mt-8" aria-label="Vertical infographic summary">
          <div className="mx-auto max-w-[780px] border border-[#0A0A0A] bg-[#FFFFFF] shadow-[8px_8px_0px_#0A0A0A]">
            {/* Poster Header */}
            <div className="border-b border-[#0A0A0A] bg-[#0A0A0A] p-8 text-[#FFFFFF] sm:p-10">
              <div className="flex flex-wrap items-center justify-between gap-3 font-mono-label text-[10.5px]">
                <span className="bg-[#D4FF00] px-2 py-0.5 font-medium text-[#0A0A0A]">
                  {recap.profile.scope_label}
                </span>
                <span className="text-[#A3A3A3]">VERTICAL INFOGRAPHIC // WRAPPA</span>
              </div>
              <h2 className="headline-tight mt-6 text-4xl font-bold sm:text-5xl">
                {recap.profile.archetype_title}
              </h2>
              <p className="mt-3 max-w-[56ch] text-base leading-relaxed text-[#D4D4D4]">
                {recap.profile.archetype_tagline}
              </p>

              <div className="mt-8 grid grid-cols-2 gap-4 border-t border-[#262626] pt-6 sm:grid-cols-4">
                <div>
                  <span className="font-mono-label text-[9.5px] text-[#A3A3A3]">ARTIFACTS</span>
                  <p className="font-display mt-1 text-2xl font-bold text-[#D4FF00] tabular-nums">
                    {recap.metrics.total_threads.toLocaleString()}
                  </p>
                </div>
                <div>
                  <span className="font-mono-label text-[9.5px] text-[#A3A3A3]">MONTHS</span>
                  <p className="font-display mt-1 text-2xl font-bold text-[#FFFFFF] tabular-nums">
                    {recap.metrics.active_months}
                  </p>
                </div>
                <div>
                  <span className="font-mono-label text-[9.5px] text-[#A3A3A3]">EST. HOURS</span>
                  <p className="font-display mt-1 text-2xl font-bold text-[#FFFFFF] tabular-nums">
                    {recap.metrics.est_deep_work_hours.toLocaleString()}
                  </p>
                </div>
                <div>
                  <span className="font-mono-label text-[9.5px] text-[#A3A3A3]">PEAK</span>
                  <p className="font-display mt-1 text-xl font-bold text-[#FFFFFF]">
                    {recap.metrics.peak_month}
                  </p>
                </div>
              </div>
            </div>

            {/* Stacked Narrative Chapters */}
            <div className="divide-y divide-[#0A0A0A]">
              {slides.map((slide, idx) => {
                const isAccent = slide.polarity === 'accent';
                return (
                  <div
                    key={slide.id}
                    className={`grid grid-cols-1 gap-4 p-7 sm:grid-cols-12 sm:items-start sm:p-8 ${
                      isAccent ? 'bg-[#D4FF00] text-[#0A0A0A]' : 'bg-[#FFFFFF] text-[#0A0A0A]'
                    }`}
                  >
                    <div className="sm:col-span-3">
                      <span className="font-mono-label text-[10px] opacity-75">
                        {String(idx + 1).padStart(2, '0')} // {slide.eyebrow}
                      </span>
                      {slide.highlight_stat && (
                        <p className="font-display mt-2 text-4xl font-bold tracking-[-0.04em] tabular-nums">
                          {slide.highlight_stat}
                        </p>
                      )}
                    </div>
                    <div className="sm:col-span-9">
                      <h3 className="headline-tight text-2xl font-bold sm:text-3xl">
                        {slide.headline}
                      </h3>
                      <p className="mt-2.5 text-[15px] leading-relaxed opacity-90">{slide.body}</p>
                      {slide.footer_note && (
                        <p className="font-mono-label mt-3 text-[10px] opacity-70">
                          {slide.footer_note}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Poster Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#0A0A0A] bg-[#F7F7F5] px-8 py-4 font-mono-label text-[10px] text-[#525252]">
              <span>SOURCES: {sourcesLabel}</span>
              <span>WRAPPA // PROOF OF WORK</span>
            </div>
          </div>
        </section>
      )}

      {/* FORMAT VIEW 4: VIDEO STORYBOARD (Animated Sequence Preview) */}
      {outputFormat === 'video_storyboard' && (
        <section className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start" aria-label="Video storyboard preview">
          <div className="lg:col-span-6">
            <div className="mx-auto max-w-[460px]">
              <div className="mb-3 flex items-center justify-between gap-3 border border-[#0A0A0A] bg-[#0A0A0A] px-4 py-2.5 text-[#FFFFFF]">
                <span className="font-mono-label text-[10px] text-[#D4FF00]">
                  STORYBOARD PREVIEW · BEAT {String(safeIndex + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
                </span>
                <span className="bg-[#D4FF00] px-2 py-0.5 font-mono-label text-[9.5px] font-medium text-[#0A0A0A]">
                  MP4 EXPORT COMING SOON
                </span>
              </div>

              <div className="relative overflow-hidden shadow-[6px_6px_0px_#0A0A0A]">
                <AnimatePresence mode="wait" initial={false}>
                  {currentSlide && (
                    <motion.div
                      key={`video-${currentSlide.id}`}
                      initial={{ opacity: 0, scale: 0.96, y: 16 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 1.02, y: -14 }}
                      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                    >
                      <SlideCard
                        slide={currentSlide}
                        scopeLabel={recap.profile.scope_label}
                        size="stage"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Playback Bar */}
              <div className="mt-4 flex items-center gap-3 border border-[#0A0A0A] bg-[#FFFFFF] p-3 dark:border-[#262626] dark:bg-[#141414]">
                <button
                  type="button"
                  onClick={() => setIsPlayingStoryboard((p) => !p)}
                  aria-label={isPlayingStoryboard ? 'Pause storyboard sequence' : 'Play storyboard sequence'}
                  className="inline-flex items-center gap-1.5 border border-[#0A0A0A] bg-[#D4FF00] px-3.5 py-2 font-mono-label text-[10.5px] font-medium text-[#0A0A0A] cursor-pointer whitespace-nowrap"
                >
                  {isPlayingStoryboard ? (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>PAUSE</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>PLAY</span>
                    </>
                  )}
                </button>

                <div className="flex flex-1 items-center gap-1.5">
                  {slides.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      aria-label={`Jump to beat ${idx + 1}: ${s.headline}`}
                      onClick={() => goToSlide(idx)}
                      className={`h-2 flex-1 transition-colors cursor-pointer ${
                        idx === safeIndex
                          ? 'bg-[#0A0A0A] dark:bg-[#F7F7F5]'
                          : idx < safeIndex
                            ? 'bg-[#D4FF00] border border-[#0A0A0A]'
                            : 'bg-[#E5E5E5] hover:bg-[#A3A3A3] dark:bg-[#262626] dark:hover:bg-[#525252]'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Scene-by-Scene Storyboard Beats */}
          <div className="border border-[#0A0A0A] bg-[#FFFFFF] p-6 dark:border-[#262626] dark:bg-[#141414] sm:p-8 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E5E5] pb-4 dark:border-[#262626]">
              <h2 className="font-mono-label text-xs font-medium text-[#0A0A0A] dark:text-[#F7F7F5]">
                TIMELINE BEATS (15.6S SEQUENCE)
              </h2>
              <span className="border border-[#0A0A0A] bg-[#F7F7F5] px-2 py-0.5 font-mono-label text-[9.5px] text-[#0A0A0A] dark:border-[#262626] dark:bg-[#0A0A0A] dark:text-[#D4FF00]">
                MP4 EXPORT COMING SOON
              </span>
            </div>

            <ol className="mt-4 divide-y divide-[#E5E5E5] dark:divide-[#262626]">
              {slides.map((slide, idx) => {
                const isCurrent = idx === safeIndex;
                return (
                  <li key={slide.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setIsPlayingStoryboard(false);
                        goToSlide(idx);
                      }}
                      className={`flex w-full items-start justify-between gap-4 py-3.5 px-3 text-left transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[#D4FF00] text-[#0A0A0A]'
                          : 'text-[#0A0A0A] hover:bg-[#F7F7F5] dark:text-[#F7F7F5] dark:hover:bg-[#1C1C1C]'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="font-mono-label text-[9.5px] opacity-75">
                          BEAT {String(idx + 1).padStart(2, '0')} · {(idx * 2.6).toFixed(1)}S – {((idx + 1) * 2.6).toFixed(1)}S
                        </span>
                        <p className="font-display mt-1 text-base font-bold leading-snug">
                          {slide.headline}
                        </p>
                      </div>
                      <span className="font-mono-label shrink-0 text-[9.5px] opacity-75">
                        {slide.polarity.toUpperCase()}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>

            <div className="mt-6 border-t border-[#E5E5E5] pt-4 text-xs leading-relaxed text-[#525252] dark:border-[#262626] dark:text-[#A3A3A3]">
              Want direct 1080×1350 MP4 video rendering prioritized next? Let us know in{' '}
              <button
                type="button"
                onClick={handleOpenFeedbackManual}
                className="font-medium text-[#0A0A0A] underline underline-offset-4 dark:text-[#D4FF00] cursor-pointer"
              >
                {t.studio.giveFeedback}
              </button>
              — meanwhile, you can export your full PDF deck or PNG cards right now.
            </div>
          </div>
        </section>
      )}

      {/* Full Story Deck Contact Sheet (shown beneath Slides / Deck view) */}
      {outputFormat === 'slides' && (
        <section className="mt-16 border-t border-[#E5E5E5] pt-10 dark:border-[#262626]" aria-labelledby="contact-sheet-heading">
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-4">
            <h2
              id="contact-sheet-heading"
              className="font-mono-label text-xs font-medium text-[#0A0A0A] dark:text-[#F7F7F5]"
            >
              {t.studio.contactSheetTitle} ({slides.length})
            </h2>
            <span className="font-mono-label text-[11px] text-[#525252] dark:text-[#A3A3A3]">
              {t.studio.contactSheetSub}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {slides.map((slide, idx) => (
              <SlideCard
                key={slide.id}
                slide={slide}
                scopeLabel={recap.profile.scope_label}
                size="thumb"
                selected={idx === safeIndex}
                onClick={() => {
                  goToSlide(idx);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            ))}
          </div>
        </section>
      )}

      {/* Subtle Studio Footer with Manual Feedback Entry */}
      <footer className="mt-16 flex flex-wrap items-center justify-between gap-4 border-t border-[#E5E5E5] pt-6 dark:border-[#262626]">
        <span className="font-mono-label text-[10.5px] text-[#525252] dark:text-[#A3A3A3]">
          {t.studio.footerBanner}
        </span>
        <button
          type="button"
          onClick={handleOpenFeedbackManual}
          className="font-mono-label inline-flex items-center gap-1.5 text-[10.5px] text-[#525252] underline-offset-4 transition-colors hover:text-[#0A0A0A] hover:underline dark:text-[#A3A3A3] dark:hover:text-[#D4FF00] cursor-pointer"
        >
          <MessageSquare className="h-3 w-3" aria-hidden="true" />
          <span>{t.studio.giveFeedback}</span>
        </button>
      </footer>

      {/* Unified Share Wrap Modal */}
      <ShareWrapModal
        open={shareOpen}
        archetypeTitle={recap.profile.archetype_title}
        scopeLabel={recap.profile.scope_label}
        slides={slides}
        caption={recap.standout_post}
        onUpdateCaption={onUpdateStandoutPost}
        onClose={() => setShareOpen(false)}
        onShared={triggerFeedbackAfterFirstExport}
      />

      {/* Optional Post-Wrap Feedback Modal */}
      <FeedbackModal
        open={feedbackOpen}
        scopeLabel={recap.profile.scope_label}
        onClose={handleCloseFeedback}
        onSubmitted={handleSubmittedFeedback}
      />
    </main>
  );
}
