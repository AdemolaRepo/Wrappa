import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  FileText,
  Loader2,
  MessageCircle,
  Palette,
  Share2,
  X,
} from 'lucide-react';
import type { QuietWrappedSlide } from '../types/quietwrapped';
import { downloadCarouselPdf, renderSlidesToPngFiles } from '../lib/slideExporter';
import {
  buildCanvaExportPayload,
  buildLinkedInComposerUrl,
  buildWhatsAppShareUrl,
  CANVA_CREATE_URL,
  formatCaptionWithSite,
  supportsNativeShare,
} from '../lib/shareWrap';

interface ShareWrapModalProps {
  open: boolean;
  archetypeTitle: string;
  scopeLabel: string;
  slides: QuietWrappedSlide[];
  caption: string;
  onUpdateCaption: (next: string) => void;
  onClose: () => void;
  onShared?: () => void;
}

export function ShareWrapModal({
  open,
  archetypeTitle,
  scopeLabel,
  slides,
  caption,
  onUpdateCaption,
  onClose,
  onShared,
}: ShareWrapModalProps) {
  const [nativeSharing, setNativeSharing] = useState(false);
  const [linkedInBusy, setLinkedInBusy] = useState(false);
  const [canvaBusy, setCanvaBusy] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [readyLinkedInUrl, setReadyLinkedInUrl] = useState<string | null>(null);
  const [readyCanvaUrl, setReadyCanvaUrl] = useState<string | null>(null);

  const shareCaps = useMemo(() => supportsNativeShare(), []);
  const whatsAppHref = useMemo(() => buildWhatsAppShareUrl(caption), [caption]);
  const linkedInFallbackHref = useMemo(() => buildLinkedInComposerUrl(caption), [caption]);

  useEffect(() => {
    if (!open) return;
    setStatusMessage(null);
    setReadyLinkedInUrl(null);
    setReadyCanvaUrl(null);
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function copyCaptionQuietly(text: string): Promise<void> {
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
  }

  async function handleCopyCaption() {
    await copyCaptionQuietly(caption);
    setCopiedCaption(true);
    window.setTimeout(() => setCopiedCaption(false), 1800);
  }

  async function handleNativeShare() {
    if (nativeSharing) return;
    if (!shareCaps.supported || typeof navigator.share !== 'function') {
      await copyCaptionQuietly(formatCaptionWithSite(caption));
      setStatusMessage(
        'Direct OS share sheet is available on mobile and supported desktop browsers. Caption copied — use LinkedIn, WhatsApp, or Canva below.',
      );
      return;
    }

    setNativeSharing(true);
    setStatusMessage('Preparing crisp 1080×1350 slide images for native share...');

    try {
      const files = await renderSlidesToPngFiles(slides, scopeLabel);
      const shareText = formatCaptionWithSite(caption);

      if (typeof navigator.canShare === 'function' && navigator.canShare({ files })) {
        await navigator.share({
          title: `${archetypeTitle} — WRAPPA`,
          text: shareText,
          files,
        });
      } else {
        await navigator.share({
          title: `${archetypeTitle} — WRAPPA`,
          text: shareText,
          url: 'https://wrappa.site',
        });
      }

      setStatusMessage('Shared directly via your device share sheet.');
      onShared?.();
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        setStatusMessage(null);
      } else {
        setStatusMessage(
          'Your browser blocked direct file sharing. Use LinkedIn Carousel or WhatsApp below instead.',
        );
      }
    } finally {
      setNativeSharing(false);
    }
  }

  async function handleLinkedInCarousel() {
    if (linkedInBusy) return;
    setLinkedInBusy(true);
    setStatusMessage('Building multi-page PDF carousel & preparing LinkedIn post...');

    try {
      const [hookResponse] = await Promise.all([
        fetch('/api/share/linkedin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            caption,
            scopeLabel,
            slideCount: slides.length,
          }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        downloadCarouselPdf(slides, scopeLabel),
        copyCaptionQuietly(caption),
      ]);

      const composerUrl =
        typeof hookResponse?.composerUrl === 'string' &&
        hookResponse.composerUrl.startsWith('https://www.linkedin.com/')
          ? hookResponse.composerUrl
          : linkedInFallbackHref;

      setReadyLinkedInUrl(composerUrl);
      setStatusMessage(
        'PDF carousel (wrappa-story-deck.pdf) downloaded & caption copied. Click below to open LinkedIn Composer and attach your PDF.',
      );
      onShared?.();
    } catch {
      setReadyLinkedInUrl(linkedInFallbackHref);
      setStatusMessage('Caption copied. Click below to open LinkedIn Composer.');
    } finally {
      setLinkedInBusy(false);
    }
  }

  async function handleCanvaExport() {
    if (canvaBusy) return;
    setCanvaBusy(true);
    setStatusMessage('Connecting to Canva handoff hook (/api/canva/export)...');

    try {
      const payload = buildCanvaExportPayload({
        scopeLabel,
        archetypeTitle,
        slides,
      });

      const response = await fetch('/api/canva/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = response.ok ? await response.json() : null;
      const canvaUrl =
        typeof json?.canvaUrl === 'string' && json.canvaUrl.startsWith('https://www.canva.com/')
          ? json.canvaUrl
          : CANVA_CREATE_URL;

      setReadyCanvaUrl(canvaUrl);
      setStatusMessage(
        typeof json?.message === 'string'
          ? json.message
          : 'Canva handoff ready — open Canva Studio to add custom animations, sound, or video edits.',
      );
    } catch {
      setReadyCanvaUrl(CANVA_CREATE_URL);
      setStatusMessage(
        'Canva studio link ready. Open Canva below to customize animations, sound, or video layers.',
      );
    } finally {
      setCanvaBusy(false);
    }
  }

  const wordCount = caption.trim() ? caption.trim().split(/\s+/).length : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0A0A]/75 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-wrap-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative flex max-h-[92vh] w-full max-w-[600px] flex-col overflow-hidden border border-[#0A0A0A] bg-[#FFFFFF] shadow-[8px_8px_0px_#0A0A0A] dark:border-[#262626] dark:bg-[#141414] dark:shadow-[8px_8px_0px_#D4FF00]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E5E5E5] px-6 py-5 dark:border-[#262626]">
          <div>
            <span className="inline-block border border-[#0A0A0A] bg-[#D4FF00] px-2 py-0.5 font-mono-label text-[10px] font-medium text-[#0A0A0A] dark:border-[#D4FF00]">
              SHARE WRAP // {slides.length} SLIDES READY
            </span>
            <h2
              id="share-wrap-modal-title"
              className="headline-tight mt-2.5 text-2xl font-bold text-[#0A0A0A] dark:text-[#F7F7F5] sm:text-3xl"
            >
              Publish your proof of work.
            </h2>
            <p className="mt-1 text-xs text-[#525252] dark:text-[#A3A3A3]">
              Tweak your caption below, then share slides natively or jump straight to LinkedIn, WhatsApp, or Canva.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share modal"
            className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#E5E5E5] text-[#0A0A0A] transition-colors hover:border-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-[#FFFFFF] dark:border-[#262626] dark:text-[#A3A3A3] dark:hover:border-[#D4FF00] dark:hover:bg-[#D4FF00] dark:hover:text-[#0A0A0A] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto px-6 py-5 space-y-5">
          {/* Editable Proof-of-Work Caption */}
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="share-modal-caption"
                className="font-mono-label text-[10.5px] font-medium text-[#0A0A0A] dark:text-[#F7F7F5]"
              >
                PROOF-OF-WORK CAPTION
              </label>
              <div className="flex items-center gap-3">
                <span className="font-mono-label text-[10px] text-[#525252] dark:text-[#A3A3A3]">
                  {wordCount} WORDS · {caption.length} CHARS
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyCaption()}
                  className="inline-flex items-center gap-1 font-mono-label text-[10px] font-medium text-[#0A0A0A] underline-offset-4 hover:underline dark:text-[#D4FF00] cursor-pointer"
                >
                  {copiedCaption ? (
                    <>
                      <Check className="h-3 w-3" aria-hidden="true" />
                      <span>COPIED</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      <span>COPY</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <textarea
              id="share-modal-caption"
              rows={6}
              value={caption}
              onChange={(e) => onUpdateCaption(e.target.value)}
              className="w-full resize-y border border-[#0A0A0A] bg-[#F7F7F5] p-4 text-sm leading-relaxed text-[#0A0A0A] focus:bg-[#FFFFFF] focus:outline-2 focus:outline-offset-2 focus:outline-[#0A0A0A] dark:border-[#262626] dark:bg-[#0A0A0A] dark:text-[#F7F7F5] dark:focus:border-[#D4FF00] dark:focus:outline-[#D4FF00]"
            />
          </div>

          {/* Primary Native Share Action (Web Share API with slide PNG files + caption) */}
          <div className="border border-[#0A0A0A] bg-[#0A0A0A] p-4 text-[#FFFFFF] dark:border-[#D4FF00]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-mono-label text-[10px] text-[#D4FF00]">
                  ZERO-DOWNLOAD SHARE SHEET
                </p>
                <p className="mt-1 text-xs text-[#D4D4D4]">
                  {shareCaps.supportsFiles
                    ? 'Send all slide images + caption straight to WhatsApp, Instagram, or LinkedIn.'
                    : 'Shares slides + caption directly on mobile & supported browsers (copies caption on desktop).'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                disabled={nativeSharing}
                className="btn-tactile inline-flex items-center gap-2 border border-[#D4FF00] bg-[#D4FF00] px-4 py-2.5 font-mono-label text-[11px] font-medium text-[#0A0A0A] hover:bg-[#C6F000] disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {nativeSharing ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    <span>PREPARING SLIDES...</span>
                  </>
                ) : (
                  <>
                    <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>NATIVE SHARE</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Quick Platform Actions Grid */}
          <div>
            <p className="font-mono-label mb-2.5 text-[10.5px] text-[#525252] dark:text-[#A3A3A3]">
              DIRECT PLATFORM LAUNCHERS
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {/* LinkedIn Carousel */}
              <button
                type="button"
                onClick={() => void handleLinkedInCarousel()}
                disabled={linkedInBusy}
                className="btn-tactile flex flex-col justify-between gap-3 border border-[#0A0A0A] bg-[#FFFFFF] p-4 text-left transition-colors hover:bg-[#D4FF00] disabled:opacity-60 dark:border-[#262626] dark:bg-[#0A0A0A] dark:text-[#F7F7F5] dark:hover:border-[#D4FF00] dark:hover:bg-[#1C1C1C] cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <FileText className="h-4 w-4 text-[#0A0A0A] dark:text-[#D4FF00]" aria-hidden="true" />
                  <span className="font-mono-label text-[9px] text-[#525252] dark:text-[#A3A3A3]">
                    PDF CAROUSEL
                  </span>
                </div>
                <div>
                  <p className="font-mono-label text-[11px] font-medium text-[#0A0A0A] dark:text-[#F7F7F5]">
                    {linkedInBusy ? 'PREPARING...' : 'LINKEDIN'}
                  </p>
                  <p className="mt-1 text-[11px] leading-snug text-[#525252] dark:text-[#A3A3A3]">
                    Builds PDF deck + launches LinkedIn composer
                  </p>
                </div>
              </button>

              {/* WhatsApp Direct Link */}
              <a
                href={whatsAppHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onShared?.()}
                className="btn-tactile flex flex-col justify-between gap-3 border border-[#0A0A0A] bg-[#FFFFFF] p-4 text-left transition-colors hover:bg-[#D4FF00] dark:border-[#262626] dark:bg-[#0A0A0A] dark:text-[#F7F7F5] dark:hover:border-[#D4FF00] dark:hover:bg-[#1C1C1C]"
              >
                <div className="flex items-center justify-between gap-2">
                  <MessageCircle className="h-4 w-4 text-[#0A0A0A] dark:text-[#D4FF00]" aria-hidden="true" />
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#525252] dark:text-[#A3A3A3]" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-mono-label text-[11px] font-medium text-[#0A0A0A] dark:text-[#F7F7F5]">
                    WHATSAPP
                  </p>
                  <p className="mt-1 text-[11px] leading-snug text-[#525252] dark:text-[#A3A3A3]">
                    Pre-fills caption + wrappa.site link
                  </p>
                </div>
              </a>

              {/* Continue in Canva */}
              <button
                type="button"
                onClick={() => void handleCanvaExport()}
                disabled={canvaBusy}
                className="btn-tactile flex flex-col justify-between gap-3 border border-[#0A0A0A] bg-[#F7F7F5] p-4 text-left transition-colors hover:bg-[#D4FF00] disabled:opacity-60 dark:border-[#262626] dark:bg-[#0A0A0A] dark:text-[#F7F7F5] dark:hover:border-[#D4FF00] dark:hover:bg-[#1C1C1C] cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <Palette className="h-4 w-4 text-[#0A0A0A] dark:text-[#D4FF00]" aria-hidden="true" />
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#525252] dark:text-[#A3A3A3]" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-mono-label text-[11px] font-medium text-[#0A0A0A] dark:text-[#F7F7F5]">
                    {canvaBusy ? 'CONNECTING...' : 'OPEN IN CANVA ↗'}
                  </p>
                  <p className="mt-1 text-[11px] leading-snug text-[#525252] dark:text-[#A3A3A3]">
                    Add motion, audio, or custom video edits
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Live Status & Direct Launch Links (safe anchor tags, no blocked window.open popups) */}
          {statusMessage && (
            <div
              role="status"
              aria-live="polite"
              className="border border-[#0A0A0A] bg-[#F7F7F5] px-4 py-3 text-xs leading-relaxed text-[#0A0A0A] dark:border-[#D4FF00] dark:bg-[#0A0A0A] dark:text-[#F7F7F5]"
            >
              <p>{statusMessage}</p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                {readyLinkedInUrl && (
                  <a
                    href={readyLinkedInUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 border border-[#0A0A0A] bg-[#D4FF00] px-3 py-1.5 font-mono-label text-[10px] font-medium text-[#0A0A0A]"
                  >
                    <span>OPEN LINKEDIN COMPOSER</span>
                    <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
                {readyCanvaUrl && (
                  <a
                    href={readyCanvaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 border border-[#0A0A0A] bg-[#D4FF00] px-3 py-1.5 font-mono-label text-[10px] font-medium text-[#0A0A0A]"
                  >
                    <span>CONTINUE IN CANVA</span>
                    <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
