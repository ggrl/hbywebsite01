import { test } from 'node:test';
import assert from 'node:assert/strict';
import { notice, validate } from '../src/routes/admin/forms.js';

test('line breaks count as one character, like the browser counts them', () => {
  const { values, errors } = validate({ bio: 'ab\r\ncd' }, { bio: { max: 5, required: true } });
  assert.deepEqual(errors, {});
  assert.equal(values.bio, 'ab\ncd');
});

test('only known notices are shown', () => {
  assert.match(notice({ query: { ok: 'gespeichert' } }), /Gespeichert/);
  for (const ok of ['constructor', '__proto__', 'toString', 'unbekannt']) assert.equal(notice({ query: { ok } }), null, ok);
});
