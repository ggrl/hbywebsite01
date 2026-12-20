// Sets the admin login: asks for a username and a password and stores the username
// and an argon2 hash of the password in .env. The password itself is never stored.
//   npm run set-password
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { parseEnv } from 'node:util';
import argon2 from 'argon2';
import Database from 'better-sqlite3';
import { loadConfig } from '../src/config.js';
import { dataPaths } from '../src/db.js';
import { setEnvValues } from '../src/env-file.js';

const envPath = new URL('../.env', import.meta.url);
const current = existsSync(envPath) ? readFileSync(envPath, 'utf8') : '';

function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      // Print the question, then swallow the echo of every typed character.
      rl._writeToOutput = (text) => {
        if (text.includes(question)) process.stdout.write(question);
      };
    }
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer);
    });
  });
}

const previousUser = parseEnv(current).ADMIN_USER;
const username = (await ask(`Benutzername${previousUser ? ` [${previousUser}]` : ''}: `)).trim() || previousUser;
if (!username || !/^[A-Za-z0-9._-]{3,40}$/.test(username)) {
  console.error('Der Benutzername muss 3 bis 40 Zeichen lang sein (Buchstaben, Ziffern, Punkt, Bindestrich, Unterstrich).');
  process.exit(1);
}

const password = await ask('Neues Passwort (mindestens 12 Zeichen): ', { hidden: true });
if (password.length < 12) {
  console.error('Das Passwort ist zu kurz. Bitte mindestens 12 Zeichen verwenden.');
  process.exit(1);
}
const repeat = await ask('Passwort wiederholen: ', { hidden: true });
if (repeat !== password) {
  console.error('Die beiden Passwörter stimmen nicht überein. Es wurde nichts geändert.');
  process.exit(1);
}

const hash = await argon2.hash(password, { type: argon2.argon2id });
writeFileSync(envPath, setEnvValues(current, { ADMIN_USER: username, ADMIN_PASSWORD_HASH: hash }));
// The hash is not the password, but there is no reason for anyone else to read it.
chmodSync(envPath, 0o600);

// A new password must also lock out anyone who is still logged in with the old one.
const { database } = dataPaths(loadConfig({ ...process.env, ...parseEnv(current) }).dataDir);
if (existsSync(database)) {
  const db = new Database(database);
  db.prepare('DELETE FROM sessions').run();
  db.close();
}
console.log('Gespeichert in .env. Alle bisherigen Anmeldungen sind beendet.');
console.log('Bitte den Server neu starten, damit das neue Passwort gilt.');
