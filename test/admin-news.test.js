import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { makeApp, login, postMultipart, postForm, jpeg } from './helpers.js';

function files(app, imageId) {
  return ['480', '960'].map((w) => path.join(app.paths.uploads, `${imageId}-${w}.webp`));
}

async function createNews(app, session, fields = {}, image) {
  const parts = Object.entries({ title: 'Neue Öffnungszeiten', body: 'Ab März länger geöffnet.', date: '2026-03-01', ...fields });
  if (image) parts.push(['image', image]);
  return postMultipart(app, session, '/admin/aktuelles/neu', parts);
}

test('news: create with image, list it, and find the files', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  const res = await createNews(app, session, {}, await jpeg(1200, 800));
  assert.equal(res.statusCode, 303);
  assert.equal(res.headers.location, '/admin/aktuelles?ok=gespeichert');

  const row = app.db.prepare('SELECT * FROM news').get();
  assert.equal(row.title, 'Neue Öffnungszeiten');
  assert.equal(row.date, '2026-03-01');
  assert.ok(files(app, row.image_id).every(existsSync));

  const list = await app.inject({ url: '/admin/aktuelles?ok=gespeichert', headers: { cookie: session.cookie } });
  assert.match(list.body, /Neue Öffnungszeiten/);
  assert.match(list.body, /Gespeichert/);
});

test('news: the list is newest first', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  await createNews(app, session, { title: 'Alt', date: '2025-01-01' });
  await createNews(app, session, { title: 'Neu', date: '2026-06-01' });
  const list = await app.inject({ url: '/admin/aktuelles', headers: { cookie: session.cookie } });
  assert.ok(list.body.indexOf('Neu') < list.body.indexOf('Alt'));
});

test('news: missing fields are reported in German and the input is kept', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  const res = await createNews(app, session, { title: '', body: 'Text bleibt erhalten', date: 'gestern' });
  assert.equal(res.statusCode, 400);
  assert.match(res.body, /Bitte füllen Sie dieses Feld aus/);
  assert.match(res.body, /Bitte wählen Sie ein gültiges Datum/);
  assert.match(res.body, /Text bleibt erhalten/);
  assert.equal(app.db.prepare('SELECT COUNT(*) AS n FROM news').get().n, 0);
});

test('news: a file that is not an image is refused and nothing is saved', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  const res = await createNews(app, session, {}, { data: Buffer.from('<?php echo 1; ?>'), filename: 'bild.jpg', type: 'image/jpeg' });
  assert.equal(res.statusCode, 400);
  assert.match(res.body, /JPG, PNG oder WebP/);
  assert.equal(app.db.prepare('SELECT COUNT(*) AS n FROM news').get().n, 0);
});

test('news: an image over 15 MB is refused', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  const big = { data: Buffer.alloc(15 * 1024 * 1024 + 1, 1), filename: 'riesig.jpg', type: 'image/jpeg' };
  const res = await createNews(app, session, {}, big);
  assert.equal(res.statusCode, 400);
  assert.match(res.body, /höchstens 15 MB/);
  assert.equal(app.db.prepare('SELECT COUNT(*) AS n FROM news').get().n, 0);
});

test('news: edit text, replace the image, then remove it', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  await createNews(app, session, {}, await jpeg());
  const { id, image_id: firstImage } = app.db.prepare('SELECT * FROM news').get();

  const form = await app.inject({ url: `/admin/aktuelles/${id}`, headers: { cookie: session.cookie } });
  assert.match(form.body, /value="Neue Öffnungszeiten"/);

  let res = await postMultipart(app, session, `/admin/aktuelles/${id}`, [
    ['title', 'Geänderter Titel'],
    ['body', 'Neuer Text'],
    ['date', '2026-04-02'],
    ['image', await jpeg(1000, 1000, '#3a3')],
  ]);
  assert.equal(res.statusCode, 303);
  const changed = app.db.prepare('SELECT * FROM news WHERE id = ?').get(id);
  assert.equal(changed.title, 'Geänderter Titel');
  assert.notEqual(changed.image_id, firstImage);
  assert.ok(files(app, firstImage).every((f) => !existsSync(f)), 'old image files are deleted');
  assert.equal(app.db.prepare('SELECT COUNT(*) AS n FROM images').get().n, 1);

  res = await postMultipart(app, session, `/admin/aktuelles/${id}`, [
    ['title', 'Geänderter Titel'],
    ['body', 'Neuer Text'],
    ['date', '2026-04-02'],
    ['removeImage', '1'],
  ]);
  assert.equal(res.statusCode, 303);
  assert.equal(app.db.prepare('SELECT image_id FROM news WHERE id = ?').get(id).image_id, null);
  assert.equal(app.db.prepare('SELECT COUNT(*) AS n FROM images').get().n, 0);
});

test('news: delete asks first, then removes the entry and its image', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  await createNews(app, session, {}, await jpeg());
  const { id, image_id } = app.db.prepare('SELECT * FROM news').get();

  const confirm = await app.inject({ url: `/admin/aktuelles/${id}/loeschen`, headers: { cookie: session.cookie } });
  assert.equal(confirm.statusCode, 200);
  assert.match(confirm.body, /wirklich löschen/i);
  assert.match(confirm.body, /Neue Öffnungszeiten/);

  const res = await postForm(app, session, `/admin/aktuelles/${id}/loeschen`);
  assert.equal(res.headers.location, '/admin/aktuelles?ok=geloescht');
  assert.equal(app.db.prepare('SELECT COUNT(*) AS n FROM news').get().n, 0);
  assert.ok(files(app, image_id).every((f) => !existsSync(f)));
});

test('news: unknown entries give a 404 page', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  for (const url of ['/admin/aktuelles/999', '/admin/aktuelles/abc', '/admin/aktuelles/999/loeschen']) {
    const res = await app.inject({ url, headers: { cookie: session.cookie } });
    assert.equal(res.statusCode, 404, url);
    assert.match(res.body, /nicht gefunden/);
  }
});

test('news: markup in a title is shown as text', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  await createNews(app, session, { title: '<img src=x onerror=alert(1)>' });
  const list = await app.inject({ url: '/admin/aktuelles', headers: { cookie: session.cookie } });
  assert.doesNotMatch(list.body, /<img src=x/);
  assert.match(list.body, /&lt;img src=x onerror=alert\(1\)&gt;/);
});

test('news: a ticked "Bild entfernen" stays ticked when the form comes back with an error', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  await createNews(app, session, {}, await jpeg());
  const { id } = app.db.prepare('SELECT id FROM news').get();
  const res = await postMultipart(app, session, `/admin/aktuelles/${id}`, [
    ['title', ''],
    ['body', 'x'],
    ['date', '2026-04-02'],
    ['removeImage', '1'],
  ]);
  assert.equal(res.statusCode, 400);
  assert.match(res.body, /name="removeImage" value="1" checked/);
});
