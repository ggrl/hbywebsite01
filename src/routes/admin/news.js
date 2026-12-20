import { isIsoDate, todayIso } from '../../format.js';
import { ImageError, processImage } from '../../images.js';
import { hasErrors, notFound, notice, parseId, readSingleImageForm, validate } from './forms.js';

const BACK = { href: '/admin/aktuelles', label: 'Zurück zu Aktuelles' };
const SPEC = { title: { max: 120, required: true }, body: { max: 5000, required: true }, date: { max: 10, required: true } };

export async function newsRoutes(app) {
  const { content, paths } = app;

  function findNews(request) {
    const id = parseId(request.params.id);
    return id ? content.getNews(id) : null;
  }

  async function readNewsForm(request) {
    const { fields, upload, uploadError } = await readSingleImageForm(request);
    const { values, errors } = validate(fields, SPEC);
    if (!errors.date && !isIsoDate(values.date)) errors.date = 'Bitte wählen Sie ein gültiges Datum.';
    if (uploadError) errors.image = uploadError;
    let image = null;
    if (upload && !hasErrors(errors)) {
      try {
        image = await processImage(upload, paths.uploads);
      } catch (err) {
        if (!(err instanceof ImageError)) throw err;
        errors.image = err.message;
      }
    }
    return { values, errors, image, removeImage: fields.removeImage === '1' };
  }

  app.get('/aktuelles', async (request, reply) =>
    reply.view('admin/news-list', { title: 'Aktuelles', news: content.listNews(), notice: notice(request) }),
  );

  app.get('/aktuelles/neu', async (request, reply) =>
    reply.view('admin/news-form', { title: 'Neuer Beitrag', action: '/admin/aktuelles/neu', values: { date: todayIso() }, errors: {} }),
  );

  app.post('/aktuelles/neu', { config: { multipart: true } }, async (request, reply) => {
    const { values, errors, image } = await readNewsForm(request);
    if (hasErrors(errors)) {
      return reply.view('admin/news-form', { title: 'Neuer Beitrag', action: '/admin/aktuelles/neu', values, errors }, 400);
    }
    content.createNews({ ...values, image });
    return reply.redirect('/admin/aktuelles?ok=gespeichert', 303);
  });

  app.get('/aktuelles/:id', async (request, reply) => {
    const news = findNews(request);
    if (!news) return notFound(reply, BACK);
    return reply.view('admin/news-form', { title: 'Beitrag bearbeiten', action: `/admin/aktuelles/${news.id}`, values: news, image: news.image, errors: {} });
  });

  app.post('/aktuelles/:id', { config: { multipart: true } }, async (request, reply) => {
    const news = findNews(request);
    if (!news) return notFound(reply, BACK);
    const { values, errors, image, removeImage } = await readNewsForm(request);
    if (hasErrors(errors)) {
      return reply.view(
        'admin/news-form',
        { title: 'Beitrag bearbeiten', action: `/admin/aktuelles/${news.id}`, values: { ...values, removeImage }, image: news.image, errors },
        400,
      );
    }
    content.updateNews(news.id, values, { newImage: image, removeImage });
    return reply.redirect('/admin/aktuelles?ok=gespeichert', 303);
  });

  app.get('/aktuelles/:id/loeschen', async (request, reply) => {
    const news = findNews(request);
    if (!news) return notFound(reply, BACK);
    return reply.view('admin/confirm', {
      title: 'Beitrag löschen',
      question: `Möchten Sie den Beitrag „${news.title}“ wirklich löschen?`,
      detail: 'Der Beitrag verschwindet sofort von der Website. Das lässt sich nicht rückgängig machen.',
      image: news.image,
      action: `/admin/aktuelles/${news.id}/loeschen`,
      back: BACK,
    });
  });

  app.post('/aktuelles/:id/loeschen', async (request, reply) => {
    const news = findNews(request);
    if (!news) return notFound(reply, BACK);
    content.deleteNews(news.id);
    return reply.redirect('/admin/aktuelles?ok=geloescht', 303);
  });
}
