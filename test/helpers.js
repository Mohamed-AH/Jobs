// Test helpers: a D1-compatible database on Node's built-in SQLite, a tiny
// in-memory R2 bucket, and a browser-like client with a cookie jar.

import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { handle } from '../src/app.js';
import { buildSeedSql } from '../scripts/seed-sql.mjs';

class Statement {
  constructor(db, sql) { this.db = db; this.sql = sql; this.args = []; }
  bind(...args) { const s = new Statement(this.db, this.sql); s.args = args.map((a) => (a === undefined ? null : typeof a === 'boolean' ? Number(a) : a)); return s; }
  async all() { return { results: this.db.prepare(this.sql).all(...this.args).map((r) => ({ ...r })), success: true }; }
  async first() { const r = this.db.prepare(this.sql).get(...this.args); return r ? { ...r } : null; }
  async run() { const r = this.db.prepare(this.sql).run(...this.args); return { success: true, meta: { last_row_id: Number(r.lastInsertRowid), changes: r.changes } }; }
}

export class D1 {
  constructor() { this.db = new DatabaseSync(':memory:'); }
  prepare(sql) { return new Statement(this.db, sql); }
  async batch(list) { return Promise.all(list.map((s) => s.run())); }
  async exec(sql) { this.db.exec(sql); }
}

export class R2 {
  constructor() { this.map = new Map(); }
  async put(key, body, opts = {}) { this.map.set(key, { body: new Uint8Array(body), httpMetadata: opts.httpMetadata || {} }); }
  async get(key) { const o = this.map.get(key); return o ? { body: o.body, httpMetadata: o.httpMetadata } : null; }
  async delete(key) { this.map.delete(key); }
}

export function makeEnv({ seed = false, ...extra } = {}) {
  const DB = new D1();
  DB.db.exec(readFileSync(new URL('../migrations/0001_init.sql', import.meta.url), 'utf8'));
  if (seed) DB.db.exec(buildSeedSql());
  return { DB, CVS: new R2(), SETUP_TOKEN: 'test-setup-token-1234567890', ...extra };
}

export class Client {
  constructor(env, origin = 'https://dawam.test') { this.env = env; this.origin = origin; this.jar = {}; }
  cookieHeader() { return Object.entries(this.jar).map(([k, v]) => `${k}=${v}`).join('; '); }
  async req(path, { method = 'GET', form, files, headers = {} } = {}) {
    const init = { method, headers: { cookie: this.cookieHeader(), ...headers } };
    if (method === 'POST') {
      init.headers.origin = this.origin;
      const fd = new FormData();
      for (const [k, v] of Object.entries(form || {})) for (const x of [].concat(v)) fd.append(k, x);
      for (const [k, f] of Object.entries(files || {})) fd.append(k, f.blob, f.name);
      init.body = fd;
    }
    const res = await handle(new Request(this.origin + path, init), this.env, {});
    for (const sc of res.headers.getSetCookie ? res.headers.getSetCookie() : []) {
      const [pair] = sc.split(';');
      const i = pair.indexOf('=');
      const k = pair.slice(0, i);
      const v = pair.slice(i + 1);
      if (/Max-Age=0/.test(sc)) delete this.jar[k]; else this.jar[k] = v;
    }
    const body = res.status === 204 || res.status === 303 || res.status === 302 ? '' : await res.text();
    return { status: res.status, location: res.headers.get('location'), body, headers: res.headers };
  }
  get(path) { return this.req(path); }
  post(path, form, files) { return this.req(path, { method: 'POST', form, files }); }
  async follow(path, form) {
    let r = form ? await this.post(path, form) : await this.get(path);
    let n = 0;
    while (r.location && n++ < 5) r = await this.get(r.location);
    return r;
  }
}

export async function signInAs(env, role = 'admin') {
  const c = new Client({ ...env, PREVIEW: '1' });
  c.env = env;
  env.PREVIEW = '1';
  await c.post('/admin/preview-login', { role });
  return c;
}
