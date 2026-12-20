// Loads the mock content (npm run seed) or removes it again (npm run seed:remove).
// Real content entered in the CMS is never touched.
import { loadConfig } from '../src/config.js';
import { openDb, dataPaths } from '../src/db.js';
import { createContent } from '../src/content.js';
import { loadSeed, removeSeed } from '../src/seed.js';

const config = loadConfig();
const db = openDb(config.dataDir);
const paths = dataPaths(config.dataDir);
const app = { db, paths, content: createContent(db, paths.uploads) };

if (process.argv[2] === 'remove') {
  removeSeed(app);
  console.log('Beispielinhalte entfernt. Eigene Inhalte bleiben erhalten.');
} else {
  await loadSeed(app);
  console.log('Beispielinhalte geladen. Entfernen mit: npm run seed:remove');
}
db.close();
