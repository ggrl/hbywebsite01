import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { makeApp, login, postMultipart, postForm, jpeg } from './helpers.js';

const order = (app) => app.db.prepare('SELECT id FROM gallery ORDER BY position').all().map((r) => r.id);

test('gallery: several photos in one upload are added in order', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  const res = await postMultipart(app, session, '/admin/galerie/hochladen', [
    ['photos', await jpeg(900, 600, '#111')],
    ['photos', await jpeg(900, 600, '#222')],
    ['photos', await jpeg(900, 600, '#333')],
  ]);
  assert.equal(res.statusCode, 303);
  assert.equal(res.headers.location, '/admin/galerie?ok=hochgeladen');
  assert.equal(order(app).length, 3);
  assert.equal(readdirSync(app.paths.uploads).length, 6);
});

test('gallery: a bad file is named, the good ones are kept', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  const res = await postMultipart(app, session, '/admin/galerie/hochladen', [
    ['photos', await jpeg()],
    ['photos', { data: Buffer.from('GIF89a'), filename: 'animation.gif', type: 'image/gif' }],
  ]);
  assert.equal(res.statusCode, 400);
  assert.match(res.body, /animation\.gif/);
  assert.match(res.body, /1 Foto wurde hochgeladen/);
  assert.equal(order(app).length, 1);
});

test('gallery: an oversized photo is named and the photos after it still arrive', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  const res = await postMultipart(app, session, '/admin/galerie/hochladen', [
    ['photos', { data: Buffer.alloc(15 * 1024 * 1024 + 1, 1), filename: 'riesig.jpg' }],
    ['photos', await jpeg()],
  ]);
  assert.equal(res.statusCode, 400);
  assert.match(res.body, /riesig\.jpg/);
  assert.match(res.body, /höchstens 15 MB/);
  assert.equal(order(app).length, 1);
});

test('gallery: more than 20 photos at once keeps the first 20 and says so', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  const photo = await jpeg(200, 200);
  const res = await postMultipart(app, session, '/admin/galerie/hochladen', Array.from({ length: 21 }, () => ['photos', photo]));
  assert.equal(res.statusCode, 400);
  assert.match(res.body, /20 Fotos wurden hochgeladen/);
  assert.match(res.body, /nur die ersten 20 Fotos/);
  assert.equal(order(app).length, 20);
});

test('gallery: uploading nothing asks for a photo', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  const res = await postMultipart(app, session, '/admin/galerie/hochladen', [['photos', { data: Buffer.alloc(0), filename: '' }]]);
  assert.equal(res.statusCode, 400);
  assert.match(res.body, /Bitte wählen Sie mindestens ein Foto aus/);
});

test('gallery: alt text, reorder and delete', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  await postMultipart(app, session, '/admin/galerie/hochladen', [
    ['photos', await jpeg()],
    ['photos', await jpeg()],
  ]);
  const [first, second] = order(app);

  let res = await postForm(app, session, `/admin/galerie/${first}`, { alt: 'Balayage in Karamell' });
  assert.equal(res.statusCode, 303);
  assert.equal(app.db.prepare('SELECT alt FROM gallery WHERE id = ?').get(first).alt, 'Balayage in Karamell');

  res = await postForm(app, session, `/admin/galerie/${second}/hoch`);
  assert.equal(res.headers.location, `/admin/galerie#eintrag-${second}`);
  assert.deepEqual(order(app), [second, first]);

  const { image_id } = app.db.prepare('SELECT image_id FROM gallery WHERE id = ?').get(first);
  const confirm = await app.inject({ url: `/admin/galerie/${first}/loeschen`, headers: { cookie: session.cookie } });
  assert.match(confirm.body, /wirklich löschen/i);
  await postForm(app, session, `/admin/galerie/${first}/loeschen`);
  assert.deepEqual(order(app), [second]);
  assert.equal(existsSync(path.join(app.paths.uploads, `${image_id}-480.webp`)), false);
});
