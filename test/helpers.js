import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import argon2 from 'argon2';
import sharp from 'sharp';
import { buildApp } from '../src/app.js';

export const ADMIN = { username: 'yasemin', password: 'richtig-geheim-123' };
let passwordHash;

export async function makeApp(t, overrides = {}) {
  passwordHash ??= await argon2.hash(ADMIN.password);
  const dataDir = mkdtempSync(path.join(tmpdir(), 'hby-test-'));
  const app = await buildApp({
    dataDir,
    adminUser: ADMIN.username,
    adminPasswordHash: passwordHash,
    cookieSecure: false,
    siteUrl: 'https://salon.example',
    logger: false,
    ...overrides,
  });
  t.after(async () => {
    await app.close();
    rmSync(dataDir, { recursive: true, force: true });
  });
  return app;
}

export function form(fields) {
  return {
    payload: new URLSearchParams(fields).toString(),
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
  };
}

// Builds a multipart body by hand, in the order given, like a browser does with
// the fields of a form in document order.
export function multipart(parts) {
  const boundary = '----hbytest' + Math.random().toString(16).slice(2);
  const chunks = [];
  for (const [name, value] of parts) {
    if (value && typeof value === 'object' && 'data' in value) {
      chunks.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${name}"; filename="${value.filename ?? 'foto.jpg'}"\r\nContent-Type: ${value.type ?? 'image/jpeg'}\r\n\r\n`));
      chunks.push(value.data, Buffer.from('\r\n'));
    } else {
      chunks.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`));
    }
  }
  chunks.push(Buffer.from(`--${boundary}--\r\n`));
  return { payload: Buffer.concat(chunks), headers: { 'content-type': `multipart/form-data; boundary=${boundary}` } };
}

export function cookieHeader(res) {
  const raw = [res.headers['set-cookie']].flat().filter(Boolean);
  return raw.map((c) => c.split(';')[0]).join('; ');
}

export function csrfFrom(html) {
  const match = /name="_csrf" value="([^"]+)"/.exec(html);
  if (!match) throw new Error('no CSRF token on page');
  return match[1];
}

export async function login(app) {
  const res = await app.inject({ method: 'POST', url: '/admin/anmelden', ...form(ADMIN) });
  if (res.statusCode !== 303) throw new Error(`login failed: ${res.statusCode}`);
  const cookie = cookieHeader(res);
  const page = await app.inject({ url: '/admin', headers: { cookie } });
  return { cookie, csrf: csrfFrom(page.body) };
}

// Logged-in helpers: post a urlencoded or multipart form with the CSRF token first.
export function postForm(app, session, url, fields = {}) {
  const f = form({ _csrf: session.csrf, ...fields });
  return app.inject({ method: 'POST', url, payload: f.payload, headers: { ...f.headers, cookie: session.cookie } });
}

export function postMultipart(app, session, url, parts = []) {
  const m = multipart([['_csrf', session.csrf], ...parts]);
  return app.inject({ method: 'POST', url, payload: m.payload, headers: { ...m.headers, cookie: session.cookie } });
}

export async function jpeg(width = 1200, height = 800, color = '#a33') {
  const data = await sharp({ create: { width, height, channels: 3, background: color } }).jpeg().toBuffer();
  return { data, filename: 'foto.jpg', type: 'image/jpeg' };
}
