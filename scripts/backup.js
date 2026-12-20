// Creates a backup of all content (database and images) as one .tar.gz file.
//   npm run backup                 -> backups/haarstyle-backup-<date>.tar.gz
//   npm run backup -- /some/folder -> /some/folder/haarstyle-backup-<date>.tar.gz
import path from 'node:path';
import { loadConfig } from '../src/config.js';
import { createBackup } from '../src/backup.js';

const config = loadConfig();
const outDir = path.resolve(process.argv[2] ?? 'backups');
const file = await createBackup(config.dataDir, outDir);
console.log(`Sicherung erstellt: ${file}`);
