import { execFile } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import Database from 'better-sqlite3';
import { dataPaths } from './db.js';

const run = promisify(execFile);

// Writes one .tar.gz with a consistent snapshot of the database (SQLite's online
// backup, safe while the website runs) and all uploaded images.
export async function createBackup(dataDir, outDir) {
  const paths = dataPaths(dataDir);
  mkdirSync(outDir, { recursive: true });
  const staging = mkdtempSync(path.join(tmpdir(), 'haarstyle-backup-'));
  try {
    const db = new Database(paths.database);
    await db.backup(path.join(staging, 'site.db'));
    db.close();
    // Login sessions are not content: a copy of a backup must not open the CMS.
    // VACUUM rewrites the file so the deleted tokens are not left in free pages.
    const copy = new Database(path.join(staging, 'site.db'));
    copy.prepare('DELETE FROM sessions').run();
    copy.exec('VACUUM');
    copy.close();
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    const file = path.join(outDir, `haarstyle-backup-${stamp}.tar.gz`);
    await run('tar', ['-czf', file, '-C', staging, 'site.db', '-C', dataDir, 'uploads']);
    chmodSync(file, 0o600);
    return file;
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
}
