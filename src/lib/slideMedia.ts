import type {
  QuietWrappedSlide,
  SlideImageAsset,
  UploadedSourceFile,
} from '../types/quietwrapped';

const SAFE_RASTER_DATA_URL_REGEX = /^data:image\/(?:png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i;

export function isSafeRasterDataUrl(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 24 &&
    value.length <= 20 * 1024 * 1024 &&
    SAFE_RASTER_DATA_URL_REGEX.test(value)
  );
}

export function formatImageCaption(fileName: string): string {
  const withoutExt = fileName.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').trim();
  const clean = withoutExt.replace(/\s+/g, ' ').slice(0, 48);
  return clean ? clean.toUpperCase() : 'PROJECT ARTIFACT';
}

/**
 * Collect all browser-memory raster images uploaded via Design & Media.
 */
export function extractUploadedImages(files: UploadedSourceFile[]): SlideImageAsset[] {
  const assets: SlideImageAsset[] = [];
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const dataUrl = file.mediaMeta?.dataUrl;
    if (file.mediaMeta?.kind === 'image' && isSafeRasterDataUrl(dataUrl)) {
      assets.push({
        id: file.id ?? `img-${i}-${file.fileName}`,
        name: file.fileName,
        caption: formatImageCaption(file.fileName),
        dataUrl,
        width: file.mediaMeta.width,
        height: file.mediaMeta.height,
      });
    }
  }
  return assets;
}

/**
 * Automatically embed the first uploaded visual onto the Breakthrough (or fallback Theme) slide
 * without altering the remaining slides.
 */
export function attachInitialSlideImages(
  slides: QuietWrappedSlide[],
  assets: SlideImageAsset[],
): QuietWrappedSlide[] {
  if (assets.length === 0 || slides.length === 0) return slides;

  const primary = assets[0];
  let targetIdx = slides.findIndex((s) => s.type === 'breakthrough');
  if (targetIdx === -1) {
    targetIdx = slides.findIndex((s) => s.type === 'theme');
  }
  if (targetIdx === -1) {
    targetIdx = Math.min(3, slides.length - 1);
  }

  return slides.map((slide, idx) =>
    idx === targetIdx && !slide.image_url
      ? {
          ...slide,
          image_url: primary.dataUrl,
          image_caption: primary.caption,
        }
      : slide,
  );
}

/**
 * Read a local raster image File (PNG/JPG/WEBP) into a CORS-safe base64 data URL.
 */
export function readRasterFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const lower = file.name.toLowerCase();
    const allowedMime =
      file.type === 'image/png' ||
      file.type === 'image/jpeg' ||
      file.type === 'image/webp' ||
      (!file.type && /\.(png|jpe?g|webp)$/i.test(lower));

    if (!allowedMime) {
      reject(new Error('Only PNG, JPG, or WEBP images can be embedded into slides.'));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!isSafeRasterDataUrl(result)) {
        reject(new Error('Could not read image as a safe PNG, JPG, or WEBP data URL.'));
        return;
      }
      resolve(result);
    };
    reader.onerror = () => reject(new Error('Failed to read image file in browser memory.'));
    reader.readAsDataURL(file);
  });
}
