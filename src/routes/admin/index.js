import { cookieName } from '../../auth.js';
import { CsrfError } from './forms.js';
import { galleryRoutes } from './gallery.js';
import { newsRoutes } from './news.js';
import { priceRoutes } from './prices.js';
import { teamRoutes } from './team.js';

export async function adminRoutes(app) {
  const { auth, config } = app;
  const cookie = cookieName(config.cookieSecure);

  app.addHook('onRequest', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    request.session = auth.getSession(request.cookies[cookie]);
    if (request.routeOptions.config.public || request.session) return;
    if (request.method === 'GET' || request.method === 'HEAD') return reply.redirect('/admin/anmelden', 303);
    return reply.view(
      'admin/message',
      {
        title: 'Bitte erneut anmelden',
        message: 'Sie sind nicht mehr angemeldet, deshalb wurde nichts gespeichert. Bitte melden Sie sich an und versuchen Sie es noch einmal.',
        link: { href: '/admin/anmelden', label: 'Zur Anmeldung' },
      },
      401,
    );
  });

  // Every POST except the login form must carry the session's CSRF token, checked
  // here before any route code runs. A multipart form is parsed lazily: its first
  // part must be the token, and the route reads the remaining parts from
  // request.formParts, so no upload is read before the check.
  app.addHook('preHandler', async (request) => {
    if (request.method !== 'POST' || request.routeOptions.config.public) return;
    if (!request.isMultipart()) {
      if (!auth.csrfValid(request.session, request.body?._csrf)) throw new CsrfError();
      return;
    }
    if (!request.routeOptions.config.multipart) throw new CsrfError();
    const parts = request.parts();
    const { value: first } = await parts.next();
    if (first?.type !== 'field' || first.fieldname !== '_csrf' || !auth.csrfValid(request.session, first.value)) {
      first?.file?.resume();
      throw new CsrfError();
    }
    request.formParts = parts;
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof CsrfError) {
      return reply.view(
        'admin/message',
        {
          title: 'Das Formular ist abgelaufen',
          message:
            'Ihre Eingabe wurde nicht gespeichert, weil die Seite zu lange geöffnet war. Bitte öffnen Sie den Bereich über die Übersicht noch einmal und versuchen Sie es erneut.',
          link: { href: '/admin', label: 'Zur Übersicht' },
        },
        403,
      );
    }
    const status = error.statusCode >= 400 && error.statusCode < 500 ? error.statusCode : 500;
    // Client mistakes (wrong body type, too many fields) are not logged, so strangers cannot fill the log.
    if (status === 500) request.log.error(error);
    return reply.view(
      'admin/message',
      {
        title: 'Das hat nicht geklappt',
        message:
          'Ihre Änderung wurde wahrscheinlich nicht gespeichert. Bitte versuchen Sie es noch einmal. Wenn es wieder nicht klappt, wenden Sie sich an die Person, die Ihre Website betreut.',
        link: { href: '/admin', label: 'Zur Übersicht' },
      },
      status,
    );
  });

  app.get('/anmelden', { config: { public: true } }, async (request, reply) => {
    if (request.session) return reply.redirect('/admin', 303);
    return reply.view('admin/login', { title: 'Anmelden' });
  });

  app.post('/anmelden', { config: { public: true } }, async (request, reply) => {
    const { username = '', password = '' } = request.body ?? {};
    const result = await auth.login(request.ip, username, password);
    if (result.blocked) {
      return reply.view(
        'admin/login',
        { title: 'Anmelden', username, error: 'Zu viele Anmeldeversuche. Bitte warten Sie 15 Minuten und versuchen Sie es dann erneut.' },
        429,
      );
    }
    if (!result.ok) {
      return reply.view('admin/login', { title: 'Anmelden', username, error: 'Benutzername oder Passwort ist falsch.' }, 401);
    }
    reply.setCookie(cookie, result.token, {
      path: '/',
      httpOnly: true,
      sameSite: 'strict',
      secure: config.cookieSecure,
      maxAge: result.maxAge,
    });
    return reply.redirect('/admin', 303);
  });

  app.post('/abmelden', async (request, reply) => {
    auth.logout(request.session.token);
    reply.clearCookie(cookie, { path: '/', httpOnly: true, sameSite: 'strict', secure: config.cookieSecure });
    return reply.redirect('/admin/anmelden', 303);
  });

  app.get('/', async (request, reply) => reply.view('admin/dashboard', { title: 'Übersicht' }));

  await app.register(newsRoutes);
  await app.register(teamRoutes);
  await app.register(priceRoutes);
  await app.register(galleryRoutes);
}
