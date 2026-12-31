import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  FileText,
  Film,
  Image as ImageIcon,
  LayoutGrid,
  MessageSquare,
  Presentation,
  Rows3,
  Upload,
  X,
} from 'lucide-react';
import type {
  ArtifactCategory,
  AudiencePresetId,
  InterviewContext,
  MediaMetadata,
  OutputFormat,
  RecapScope,
  UploadedSourceFile,
} from '../types/quietwrapped';
import {
  buildSynthesisPayload,
  parseAnyAIChatExport,
  parseDocOrNote,
  parseMediaArtifact,
  validateContextUrl,
} from '../lib/parsers';
import { readRasterFileAsDataUrl } from '../lib/slideMedia';
import { HeroPreviewDeck } from './HeroPreviewDeck';
import { MiniInterviewCard } from './MiniInterviewCard';
import {
  BuiltForStrip,
  ComparisonAndFaqSections,
  MarqueeTicker,
} from './LandingSections';

interface CategorySpec {
  id: ArtifactCategory;
  name: string;
  accept: string;
  formatsLabel: string;
  hint: string;
  Icon: typeof MessageSquare;
}

const SOURCE_CATEGORIES: CategorySpec[] = [
  {
    id: 'ai_chats',
    name: 'Chats & Threads',
    accept: '.json,.md,.txt,.html,.htm,application/json,text/markdown,text/plain,text/html',
    formatsLabel: 'JSON · TXT · MD',
    hint: 'Drop ChatGPT, Claude, Gemini, WhatsApp (.txt), or Slack exports.',
    Icon: MessageSquare,
  },
  {
    id: 'docs_notes',
    name: 'Docs & Notes',
    accept: '.md,.markdown,.txt,.pdf,.docx,.html,.htm,.csv',
    formatsLabel: 'MD · PDF · DOCX',
    hint: 'PRDs, sprint notes, thesis drafts, Notion or Obsidian exports.',
    Icon: FileText,
  },
  {
    id: 'design_media',
    name: 'Design & Media',
    accept: '.png,.jpg,.jpeg,.webp,.gif,.mp4,.mov,.webm,.fig,.md,.txt',
    formatsLabel: 'PNG · JPG · MP4',
    hint: 'Screenshots, Figma export notes, or screen recordings (local metadata).',
    Icon: ImageIcon,
  },
];

const OUTPUT_FORMATS: Array<{
  id: OutputFormat;
  label: string;
  detail: string;
  badge?: string;
  Icon: typeof Presentation;
}> = [
  {
    id: 'slides',
    label: 'SLIDES / DECK',
    detail: 'Interactive deck + PDF export',
    badge: 'DEFAULT',
    Icon: Presentation,
  },
  {
    id: 'social_cards',
    label: 'SOCIAL CARDS',
    detail: '4:5 high-res PNG prints',
    Icon: LayoutGrid,
  },
  {
    id: 'infographic',
    label: 'INFOGRAPHIC',
    detail: 'Vertical proof-of-work sheet',
    Icon: Rows3,
  },
  {
    id: 'video_storyboard',
    label: 'VIDEO STORYBOARD',
    detail: 'Animated sequence preview',
    badge: 'MP4 SOON',
    Icon: Film,
  },
];

const SCOPE_OPTIONS: Array<{ id: RecapScope; label: string }> = [
  { id: 'project', label: 'PROJECT WRAP' },
  { id: 'full_year', label: 'YEAR IN REVIEW' },
  { id: 'research', label: 'RESEARCH / SCHOOL' },
];

const MAX_ARTIFACTS = 6;
const MAX_FILE_SIZE_BYTES = 120 * 1024 * 1024;
const SAFE_RASTER_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

async function inspectMediaFile(file: File): Promise<MediaMetadata> {
  const lower = file.name.toLowerCase();
  const isRasterImage =
    SAFE_RASTER_TYPES.has(file.type) || /\.(png|jpe?g|webp|gif)$/i.test(lower);
  const isVideo =
    file.type.startsWith('video/') || /\.(mp4|mov|webm)$/i.test(lower);

  if (isRasterImage) {
    const previewUrl = URL.createObjectURL(file);
    let dataUrl: string | undefined;
    try {
      dataUrl = await readRasterFileAsDataUrl(file);
    } catch {
      dataUrl = undefined;
    }
    const dims = await new Promise<{ width?: number; height?: number }>((resolve) => {
      const img = new window.Image();
      img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = () => resolve({});
      img.src = dataUrl || previewUrl;
    });
    return {
      kind: 'image',
      mimeType: file.type || 'image/png',
      width: dims.width,
      height: dims.height,
      previewUrl,
      dataUrl,
    };
  }

  if (isVideo) {
    const tempUrl = URL.createObjectURL(file);
    const durationSec = await new Promise<number | undefined>((resolve) => {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.onloadedmetadata = () => {
        const d = Number.isFinite(video.duration) ? video.duration : undefined;
        URL.revokeObjectURL(tempUrl);
        resolve(d);
      };
      video.onerror = () => {
        URL.revokeObjectURL(tempUrl);
        resolve(undefined);
      };
      video.src = tempUrl;
    });
    return {
      kind: 'video',
      mimeType: file.type || 'video/mp4',
      durationSec,
    };
  }

  return {
    kind: 'design_file',
    mimeType: file.type || 'application/octet-stream',
  };
}

interface IntakeStageProps {
  uploadedFiles: UploadedSourceFile[];
  onAddArtifactFile: (file: UploadedSourceFile) => void;
  onRemoveArtifactFile: (id: string) => void;
  scope: RecapScope;
  onScopeChange: (scope: RecapScope) => void;
  outputFormat: OutputFormat;
  onOutputFormatChange: (fmt: OutputFormat) => void;
  projectQuery: string;
  onProjectQueryChange: (val: string) => void;
  contextUrl: string;
  onContextUrlChange: (val: string) => void;
  interviewContext: InterviewContext;
  onInterviewContextChange: (next: InterviewContext) => void;
  onGenerate: () => void;
  onTryDemo: () => void;
}

export function IntakeStage({
  uploadedFiles,
  onAddArtifactFile,
  onRemoveArtifactFile,
  scope,
  onScopeChange,
  outputFormat,
  onOutputFormatChange,
  projectQuery,
  onProjectQueryChange,
  contextUrl,
  onContextUrlChange,
  interviewContext,
  onInterviewContextChange,
  onGenerate,
  onTryDemo,
}: IntakeStageProps) {
  const [parseError, setParseError] = useState<string | null>(null);
  const [parsingCategory, setParsingCategory] = useState<ArtifactCategory | null>(null);
  const [dragOverCategory, setDragOverCategory] = useState<ArtifactCategory | null>(null);
  const [recentDroppedCategory, setRecentDroppedCategory] = useState<ArtifactCategory | null>(null);
  const [activeAudience, setActiveAudience] = useState<AudiencePresetId | null>(null);
  const [touchedProject, setTouchedProject] = useState(false);

  const fileInputRefs = useRef<Record<ArtifactCategory, HTMLInputElement | null>>({
    ai_chats: null,
    docs_notes: null,
    design_media: null,
  });

  const artifactCount = uploadedFiles.length;
  const contextCheck = validateContextUrl(contextUrl);
  const projectMissing = scope === 'project' && projectQuery.trim().length === 0;

  const liveSummary =
    uploadedFiles.length > 0
      ? buildSynthesisPayload(uploadedFiles, {
          scope,
          outputFormat,
          projectQuery,
          contextUrl,
          interviewContext,
        }).metrics
      : null;

  const canGenerate =
    artifactCount >= 1 &&
    artifactCount <= MAX_ARTIFACTS &&
    !parsingCategory &&
    contextCheck.valid &&
    !projectMissing;

  function scrollToIntake() {
    const el = document.getElementById('intake');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function handleSelectAudience(preset: AudiencePresetId) {
    setActiveAudience(preset);
    if (preset === 'pm') {
      onScopeChange('project');
      onOutputFormatChange('slides');
      if (!projectQuery.trim()) onProjectQueryChange('Q3 Product Launch MVP');
    } else if (preset === 'designer') {
      onScopeChange('project');
      onOutputFormatChange('social_cards');
      if (!projectQuery.trim()) onProjectQueryChange('Design System & Figma Handoff');
    } else if (preset === 'researcher') {
      onScopeChange('research');
      onOutputFormatChange('infographic');
      if (!projectQuery.trim()) onProjectQueryChange('Thesis & Dissertation Research');
    } else if (preset === 'builder') {
      onScopeChange('full_year');
      onOutputFormatChange('slides');
    }
    scrollToIntake();
  }

  async function handleFilesForCategory(category: ArtifactCategory, fileList: FileList | File[]) {
    setParseError(null);
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const remainingSlots = MAX_ARTIFACTS - uploadedFiles.length;
    if (remainingSlots <= 0) {
      setParseError(`You can combine up to ${MAX_ARTIFACTS} artifacts per wrap. Remove an item first.`);
      return;
    }

    const toProcess = files.slice(0, remainingSlots);
    setParsingCategory(category);

    try {
      for (const file of toProcess) {
        if (file.size > MAX_FILE_SIZE_BYTES) {
          setParseError(`"${file.name}" exceeds the 120 MB browser memory limit.`);
          continue;
        }

        const artifactId = `${category}-${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

        if (category === 'ai_chats') {
          const rawText = await file.text();
          const { source, threads } = parseAnyAIChatExport(rawText, file.name);
          const meaningful = threads.filter((t) => t.samplePrompts.length > 0);
          if (threads.length === 0 || meaningful.length === 0) {
            setParseError(
              `No substantive conversation threads were found in "${file.name}". Check that you uploaded a ChatGPT, Claude, Gemini, WhatsApp (.txt), or Slack export.`,
            );
            continue;
          }
          onAddArtifactFile({
            id: artifactId,
            source,
            category: 'ai_chats',
            fileName: file.name,
            fileSizeBytes: file.size,
            rawThreadCount: threads.length,
            meaningfulThreadCount: meaningful.length,
            threads,
          });
        } else if (category === 'docs_notes') {
          const lower = file.name.toLowerCase();
          const readableText = /\.(md|markdown|txt|csv|html|htm)$/i.test(lower)
            ? await file.text()
            : undefined;
          const threads = parseDocOrNote(file.name, {
            rawText: readableText,
            fileSizeBytes: file.size,
            lastModified: file.lastModified,
          });
          onAddArtifactFile({
            id: artifactId,
            source: 'docs',
            category: 'docs_notes',
            fileName: file.name,
            fileSizeBytes: file.size,
            rawThreadCount: threads.length,
            meaningfulThreadCount: threads.length,
            threads,
          });
        } else {
          const mediaMeta = await inspectMediaFile(file);
          const lower = file.name.toLowerCase();
          const optionalNotes = /\.(md|txt)$/i.test(lower) ? await file.text() : undefined;
          const threads = parseMediaArtifact(file.name, {
            fileSizeBytes: file.size,
            lastModified: file.lastModified,
            mediaMeta,
            rawText: optionalNotes,
          });
          onAddArtifactFile({
            id: artifactId,
            source: 'media',
            category: 'design_media',
            fileName: file.name,
            fileSizeBytes: file.size,
            rawThreadCount: threads.length,
            meaningfulThreadCount: threads.length,
            threads,
            mediaMeta,
          });
        }
      }

      setRecentDroppedCategory(category);
      window.setTimeout(() => {
        setRecentDroppedCategory((curr) => (curr === category ? null : curr));
      }, 1500);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to read this file.';
      setParseError(msg);
    } finally {
      setParsingCategory(null);
      const inputEl = fileInputRefs.current[category];
      if (inputEl) inputEl.value = '';
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (scope === 'project' && !projectQuery.trim()) {
      setTouchedProject(true);
      return;
    }
    if (!canGenerate) return;
    onGenerate();
  }

  return (
    <main className="w-full overflow-x-clip">
      {/* 1. Split Hero Section (Above the Fold) with Architectural Dot Grid */}
      <section className="bg-archive-dots w-full">
        <div className="mx-auto w-full max-w-[1200px] px-5 pt-10 pb-10 sm:px-6 lg:px-10 lg:pt-16 lg:pb-14">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
            {/* Left Column */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-7"
            >
              <p className="font-mono-label mb-5 inline-block border border-[#0A0A0A] bg-[#D4FF00] px-2.5 py-1 text-[10.5px] font-medium text-[#0A0A0A]">
                ANY JOURNEY // ANY FORMAT
              </p>

              <h1 className="headline-tight text-5xl font-bold text-[#0A0A0A] sm:text-6xl lg:text-[74px]">
                You did the work. Now wrap the story.
              </h1>

              <p className="mt-6 max-w-[52ch] text-base leading-relaxed text-[#525252] [text-wrap:pretty] sm:text-lg">
                Turn your scattered projects, docs, notes, and AI chats into a sharp, shareable
                wrap—built for the people who build in silence.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={scrollToIntake}
                  className="btn-tactile inline-flex items-center gap-2.5 border border-[#0A0A0A] bg-[#D4FF00] px-6 py-4 font-mono-label text-xs font-medium text-[#0A0A0A] hover:bg-[#C6F000] whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A]"
                >
                  <span>START YOUR WRAP</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={onTryDemo}
                  className="btn-tactile inline-flex items-center gap-2 border border-[#0A0A0A] bg-[#FFFFFF] px-6 py-4 font-mono-label text-xs font-medium text-[#0A0A0A] hover:bg-[#F7F7F5] whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A]"
                >
                  <span>TRY DEMO</span>
                </button>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-label text-[10.5px] text-[#525252]">
                <span>LOCAL BROWSER PARSE</span>
                <span aria-hidden="true">·</span>
                <span>RAW FILES NEVER STORED</span>
                <span aria-hidden="true">·</span>
                <span>DECKS, SOCIAL CARDS & INFOGRAPHICS</span>
              </div>
            </motion.div>

            {/* Right Column: Tilted Cycling Preview Deck */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-5"
            >
              <HeroPreviewDeck />
            </motion.div>
          </div>
        </div>
      </section>

      {/* 2. Angled Scrolling Marquee Ticker */}
      <MarqueeTicker />

      {/* 3. Built For Audience Strip (Clickable Role Presets) */}
      <BuiltForStrip
        activePreset={activeAudience}
        onSelectAudience={handleSelectAudience}
      />

      {/* 4. Interactive Intake Workbench (Anchored #intake) with Architectural Dot Grid */}
      <motion.section
        id="intake"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.12 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        aria-labelledby="workbench-heading"
        className="bg-archive-dots w-full scroll-mt-20 py-10 sm:py-14"
      >
        <div className="mx-auto w-full max-w-[1200px] px-5 sm:px-6 lg:px-10">
          <div className="border border-[#0A0A0A] bg-[#FFFFFF] p-6 shadow-[6px_6px_0px_#0A0A0A] sm:p-10">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E5E5] pb-6">
              <div>
                <p className="font-mono-label text-[11px] font-medium text-[#525252]">
                  WRAPPA JOURNEY WORKBENCH
                </p>
                <h2
                  id="workbench-heading"
                  className="headline-tight mt-2 text-3xl font-bold text-[#0A0A0A] sm:text-4xl"
                >
                  Drop any mix of your work.
                </h2>
              </div>

              <div className="flex items-center gap-2 font-mono-label text-[11px]">
                <span
                  className={`border px-2.5 py-1 font-medium ${
                    artifactCount > 0
                      ? 'border-[#0A0A0A] bg-[#D4FF00] text-[#0A0A0A]'
                      : 'border-[#E5E5E5] bg-[#F7F7F5] text-[#525252]'
                  }`}
                >
                  {artifactCount} / {MAX_ARTIFACTS} ARTIFACTS READY
                </span>
              </div>
            </div>

            <form
              onSubmit={handleSubmit}
              noValidate
              className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12"
            >
              {/* Left Column: 3 Multi-Artifact Categories + Uploaded Ledger */}
              <div className="lg:col-span-7" aria-labelledby="sources-heading">
                <div className="mb-5 flex items-baseline justify-between gap-4 border-b border-[#E5E5E5] pb-3">
                  <h3
                    id="sources-heading"
                    className="font-mono-label text-xs font-medium text-[#0A0A0A]"
                  >
                    01. UPLOAD JOURNEY ARTIFACTS
                  </h3>
                  <span className="font-mono-label text-[11px] text-[#525252]">
                    MIX ANY COMBINATION (UP TO {MAX_ARTIFACTS})
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {SOURCE_CATEGORIES.map((spec) => {
                    const countForCat = uploadedFiles.filter((f) => f.category === spec.id).length;
                    const isFull = artifactCount >= MAX_ARTIFACTS;
                    const isParsing = parsingCategory === spec.id;
                    const isDragOver = dragOverCategory === spec.id && !isFull;
                    const isFreshDrop = recentDroppedCategory === spec.id;
                    const Icon = spec.Icon;

                    return (
                      <div
                        key={spec.id}
                        onDragOver={(e) => {
                          if (isFull) return;
                          e.preventDefault();
                          setDragOverCategory(spec.id);
                        }}
                        onDragLeave={() => setDragOverCategory(null)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDragOverCategory(null);
                          if (isFull) return;
                          if (e.dataTransfer.files?.length) {
                            void handleFilesForCategory(spec.id, e.dataTransfer.files);
                          }
                        }}
                        className={`flex flex-col justify-between border transition-all duration-150 ${
                          isFreshDrop ? 'animate-drop-pulse' : ''
                        } ${
                          countForCat > 0
                            ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FFFFFF] shadow-[4px_4px_0px_#D4FF00]'
                            : isDragOver
                              ? '-translate-y-0.5 border-[#0A0A0A] bg-[#D4FF00]/30 text-[#0A0A0A] shadow-[4px_4px_0px_#0A0A0A]'
                              : isFull
                                ? 'border-[#E5E5E5] bg-[#F7F7F5] text-[#737373]'
                                : 'border-[#E5E5E5] bg-[#F7F7F5] text-[#0A0A0A] hover:-translate-y-0.5 hover:border-[#0A0A0A] hover:bg-[#FFFFFF] hover:shadow-[4px_4px_0px_#0A0A0A]'
                        }`}
                      >
                        <div className="p-5">
                          <div className="flex items-center justify-between gap-2">
                            {countForCat > 0 ? (
                              <span className="inline-flex items-center gap-1 bg-[#D4FF00] px-1.5 py-0.5 font-mono-label text-[9.5px] font-medium text-[#0A0A0A] whitespace-nowrap">
                                <Check className="h-2.5 w-2.5" aria-hidden="true" />
                                <span>{countForCat} ADDED</span>
                              </span>
                            ) : (
                              <span className="font-mono-label text-[9.5px] text-[#525252] truncate">
                                {spec.formatsLabel}
                              </span>
                            )}
                            <Icon
                              className={`h-4 w-4 shrink-0 ${
                                countForCat > 0 ? 'text-[#D4FF00]' : 'text-[#525252]'
                              }`}
                              aria-hidden="true"
                            />
                          </div>

                          <h4 className="font-display mt-3 text-xl font-bold tracking-[-0.03em]">
                            {spec.name}
                          </h4>

                          <p
                            className={`mt-2 text-xs leading-relaxed ${
                              countForCat > 0 ? 'text-[#A3A3A3]' : 'text-[#525252]'
                            }`}
                          >
                            {spec.hint}
                          </p>
                        </div>

                        <div
                          className={`border-t px-5 py-3 ${
                            countForCat > 0 ? 'border-[#262626]' : 'border-[#E5E5E5]'
                          }`}
                        >
                          <input
                            ref={(el) => {
                              fileInputRefs.current[spec.id] = el;
                            }}
                            id={`upload-${spec.id}`}
                            type="file"
                            multiple
                            accept={spec.accept}
                            disabled={isFull || isParsing}
                            tabIndex={-1}
                            aria-hidden="true"
                            onChange={(e) => {
                              if (e.target.files?.length) {
                                void handleFilesForCategory(spec.id, e.target.files);
                              }
                            }}
                            className="sr-only"
                          />
                          <button
                            type="button"
                            disabled={isFull || isParsing}
                            aria-label={`Upload ${spec.name} files`}
                            onClick={() => fileInputRefs.current[spec.id]?.click()}
                            className={`flex w-full items-center justify-between text-left font-mono-label text-[11px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
                              countForCat > 0
                                ? 'text-[#D4FF00] hover:text-[#FFFFFF] cursor-pointer focus-visible:outline-[#D4FF00]'
                                : isFull
                                  ? 'text-[#737373] cursor-not-allowed'
                                  : 'text-[#0A0A0A] hover:underline cursor-pointer focus-visible:outline-[#0A0A0A]'
                            }`}
                          >
                            <span className="whitespace-nowrap">
                              {isParsing
                                ? 'PARSING...'
                                : isFull
                                  ? `MAX ${MAX_ARTIFACTS} REACHED`
                                  : countForCat > 0
                                    ? 'ADD MORE FILES'
                                    : 'DROP OR UPLOAD'}
                            </span>
                            {!isFull && (
                              <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {parseError && (
                  <div
                    role="alert"
                    className="mt-4 border border-[#0A0A0A] bg-[#D4FF00] px-4 py-3 text-sm text-[#0A0A0A]"
                  >
                    <span className="font-mono-label mr-2 text-[11px] font-medium">
                      UPLOAD NOTE:
                    </span>
                    <span>{parseError}</span>
                  </div>
                )}

                {/* Uploaded Artifacts Ledger */}
                <div className="mt-6">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-mono-label text-[11px] text-[#525252]">
                      PARSED IN BROWSER MEMORY
                    </span>
                    {liveSummary && (
                      <span className="font-mono-label text-[11px] text-[#0A0A0A]">
                        EST. ~{liveSummary.estimated_tokens.toLocaleString()} TOKENS
                      </span>
                    )}
                  </div>

                  {uploadedFiles.length === 0 ? (
                    <div className="border border-dashed border-[#A3A3A3] bg-[#F7F7F5] px-5 py-7 text-sm text-[#525252]">
                      No artifacts loaded yet. Drop docs, notes, screenshots, Figma notes, or AI
                      chats above — or click{' '}
                      <span className="font-medium text-[#0A0A0A]">Try Demo</span> to explore the
                      WRAPPA Studio immediately.
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#E5E5E5] border border-[#0A0A0A] bg-[#FFFFFF]">
                      {uploadedFiles.map((item) => {
                        const itemId = item.id ?? `${item.source}-${item.fileName}`;
                        const metaDetail = item.mediaMeta
                          ? item.mediaMeta.kind === 'image' && item.mediaMeta.width
                            ? `IMAGE · ${item.mediaMeta.width}×${item.mediaMeta.height}PX`
                            : item.mediaMeta.kind === 'video'
                              ? `VIDEO CLIP${item.mediaMeta.durationSec ? ` · ${Math.round(item.mediaMeta.durationSec)}S` : ''}`
                              : 'DESIGN ARTIFACT METADATA'
                          : `${item.rawThreadCount} ${item.source === 'docs' ? 'SECTIONS' : 'THREADS'} PARSED · ${item.meaningfulThreadCount} SUBSTANTIVE`;

                        return (
                          <li
                            key={itemId}
                            className="flex items-center justify-between gap-4 px-5 py-4"
                          >
                            <div className="flex min-w-0 flex-1 items-center gap-3.5">
                              {item.mediaMeta?.previewUrl && (
                                <img
                                  src={item.mediaMeta.previewUrl}
                                  alt={`Preview of ${item.fileName}`}
                                  className="h-11 w-11 shrink-0 border border-[#0A0A0A] object-cover"
                                />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                                  <span className="border border-[#0A0A0A] bg-[#D4FF00] px-1.5 py-0.5 font-mono-label text-[10px] font-medium text-[#0A0A0A]">
                                    {item.source === 'docs'
                                      ? 'DOCS & NOTES'
                                      : item.source === 'media'
                                        ? 'DESIGN & MEDIA'
                                        : item.source.toUpperCase()}
                                  </span>
                                  <span className="truncate text-sm font-medium text-[#0A0A0A]">
                                    {item.fileName}
                                  </span>
                                </div>
                                <p className="font-mono-label mt-1.5 text-[11px] text-[#525252]">
                                  {metaDetail}
                                </p>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                setParseError(null);
                                onRemoveArtifactFile(itemId);
                              }}
                              aria-label={`Remove uploaded file ${item.fileName}`}
                              className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#E5E5E5] text-[#0A0A0A] transition-colors hover:border-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-[#FFFFFF] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A]"
                            >
                              <X className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {/* Guided Optional 3-Question Mini-Interview (Unlocks once files are added) */}
                {uploadedFiles.length > 0 && (
                  <MiniInterviewCard
                    value={interviewContext}
                    onChange={onInterviewContextChange}
                  />
                )}
              </div>

              {/* Right Column: Scope, Preferred Output Format, Context Link & Actions */}
              <div className="flex flex-col justify-between lg:col-span-5" aria-labelledby="context-heading">
                <div className="space-y-6">
                  <div className="border-b border-[#E5E5E5] pb-3">
                    <h3
                      id="context-heading"
                      className="font-mono-label text-xs font-medium text-[#0A0A0A]"
                    >
                      02. WRAP SCOPE, FORMAT & CONTEXT
                    </h3>
                  </div>

                  {/* Wrap Scope 3-Way Toggle */}
                  <div>
                    <span className="font-mono-label mb-2.5 block text-[11px] text-[#525252]">
                      WRAP SCOPE
                    </span>
                    <div
                      role="group"
                      aria-label="Wrap scope"
                      className="grid grid-cols-3 border border-[#0A0A0A] bg-[#FFFFFF]"
                    >
                      {SCOPE_OPTIONS.map((opt, idx) => {
                        const active = scope === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => onScopeChange(opt.id)}
                            className={`px-2 py-3 font-mono-label text-[10px] font-medium leading-tight transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0A0A0A] ${
                              idx > 0 ? 'border-l border-[#0A0A0A]' : ''
                            } ${
                              active
                                ? 'bg-[#0A0A0A] text-[#D4FF00]'
                                : 'bg-[#FFFFFF] text-[#0A0A0A] hover:bg-[#F7F7F5]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Project / Research Focus Input */}
                  {(scope === 'project' || scope === 'research') && (
                    <div>
                      <label
                        htmlFor="project-query"
                        className="font-mono-label mb-2 block text-[11px] text-[#0A0A0A]"
                      >
                        {scope === 'research'
                          ? 'RESEARCH / THESIS FOCUS (OPTIONAL)'
                          : 'PROJECT NAME OR FOCUS KEYWORDS'}
                      </label>
                      <input
                        id="project-query"
                        type="text"
                        value={projectQuery}
                        onChange={(e) => {
                          onProjectQueryChange(e.target.value);
                          if (!touchedProject) setTouchedProject(true);
                        }}
                        onBlur={() => setTouchedProject(true)}
                        placeholder={
                          scope === 'research'
                            ? 'e.g. Climate NLP Thesis, Chapter 3 Methods'
                            : 'e.g. Payments v2 Launch, Figma System, MVP'
                        }
                        className="w-full border border-[#0A0A0A] bg-[#FFFFFF] px-4 py-3 text-sm text-[#0A0A0A] placeholder:text-[#737373] focus:outline-2 focus:outline-offset-2 focus:outline-[#0A0A0A]"
                      />
                      {touchedProject && projectMissing ? (
                        <p className="mt-1.5 text-xs font-medium text-[#0A0A0A]">
                          Enter a project name or focus keywords for your Project Wrap.
                        </p>
                      ) : liveSummary && projectQuery.trim() ? (
                        <p className="font-mono-label mt-1.5 text-[11px] text-[#0A0A0A]">
                          {liveSummary.matched_threads} MATCHING ARTIFACTS RANKED FIRST
                        </p>
                      ) : (
                        <p className="mt-1.5 text-xs text-[#525252]">
                          Keywords help prioritize matching docs, notes, and threads before
                          synthesis.
                        </p>
                      )}
                    </div>
                  )}

                  {/* Preferred Output Format Selector */}
                  <div>
                    <span className="font-mono-label mb-2.5 block text-[11px] text-[#525252]">
                      PREFERRED OUTPUT FORMAT
                    </span>
                    <div
                      role="radiogroup"
                      aria-label="Preferred output format"
                      className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
                    >
                      {OUTPUT_FORMATS.map(({ id, label, detail, badge, Icon }) => {
                        const active = outputFormat === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            role="radio"
                            aria-label={label}
                            aria-checked={active}
                            onClick={() => onOutputFormatChange(id)}
                            className={`flex flex-col justify-between border p-3.5 text-left transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] ${
                              active
                                ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FFFFFF] shadow-[3px_3px_0px_#D4FF00]'
                                : 'border-[#E5E5E5] bg-[#F7F7F5] text-[#0A0A0A] hover:border-[#0A0A0A] hover:bg-[#FFFFFF]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <Icon
                                className={`h-3.5 w-3.5 shrink-0 ${
                                  active ? 'text-[#D4FF00]' : 'text-[#0A0A0A]'
                                }`}
                                aria-hidden="true"
                              />
                              {badge && (
                                <span
                                  className={`px-1.5 py-0.5 font-mono-label text-[8.5px] font-medium whitespace-nowrap ${
                                    active
                                      ? 'bg-[#D4FF00] text-[#0A0A0A]'
                                      : 'border border-[#0A0A0A]/30 bg-[#FFFFFF] text-[#0A0A0A]'
                                  }`}
                                >
                                  {badge}
                                </span>
                              )}
                            </div>
                            <p className="font-mono-label mt-2.5 text-[10.5px] font-medium">
                              {label}
                            </p>
                            <p
                              className={`mt-1 text-[11px] leading-snug ${
                                active ? 'text-[#A3A3A3]' : 'text-[#525252]'
                              }`}
                            >
                              {detail}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Optional Context Link */}
                  <div>
                    <label
                      htmlFor="context-url"
                      className="font-mono-label mb-2 block text-[11px] text-[#525252]"
                    >
                      OPTIONAL CONTEXT LINK (LINKEDIN, FIGMA, GITHUB, OR PORTFOLIO)
                    </label>
                    <input
                      id="context-url"
                      type="url"
                      value={contextUrl}
                      onChange={(e) => onContextUrlChange(e.target.value)}
                      placeholder="https://figma.com/file/... or github.com/you"
                      className={`w-full border bg-[#FFFFFF] px-4 py-3 text-sm text-[#0A0A0A] placeholder:text-[#737373] focus:border-[#0A0A0A] focus:outline-2 focus:outline-offset-2 focus:outline-[#0A0A0A] ${
                        !contextCheck.valid
                          ? 'border-[#0A0A0A]'
                          : 'border-[#E5E5E5] hover:border-[#0A0A0A]'
                      }`}
                    />
                    {!contextCheck.valid ? (
                      <p className="mt-1.5 text-xs font-medium text-[#0A0A0A]">
                        {contextCheck.error}
                      </p>
                    ) : (
                      <p className="mt-1.5 text-xs text-[#525252]">
                        Metadata context only — never scraped or fetched.
                      </p>
                    )}
                  </div>

                  {/* Privacy Note */}
                  <div className="border-t border-b border-[#E5E5E5] py-4">
                    <p className="font-mono text-[11px] leading-relaxed tracking-[0.02em] text-[#525252]">
                      All files are parsed locally in your browser. Raw artifacts are never stored;
                      only compact summaries are sent for synthesis.
                    </p>
                  </div>
                </div>

                {/* Primary & Secondary Actions */}
                <div className="mt-8 flex flex-col gap-3">
                  <button
                    type="submit"
                    disabled={!canGenerate}
                    className="btn-tactile flex w-full items-center justify-center gap-2.5 border border-[#0A0A0A] bg-[#D4FF00] px-6 py-4 font-mono-label text-xs font-medium text-[#0A0A0A] hover:bg-[#C6F000] disabled:cursor-not-allowed disabled:border-[#E5E5E5] disabled:bg-[#E5E5E5] disabled:text-[#737373] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A]"
                  >
                    <span>GENERATE WRAP</span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={onTryDemo}
                    className="btn-tactile flex w-full items-center justify-center border border-[#0A0A0A] bg-[#FFFFFF] px-6 py-3.5 font-mono-label text-xs font-medium text-[#0A0A0A] hover:bg-[#F7F7F5] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A]"
                  >
                    TRY DEMO
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </motion.section>

      {/* 5–7. Comparison Split, FAQ Accordion, Electric Acid Lime Closing Band & Footer */}
      <ComparisonAndFaqSections onStartWrappa={scrollToIntake} onTryDemo={onTryDemo} />
    </main>
  );
}
