import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');

export function dataPaths(dataDir) {
  return {
    database: path.join(dataDir, 'site.db'),
    uploads: path.join(dataDir, 'uploads'),
  };
}

export function openDb(dataDir) {
  const paths = dataPaths(dataDir);
  mkdirSync(paths.uploads, { recursive: true });
  const db = new Database(paths.database);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(schema);
  return db;
}
