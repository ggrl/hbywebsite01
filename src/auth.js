import { randomBytes, timingSafeEqual } from 'node:crypto';
import { isIPv6 } from 'node:net';
import argon2 from 'argon2';

const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const BLOCK_MS = 15 * 60 * 1000;

export function cookieName(secure) {
  return secure ? '__Host-hby_session' : 'hby_session';
}

function safeEqual(a, b) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

// Login attempts are counted per IPv4 address, but per /64 network for IPv6: one
// customer connection usually owns a whole /64 and could rotate through it.
export function rateLimitKey(ip) {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mapped) return mapped[1];
  if (!isIPv6(ip)) return ip;
  const [head, tail = ''] = ip.toLowerCase().split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const groups = [...left, ...Array(8 - left.length - right.length).fill('0'), ...right];
  return `${groups
    .slice(0, 4)
    .map((g) => g.replace(/^0+(?=.)/, ''))
    .join(':')}::/64`;
}

export function createAuth(db, config) {
  // Every session ends when the server starts: a restart is what activates a new
  // password, so no login made with the old one survives it.
  db.prepare('DELETE FROM sessions').run();

  // Login attempts per client, in memory: the app runs as a single process.
  const attempts = new Map();

  // Counts the attempt before the password is checked, so parallel requests cannot
  // all slip past the limit while argon2 is still busy.
  function allowAttempt(key) {
    const now = Date.now();
    let entry = attempts.get(key);
    if (entry && entry.blockedUntil > now) return false;
    if (!entry || now - entry.since > WINDOW_MS) {
      entry = { count: 0, since: now, blockedUntil: 0 };
      attempts.set(key, entry);
    }
    entry.count += 1;
    if (entry.count >= MAX_ATTEMPTS) entry.blockedUntil = now + BLOCK_MS;
    if (attempts.size > 10000) {
      for (const [k, e] of attempts) if (e.blockedUntil < now && now - e.since > WINDOW_MS) attempts.delete(k);
    }
    return true;
  }

  async function checkCredentials(username, password) {
    if (!config.adminUser || !config.adminPasswordHash) return false;
    let passwordOk;
    try {
      passwordOk = await argon2.verify(config.adminPasswordHash, password);
    } catch {
      passwordOk = false;
    }
    // The password is checked first in every case, so a wrong username takes as long as a wrong password.
    return safeEqual(username, config.adminUser) && passwordOk;
  }

  async function login(ip, username, password) {
    const key = rateLimitKey(ip);
    if (!allowAttempt(key)) return { blocked: true };
    const user = typeof username === 'string' ? username : '';
    const pass = typeof password === 'string' ? password : '';
    if (!(await checkCredentials(user, pass))) return { ok: false };
    attempts.delete(key);
    const token = randomBytes(32).toString('base64url');
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
    db.prepare('INSERT INTO sessions (token, csrf, expires_at) VALUES (?, ?, ?)').run(
      token,
      randomBytes(32).toString('base64url'),
      Date.now() + SESSION_MS,
    );
    return { ok: true, token, maxAge: SESSION_MS / 1000 };
  }

  function getSession(token) {
    if (!token) return null;
    return db.prepare('SELECT token, csrf FROM sessions WHERE token = ? AND expires_at > ?').get(token, Date.now()) ?? null;
  }

  function logout(token) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  }

  function csrfValid(session, token) {
    return Boolean(session) && typeof token === 'string' && safeEqual(token, session.csrf);
  }

  return { login, getSession, logout, csrfValid };
}
