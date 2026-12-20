import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import sharp from 'sharp';
import { makeApp, login } from './helpers.js';
import { createBackup } from '../src/backup.js';
import { processImage } from '../src/images.js';

test('a backup holds the database and every uploaded image, and restores', async (t) => {
  const app = await makeApp(t);
  const image = await processImage(await sharp({ create: { width: 1000, height: 800, channels: 3, background: '#555' } }).jpeg().toBuffer(), app.paths.uploads);
  app.content.createNews({ title: 'Gesichert', body: 'x', date: '2026-12-20', image });
  const { cookie } = await login(app);
  const token = cookie.split('=')[1];

  const out = mkdtempSync(path.join(tmpdir(), 'hby-backup-'));
  const restore = mkdtempSync(path.join(tmpdir(), 'hby-restore-'));
  t.after(() => {
    rmSync(out, { recursive: true, force: true });
    rmSync(restore, { recursive: true, force: true });
  });

  const file = await createBackup(app.config.dataDir, out);
  assert.match(path.basename(file), /^haarstyle-backup-\d{4}-\d{2}-\d{2}-\d{6}\.tar\.gz$/);
  assert.equal(statSync(file).mode & 0o777, 0o600, 'only the owner may read a backup');

  const listing = execFileSync('tar', ['-tzf', file], { encoding: 'utf8' }).trim().split('\n');
  assert.ok(listing.every((entry) => entry === 'site.db' || entry.startsWith('uploads/')), listing.join(', '));

  execFileSync('tar', ['-xzf', file, '-C', restore]);
  const db = new Database(path.join(restore, 'site.db'), { readonly: true });
  assert.equal(db.prepare('SELECT title FROM news').get().title, 'Gesichert');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n, 0, 'no login tokens in a backup');
  assert.equal(readFileSync(path.join(restore, 'site.db')).includes(token), false, 'not even in free pages of the file');
  db.close();
  assert.deepEqual(readdirSync(path.join(restore, 'uploads')).sort(), readdirSync(app.paths.uploads).sort());
});
