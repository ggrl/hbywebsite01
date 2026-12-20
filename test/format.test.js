import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml, paragraphs, parsePrice, formatPrice, priceInput, formatDate, isIsoDate } from '../src/format.js';

test('escapeHtml escapes all markup characters', () => {
  assert.equal(escapeHtml(`<a href="x" title='y'>&</a>`), '&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
});

test('paragraphs splits on blank lines, keeps single line breaks and escapes', () => {
  const html = paragraphs('Erste Zeile\nzweite Zeile\r\n\r\n\n<script>x</script>');
  assert.equal(html, '<p>Erste Zeile<br>zweite Zeile</p>\n<p>&lt;script&gt;x&lt;/script&gt;</p>');
});

test('paragraphs of empty text is empty', () => {
  assert.equal(paragraphs('  \n '), '');
});

test('parsePrice accepts German and plain notations', () => {
  assert.equal(parsePrice('45'), 4500);
  assert.equal(parsePrice('45,5'), 4550);
  assert.equal(parsePrice('45,50 €'), 4550);
  assert.equal(parsePrice(' 7.90 '), 790);
  assert.equal(parsePrice('120,-'), 12000);
});

test('parsePrice rejects nonsense', () => {
  for (const bad of ['', 'abc', '-5', '1,234', '45,555', '99999']) {
    assert.equal(parsePrice(bad), null, bad);
  }
});

test('formatPrice shows cents only when needed, with a non-breaking space', () => {
  assert.equal(formatPrice(4500), '45\u00a0€');
  assert.equal(formatPrice(4550), '45,50\u00a0€');
  assert.equal(formatPrice(4500, true), 'ab 45\u00a0€');
});

test('priceInput turns cents back into what the form field shows', () => {
  assert.equal(priceInput(4500), '45');
  assert.equal(priceInput(790), '7,90');
});

test('formatDate writes a German date', () => {
  assert.equal(formatDate('2026-03-05'), '5. März 2026');
});

test('isIsoDate accepts real calendar dates only', () => {
  assert.equal(isIsoDate('2026-02-28'), true);
  assert.equal(isIsoDate('2026-02-30'), false);
  assert.equal(isIsoDate('28.02.2026'), false);
});
