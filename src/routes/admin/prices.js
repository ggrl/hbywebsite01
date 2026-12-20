import { parsePrice, priceInput } from '../../format.js';
import { hasErrors, notFound, notice, parseId, validate } from './forms.js';

const BACK = { href: '/admin/preise', label: 'Zurück zu den Preisen' };
const CATEGORY_SPEC = { name: { max: 60, required: true } };
const PRICE_SPEC = { name: { max: 120, required: true }, price: { max: 12, required: true }, note: { max: 160, required: false } };

export async function priceRoutes(app) {
  const { content } = app;

  function findCategory(request) {
    const id = parseId(request.params.id);
    return id ? content.getCategory(id) : null;
  }

  function findPrice(request) {
    const id = parseId(request.params.id);
    return id ? content.getPrice(id) : null;
  }

  function readPriceForm(body = {}) {
    const { values, errors } = validate(body, PRICE_SPEC);
    const categoryId = parseId(body.categoryId);
    if (!categoryId || !content.getCategory(categoryId)) errors.categoryId = 'Bitte wählen Sie eine Kategorie.';
    const cents = errors.price ? null : parsePrice(values.price);
    if (!errors.price && cents === null) errors.price = 'Bitte geben Sie den Preis als Zahl ein, zum Beispiel 45 oder 45,50.';
    return { values: { ...values, categoryId, fromPrice: body.fromPrice === '1' }, cents, errors };
  }

  function priceForm(reply, { title, action, values, errors }, status = 200) {
    return reply.view('admin/price-form', { title, action, values, errors, categories: content.listPriceCategories() }, status);
  }

  app.get('/preise', async (request, reply) =>
    reply.view('admin/prices', { title: 'Preise', categories: content.listPriceCategories(), notice: notice(request) }),
  );

  // Categories
  app.get('/preise/kategorie/neu', async (request, reply) =>
    reply.view('admin/category-form', { title: 'Neue Kategorie', action: '/admin/preise/kategorie/neu', values: {}, errors: {} }),
  );

  app.post('/preise/kategorie/neu', async (request, reply) => {
    const { values, errors } = validate(request.body, CATEGORY_SPEC);
    if (hasErrors(errors)) {
      return reply.view('admin/category-form', { title: 'Neue Kategorie', action: '/admin/preise/kategorie/neu', values, errors }, 400);
    }
    const id = content.createCategory(values);
    return reply.redirect(`/admin/preise?ok=kategorie#kategorie-${id}`, 303);
  });

  app.get('/preise/kategorie/:id', async (request, reply) => {
    const category = findCategory(request);
    if (!category) return notFound(reply, BACK);
    return reply.view('admin/category-form', { title: 'Kategorie umbenennen', action: `/admin/preise/kategorie/${category.id}`, values: category, errors: {} });
  });

  app.post('/preise/kategorie/:id', async (request, reply) => {
    const category = findCategory(request);
    if (!category) return notFound(reply, BACK);
    const { values, errors } = validate(request.body, CATEGORY_SPEC);
    if (hasErrors(errors)) {
      return reply.view('admin/category-form', { title: 'Kategorie umbenennen', action: `/admin/preise/kategorie/${category.id}`, values, errors }, 400);
    }
    content.updateCategory(category.id, values);
    return reply.redirect(`/admin/preise?ok=gespeichert#kategorie-${category.id}`, 303);
  });

  app.get('/preise/kategorie/:id/loeschen', async (request, reply) => {
    const category = findCategory(request);
    if (!category) return notFound(reply, BACK);
    const count = category.priceCount;
    return reply.view('admin/confirm', {
      title: 'Kategorie löschen',
      question: `Möchten Sie die Kategorie „${category.name}“ wirklich löschen?`,
      detail:
        count === 0
          ? 'Die Kategorie enthält keine Preise. Das lässt sich nicht rückgängig machen.'
          : count === 1
            ? 'Dabei wird auch der eine Preis in dieser Kategorie gelöscht. Das lässt sich nicht rückgängig machen.'
            : `Dabei werden auch alle ${count} Preise in dieser Kategorie gelöscht. Das lässt sich nicht rückgängig machen.`,
      action: `/admin/preise/kategorie/${category.id}/loeschen`,
      back: BACK,
    });
  });

  app.post('/preise/kategorie/:id/loeschen', async (request, reply) => {
    const category = findCategory(request);
    if (!category) return notFound(reply, BACK);
    content.deleteCategory(category.id);
    return reply.redirect('/admin/preise?ok=geloescht', 303);
  });

  for (const [path, direction] of [['hoch', 'up'], ['runter', 'down']]) {
    app.post(`/preise/kategorie/:id/${path}`, async (request, reply) => {
      const id = parseId(request.params.id);
      if (!id || !content.move('price_categories', id, direction)) return notFound(reply, BACK);
      return reply.redirect(`/admin/preise#kategorie-${id}`, 303);
    });
  }

  // Prices
  app.get('/preise/neu', async (request, reply) =>
    priceForm(reply, { title: 'Neuer Preis', action: '/admin/preise/neu', values: { categoryId: parseId(request.query.kategorie) }, errors: {} }),
  );

  app.post('/preise/neu', async (request, reply) => {
    const { values, cents, errors } = readPriceForm(request.body);
    if (hasErrors(errors)) return priceForm(reply, { title: 'Neuer Preis', action: '/admin/preise/neu', values, errors }, 400);
    content.createPrice({ ...values, cents });
    return reply.redirect(`/admin/preise?ok=gespeichert#kategorie-${values.categoryId}`, 303);
  });

  app.get('/preise/:id', async (request, reply) => {
    const price = findPrice(request);
    if (!price) return notFound(reply, BACK);
    const values = { categoryId: price.category_id, name: price.name, price: priceInput(price.cents), fromPrice: price.from_price === 1, note: price.note };
    return priceForm(reply, { title: 'Preis bearbeiten', action: `/admin/preise/${price.id}`, values, errors: {} });
  });

  app.post('/preise/:id', async (request, reply) => {
    const price = findPrice(request);
    if (!price) return notFound(reply, BACK);
    const { values, cents, errors } = readPriceForm(request.body);
    if (hasErrors(errors)) return priceForm(reply, { title: 'Preis bearbeiten', action: `/admin/preise/${price.id}`, values, errors }, 400);
    content.updatePrice(price.id, { ...values, cents });
    return reply.redirect(`/admin/preise?ok=gespeichert#kategorie-${values.categoryId}`, 303);
  });

  app.get('/preise/:id/loeschen', async (request, reply) => {
    const price = findPrice(request);
    if (!price) return notFound(reply, BACK);
    return reply.view('admin/confirm', {
      title: 'Preis löschen',
      question: `Möchten Sie den Preis „${price.name}“ wirklich löschen?`,
      detail: 'Der Preis verschwindet sofort von der Website. Das lässt sich nicht rückgängig machen.',
      action: `/admin/preise/${price.id}/loeschen`,
      back: BACK,
    });
  });

  app.post('/preise/:id/loeschen', async (request, reply) => {
    const price = findPrice(request);
    if (!price) return notFound(reply, BACK);
    content.deletePrice(price.id);
    return reply.redirect(`/admin/preise?ok=geloescht#kategorie-${price.category_id}`, 303);
  });
}
