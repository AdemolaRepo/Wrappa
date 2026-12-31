import type { QuietWrappedSlide } from '../types/quietwrapped';
import { isSafeRasterDataUrl } from './slideMedia';

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        const remaining = [current, ...words.slice(i + 1)].join(' ');
        let clipped = remaining;
        while (clipped.length > 3 && ctx.measureText(`${clipped}…`).width > maxWidth) {
          clipped = clipped.slice(0, -1);
        }
        lines.push(clipped === remaining ? clipped : `${clipped.trimEnd()}…`);
        return lines;
      }
    }
  }
  lines.push(current);
  return lines;
}

async function resolveExportableDataUrl(src: unknown): Promise<string | null> {
  if (isSafeRasterDataUrl(src)) return src;
  // Convert same-origin local blob: URL to base64 data URL to prevent canvas CORS tainting
  if (typeof src === 'string' && src.startsWith('blob:')) {
    try {
      const response = await fetch(src);
      const blob = await response.blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.onerror = () => reject(new Error('Blob read failed'));
        reader.readAsDataURL(blob);
      });
      return isSafeRasterDataUrl(dataUrl) ? dataUrl : null;
    } catch {
      return null;
    }
  }
  return null;
}

function loadImageElement(dataUrl: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

let cachedLightIconPromise: Promise<HTMLImageElement | null> | null = null;
let cachedDarkIconPromise: Promise<HTMLImageElement | null> | null = null;

function loadWrappaIcon(variant: 'light' | 'dark'): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (variant === 'dark') {
    if (!cachedDarkIconPromise) {
      cachedDarkIconPromise = loadImageElement('/wrappa-icon-dark.png').then((img) => {
        if (!img) cachedDarkIconPromise = null;
        return img;
      });
    }
    return cachedDarkIconPromise;
  }
  if (!cachedLightIconPromise) {
    cachedLightIconPromise = loadImageElement('/wrappa-icon.png').then((img) => {
      if (!img) cachedLightIconPromise = null;
      return img;
    });
  }
  return cachedLightIconPromise;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
): void {
  const sw = img.naturalWidth || img.width;
  const sh = img.naturalHeight || img.height;
  if (!sw || !sh) return;

  const targetRatio = dw / dh;
  const sourceRatio = sw / sh;

  let cropW = sw;
  let cropH = sh;
  let sx = 0;
  let sy = 0;

  if (sourceRatio > targetRatio) {
    cropW = sh * targetRatio;
    sx = (sw - cropW) / 2;
  } else {
    cropH = sw / targetRatio;
    sy = (sh - cropH) / 2;
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(dx, dy, dw, dh);
  ctx.clip();
  ctx.drawImage(img, sx, sy, cropW, cropH, dx, dy, dw, dh);
  ctx.restore();
}

/**
 * Render a crisp 1080x1350 (4:5 gallery print) PNG of a single WRAPPA slide,
 * embedding any attached local base64 image without CORS tainting.
 */
export async function renderSlideToDataUrl(
  slide: QuietWrappedSlide,
  scopeLabel: string,
): Promise<string> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  let embeddedImg: HTMLImageElement | null = null;
  if (slide.image_url) {
    const safeDataUrl = await resolveExportableDataUrl(slide.image_url);
    if (safeDataUrl) {
      embeddedImg = await loadImageElement(safeDataUrl);
    }
  }
  const isDarkSlide = slide.polarity === 'dark';
  const wrappaIcon = await loadWrappaIcon(isDarkSlide ? 'dark' : 'light');
  const hasImage = Boolean(embeddedImg);

  const width = 1080;
  const height = 1350;
  const pad = hasImage ? 76 : 88;
  const contentWidth = width - pad * 2;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  const isDark = slide.polarity === 'dark';
  const isAccent = slide.polarity === 'accent';
  const bg = isDark ? '#0A0A0A' : isAccent ? '#D4FF00' : '#FFFFFF';
  const ink = isDark ? '#FFFFFF' : '#0A0A0A';
  const muted = isDark ? '#A3A3A3' : isAccent ? '#1F2937' : '#525252';
  const hairline = isDark ? '#262626' : isAccent ? '#0A0A0A' : '#E5E5E5';
  const bodyInk = isDark ? '#D4D4D4' : isAccent ? '#0A0A0A' : '#262626';
  const accentRule = isDark ? '#D4FF00' : '#0A0A0A';

  // Background fill
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Outer gallery border
  ctx.strokeStyle = isAccent ? '#0A0A0A' : hairline;
  ctx.lineWidth = isAccent ? 3 : 2;
  ctx.strokeRect(1, 1, width - 2, height - 2);

  // Top bar: index_label (left) & scopeLabel (right)
  ctx.fillStyle = muted;
  ctx.font = '500 22px "JetBrains Mono", monospace';
  ctx.textBaseline = 'top';
  ctx.fillText(slide.index_label.toUpperCase(), pad, pad);

  const scopeUpper = scopeLabel.toUpperCase();
  const scopeW = ctx.measureText(scopeUpper).width;
  ctx.fillText(scopeUpper, width - pad - scopeW, pad);

  // Top hairline divider
  const topRuleY = pad + 52;
  ctx.fillStyle = hairline;
  ctx.fillRect(pad, topRuleY, contentWidth, 2);

  // Eyebrow
  let cursorY = topRuleY + (hasImage ? 46 : 72);
  ctx.fillStyle = muted;
  ctx.font = '500 21px "JetBrains Mono", monospace';
  ctx.fillText(slide.eyebrow.toUpperCase(), pad, cursorY);
  cursorY += hasImage ? 40 : 54;

  // Optional huge highlight stat
  if (slide.highlight_stat?.trim()) {
    ctx.fillStyle = ink;
    const statText = slide.highlight_stat.trim();
    const statSize = hasImage ? 92 : statText.length > 7 ? 124 : 156;
    ctx.font = `700 ${statSize}px "Space Grotesk", sans-serif`;
    ctx.fillText(statText, pad, cursorY);
    cursorY += statSize * 0.96 + (hasImage ? 22 : 36);
  } else {
    cursorY += hasImage ? 10 : 28;
  }

  // Headline (Space Grotesk bold, tight line-height)
  ctx.fillStyle = ink;
  const headlineSize = hasImage ? 64 : slide.highlight_stat?.trim() ? 76 : 96;
  ctx.font = `700 ${headlineSize}px "Space Grotesk", sans-serif`;
  const headlineLines = wrapCanvasText(ctx, slide.headline, contentWidth, hasImage ? 3 : 4);
  for (const line of headlineLines) {
    ctx.fillText(line, pad, cursorY);
    cursorY += headlineSize * 1.03;
  }

  const bottomRuleY = height - pad - 64;

  if (embeddedImg) {
    // Framed architectural visual slot
    cursorY += 28;
    const barH = 44;
    const maxBodyReserve = 205;
    const availableImgH = Math.max(240, Math.min(430, bottomRuleY - cursorY - barH - maxBodyReserve));
    const frameH = barH + availableImgH;

    // Frame header bar
    ctx.fillStyle = isDark ? '#141414' : isAccent ? '#0A0A0A' : '#FFFFFF';
    ctx.fillRect(pad, cursorY, contentWidth, barH);

    // Caption text inside frame bar
    ctx.fillStyle = isDark ? '#A3A3A3' : isAccent ? '#D4FF00' : '#0A0A0A';
    ctx.font = '500 18px "JetBrains Mono", monospace';
    const figLabel = `FIG. // ${(slide.image_caption || 'PROJECT ARTIFACT').toUpperCase()}`.slice(0, 56);
    ctx.fillText(figLabel, pad + 18, cursorY + 13);

    // Status square dot on right of frame bar
    ctx.fillStyle = isDark || isAccent ? '#D4FF00' : '#0A0A0A';
    ctx.fillRect(pad + contentWidth - 26, cursorY + 16, 10, 10);

    // Cover-cropped raster image
    drawCoverImage(ctx, embeddedImg, pad, cursorY + barH, contentWidth, availableImgH);

    // Crisp outer frame stroke & divider
    ctx.strokeStyle = isDark ? '#262626' : '#0A0A0A';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, cursorY, contentWidth, frameH);
    ctx.beginPath();
    ctx.moveTo(pad, cursorY + barH);
    ctx.lineTo(pad + contentWidth, cursorY + barH);
    ctx.stroke();

    cursorY += frameH + 34;

    // Body copy below framed visual
    ctx.fillStyle = bodyInk;
    ctx.font = '400 30px "Inter", sans-serif';
    const bodyLines = wrapCanvasText(ctx, slide.body, contentWidth, 3);
    for (const line of bodyLines) {
      if (cursorY + 42 <= bottomRuleY - 12) {
        ctx.fillText(line, pad, cursorY);
        cursorY += 44;
      }
    }
  } else {
    // Mid structural rule above body
    cursorY += 44;
    ctx.fillStyle = accentRule;
    ctx.fillRect(pad, cursorY, 96, 4);
    cursorY += 42;

    // Body copy (Inter regular, clean contrast)
    ctx.fillStyle = bodyInk;
    ctx.font = '400 34px "Inter", sans-serif';
    const bodyLines = wrapCanvasText(ctx, slide.body, contentWidth, 5);
    for (const line of bodyLines) {
      ctx.fillText(line, pad, cursorY);
      cursorY += 50;
    }
  }

  // Bottom hairline & footer metadata
  ctx.fillStyle = hairline;
  ctx.fillRect(pad, bottomRuleY, contentWidth, 2);

  ctx.fillStyle = muted;
  ctx.font = '500 20px "JetBrains Mono", monospace';
  const footerLeft = (slide.footer_note || 'WRAPPA ARCHIVE').toUpperCase();
  ctx.fillText(footerLeft, pad, bottomRuleY + 26);

  // Subtle corner watermark: Diagonal Fold icon + WRAPPA wordmark + wrappa.site underneath
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.font = '700 22px "Space Grotesk", sans-serif';
  const brandMark = 'WRAPPA';
  const brandW = ctx.measureText(brandMark).width;
  const brandX = width - pad - brandW;
  const brandY = bottomRuleY + 18;

  ctx.fillStyle = muted;
  ctx.fillText(brandMark, brandX, brandY);

  if (wrappaIcon) {
    const iconBox = 26;
    const iconGap = 9;
    const iconX = brandX - iconGap - iconBox;
    const iconY = bottomRuleY + 16;

    if (isDark) {
      ctx.drawImage(wrappaIcon, iconX, iconY, iconBox, iconBox);
    } else {
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(wrappaIcon, iconX, iconY, iconBox, iconBox);
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  // Subtle wrappa.site domain directly beneath the logo mark (JetBrains Mono, muted opacity)
  ctx.globalAlpha = isAccent ? 0.65 : 0.72;
  ctx.font = '500 17px "JetBrains Mono", monospace';
  const siteMark = 'wrappa.site';
  const siteW = ctx.measureText(siteMark).width;
  ctx.fillStyle = isDark ? '#A3A3A3' : isAccent ? '#0A0A0A' : '#525252';
  ctx.fillText(siteMark, width - pad - siteW, brandY + 28);
  ctx.restore();

  return canvas.toDataURL('image/png');
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, b64] = dataUrl.split(',');
  const mimeMatch = /data:([^;]+);base64/.exec(header ?? '');
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(b64 ?? '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

/**
 * Render all slides in memory as crisp 1080x1350 PNG File objects (ideal for Web Share API).
 */
export async function renderSlidesToPngFiles(
  slides: QuietWrappedSlide[],
  scopeLabel: string,
): Promise<File[]> {
  const files: File[] = [];
  for (let i = 0; i < slides.length; i++) {
    const dataUrl = await renderSlideToDataUrl(slides[i], scopeLabel);
    const blob = dataUrlToBlob(dataUrl);
    const numStr = String(i + 1).padStart(2, '0');
    files.push(new File([blob], `wrappa-slide-${numStr}.png`, { type: 'image/png' }));
  }
  return files;
}

export async function downloadSlidePng(
  slide: QuietWrappedSlide,
  scopeLabel: string,
  slideNumber?: number,
): Promise<void> {
  const dataUrl = await renderSlideToDataUrl(slide, scopeLabel);
  const link = document.createElement('a');
  const numStr =
    typeof slideNumber === 'number'
      ? String(slideNumber).padStart(2, '0')
      : slide.index_label.split('/')[0]?.trim().padStart(2, '0') || '01';
  link.download = `wrappa-slide-${numStr}.png`;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Build a 4:5 multi-page PDF story deck Blob in memory (`wrappa-story-deck.pdf`).
 */
export async function renderCarouselPdfBlob(
  slides: QuietWrappedSlide[],
  scopeLabel: string,
): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const pageW = 432;
  const pageH = 540;
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: [pageW, pageH],
    compress: true,
  });

  for (let i = 0; i < slides.length; i++) {
    if (i > 0) {
      pdf.addPage([pageW, pageH], 'portrait');
    }
    const dataUrl = await renderSlideToDataUrl(slides[i], scopeLabel);
    pdf.addImage(dataUrl, 'PNG', 0, 0, pageW, pageH, undefined, 'FAST');
  }

  return pdf.output('blob');
}

/**
 * Compile all slides into a 4:5 multi-page PDF story deck (`wrappa-story-deck.pdf`) and download it.
 */
export async function downloadCarouselPdf(
  slides: QuietWrappedSlide[],
  scopeLabel: string,
): Promise<void> {
  const blob = await renderCarouselPdfBlob(slides, scopeLabel);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = 'wrappa-story-deck.pdf';
  link.href = url;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
