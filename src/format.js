const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

// News text is plain text: a blank line starts a new paragraph, a single line
// break stays a line break. No markup from the CMS ever reaches the page.
export function paragraphs(text) {
  const normalized = String(text).replace(/\r\n?/g, '\n').trim();
  if (!normalized) return '';
  return normalized
    .split(/\n\s*\n/)
    .map((p) => `<p>${escapeHtml(p.trim()).replace(/\n/g, '<br>')}</p>`)
    .join('\n');
}

export function parsePrice(input) {
  const cleaned = String(input).replace(/€/g, '').replace(/,-$/, '').trim();
  const match = /^(\d{1,4})(?:[.,](\d{1,2}))?$/.exec(cleaned);
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? '0').padEnd(2, '0'));
}

export function priceInput(cents) {
  const euros = Math.floor(cents / 100);
  const rest = cents % 100;
  return rest ? `${euros},${String(rest).padStart(2, '0')}` : String(euros);
}

export function formatPrice(cents, fromPrice = false) {
  return `${fromPrice ? 'ab ' : ''}${priceInput(cents)}\u00a0€`;
}

const DATE_FORMAT = new Intl.DateTimeFormat('de-DE', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

export function isIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

// Today's date in the salon's time zone, as YYYY-MM-DD for <input type="date">.
export function todayIso() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
}

export function formatDate(iso) {
  return DATE_FORMAT.format(new Date(`${iso}T00:00:00Z`));
}
