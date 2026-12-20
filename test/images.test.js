import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { processImage, deleteImageFiles, variantWidths, ImageError } from '../src/images.js';

function tempDir(t) {
  const dir = mkdtempSync(path.join(tmpdir(), 'hby-img-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

const solid = (width, height) => sharp({ create: { width, height, channels: 3, background: '#a33' } });

test('variantWidths never upscales and always ends with the stored width', () => {
  assert.deepEqual(variantWidths(1600), [480, 960, 1600]);
  assert.deepEqual(variantWidths(1000), [480, 960, 1000]);
  assert.deepEqual(variantWidths(300), [300]);
});

test('a large JPEG becomes three WebP sizes without metadata', async (t) => {
  const dir = tempDir(t);
  const input = await solid(3000, 2000)
    .jpeg()
    .withExif({ IFD0: { Artist: 'Kamera', Copyright: 'privat' } })
    .toBuffer();
  assert.ok((await sharp(input).metadata()).exif, 'fixture must carry EXIF');

  const image = await processImage(input, dir);

  assert.match(image.id, /^[0-9a-f]{32}$/);
  assert.deepEqual([image.width, image.height], [1600, 1067]);
  const files = readdirSync(dir).sort();
  assert.deepEqual(files, [`${image.id}-1600.webp`, `${image.id}-480.webp`, `${image.id}-960.webp`]);
  const meta = await sharp(readFileSync(path.join(dir, `${image.id}-1600.webp`))).metadata();
  assert.equal(meta.format, 'webp');
  assert.equal(meta.exif, undefined);
});

test('EXIF orientation is applied before resizing', async (t) => {
  const dir = tempDir(t);
  // Stored landscape, EXIF says rotate 90 degrees: the result must be portrait.
  const input = await solid(1200, 800).jpeg().withMetadata({ orientation: 6 }).toBuffer();
  const image = await processImage(input, dir);
  assert.deepEqual([image.width, image.height], [800, 1200]);
});

test('a small PNG is kept at its own size', async (t) => {
  const dir = tempDir(t);
  const image = await processImage(await solid(300, 200).png().toBuffer(), dir);
  assert.deepEqual([image.width, image.height], [300, 200]);
  assert.deepEqual(readdirSync(dir), [`${image.id}-300.webp`]);
});

test('files that are not JPEG, PNG or WebP are rejected with a German message', async (t) => {
  const dir = tempDir(t);
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script></svg>');
  const gif = await solid(10, 10).gif().toBuffer();
  const text = Buffer.from('kein Bild');
  for (const input of [svg, gif, text]) {
    await assert.rejects(processImage(input, dir), (err) => err instanceof ImageError && /JPG, PNG oder WebP/.test(err.message));
  }
  assert.deepEqual(readdirSync(dir), []);
});

test('deleteImageFiles removes every size of an image', async (t) => {
  const dir = tempDir(t);
  const image = await processImage(await solid(2000, 1000).jpeg().toBuffer(), dir);
  deleteImageFiles(dir, image);
  assert.deepEqual(readdirSync(dir), []);
});

test('a failure to store the files is a server error, not a bad photo', async () => {
  const input = await solid(800, 600).jpeg().toBuffer();
  await assert.rejects(processImage(input, '/nonexistent/hby-uploads'), (err) => !(err instanceof ImageError) && err.code === 'ENOENT');
});
