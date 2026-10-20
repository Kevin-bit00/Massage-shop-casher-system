// Shop login is an additional boundary inside the existing private Site.
// Password verifiers live in runtime secrets; browsers receive only an opaque cookie.
export const SESSION_COOKIE = 'shop_session';
export const SESSION_SECONDS = 12 * 60 * 60;
export const ATTEMPT_WINDOW = 60_000;
export const MAX_ATTEMPTS = 5;
const encoder = new TextEncoder();
const hex = bytes => [...new Uint8Array(bytes)].map(value => value.toString(16).padStart(2, '0')).join('');
const unhex = text => Uint8Array.from(text.match(/../g) || [], value => parseInt(value, 16));

export function constantEqual(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index++) difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return difference === 0;
}

export async function passwordVerifier(password, salt = hex(crypto.getRandomValues(new Uint8Array(16)))) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const result = await crypto.subtle.deriveBits({name:'PBKDF2', hash:'SHA-256', salt:unhex(salt), iterations:100000}, key, 256);
  return `pbkdf2:100000:${salt}:${hex(result)}`;
}

export async function verifyPassword(password, verifier) {
  if (typeof verifier !== 'string' || !/^pbkdf2:100000:[a-f0-9]{32}:[a-f0-9]{64}$/.test(verifier)) return false;
  if (typeof password !== 'string' || password.length > 128) return false;
  return constantEqual(await passwordVerifier(password, verifier.split(':')[2]), verifier);
}

export async function tokenDigest(token) {
  return hex(await crypto.subtle.digest('SHA-256', encoder.encode(token)));
}

export function sessionToken(request) {
  const item = (request.headers.get('cookie') || '').split(';').map(part => part.trim()).find(part => part.startsWith(SESSION_COOKIE + '='));
  const token = item?.slice(SESSION_COOKIE.length + 1) || '';
  return /^[a-f0-9]{64}$/.test(token) ? token : null;
}

export function sessionCookie(token, secure = true, maxAge = SESSION_SECONDS) {
  return `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

export function sameOrigin(request) {
  const origin = request.headers.get('origin');
  return (!origin || origin === new URL(request.url).origin) && request.headers.get('sec-fetch-site') !== 'cross-site';
}

export async function getSession(request, env, now = Date.now()) {
  const token = sessionToken(request);
  if (!token) return null;
  if (!env.DB || !env.SHOP_LOGIN_USERNAME || !env.SHOP_LOGIN_PASSWORD_HASH) throw new Error('Login is not set up yet.');
  const row = await env.DB.prepare('SELECT username, expires_at FROM shop_sessions WHERE token_hash=?').bind(await tokenDigest(token)).first();
  if (!row || row.expires_at <= now || row.username !== env.SHOP_LOGIN_USERNAME) return null;
  return {username:row.username, expiresAt:row.expires_at};
}

export async function createSession(env, now = Date.now()) {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const expiresAt = now + SESSION_SECONDS * 1000;
  await env.DB.batch([
    env.DB.prepare('DELETE FROM shop_sessions WHERE expires_at<=?').bind(now),
    env.DB.prepare('INSERT INTO shop_sessions (token_hash, username, expires_at) VALUES (?,?,?)').bind(await tokenDigest(token), env.SHOP_LOGIN_USERNAME, expiresAt),
  ]);
  return {token, expiresAt};
}

export async function revokeSession(request, env) {
  const token = sessionToken(request);
  if (token && env.DB) await env.DB.prepare('DELETE FROM shop_sessions WHERE token_hash=?').bind(await tokenDigest(token)).run();
}

// An atomic, account-wide attempt window also prevents racing login requests
// from bypassing the limit. The private Site access policy remains in place.
export async function takeLoginAttempt(env, now = Date.now()) {
  const result = await env.DB.prepare(`
    INSERT INTO shop_login_limits (id, attempts, reset_at) VALUES (1,1,?)
    ON CONFLICT(id) DO UPDATE SET
      attempts=CASE WHEN reset_at<=? THEN 1 ELSE attempts+1 END,
      reset_at=CASE WHEN reset_at<=? THEN excluded.reset_at ELSE reset_at END
    WHERE reset_at<=? OR attempts<?
  `).bind(now + ATTEMPT_WINDOW, now, now, now, MAX_ATTEMPTS).run();
  return !!result.meta.changes;
}
