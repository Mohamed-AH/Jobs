// Small helpers for requests and responses. Only web-standard APIs are used,
// so the same code runs in a Cloudflare Worker, in Node tests and in the
// browser preview.

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escape any value for safe use in HTML text or a quoted attribute. */
export function esc(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[&<>"']/g, (c) => ESC[c]);
}

/** Tagged template that escapes every interpolated value except raw(). */
export function html(strings, ...values) {
  let out = '';
  strings.forEach((s, i) => {
    out += s;
    if (i < values.length) out += toHtml(values[i]);
  });
  return new Raw(out);
}

class Raw {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}

/** Mark a string as already-safe HTML. Use only for markup this code built. */
export function raw(s) { return new Raw(String(s ?? '')); }

function toHtml(v) {
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) return v.map(toHtml).join('');
  if (v === false || v === null || v === undefined) return '';
  return esc(v);
}

const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'x-frame-options': 'DENY',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  'content-security-policy':
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
    "font-src 'self' https://fonts.gstatic.com; script-src 'self' https://challenges.cloudflare.com; " +
    "frame-src https://challenges.cloudflare.com; form-action 'self'; base-uri 'self'; frame-ancestors 'none'"
};

export function page(body, { status = 200, headers = {} } = {}) {
  return new Response('<!DOCTYPE html>' + String(body), {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8', ...SECURITY_HEADERS, ...headers }
  });
}

export function redirect(location, { status = 303, headers = {} } = {}) {
  return new Response(null, { status, headers: { location, ...headers } });
}

export function json(data, { status = 200, headers = {} } = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...headers }
  });
}

export function text(body, { status = 200, headers = {} } = {}) {
  return new Response(body, { status, headers: { 'content-type': 'text/plain; charset=utf-8', ...headers } });
}

export function parseCookies(request) {
  const out = {};
  // x-preview-cookie: browsers drop Cookie on requests built in script, so the
  // in-browser preview sends its cookie jar under this name instead.
  const header = request.headers.get('cookie') || request.headers.get('x-preview-cookie') || '';
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

export function cookie(name, value, { maxAge, path = '/', sameSite = 'Lax', httpOnly = true, secure = true } = {}) {
  let c = `${name}=${encodeURIComponent(value)}; Path=${path}; SameSite=${sameSite}`;
  if (maxAge !== undefined) c += `; Max-Age=${maxAge}`;
  if (httpOnly) c += '; HttpOnly';
  if (secure) c += '; Secure';
  return c;
}

/** Read a submitted form into a plain object. Repeated keys become arrays. */
export async function readForm(request) {
  const type = request.headers.get('content-type') || '';
  if (!type.includes('form')) return { fields: {}, files: {} };
  const fd = await request.formData();
  const fields = {};
  const files = {};
  for (const [k, v] of fd.entries()) {
    if (typeof v === 'object' && v !== null && 'arrayBuffer' in v) {
      if (v.size > 0) files[k] = v;
      continue;
    }
    if (k in fields) {
      fields[k] = Array.isArray(fields[k]) ? [...fields[k], v] : [fields[k], v];
    } else {
      fields[k] = v;
    }
  }
  return { fields, files };
}

/** POSTs to the admin must come from this site's own pages. */
export function sameOrigin(request) {
  const url = new URL(request.url);
  const origin = request.headers.get('origin');
  if (origin) return origin === url.origin;
  const referer = request.headers.get('referer');
  if (referer) {
    try { return new URL(referer).origin === url.origin; } catch { return false; }
  }
  // Browsers always send one of the two on a form POST; tools may not.
  return false;
}

export function clientIp(request) {
  return request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || '0.0.0.0';
}
