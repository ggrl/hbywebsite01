import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { makeApp } from './helpers.js';
import { processImage } from '../src/images.js';

async function image(app, width = 1200, height = 900) {
  const data = await sharp({ create: { width, height, channels: 3, background: '#a55' } }).jpeg().toBuffer();
  return processImage(data, app.paths.uploads);
}

async function fill(app) {
  const c = app.content;
  c.createNews({ title: 'Ältere Meldung', body: 'Alt.', date: '2026-01-10' });
  c.createNews({ title: 'Neueste Meldung', body: 'Erster Absatz.\n\n<b>Zweiter</b> Absatz.', date: '2026-03-01', image: await image(app) });
  c.createTeamMember({ name: 'Yasemin Aydın', role: 'Inhaberin', bio: 'Seit 15 Jahren dabei.', photo: await image(app, 800, 1000) });
  c.createTeamMember({ name: 'Lena Hoffmann', role: 'Friseurin', bio: '', photo: await image(app, 800, 1000) });
  const damen = c.createCategory({ name: 'Damen' });
  const herren = c.createCategory({ name: 'Herren' });
  c.createPrice({ categoryId: damen, name: 'Waschen, Schneiden, Föhnen', cents: 5200, fromPrice: true, note: 'je nach Haarlänge' });
  c.createPrice({ categoryId: herren, name: 'Herrenschnitt', cents: 2950, fromPrice: false, note: '' });
  c.addGalleryImage(await image(app), { alt: 'Balayage in Karamell' });
  c.addGalleryImage(await image(app), { alt: '' });
}

test('the one-page site shows every section in order with its content', async (t) => {
  const app = await makeApp(t);
  await fill(app);
  const res = await app.inject({ url: '/' });
  assert.equal(res.statusCode, 200);
  const html = res.body;
  assert.match(html, /<html lang="de">/);

  const ids = ['aktuelles', 'team', 'preise', 'galerie', 'kontakt'].map((id) => html.indexOf(`<section id="${id}"`));
  assert.ok(ids.every((i) => i > 0), 'all sections present');
  assert.deepEqual([...ids].sort((a, b) => a - b), ids, 'sections in the order of the brief');
  for (const id of ['aktuelles', 'team', 'preise', 'galerie', 'kontakt']) assert.match(html, new RegExp(`href="#${id}"`));

  assert.ok(html.indexOf('Neueste Meldung') < html.indexOf('Ältere Meldung'), 'news newest first');
  assert.match(html, /<p>Erster Absatz\.<\/p>\n<p>&lt;b&gt;Zweiter&lt;\/b&gt; Absatz\.<\/p>/);
  assert.match(html, /datetime="2026-03-01"/);
  assert.ok(html.indexOf('Yasemin Aydın') < html.indexOf('Lena Hoffmann'), 'team in CMS order');
  assert.ok(html.indexOf('>Damen<') < html.indexOf('>Herren<'), 'categories in CMS order');
  assert.match(html, /ab 52\u00a0€/);
  assert.match(html, /29,50\u00a0€/);
  assert.match(html, /je nach Haarlänge/);
  assert.match(html, /alt="Balayage in Karamell"/);
});

test('images carry srcset, sizes and dimensions; only the hero loads eagerly', async (t) => {
  const app = await makeApp(t);
  await fill(app);
  const html = (await app.inject({ url: '/' })).body;
  const imgs = html.match(/<img\b[^>]*>/g);
  for (const img of imgs) {
    assert.match(img, /\swidth="\d+"/, img);
    assert.match(img, /\sheight="\d+"/, img);
    assert.match(img, /\salt="/, img);
  }
  const media = imgs.filter((i) => i.includes('/media/'));
  assert.ok(media.length >= 5);
  for (const img of media) {
    assert.match(img, /srcset="[^"]+ 480w/, img);
    assert.match(img, /loading="lazy"/, img);
  }
  const eager = imgs.filter((i) => i.includes('fetchpriority="high"'));
  assert.equal(eager.length, 1);
  assert.match(eager[0], /img\/hero-/);
});

test('the page loads nothing from other hosts', async (t) => {
  const app = await makeApp(t);
  await fill(app);
  const html = (await app.inject({ url: '/' })).body;
  const resources = [...html.matchAll(/<(?:img|script|link|source|iframe)\b[^>]*?\s(?:src|href|srcset)="([^"]+)"/g)].map((m) => m[1]);
  const linkRel = [...html.matchAll(/<link\b[^>]*rel="(?:canonical|alternate)"[^>]*>/g)].map((m) => m[0]);
  for (const url of resources) {
    if (linkRel.some((l) => l.includes(url))) continue;
    assert.ok(url.startsWith('/'), `external resource: ${url}`);
  }
  assert.doesNotMatch(html, /<iframe/);
  assert.doesNotMatch(html, /fonts\.googleapis|gstatic|google-analytics|googletagmanager/);
});

test('contact: click-to-call, Google Maps link, hours and social links', async (t) => {
  const app = await makeApp(t);
  const html = (await app.inject({ url: '/' })).body;
  assert.match(html, /href="tel:\+492214710312"/);
  assert.match(html, /href="https:\/\/www\.google\.com\/maps\/search\/\?api=1&amp;query=Lindenbl%C3%BCtengasse%207%2C%2050667%20K%C3%B6ln"/);
  assert.match(html, /Dienstag bis Freitag/);
  assert.match(html, /9:00 bis 18:30 Uhr/);
  assert.match(html, /Montag[\s\S]{0,80}geschlossen/);
  assert.match(html, /href="https:\/\/www\.facebook\.com\/[^"]*"[^>]*rel="noopener"/);
  assert.match(html, /href="https:\/\/www\.instagram\.com\/[^"]*"[^>]*rel="noopener"/);
});

test('empty CMS sections are left out, with their menu links', async (t) => {
  const app = await makeApp(t);
  const html = (await app.inject({ url: '/' })).body;
  for (const id of ['aktuelles', 'team', 'preise', 'galerie']) {
    assert.doesNotMatch(html, new RegExp(`<section id="${id}"`));
    assert.doesNotMatch(html, new RegExp(`href="#${id}"`));
  }
  assert.match(html, /<section id="kontakt"/);
});

test('the site shows the four newest news posts, the newest one featured', async (t) => {
  const app = await makeApp(t);
  for (let i = 1; i <= 6; i++) app.content.createNews({ title: `Meldung ${i}`, body: 'x', date: `2026-0${i}-01` });
  const html = (await app.inject({ url: '/' })).body;
  for (const shown of [6, 5, 4, 3]) assert.match(html, new RegExp(`Meldung ${shown}<`));
  assert.doesNotMatch(html, /Meldung 2</);
  const cards = html.match(/<article class="news-card[^"]*"/g);
  assert.equal(cards.length, 4);
  assert.match(cards[0], /news-featured/);
  assert.ok(cards.slice(1).every((c) => !c.includes('news-featured')));
});

test('SEO: title, description, canonical, Open Graph and HairSalon data', async (t) => {
  const app = await makeApp(t);
  const html = (await app.inject({ url: '/' })).body;
  assert.match(html, /<title>[^<]*Haarstyle by Yasemin[^<]*<\/title>/);
  assert.match(html, /<meta name="description" content="[^"]{50,}">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/salon\.example\/">/);
  assert.match(html, /<meta property="og:title" content="[^"]+">/);
  assert.match(html, /<meta property="og:image" content="https:\/\/salon\.example\/assets\/img\/og-image\.jpg\?v=\w+">/);
  assert.match(html, /<meta property="og:locale" content="de_DE">/);

  const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)[1];
  const data = JSON.parse(json);
  assert.equal(data['@type'], 'HairSalon');
  assert.equal(data.name, 'Haarstyle by Yasemin');
  assert.equal(data.telephone, '+492214710312');
  assert.equal(data.address.streetAddress, 'Lindenblütengasse 7');
  assert.equal(data.address.addressCountry, 'DE');
  assert.equal(data.url, 'https://salon.example/');
  assert.deepEqual(data.openingHoursSpecification[0], {
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: ['Tuesday', 'Wednesday', 'Thursday', 'Friday'],
    opens: '09:00',
    closes: '18:30',
  });
  assert.ok(data.sameAs.length === 2);
});

test('legal pages exist, are linked from the footer and say they are placeholders', async (t) => {
  const app = await makeApp(t);
  const home = (await app.inject({ url: '/' })).body;
  for (const [path, heading] of [
    ['/impressum', 'Impressum'],
    ['/datenschutz', 'Datenschutzerklärung'],
  ]) {
    assert.match(home, new RegExp(`href="${path}"`));
    const res = await app.inject({ url: path });
    assert.equal(res.statusCode, 200);
    assert.match(res.body, new RegExp(`<h1>${heading}</h1>`));
    assert.match(res.body, /Platzhalter/);
    assert.match(res.body, new RegExp(`<link rel="canonical" href="https://salon\\.example${path}">`));
  }
});

test('sitemap and robots', async (t) => {
  const app = await makeApp(t);
  const sitemap = await app.inject({ url: '/sitemap.xml' });
  assert.equal(sitemap.statusCode, 200);
  assert.match(sitemap.headers['content-type'], /xml/);
  for (const loc of ['https://salon.example/', 'https://salon.example/impressum', 'https://salon.example/datenschutz']) {
    assert.match(sitemap.body, new RegExp(`<loc>${loc}</loc>`));
  }
  const robots = await app.inject({ url: '/robots.txt' });
  assert.match(robots.body, /Disallow: \/admin/);
  assert.match(robots.body, /Sitemap: https:\/\/salon\.example\/sitemap\.xml/);
});

test('unknown pages answer 404 in German, uploaded files are served as WebP', async (t) => {
  const app = await makeApp(t);
  const missing = await app.inject({ url: '/gibt-es-nicht' });
  assert.equal(missing.statusCode, 404);
  assert.match(missing.body, /Seite nicht gefunden/);

  const img = await image(app);
  const file = await app.inject({ url: `/media/${img.id}-480.webp` });
  assert.equal(file.statusCode, 200);
  assert.equal(file.headers['content-type'], 'image/webp');
  assert.match(file.headers['cache-control'], /immutable/);

  const traversal = await app.inject({ url: '/media/..%2fsite.db' });
  assert.equal(traversal.statusCode, 404);
});

test('every page sends the security headers', async (t) => {
  const app = await makeApp(t);
  for (const url of ['/', '/impressum', '/admin/anmelden']) {
    const res = await app.inject({ url });
    assert.match(res.headers['content-security-policy'], /default-src 'self'/);
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
  }
});

test('the 404 page keeps the menu', async (t) => {
  const app = await makeApp(t);
  await fill(app);
  const res = await app.inject({ url: '/gibt-es-nicht' });
  assert.equal(res.statusCode, 404);
  assert.match(res.body, /href="\/#preise"/);
});

test('a server error on the public site is a German page, not JSON', async (t) => {
  const app = await makeApp(t);
  app.content.listNews = () => {
    throw new Error('Datenbank kaputt');
  };
  const res = await app.inject({ url: '/' });
  assert.equal(res.statusCode, 500);
  assert.match(res.headers['content-type'], /text\/html/);
  assert.match(res.body, /Entschuldigung/);
  assert.doesNotMatch(res.body, /Datenbank kaputt/);
});
