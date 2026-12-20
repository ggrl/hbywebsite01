import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseEnv } from 'node:util';
import argon2 from 'argon2';
import { setEnvValues } from '../src/env-file.js';

test('an argon2 hash written to .env reads back unchanged', async () => {
  const hash = await argon2.hash('ein-langes-passwort');
  const text = setEnvValues('', { ADMIN_USER: 'yasemin', ADMIN_PASSWORD_HASH: hash });
  const parsed = parseEnv(text);
  assert.equal(parsed.ADMIN_USER, 'yasemin');
  assert.equal(parsed.ADMIN_PASSWORD_HASH, hash);
  assert.ok(await argon2.verify(parsed.ADMIN_PASSWORD_HASH, 'ein-langes-passwort'));
});

test('existing values are replaced in place and other lines are kept', () => {
  const before = '# Kommentar\nSITE_URL=https://salon.example\nADMIN_USER=alt\nPORT=3000\n';
  const after = setEnvValues(before, { ADMIN_USER: 'neu', ADMIN_PASSWORD_HASH: 'x' });
  assert.equal(after, "# Kommentar\nSITE_URL=https://salon.example\nADMIN_USER='neu'\nPORT=3000\nADMIN_PASSWORD_HASH='x'\n");
});
