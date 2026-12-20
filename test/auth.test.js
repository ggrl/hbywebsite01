import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ADMIN, makeApp, form, multipart, login, cookieHeader, csrfFrom, postForm } from './helpers.js';

const wrong = { username: ADMIN.username, password: 'falsch-falsch-falsch' };

test('admin pages redirect to the login page without a session', async (t) => {
  const app = await makeApp(t);
  const res = await app.inject({ url: '/admin' });
  assert.equal(res.statusCode, 303);
  assert.equal(res.headers.location, '/admin/anmelden');
});

test('the login page is German and not cached', async (t) => {
  const app = await makeApp(t);
  const res = await app.inject({ url: '/admin/anmelden' });
  assert.equal(res.statusCode, 200);
  assert.match(res.body, /Anmelden/);
  assert.match(res.body, /Benutzername/);
  assert.match(res.headers['cache-control'], /no-store/);
  assert.match(res.body, /<meta name="robots" content="noindex/);
});

test('a wrong password is refused with a German message', async (t) => {
  const app = await makeApp(t);
  const res = await app.inject({ method: 'POST', url: '/admin/anmelden', ...form(wrong) });
  assert.equal(res.statusCode, 401);
  assert.match(res.body, /Benutzername oder Passwort ist falsch/);
  assert.equal(res.headers['set-cookie'], undefined);
});

test('a wrong username is refused even with the right password', async (t) => {
  const app = await makeApp(t);
  const res = await app.inject({ method: 'POST', url: '/admin/anmelden', ...form({ username: 'admin', password: ADMIN.password }) });
  assert.equal(res.statusCode, 401);
});

test('without a configured password nobody can log in', async (t) => {
  const app = await makeApp(t, { adminPasswordHash: undefined });
  const res = await app.inject({ method: 'POST', url: '/admin/anmelden', ...form(ADMIN) });
  assert.equal(res.statusCode, 401);
});

test('the right credentials open a session with a hardened cookie', async (t) => {
  const app = await makeApp(t);
  const res = await app.inject({ method: 'POST', url: '/admin/anmelden', ...form(ADMIN) });
  assert.equal(res.statusCode, 303);
  assert.equal(res.headers.location, '/admin');
  const setCookie = String(res.headers['set-cookie']);
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /SameSite=Strict/);
  assert.match(setCookie, /Path=\//);

  const dashboard = await app.inject({ url: '/admin', headers: { cookie: cookieHeader(res) } });
  assert.equal(dashboard.statusCode, 200);
  assert.match(dashboard.body, /Aktuelles/);
});

test('in production the cookie is Secure and uses the __Host- prefix', async (t) => {
  const app = await makeApp(t, { cookieSecure: true });
  const res = await app.inject({ method: 'POST', url: '/admin/anmelden', ...form(ADMIN) });
  const setCookie = String(res.headers['set-cookie']);
  assert.match(setCookie, /^__Host-/);
  assert.match(setCookie, /Secure/);
});

test('five failed logins from one address block further attempts, even correct ones', async (t) => {
  const app = await makeApp(t);
  for (let i = 0; i < 5; i++) {
    const res = await app.inject({ method: 'POST', url: '/admin/anmelden', remoteAddress: '203.0.113.7', ...form(wrong) });
    assert.equal(res.statusCode, 401);
  }
  const blocked = await app.inject({ method: 'POST', url: '/admin/anmelden', remoteAddress: '203.0.113.7', ...form(ADMIN) });
  assert.equal(blocked.statusCode, 429);
  assert.match(blocked.body, /Zu viele Anmeldeversuche/);

  const other = await app.inject({ method: 'POST', url: '/admin/anmelden', remoteAddress: '203.0.113.8', ...form(ADMIN) });
  assert.equal(other.statusCode, 303);
});

test('behind the local proxy the client address comes from X-Forwarded-For', async (t) => {
  const app = await makeApp(t);
  for (let i = 0; i < 5; i++) {
    await app.inject({ method: 'POST', url: '/admin/anmelden', remoteAddress: '127.0.0.1', headers: { 'x-forwarded-for': '198.51.100.1' }, ...form(wrong) });
  }
  const otherClient = await app.inject({
    method: 'POST',
    url: '/admin/anmelden',
    remoteAddress: '127.0.0.1',
    ...form(ADMIN),
    headers: { ...form(ADMIN).headers, 'x-forwarded-for': '198.51.100.2' },
  });
  assert.equal(otherClient.statusCode, 303);
});

test('logging out ends the session', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  const res = await postForm(app, session, '/admin/abmelden');
  assert.equal(res.statusCode, 303);
  const after = await app.inject({ url: '/admin', headers: { cookie: session.cookie } });
  assert.equal(after.statusCode, 303);
});

test('an expired session is refused', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  app.db.prepare('UPDATE sessions SET expires_at = ?').run(Date.now() - 1000);
  const res = await app.inject({ url: '/admin', headers: { cookie: session.cookie } });
  assert.equal(res.statusCode, 303);
});

function adminRoutes(app) {
  return app.routeList.filter((r) => r.url.startsWith('/admin') && r.url !== '/admin/anmelden');
}

test('every admin route requires a session', async (t) => {
  const app = await makeApp(t);
  const routes = adminRoutes(app);
  assert.ok(routes.length > 0);
  for (const route of routes) {
    const url = route.url.replace(/:\w+/g, '1');
    const res = await app.inject({ method: route.method, url, ...form({}) });
    if (route.method === 'GET' || route.method === 'HEAD') {
      assert.equal(res.statusCode, 303, `GET ${url}`);
      assert.equal(res.headers.location, '/admin/anmelden', `GET ${url}`);
    } else {
      assert.equal(res.statusCode, 401, `${route.method} ${url}`);
    }
  }
});

test('every admin POST route rejects a missing or wrong CSRF token', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  const posts = adminRoutes(app).filter((r) => r.method === 'POST');
  assert.ok(posts.length > 0);
  for (const route of posts) {
    const url = route.url.replace(/:\w+/g, '1');
    for (const body of [form({}), form({ _csrf: 'falsch' }), multipart([['_csrf', 'falsch']]), multipart([['titel', 'x']])]) {
      const res = await app.inject({ method: 'POST', url, payload: body.payload, headers: { ...body.headers, cookie: session.cookie } });
      assert.equal(res.statusCode, 403, `POST ${url} (${body.headers['content-type'].split(';')[0]})`);
      assert.match(res.body, /Sicherheitsprüfung/);
    }
  }
});

test('the CSRF token is tied to the session', async (t) => {
  const app = await makeApp(t);
  const first = await login(app);
  const second = await login(app);
  assert.notEqual(first.csrf, second.csrf);
  const res = await postForm(app, { cookie: second.cookie, csrf: first.csrf }, '/admin/abmelden');
  assert.equal(res.statusCode, 403);
});

test('the dashboard carries the session CSRF token', async (t) => {
  const app = await makeApp(t);
  const session = await login(app);
  const page = await app.inject({ url: '/admin', headers: { cookie: session.cookie } });
  assert.equal(csrfFrom(page.body), session.csrf);
});
