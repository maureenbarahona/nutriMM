import sharp from 'sharp';

const MAX_DIMENSION_PX = 1024;
const DATA_URI_PATTERN = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/;

export interface ProcessedImage {
  mimeType: 'image/jpeg';
  base64: string;
  width: number;
  height: number;
}

/**
 * Validates a data:image/* URI and resizes the image server-side to at most
 * 1024px on its longest edge as compact JPEG to minimize multimodal vision tokens.
 */
export async function resizeImageForVision(dataUri: string): Promise<ProcessedImage> {
  const match = dataUri.match(DATA_URI_PATTERN);
  if (!match) {
    throw new Error('Invalid image data URI.');
  }

  const rawBuffer = Buffer.from(match[2], 'base64');
  if (rawBuffer.length === 0) {
    throw new Error('Empty image buffer.');
  }

  const { data, info } = await sharp(rawBuffer)
    .rotate()
    .resize(MAX_DIMENSION_PX, MAX_DIMENSION_PX, {
      fit: 'inside',
      withoutEnlargement: true,
    })
    .jpeg({ quality: 80, mozjpeg: true })
    .toBuffer({ resolveWithObject: true });

  return {
    mimeType: 'image/jpeg',
    base64: data.toString('base64'),
    width: info.width,
    height: info.height,
  };
}
