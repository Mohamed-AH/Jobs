// Team sign-in: passwords hashed with PBKDF2 (Web Crypto), sessions kept in
// D1 as SHA-256 hashes of a random token held in an HttpOnly cookie.

import { cookie, parseCookies } from './http.js';

export const SESSION_COOKIE = 'dawam_session';
// 30,000 rounds keep a sign-in inside the free plan's 10 ms CPU budget.
// Each hash records its own rounds, so this can be raised later (the Workers
// maximum is 100,000) and old passwords still work.
export const ITERATIONS = 30000;
export const ROLES = ['editor', 'reviewer', 'admin'];
const RANK = { editor: 1, reviewer: 2, admin: 3 };

const enc = new TextEncoder();

export function b64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function randomToken(n = 32) {
  return b64url(crypto.getRandomValues(new Uint8Array(n)));
}

export async function sha256(text) {
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(text));
  return b64url(new Uint8Array(digest));
}

async function derive(password, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations }, key, 256);
  return b64url(new Uint8Array(bits));
}

/** Returns { hash, salt }; the stored salt is "rounds:salt". */
export async function hashPassword(password, salt = randomToken(16), iterations = ITERATIONS) {
  return { hash: await derive(password, salt, iterations), salt: `${iterations}:${salt}` };
}

export async function verifyPassword(password, hash, stored) {
  const i = String(stored || '').indexOf(':');
  const iterations = i > 0 ? Number(stored.slice(0, i)) : 100000;
  const salt = i > 0 ? stored.slice(i + 1) : stored;
  if (!iterations || iterations > 100000) return false;
  return timingSafeEqual(await derive(password, salt, iterations), hash);
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function hasRole(user, role) {
  return !!user && (RANK[user.role] || 0) >= RANK[role];
}

export async function startSession(store, userId, secure = true) {
  const token = randomToken();
  await store.createSession(await sha256(token), userId);
  await store.updateUser(userId, { last_login_at: new Date().toISOString() });
  return cookie(SESSION_COOKIE, token, { maxAge: 7 * 86400, sameSite: 'Strict', path: '/', secure });
}

export async function currentUser(store, request) {
  const token = parseCookies(request)[SESSION_COOKIE];
  if (!token) return null;
  const user = await store.getSession(await sha256(token));
  return user || null;
}

export async function endSession(store, request, secure = true) {
  const token = parseCookies(request)[SESSION_COOKIE];
  if (token) await store.deleteSession(await sha256(token));
  return cookie(SESSION_COOKIE, '', { maxAge: 0, sameSite: 'Strict', path: '/', secure });
}

export function passwordProblem(pw) {
  if (!pw || pw.length < 10) return 'Use at least 10 characters.';
  return null;
}
