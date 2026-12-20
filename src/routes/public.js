import { readFileSync } from 'node:fs';

const favicon = readFileSync(new URL('../../public/favicon.svg', import.meta.url));

export async function publicRoutes(app) {
  app.get('/favicon.svg', async (request, reply) =>
    reply.type('image/svg+xml').header('cache-control', 'public, max-age=86400').send(favicon),
  );

  app.get('/robots.txt', async (request, reply) =>
    reply.type('text/plain; charset=utf-8').send(`User-agent: *\nDisallow: /admin\n\nSitemap: ${app.config.siteUrl}/sitemap.xml\n`),
  );
}
