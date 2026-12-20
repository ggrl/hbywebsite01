import { buildApp } from './app.js';
import { loadConfig } from './config.js';

const config = loadConfig();
const app = await buildApp({ ...config, logger: { level: config.production ? 'info' : 'warn' } });

if (!config.adminUser || !config.adminPasswordHash) {
  app.log.warn('Kein Admin-Zugang eingerichtet. Bitte "npm run set-password" ausführen und den Server neu starten.');
}

if (config.production && !process.env.SITE_URL) {
  app.log.warn('SITE_URL fehlt in .env: Links für Suchmaschinen und Vorschaubilder zeigen sonst auf localhost.');
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    await app.close();
    process.exit(0);
  });
}

await app.listen({ port: config.port, host: config.host });
console.log(`Website läuft auf ${config.siteUrl} (Verwaltung: ${config.siteUrl}/admin)`);
