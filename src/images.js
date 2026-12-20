import { randomBytes } from 'node:crypto';
import { rmSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const WIDTHS = [480, 960, 1600];
const ACCEPTED = new Set(['jpeg', 'png', 'webp']);
const WRONG_TYPE = 'Diese Datei kann nicht verwendet werden. Bitte ein Foto im Format JPG, PNG oder WebP wählen.';

export class ImageError extends Error {}

// The stored width is the largest size; smaller sizes are derived from it, so the
// database only needs width and height to rebuild every file name and srcset.
export function variantWidths(width) {
  return [...WIDTHS.filter((w) => w < width), width];
}

export function imageUrl(image, width = image.width) {
  return `/media/${image.id}-${width}.webp`;
}

// The largest stored size not wider than max: the fallback src next to a srcset.
export function imageUrlUpTo(image, max) {
  const widths = variantWidths(image.width);
  return imageUrl(image, widths.filter((w) => w <= max).at(-1) ?? widths[0]);
}

export function thumbUrl(image) {
  return imageUrl(image, variantWidths(image.width)[0]);
}

export function srcset(image) {
  return variantWidths(image.width)
    .map((w) => `${imageUrl(image, w)} ${w}w`)
    .join(', ');
}

// The file type is decided by decoding the content, never by the file name or the
// browser's MIME type. Output is always freshly encoded WebP, which also drops all
// metadata (EXIF, GPS) because sharp keeps none unless asked to.
export async function processImage(buffer, uploadsDir) {
  let meta;
  try {
    meta = await sharp(buffer).metadata();
  } catch {
    throw new ImageError(WRONG_TYPE);
  }
  if (!ACCEPTED.has(meta.format)) throw new ImageError(WRONG_TYPE);

  const id = randomBytes(16).toString('hex');
  const written = [];
  try {
    const largest = await sharp(buffer)
      .autoOrient()
      .resize({ width: WIDTHS.at(-1), withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer({ resolveWithObject: true });
    const { width, height } = largest.info;
    for (const w of variantWidths(width)) {
      const data = w === width ? largest.data : await sharp(largest.data).resize({ width: w }).webp({ quality: 80 }).toBuffer();
      const file = path.join(uploadsDir, `${id}-${w}.webp`);
      await writeFile(file, data);
      written.push(file);
    }
    return { id, width, height };
  } catch {
    for (const file of written) rmSync(file, { force: true });
    throw new ImageError('Das Bild konnte nicht verarbeitet werden. Bitte ein anderes Foto versuchen.');
  }
}

export function deleteImageFiles(uploadsDir, image) {
  for (const w of variantWidths(image.width)) {
    rmSync(path.join(uploadsDir, `${image.id}-${w}.webp`), { force: true });
  }
}
