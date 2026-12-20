import { ImageError, processImage } from '../../images.js';
import { hasErrors, notFound, notice, parseId, readSingleImageForm, validate } from './forms.js';

const BACK = { href: '/admin/team', label: 'Zurück zum Team' };
const SPEC = { name: { max: 80, required: true }, role: { max: 80, required: true }, bio: { max: 600, required: false } };

export async function teamRoutes(app) {
  const { content, paths } = app;

  function findMember(request) {
    const id = parseId(request.params.id);
    return id ? content.getTeamMember(id) : null;
  }

  async function readTeamForm(request, photoRequired) {
    const { fields, upload, uploadError } = await readSingleImageForm(request);
    const { values, errors } = validate(fields, SPEC);
    if (uploadError) errors.photo = uploadError;
    else if (!upload && photoRequired) errors.photo = 'Bitte wählen Sie ein Foto aus.';
    let photo = null;
    if (upload && !hasErrors(errors)) {
      try {
        photo = await processImage(upload, paths.uploads);
      } catch (err) {
        if (!(err instanceof ImageError)) throw err;
        errors.photo = err.message;
      }
    }
    return { values, errors, photo };
  }

  app.get('/team', async (request, reply) => reply.view('admin/team-list', { title: 'Team', team: content.listTeam(), notice: notice(request) }));

  app.get('/team/neu', async (request, reply) =>
    reply.view('admin/team-form', { title: 'Neues Teammitglied', action: '/admin/team/neu', values: {}, errors: {} }),
  );

  app.post('/team/neu', { config: { multipart: true } }, async (request, reply) => {
    const { values, errors, photo } = await readTeamForm(request, true);
    if (hasErrors(errors)) {
      return reply.view('admin/team-form', { title: 'Neues Teammitglied', action: '/admin/team/neu', values, errors }, 400);
    }
    content.createTeamMember({ ...values, photo });
    return reply.redirect('/admin/team?ok=gespeichert', 303);
  });

  app.get('/team/:id', async (request, reply) => {
    const member = findMember(request);
    if (!member) return notFound(reply, BACK);
    return reply.view('admin/team-form', { title: 'Teammitglied bearbeiten', action: `/admin/team/${member.id}`, values: member, image: member.image, errors: {} });
  });

  app.post('/team/:id', { config: { multipart: true } }, async (request, reply) => {
    const member = findMember(request);
    if (!member) return notFound(reply, BACK);
    const { values, errors, photo } = await readTeamForm(request, false);
    if (hasErrors(errors)) {
      return reply.view(
        'admin/team-form',
        { title: 'Teammitglied bearbeiten', action: `/admin/team/${member.id}`, values, image: member.image, errors },
        400,
      );
    }
    content.updateTeamMember(member.id, values, photo);
    return reply.redirect('/admin/team?ok=gespeichert', 303);
  });

  app.get('/team/:id/loeschen', async (request, reply) => {
    const member = findMember(request);
    if (!member) return notFound(reply, BACK);
    return reply.view('admin/confirm', {
      title: 'Teammitglied entfernen',
      question: `Möchten Sie ${member.name} wirklich aus dem Team löschen?`,
      detail: 'Name, Text und Foto verschwinden sofort von der Website. Das lässt sich nicht rückgängig machen.',
      image: member.image,
      action: `/admin/team/${member.id}/loeschen`,
      back: BACK,
    });
  });

  app.post('/team/:id/loeschen', async (request, reply) => {
    const member = findMember(request);
    if (!member) return notFound(reply, BACK);
    content.deleteTeamMember(member.id);
    return reply.redirect('/admin/team?ok=geloescht', 303);
  });

  for (const [path, direction] of [['hoch', 'up'], ['runter', 'down']]) {
    app.post(`/team/:id/${path}`, async (request, reply) => {
      const id = parseId(request.params.id);
      if (!id || !content.move('team', id, direction)) return notFound(reply, BACK);
      return reply.redirect(`/admin/team#eintrag-${id}`, 303);
    });
  }
}
