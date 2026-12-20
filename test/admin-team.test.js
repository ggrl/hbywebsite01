import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { makeApp, login, postMultipart, postForm, jpeg } from './helpers.js';

async function addMember(app, session, name, withPhoto = true) {
  const parts = [
    ['name', name],
    ['role', 'Friseurin'],
    ['bio', 'Liebt Farbe.'],
  ];
  if (withPhoto) parts.push(['photo', await jpeg(800, 1000)]);
  return postMultipart(app, session, '/admin/team/neu', parts);
}

const names = (app) => app.db.prepare('SELECT name FROM team ORDER BY position').all().map((r) => r.name);

test('team: a new member needs a photo', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  const res = await addMember(app, session, 'Anna', false);
  assert.equal(res.statusCode, 400);
  assert.match(res.body, /Bitte wählen Sie ein Foto aus/);
  assert.match(res.body, /value="Anna"/);
});

test('team: members keep the order they were added in and can be moved', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  for (const name of ['Anna', 'Berna', 'Clara']) assert.equal((await addMember(app, session, name)).statusCode, 303);
  assert.deepEqual(names(app), ['Anna', 'Berna', 'Clara']);

  const clara = app.db.prepare("SELECT id FROM team WHERE name = 'Clara'").get().id;
  const res = await postForm(app, session, `/admin/team/${clara}/hoch`);
  assert.equal(res.statusCode, 303);
  assert.equal(res.headers.location, `/admin/team#eintrag-${clara}`);
  assert.deepEqual(names(app), ['Anna', 'Clara', 'Berna']);

  const anna = app.db.prepare("SELECT id FROM team WHERE name = 'Anna'").get().id;
  await postForm(app, session, `/admin/team/${anna}/hoch`);
  assert.deepEqual(names(app), ['Anna', 'Clara', 'Berna'], 'the first one cannot move further up');
  await postForm(app, session, `/admin/team/${anna}/runter`);
  assert.deepEqual(names(app), ['Clara', 'Anna', 'Berna']);

  const list = await app.inject({ url: '/admin/team', headers: { cookie: session.cookie } });
  assert.ok(list.body.indexOf('Clara') < list.body.indexOf('Anna'));
});

test('team: editing without a new photo keeps the photo', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  await addMember(app, session, 'Anna');
  const before = app.db.prepare('SELECT * FROM team').get();
  const res = await postMultipart(app, session, `/admin/team/${before.id}`, [
    ['name', 'Anna K.'],
    ['role', 'Inhaberin'],
    ['bio', ''],
  ]);
  assert.equal(res.statusCode, 303);
  const after = app.db.prepare('SELECT * FROM team').get();
  assert.equal(after.name, 'Anna K.');
  assert.equal(after.bio, '');
  assert.equal(after.photo_id, before.photo_id);
});

test('team: removing a member deletes the photo files', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  await addMember(app, session, 'Anna');
  const { id, photo_id } = app.db.prepare('SELECT * FROM team').get();
  const confirm = await app.inject({ url: `/admin/team/${id}/loeschen`, headers: { cookie: session.cookie } });
  assert.match(confirm.body, /Anna/);
  await postForm(app, session, `/admin/team/${id}/loeschen`);
  assert.deepEqual(names(app), []);
  assert.equal(existsSync(path.join(app.paths.uploads, `${photo_id}-480.webp`)), false);
});
