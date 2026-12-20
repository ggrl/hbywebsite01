// Builds the web copies of the logos in /brand: Inkscape metadata stripped and the
// black fill replaced by the site colours. Run after changing a file in /brand:
//   node scripts/brand-assets.js
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const BORDEAUX = '#571127';
const CREAM = '#fbf7f4';
const out = new URL('../public/img/', import.meta.url);
mkdirSync(out, { recursive: true });

function clean(file, color) {
  const svg = readFileSync(new URL(`../brand/${file}`, import.meta.url), 'utf8');
  const viewBox = /viewBox="([^"]+)"/.exec(svg)[1];
  const groupTransform = /<g[^>]*transform="([^"]+)"/.exec(svg)?.[1];
  const paths = [...svg.matchAll(/<path([\s\S]*?)\/>/g)].map(([, attrs]) => {
    const d = /\sd="([^"]+)"/.exec(attrs)[1];
    const transform = /transform="([^"]+)"/.exec(attrs)?.[1];
    const inGroup = svg.indexOf(attrs) > svg.indexOf('<g') && svg.indexOf('<g') !== -1 && svg.indexOf(attrs) < svg.indexOf('</g>');
    return { d, transform, inGroup };
  });
  const tag = (p) => `<path${p.transform ? ` transform="${p.transform}"` : ''} d="${p.d}"/>`;
  const grouped = paths.filter((p) => p.inGroup).map(tag).join('');
  const loose = paths.filter((p) => !p.inGroup).map(tag).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" fill="${color}">${
    grouped ? `<g transform="${groupTransform}">${grouped}</g>` : ''
  }${loose}</svg>\n`;
}

writeFileSync(new URL('logo-text.svg', out), clean('logo-text.svg', BORDEAUX));
writeFileSync(new URL('logo.svg', out), clean('logo.svg', BORDEAUX));
writeFileSync(new URL('logo-light.svg', out), clean('logo.svg', CREAM));
copyFileSync(new URL('../brand/favicon.svg', import.meta.url), new URL('../public/favicon.svg', import.meta.url));

// Home-screen icon for phones: the emblem on the page background, with breathing room.
const emblem = await sharp(Buffer.from(clean('logo.svg', BORDEAUX)), { density: 300 }).resize(140, 140).png().toBuffer();
await sharp({ create: { width: 180, height: 180, channels: 3, background: CREAM } })
  .composite([{ input: emblem, gravity: 'center' }])
  .png()
  .toFile(new URL('apple-touch-icon.png', out).pathname);

console.log('Logos in public/img/ aktualisiert.');
