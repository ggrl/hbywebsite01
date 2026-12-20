import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeApp, login, postForm } from './helpers.js';

async function addCategory(app, session, name) {
  const res = await postForm(app, session, '/admin/preise/kategorie/neu', { name });
  assert.equal(res.statusCode, 303);
  return app.db.prepare('SELECT id FROM price_categories WHERE name = ?').get(name).id;
}

test('prices: without categories the page explains the first step', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  const page = await app.inject({ url: '/admin/preise', headers: { cookie: session.cookie } });
  assert.match(page.body, /Legen Sie zuerst eine Kategorie an/);
});

test('prices: add a category and a price, shown formatted', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  const damen = await addCategory(app, session, 'Damen');

  const form = await app.inject({ url: `/admin/preise/neu?kategorie=${damen}`, headers: { cookie: session.cookie } });
  assert.match(form.body, new RegExp(`<option value="${damen}" selected>Damen</option>`));

  const res = await postForm(app, session, '/admin/preise/neu', {
    categoryId: damen,
    name: 'Waschen, Schneiden, Föhnen',
    price: '45,50',
    fromPrice: '1',
    note: 'je nach Haarlänge',
  });
  assert.equal(res.statusCode, 303);
  assert.equal(res.headers.location, `/admin/preise?ok=gespeichert#kategorie-${damen}`);
  const row = app.db.prepare('SELECT * FROM prices').get();
  assert.deepEqual([row.cents, row.from_price, row.note], [4550, 1, 'je nach Haarlänge']);

  const page = await app.inject({ url: '/admin/preise', headers: { cookie: session.cookie } });
  assert.match(page.body, /Waschen, Schneiden, Föhnen/);
  assert.match(page.body, /ab 45,50\u00a0€/);
});

test('prices: an unreadable price or unknown category is refused', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  const damen = await addCategory(app, session, 'Damen');
  let res = await postForm(app, session, '/admin/preise/neu', { categoryId: damen, name: 'Schnitt', price: 'vierzig' });
  assert.equal(res.statusCode, 400);
  assert.match(res.body, /Bitte geben Sie den Preis als Zahl ein/);
  assert.match(res.body, /value="vierzig"/);

  res = await postForm(app, session, '/admin/preise/neu', { categoryId: '999', name: 'Schnitt', price: '40' });
  assert.equal(res.statusCode, 400);
  assert.match(res.body, /Bitte wählen Sie eine Kategorie/);
  assert.equal(app.db.prepare('SELECT COUNT(*) AS n FROM prices').get().n, 0);
});

test('prices: edit a price and move it to another category', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  const damen = await addCategory(app, session, 'Damen');
  const herren = await addCategory(app, session, 'Herren');
  await postForm(app, session, '/admin/preise/neu', { categoryId: damen, name: 'Schnitt', price: '40' });
  const { id } = app.db.prepare('SELECT id FROM prices').get();
  const res = await postForm(app, session, `/admin/preise/${id}`, { categoryId: herren, name: 'Herrenschnitt', price: '28' });
  assert.equal(res.statusCode, 303);
  const row = app.db.prepare('SELECT * FROM prices').get();
  assert.deepEqual([row.category_id, row.name, row.cents, row.from_price], [herren, 'Herrenschnitt', 2800, 0]);
});

test('prices: categories can be renamed and reordered', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  await addCategory(app, session, 'Damen');
  const herren = await addCategory(app, session, 'Herren');
  await postForm(app, session, `/admin/preise/kategorie/${herren}`, { name: 'Herren & Bart' });
  await postForm(app, session, `/admin/preise/kategorie/${herren}/hoch`);
  const order = app.db.prepare('SELECT name FROM price_categories ORDER BY position').all().map((r) => r.name);
  assert.deepEqual(order, ['Herren & Bart', 'Damen']);
});

test('prices: deleting a category says how many prices go with it', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  const damen = await addCategory(app, session, 'Damen');
  for (const name of ['Schnitt', 'Föhnen']) await postForm(app, session, '/admin/preise/neu', { categoryId: damen, name, price: '30' });

  const confirm = await app.inject({ url: `/admin/preise/kategorie/${damen}/loeschen`, headers: { cookie: session.cookie } });
  assert.match(confirm.body, /2 Preise/);

  await postForm(app, session, `/admin/preise/kategorie/${damen}/loeschen`);
  assert.equal(app.db.prepare('SELECT COUNT(*) AS n FROM price_categories').get().n, 0);
  assert.equal(app.db.prepare('SELECT COUNT(*) AS n FROM prices').get().n, 0);
});

test('prices: delete a single price', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  const damen = await addCategory(app, session, 'Damen');
  await postForm(app, session, '/admin/preise/neu', { categoryId: damen, name: 'Schnitt', price: '30' });
  const { id } = app.db.prepare('SELECT id FROM prices').get();
  const confirm = await app.inject({ url: `/admin/preise/${id}/loeschen`, headers: { cookie: session.cookie } });
  assert.match(confirm.body, /Schnitt/);
  await postForm(app, session, `/admin/preise/${id}/loeschen`);
  assert.equal(app.db.prepare('SELECT COUNT(*) AS n FROM prices').get().n, 0);
});
