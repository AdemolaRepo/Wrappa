import type { QuietWrappedSlide } from '../types/quietwrapped';

export const WRAPPA_SITE_URL = 'https://wrappa.site';
export const CANVA_CREATE_URL = 'https://www.canva.com/create/instagram-posts/';

/**
 * Append https://wrappa.site cleanly to a caption if not already referenced.
 */
export function formatCaptionWithSite(rawCaption: string): string {
  const trimmed = rawCaption.trim();
  if (!trimmed) return WRAPPA_SITE_URL;
  if (/https?:\/\/(?:www\.)?wrappa\.site/i.test(trimmed) || /\bwrappa\.site\b/i.test(trimmed)) {
    return trimmed;
  }
  return `${trimmed}\n\nWrapped with ${WRAPPA_SITE_URL}`;
}

/**
 * Build a safe https://wa.me/?text= share URL pre-filled with the edited caption and https://wrappa.site.
 */
export function buildWhatsAppShareUrl(rawCaption: string): string {
  const fullText = formatCaptionWithSite(rawCaption).slice(0, 3000);
  return `https://wa.me/?text=${encodeURIComponent(fullText)}`;
}

/**
 * Build a safe LinkedIn feed composer URL pre-filled with the edited proof-of-work caption.
 */
export function buildLinkedInComposerUrl(rawCaption: string): string {
  const trimmed = rawCaption.trim().slice(0, 2800);
  if (!trimmed) {
    return 'https://www.linkedin.com/feed/?shareActive=true';
  }
  return `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(trimmed)}`;
}

/**
 * Check whether the current browser supports Web Share API with file attachments.
 */
export function supportsNativeShare(nav: Partial<Navigator> | undefined = typeof navigator !== 'undefined' ? navigator : undefined): {
  supported: boolean;
  supportsFiles: boolean;
} {
  if (!nav || typeof nav.share !== 'function') {
    return { supported: false, supportsFiles: false };
  }
  let supportsFiles = false;
  if (typeof nav.canShare === 'function' && typeof File !== 'undefined') {
    try {
      const probe = new File(['x'], 'probe.png', { type: 'image/png' });
      supportsFiles = Boolean(nav.canShare({ files: [probe] }));
    } catch {
      supportsFiles = false;
    }
  }
  return { supported: true, supportsFiles };
}

/**
 * Build a compact, sanitized payload for the /api/canva/export Connect API hook.
 * Never transmits raw local images or large base64 strings unless explicitly added later.
 */
export function buildCanvaExportPayload(params: {
  scopeLabel: string;
  archetypeTitle: string;
  slides: QuietWrappedSlide[];
}) {
  return {
    scopeLabel: params.scopeLabel.trim().slice(0, 120),
    archetypeTitle: params.archetypeTitle.trim().slice(0, 120),
    dimensions: { width: 1080, height: 1350 },
    slides: params.slides.slice(0, 8).map((s, idx) => ({
      index: idx + 1,
      type: s.type,
      polarity: s.polarity,
      eyebrow: s.eyebrow.slice(0, 80),
      headline: s.headline.slice(0, 120),
      highlight_stat: s.highlight_stat?.slice(0, 32),
      body: s.body.slice(0, 280),
      footer_note: s.footer_note?.slice(0, 80),
    })),
  };
}
