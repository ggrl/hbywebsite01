import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import sharp from 'sharp';
import { makeApp } from './helpers.js';
import { loadSeed, removeSeed } from '../src/seed.js';
import { processImage } from '../src/images.js';

const count = (app, table, where = '1') => app.db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${where}`).get().n;

test('the seed fills every section with the mock data the brief asks for', { timeout: 120000 }, async (t) => {
  const app = await makeApp(t);
  await loadSeed(app);
  assert.ok(count(app, 'news') >= 3 && count(app, 'news') <= 4);
  assert.ok(count(app, 'news', 'image_id IS NOT NULL') >= 2);
  assert.ok(count(app, 'team') >= 4 && count(app, 'team') <= 5);
  assert.ok(count(app, 'price_categories') >= 3 && count(app, 'price_categories') <= 4);
  assert.ok(count(app, 'prices') >= 12);
  assert.ok(count(app, 'gallery') >= 8 && count(app, 'gallery') <= 12);
  for (const table of ['news', 'team', 'price_categories', 'prices', 'gallery']) {
    assert.equal(count(app, table, 'seed = 0'), 0, `${table} rows are marked as seed`);
  }

  const html = (await app.inject({ url: '/' })).body;
  for (const id of ['aktuelles', 'team', 'preise', 'galerie']) assert.match(html, new RegExp(`<section id="${id}"`));
});

test('loading the seed twice does not duplicate it', { timeout: 120000 }, async (t) => {
  const app = await makeApp(t);
  await loadSeed(app);
  const files = readdirSync(app.paths.uploads).length;
  const before = ['news', 'team', 'price_categories', 'prices', 'gallery'].map((table) => count(app, table));
  await loadSeed(app);
  assert.deepEqual(['news', 'team', 'price_categories', 'prices', 'gallery'].map((table) => count(app, table)), before);
  assert.equal(readdirSync(app.paths.uploads).length, files);
});

test('removing the seed leaves real content alone and an otherwise empty CMS', { timeout: 120000 }, async (t) => {
  const app = await makeApp(t);
  await loadSeed(app);
  const c = app.content;
  const photo = await processImage(await sharp({ create: { width: 600, height: 800, channels: 3, background: '#933' } }).jpeg().toBuffer(), app.paths.uploads);
  c.createNews({ title: 'Echte Meldung', body: 'Echt.', date: '2026-12-01' });
  c.createTeamMember({ name: 'Echte Person', role: 'Friseurin', bio: '', photo });
  const seededCategory = app.db.prepare('SELECT id FROM price_categories WHERE seed = 1 ORDER BY position LIMIT 1').get().id;
  c.createPrice({ categoryId: seededCategory, name: 'Echter Preis', cents: 1000, fromPrice: false, note: '' });

  removeSeed(app);

  assert.deepEqual(app.db.prepare('SELECT title FROM news').all(), [{ title: 'Echte Meldung' }]);
  assert.deepEqual(app.db.prepare('SELECT name FROM team').all(), [{ name: 'Echte Person' }]);
  assert.deepEqual(app.db.prepare('SELECT name FROM prices').all(), [{ name: 'Echter Preis' }]);
  assert.equal(count(app, 'price_categories'), 1, 'a seeded category holding a real price is kept');
  assert.equal(count(app, 'gallery'), 0);
  assert.equal(count(app, 'images'), 1);
  assert.equal(readdirSync(app.paths.uploads).filter((f) => !f.startsWith(photo.id)).length, 0, 'seed image files are deleted');
});

test('mock entries edited in the CMS count as real content and stay', { timeout: 120000 }, async (t) => {
  const app = await makeApp(t);
  await loadSeed(app);
  const c = app.content;
  const member = app.db.prepare('SELECT id FROM team WHERE seed = 1 ORDER BY position LIMIT 1').get().id;
  c.updateTeamMember(member, { name: 'Yasemin Aydın', role: 'Inhaberin', bio: 'Echter Text.' });
  const news = app.db.prepare('SELECT * FROM news WHERE seed = 1 LIMIT 1').get();
  c.updateNews(news.id, { title: 'Echter Titel', body: news.body, date: news.date });
  const price = app.db.prepare('SELECT * FROM prices WHERE seed = 1 LIMIT 1').get();
  c.updatePrice(price.id, { categoryId: price.category_id, name: 'Echter Preis', cents: 4000, fromPrice: false, note: '' });
  const category = app.db.prepare('SELECT id FROM price_categories WHERE seed = 1 ORDER BY position DESC LIMIT 1').get().id;
  c.updateCategory(category, { name: 'Echte Kategorie' });
  const photo = app.db.prepare('SELECT id FROM gallery WHERE seed = 1 LIMIT 1').get().id;
  c.updateGalleryAlt(photo, 'Echte Beschreibung');

  removeSeed(app);

  assert.deepEqual(app.db.prepare('SELECT bio FROM team').all(), [{ bio: 'Echter Text.' }]);
  assert.deepEqual(app.db.prepare('SELECT title FROM news').all(), [{ title: 'Echter Titel' }]);
  assert.deepEqual(app.db.prepare('SELECT name FROM prices').all(), [{ name: 'Echter Preis' }]);
  assert.ok(app.db.prepare("SELECT 1 FROM price_categories WHERE name = 'Echte Kategorie'").get());
  assert.deepEqual(app.db.prepare('SELECT alt FROM gallery').all(), [{ alt: 'Echte Beschreibung' }]);
});

test('loading the seed again reuses a mock category that was kept', { timeout: 120000 }, async (t) => {
  const app = await makeApp(t);
  await loadSeed(app);
  const first = app.db.prepare('SELECT id, name FROM price_categories ORDER BY position LIMIT 1').get();
  app.content.createPrice({ categoryId: first.id, name: 'Echter Preis', cents: 1000, fromPrice: false, note: '' });
  await loadSeed(app);
  assert.equal(count(app, 'price_categories', `name = '${first.name}'`), 1);
  assert.ok(app.db.prepare("SELECT 1 FROM prices WHERE name = 'Echter Preis'").get());
});
