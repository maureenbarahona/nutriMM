import test from 'node:test';
import assert from 'node:assert/strict';
import {
  THUMBNAIL_MAX_DIMENSION,
  computeThumbnailDimensions,
  createThumbnailDataUrl,
  estimateDataUrlBytes,
} from '../src/lib/thumbnail';

test('estimateDataUrlBytes accurately computes decoded byte length', () => {
  // "hello" in base64 is "aGVsbG8=" (5 bytes)
  const dataUrl = 'data:image/jpeg;base64,aGVsbG8=';
  assert.equal(estimateDataUrlBytes(dataUrl), 5);
  assert.equal(estimateDataUrlBytes('invalid'), 0);
});

test('computeThumbnailDimensions scales landscape and portrait images within 160px max edge', () => {
  const landscape = computeThumbnailDimensions(1600, 800, THUMBNAIL_MAX_DIMENSION);
  assert.equal(landscape.width, 160);
  assert.equal(landscape.height, 80);

  const portrait = computeThumbnailDimensions(600, 1200, THUMBNAIL_MAX_DIMENSION);
  assert.equal(portrait.width, 80);
  assert.equal(portrait.height, 160);

  const alreadySmall = computeThumbnailDimensions(100, 90, THUMBNAIL_MAX_DIMENSION);
  assert.equal(alreadySmall.width, 100);
  assert.equal(alreadySmall.height, 90);
});

test('createThumbnailDataUrl safely returns undefined on non-browser or invalid input', async () => {
  assert.equal(await createThumbnailDataUrl(null), undefined);
  assert.equal(await createThumbnailDataUrl('not-a-data-uri'), undefined);
  // In Node (no window/document), must never return the original full image
  assert.equal(await createThumbnailDataUrl('data:image/jpeg;base64,aGVsbG8='), undefined);
});
