import { processImage } from '../../images.js';
import { hasErrors, notFound, notice, parseId, readMultipart, validate } from './forms.js';

const BACK = { href: '/admin/galerie', label: 'Zurück zur Galerie' };
const ALT_SPEC = { alt: { max: 200, required: false } };

export async function galleryRoutes(app) {
  const { content, paths } = app;

  function findItem(request) {
    const id = parseId(request.params.id);
    return id ? content.getGalleryItem(id) : null;
  }

  app.get('/galerie', async (request, reply) =>
    reply.view('admin/gallery', { title: 'Galerie', items: content.listGallery(), notice: notice(request) }),
  );

  // Each photo is processed and saved as soon as it has arrived, so one bad file
  // does not cost the user the good ones.
  app.post('/galerie/hochladen', { config: { multipart: true } }, async (request, reply) => {
    let added = 0;
    const { errors } = await readMultipart(request, async (buffer) => {
      content.addGalleryImage(await processImage(buffer, paths.uploads));
      added += 1;
    });
    if (added > 0 && errors.length === 0) return reply.redirect('/admin/galerie?ok=hochgeladen', 303);
    const uploadResult = {
      added,
      errors: added === 0 && errors.length === 0 ? [{ message: 'Bitte wählen Sie mindestens ein Foto aus.' }] : errors,
    };
    return reply.view('admin/gallery', { title: 'Galerie', items: content.listGallery(), uploadResult }, 400);
  });

  app.get('/galerie/:id', async (request, reply) => {
    const item = findItem(request);
    if (!item) return notFound(reply, BACK);
    return reply.view('admin/gallery-form', { title: 'Bildbeschreibung', action: `/admin/galerie/${item.id}`, item, values: item, errors: {} });
  });

  app.post('/galerie/:id', async (request, reply) => {
    const item = findItem(request);
    if (!item) return notFound(reply, BACK);
    const { values, errors } = validate(request.body, ALT_SPEC);
    if (hasErrors(errors)) {
      return reply.view('admin/gallery-form', { title: 'Bildbeschreibung', action: `/admin/galerie/${item.id}`, item, values, errors }, 400);
    }
    content.updateGalleryAlt(item.id, values.alt);
    return reply.redirect(`/admin/galerie?ok=gespeichert#eintrag-${item.id}`, 303);
  });

  app.get('/galerie/:id/loeschen', async (request, reply) => {
    const item = findItem(request);
    if (!item) return notFound(reply, BACK);
    return reply.view('admin/confirm', {
      title: 'Foto löschen',
      question: 'Möchten Sie dieses Foto wirklich löschen?',
      detail: 'Das Foto verschwindet sofort aus der Galerie auf der Website. Das lässt sich nicht rückgängig machen.',
      image: item.image,
      action: `/admin/galerie/${item.id}/loeschen`,
      back: BACK,
    });
  });

  app.post('/galerie/:id/loeschen', async (request, reply) => {
    const item = findItem(request);
    if (!item) return notFound(reply, BACK);
    content.deleteGalleryItem(item.id);
    return reply.redirect('/admin/galerie?ok=geloescht', 303);
  });

  for (const [path, direction] of [['hoch', 'up'], ['runter', 'down']]) {
    app.post(`/galerie/:id/${path}`, async (request, reply) => {
      const id = parseId(request.params.id);
      if (!id || !content.move('gallery', id, direction)) return notFound(reply, BACK);
      return reply.redirect(`/admin/galerie#eintrag-${id}`, 303);
    });
  }
}
