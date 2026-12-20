import { buildApp } from './app.js';
import { loadConfig } from './config.js';

const config = loadConfig();
const app = await buildApp({ ...config, logger: { level: config.production ? 'info' : 'warn' } });

if (!config.adminUser || !config.adminPasswordHash) {
  app.log.warn('Kein Admin-Zugang eingerichtet. Bitte "npm run set-password" ausführen und den Server neu starten.');
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    await app.close();
    process.exit(0);
  });
}

await app.listen({ port: config.port, host: config.host });
console.log(`Website läuft auf ${config.siteUrl} (Verwaltung: ${config.siteUrl}/admin)`);
