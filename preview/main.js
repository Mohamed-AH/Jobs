// Runs the real Dawam code in the browser for a clickable preview: the same
// request handler, a SQLite database in memory (sql.js) in place of D1, and
// an in-memory bucket in place of R2. Nothing leaves the page and nothing is
// kept after it closes.

import initSqlJs from 'sql.js/dist/sql-asm.js';
import { handle } from '../src/app.js';
import migration from '../migrations/0001_init.sql';
import { buildSeedSql } from '../scripts/seed-sql.mjs';

const ORIGIN = 'https://dawam.preview';

// ---------- D1 and R2 stand-ins ----------
class Statement {
  constructor(db, sql, args = []) { this.db = db; this.sql = sql; this.args = args; }
  bind(...args) { return new Statement(this.db, this.sql, args.map((a) => (a === undefined ? null : typeof a === 'boolean' ? Number(a) : a))); }
  rows() {
    const st = this.db.prepare(this.sql);
    st.bind(this.args);
    const out = [];
    while (st.step()) out.push(st.getAsObject());
    st.free();
    return out;
  }
  async all() { return { results: this.rows(), success: true }; }
  async first() { return this.rows()[0] || null; }
  async run() {
    this.db.run(this.sql, this.args);
    const id = this.db.exec('SELECT last_insert_rowid() AS id')[0].values[0][0];
    return { success: true, meta: { last_row_id: id, changes: this.db.getRowsModified() } };
  }
}
class D1 {
  constructor(db) { this.db = db; }
  prepare(sql) { return new Statement(this.db, sql); }
  async batch(list) { return Promise.all(list.map((s) => s.run())); }
}
class R2 {
  constructor() { this.map = new Map(); }
  async put(key, body, opts = {}) { this.map.set(key, { body: new Uint8Array(body), httpMetadata: opts.httpMetadata || {} }); }
  async get(key) { const o = this.map.get(key); return o ? { body: o.body, httpMetadata: o.httpMetadata } : null; }
  async delete(key) { this.map.delete(key); }
}

// Company checks can't reach the internet from the preview, so the sample
// Greenhouse board answers with made-up openings.
async function previewFetch(url) {
  if (String(url).includes('example-pharmacy-sample')) {
    return new Response(JSON.stringify({
      jobs: [
        { id: 'sample-ph-1', title: 'Pharmacist', location: { name: 'Jeddah, Saudi Arabia' }, absolute_url: 'https://example.com/careers/pharmacist', content: '' },
        { id: 'sample-ph-2', title: 'Pharmacy assistant', location: { name: 'Jeddah, Al Zahra' }, absolute_url: 'https://example.com/careers/assistant', content: '&lt;ul&gt;&lt;li&gt;Help customers at the counter&lt;/li&gt;&lt;li&gt;Keep shelves stocked&lt;/li&gt;&lt;/ul&gt;' },
        { id: 'sample-ph-3', title: 'Regional manager', location: { name: 'Riyadh' }, absolute_url: 'https://example.com/careers/rm', content: '' }
      ]
    }), { headers: { 'content-type': 'application/json' } });
  }
  return new Response('Company checks are off in the preview.', { status: 503 });
}

// ---------- the browser shell ----------
const jar = {};
let env;
let current = '/';
const app = document.getElementById('app');

function cookieHeader() { return Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '); }
function sink(sc) {
  const [pair] = sc.split(';');
  const i = pair.indexOf('=');
  const k = pair.slice(0, i);
  if (/Max-Age=0\b/.test(sc)) delete jar[k]; else jar[k] = pair.slice(i + 1);
}

async function request(path, init = {}) {
  const headers = new Headers(init.headers || {});
  headers.set('x-preview-cookie', cookieHeader());
  let res = await handle(new Request(ORIGIN + path, { ...init, headers }), env);
  let hops = 0;
  while (res.status >= 300 && res.status < 400 && res.headers.get('location') && hops++ < 5) {
    const loc = new URL(res.headers.get('location'), ORIGIN + path);
    path = loc.pathname + loc.search;
    res = await handle(new Request(ORIGIN + path, { headers: { 'x-preview-cookie': cookieHeader() } }), env);
  }
  return { res, path };
}

async function go(path, init) {
  document.body.classList.add('loading');
  try {
    const { res, path: finalPath } = await request(path, init);
    const type = res.headers.get('content-type') || '';
    if (!type.includes('text/html')) {
      const text = await res.text();
      render(`<html><body class="site"><main class="band"><div class="wrap"><pre>${text.replace(/[&<]/g, (c) => (c === '&' ? '&amp;' : '&lt;'))}</pre></div></main></body></html>`, finalPath);
    } else {
      render(await res.text(), finalPath);
    }
  } finally {
    document.body.classList.remove('loading');
  }
}

function render(html, path) {
  current = path;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  document.documentElement.lang = doc.documentElement.lang || 'en';
  document.documentElement.dir = doc.documentElement.dir || 'ltr';
  document.body.className = doc.body.className;
  doc.body.querySelectorAll('script[src]').forEach((s) => s.remove());
  app.innerHTML = doc.body.innerHTML;
  const t = doc.querySelector('title');
  if (t) document.title = t.textContent;
  window.scrollTo(0, 0);
  window.DawamUI && window.DawamUI.init(app);
  updateBar();
}

function updateBar() {
  const admin = current.startsWith('/admin');
  document.querySelectorAll('[data-go]').forEach((b) => b.classList.toggle('on', (b.dataset.go === '/admin') === admin));
}

app.addEventListener('click', (e) => {
  const a = e.target.closest('a[href]');
  if (!a || e.defaultPrevented) return;
  const href = a.getAttribute('href');
  if (!href.startsWith('/') || href.startsWith('//')) return; // outside links open normally
  e.preventDefault();
  go(href);
});

app.addEventListener('submit', (e) => {
  const form = e.target;
  e.preventDefault();
  const sub = e.submitter;
  const action = (sub && sub.getAttribute('formaction')) || form.getAttribute('action') || current;
  const method = ((sub && sub.getAttribute('formmethod')) || form.getAttribute('method') || 'get').toUpperCase();
  const fd = new FormData(form, e.submitter || undefined);
  if (method === 'GET') {
    const qs = new URLSearchParams();
    for (const [k, v] of fd.entries()) if (typeof v === 'string' && v !== '') qs.append(k, v);
    go(`${action.split('?')[0]}${qs.toString() ? `?${qs}` : ''}`);
  } else {
    go(action, { method: 'POST', body: fd });
  }
});

document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));
document.getElementById('reset').addEventListener('click', () => boot());

async function boot() {
  app.innerHTML = '<p class="boot">Loading the preview…</p>';
  for (const k of Object.keys(jar)) delete jar[k];
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  db.exec(migration);
  db.exec(buildSeedSql());
  env = { DB: new D1(db), CVS: new R2(), PREVIEW: '1', COOKIE_SINK: sink, FETCHER: previewFetch, SETUP_TOKEN: '' };
  await go('/');
}

boot().catch((err) => {
  app.innerHTML = `<div class="wrap"><p class="banner banner-warn">The preview couldn't start: ${String(err.message || err).replace(/</g, '&lt;')}</p></div>`;
});
