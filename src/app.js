import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Fastify from 'fastify';
import fastifyCookie from '@fastify/cookie';
import fastifyFormbody from '@fastify/formbody';
import fastifyMultipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import { Eta } from 'eta';
import { openDb, dataPaths } from './db.js';
import { createContent } from './content.js';
import { createAuth } from './auth.js';
import { MAX_UPLOAD_BYTES, imageUrl, imageUrlUpTo, srcset, thumbUrl } from './images.js';
import * as format from './format.js';
import { salon, mapsUrl } from './salon.js';
import { adminRoutes } from './routes/admin/index.js';
import { pageData, publicRoutes } from './routes/public.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(root, '..', 'public');

const CSP = [
  "default-src 'self'",
  "img-src 'self' data:",
  "script-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

export async function buildApp(config) {
  const app = Fastify({
    logger: config.logger ?? true,
    // Caddy on the same machine forwards the client address; nobody else is trusted to.
    trustProxy: 'loopback',
  });

  const db = openDb(config.dataDir);
  const paths = dataPaths(config.dataDir);
  const auth = createAuth(db, config);
  app.decorate('db', db);
  app.decorate('config', config);
  app.decorate('paths', paths);
  app.decorate('auth', auth);
  app.decorate('content', createContent(db, paths.uploads));
  app.addHook('onClose', async () => db.close());

  // Kept so tests can check every admin route for login and CSRF protection.
  const routeList = [];
  app.decorate('routeList', routeList);
  app.addHook('onRoute', (route) => {
    for (const method of [route.method].flat()) routeList.push({ method, url: route.url, config: route.config });
  });

  // Set before any route exists, the static file routes included: a route keeps the
  // error handler in place when it is created. The admin area has its own error page.
  app.setErrorHandler((error, request, reply) => {
    const status = error.statusCode >= 400 && error.statusCode < 500 ? error.statusCode : 500;
    if (status === 500) request.log.error(error);
    return reply.view('public/error', { title: 'Fehler', navBase: '/', sections: [] }, status);
  });

  // Only the two body types the forms send are accepted. Without Fastify's default
  // JSON parser, a login field can only ever be a string (or a list of strings).
  app.removeAllContentTypeParsers();
  await app.register(fastifyCookie);
  await app.register(fastifyFormbody);
  // Oversized files are reported per file (part.file.truncated) instead of failing the
  // whole request, so one large photo does not cost the others in a gallery upload.
  await app.register(fastifyMultipart, {
    throwFileSizeLimit: false,
    limits: { fileSize: MAX_UPLOAD_BYTES, files: 20, fields: 20, fieldSize: 20000 },
  });
  await app.register(fastifyStatic, { root: publicDir, prefix: '/assets/', maxAge: '365d', immutable: true });
  await app.register(fastifyStatic, {
    root: paths.uploads,
    prefix: '/media/',
    decorateReply: false,
    maxAge: '365d',
    immutable: true,
  });

  app.addHook('onRequest', async (request, reply) => {
    reply.header('content-security-policy', CSP);
    reply.header('x-content-type-options', 'nosniff');
    reply.header('referrer-policy', 'strict-origin-when-cross-origin');
  });

  const eta = new Eta({ views: path.join(root, 'views'), cache: config.production === true });
  const assetVersions = new Map();
  // Asset URLs carry a content hash, so browsers may cache them forever.
  function asset(file) {
    let version = assetVersions.get(file);
    if (!version) {
      version = createHash('sha256').update(readFileSync(path.join(publicDir, file))).digest('hex').slice(0, 10);
      if (config.production) assetVersions.set(file, version);
    }
    return `/assets/${file}?v=${version}`;
  }
  app.decorate('asset', asset);
  // errorAttrs links an input to its error message for screen readers.
  const errorAttrs = (errors, name) => (errors?.[name] ? ` aria-invalid="true" aria-describedby="fehler-${name}"` : '');
  const helpers = { ...format, asset, imageUrl, imageUrlUpTo, srcset, thumbUrl, errorAttrs, salon, mapsUrl, siteUrl: config.siteUrl };
  app.decorateRequest('session', null);
  app.decorateRequest('formParts', null);
  app.decorateReply('view', function view(template, data = {}, status = 200) {
    const html = eta.render(template, { ...helpers, csrf: this.request.session?.csrf, ...data });
    return this.code(status).type('text/html; charset=utf-8').send(html);
  });

  await app.register(publicRoutes);
  await app.register(adminRoutes, { prefix: '/admin' });

  app.setNotFoundHandler((request, reply) =>
    reply.view('public/not-found', { ...pageData(app.content), navBase: '/', title: 'Seite nicht gefunden' }, 404),
  );


  return app;
}
