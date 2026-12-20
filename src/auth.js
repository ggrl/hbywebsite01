import { randomBytes, timingSafeEqual } from 'node:crypto';
import argon2 from 'argon2';

const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_FAILURES = 5;
const BLOCK_MS = 15 * 60 * 1000;

export function cookieName(secure) {
  return secure ? '__Host-hby_session' : 'hby_session';
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && timingSafeEqual(left, right);
}

export function createAuth(db, config) {
  // Failed logins per client address, in memory: the app runs as a single process.
  const failures = new Map();

  function isBlocked(ip) {
    const entry = failures.get(ip);
    if (!entry) return false;
    if (Date.now() - entry.since > BLOCK_MS) {
      failures.delete(ip);
      return false;
    }
    return entry.count >= MAX_FAILURES;
  }

  function recordFailure(ip) {
    const entry = failures.get(ip);
    if (!entry || Date.now() - entry.since > BLOCK_MS) failures.set(ip, { count: 1, since: Date.now() });
    else entry.count += 1;
  }

  async function checkCredentials(username, password) {
    if (!config.adminUser || !config.adminPasswordHash) return false;
    let passwordOk;
    try {
      passwordOk = await argon2.verify(config.adminPasswordHash, String(password ?? ''));
    } catch {
      passwordOk = false;
    }
    // The password is checked first in every case, so a wrong username takes as long as a wrong password.
    return safeEqual(username ?? '', config.adminUser) && passwordOk;
  }

  async function login(ip, username, password) {
    if (isBlocked(ip)) return { blocked: true };
    if (!(await checkCredentials(username, password))) {
      recordFailure(ip);
      return { ok: false };
    }
    failures.delete(ip);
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
    return Boolean(session && token) && safeEqual(token, session.csrf);
  }

  return { login, getSession, logout, csrfValid };
}
