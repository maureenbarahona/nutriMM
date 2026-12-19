/**
 * Client-side tiny JPEG thumbnail generator for meal log cards.
 * - Max dimension: 160 px
 * - Target size: <= 12 KB
 * - Never returns the original full-resolution image; returns undefined on failure.
 */

export const THUMBNAIL_MAX_DIMENSION = 160;
export const THUMBNAIL_DEFAULT_QUALITY = 0.6;
export const THUMBNAIL_MAX_BYTES = 12 * 1024;

/**
 * Estimates decoded byte length of a base64 data URL.
 */
export function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return 0;
  const base64 = dataUrl.slice(commaIdx + 1).trim();
  if (!base64) return 0;
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

/**
 * Computes scaled dimensions preserving aspect ratio so longest edge <= maxDimension.
 */
export function computeThumbnailDimensions(
  width: number,
  height: number,
  maxDimension: number = THUMBNAIL_MAX_DIMENSION
): { width: number; height: number } {
  if (width <= 0 || height <= 0) {
    return { width: maxDimension, height: maxDimension };
  }
  const longest = Math.max(width, height);
  if (longest <= maxDimension) {
    return { width: Math.round(width), height: Math.round(height) };
  }
  const ratio = maxDimension / longest;
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

/**
 * Creates a tiny JPEG thumbnail data URI from a full image data URI.
 * Safe to call in SSR/headless environments (returns undefined).
 */
export async function createThumbnailDataUrl(
  imageDataUrl: string | null | undefined,
  options: {
    maxDimension?: number;
    quality?: number;
    maxBytes?: number;
  } = {}
): Promise<string | undefined> {
  if (!imageDataUrl || !imageDataUrl.startsWith('data:image/')) {
    return undefined;
  }
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return undefined;
  }

  const maxDimension = options.maxDimension ?? THUMBNAIL_MAX_DIMENSION;
  const quality = options.quality ?? THUMBNAIL_DEFAULT_QUALITY;
  const maxBytes = options.maxBytes ?? THUMBNAIL_MAX_BYTES;

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to load image for thumbnail'));
      el.src = imageDataUrl;
    });

    const target = computeThumbnailDimensions(
      img.naturalWidth || img.width,
      img.naturalHeight || img.height,
      maxDimension
    );

    const canvas = document.createElement('canvas');
    canvas.width = target.width;
    canvas.height = target.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    ctx.drawImage(img, 0, 0, target.width, target.height);

    let thumb = canvas.toDataURL('image/jpeg', quality);
    if (estimateDataUrlBytes(thumb) > maxBytes) {
      thumb = canvas.toDataURL('image/jpeg', 0.42);
    }
    if (estimateDataUrlBytes(thumb) > maxBytes + 2048) {
      return undefined;
    }
    return thumb;
  } catch {
    return undefined;
  }
}
