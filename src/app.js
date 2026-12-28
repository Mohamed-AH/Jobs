// The whole site: one fetch handler for pages and forms, and one scheduled
// handler for expiry, clean-up and the company watch list.

import { Store, nowIso, PAGE_SIZE } from './db.js';
import { clientIp, cookie, json, page, parseCookies, readForm, redirect, sameOrigin, text } from './http.js';
import {
  currentUser, endSession, hashPassword, hasRole, passwordProblem, sha256, startSession, verifyPassword, ROLES, b64url
} from './auth.js';
import { checkJob, dedupeKey, DEFAULT_RULES, parseFlags, stopFlags } from './policy.js';
import { BY_ID, CATEGORIES, DISTRICTS, ELIGIBILITY, JOB_TYPES } from './taxonomy.js';
import { extract, splitPosts, parseCsv, cleanPost } from './extract/index.js';
import { readPost } from './extract/rules.js';
import { demoPost } from '../scripts/seed-data.mjs';
import { runCompanyCheck } from './readers/index.js';
import * as pub from './views/public.js';
import * as adm from './views/admin.js';

const FLASH = 'dawam_flash';
const LANG = 'dawam_lang';

// ---------------------------------------------------------------------------
// Entry points
// ---------------------------------------------------------------------------

export async function handle(request, env, ctx = {}) {
  const url = new URL(request.url);
  const store = new Store(env.DB);
  const c = {
    request, env, url, store, ctx,
    preview: env.PREVIEW === '1',
    secure: url.protocol === 'https:',
    now: Date.now(),
    setCookies: []
  };
  try {
    const res = await route(c);
    // The browser preview can't read Set-Cookie headers, so it passes a sink.
    if (typeof env.COOKIE_SINK === 'function') c.setCookies.forEach(env.COOKIE_SINK);
    else for (const sc of c.setCookies) res.headers.append('set-cookie', sc);
    return res;
  } catch (err) {
    console.error(err);
    return page(`<html><head><meta charset="utf-8"><title>Something went wrong</title><link rel="stylesheet" href="/styles.css"></head>
      <body class="site"><main class="band"><div class="wrap wrap-narrow center"><h1>Something went wrong</h1>
      <p>Please try again in a minute.</p><a class="btn btn-primary" href="/">Back to Dawam</a></div></main></body></html>`, { status: 500 });
  }
}

/** Expire jobs and clean up. Runs from the cron trigger, and from the admin
 *  dashboard when no cron has run for 12 hours (free accounts have only 5
 *  cron triggers in all). */
export async function dailyTasks(env) {
  const store = new Store(env.DB);
  await store.setSetting('last_daily_run', nowIso());
  const expired = await store.expireDue();
  await store.purgeSessions();
  const old = await store.deleteOldApplications(180);
  if (env.CVS) for (const a of old) if (a.cv_key) await env.CVS.delete(a.cv_key);
  return { expired, deletedApplications: old.length };
}

export async function scheduled(env, { fetcher = fetch } = {}) {
  const store = new Store(env.DB);
  const { expired, deletedApplications } = await dailyTasks(env);
  const old = { length: deletedApplications };
  const rules = await store.getSetting('rules', DEFAULT_RULES);
  const results = [];
  for (const company of await store.companiesDue(12, 5)) {
    results.push(await runCompanyCheck(store, company, { fetcher, rules }));
  }
  return { expired, deletedApplications: old.length, checked: results };
}

// ---------------------------------------------------------------------------
// Routing
// ---------------------------------------------------------------------------

async function route(c) {
  const { url, request } = c;
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method;

  if (path === '/healthz') return json({ ok: true });
  if (path === '/robots.txt') return text(`User-agent: *\nDisallow: /admin\nAllow: /\nSitemap: ${url.origin}/sitemap.xml\n`);
  if (path === '/sitemap.xml') return sitemap(c);
  if (path.startsWith('/admin')) return adminRoute(c, path, method);

  // Language switch: ?lang=ar or ?lang=en, remembered in a cookie.
  const asked = url.searchParams.get('lang');
  if (asked === 'ar' || asked === 'en') {
    url.searchParams.delete('lang');
    const qs = url.searchParams.toString();
    c.setCookies.push(cookie(LANG, asked, { maxAge: 31536000, httpOnly: false, secure: c.secure }));
    return redirect(`${url.pathname}${qs ? `?${qs}` : ''}`, { status: 302 });
  }
  c.lang = parseCookies(request)[LANG] === 'ar' ? 'ar' : 'en';
  c.path = `${url.pathname}${url.search}`;

  if (path === '/' && method === 'GET') return home(c);
  if (path === '/jobs' && method === 'GET') return jobs(c);
  if (path === '/safety') return page(pub.safetyPage(base(c)));
  if (path === '/privacy') return page(pub.privacyPage(base(c)));
  if (path === '/post') return method === 'POST' ? postJobSubmit(c) : page(pub.postJobPage(base(c)));

  let m;
  if ((m = path.match(/^\/jobs\/([a-z0-9\u0600-\u06ff-]+)$/))) return jobDetail(c, m[1]);
  if ((m = path.match(/^\/jobs\/([a-z0-9\u0600-\u06ff-]+)\/apply$/))) return method === 'POST' ? applySubmit(c, m[1]) : applyForm(c, m[1]);
  if ((m = path.match(/^\/jobs\/([a-z0-9\u0600-\u06ff-]+)\/applied$/))) return applied(c, m[1]);
  if ((m = path.match(/^\/jobs\/([a-z0-9\u0600-\u06ff-]+)\/report$/))) return method === 'POST' ? reportSubmit(c, m[1]) : reportForm(c, m[1]);
  if ((m = path.match(/^\/companies\/([a-z0-9\u0600-\u06ff-]+)$/))) return companyPublic(c, m[1]);
  return notFound(c);
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const base = (c) => ({ lang: c.lang, preview: c.preview, path: c.path, now: c.now });
const notFound = (c) => page(pub.notFoundPage(base(c)), { status: 404 });

// ---------------------------------------------------------------------------
// Public pages
// ---------------------------------------------------------------------------

async function home(c) {
  const { jobs } = await c.store.searchPublic({ page: 1 });
  const total = await c.store.countPublic();
  return page(pub.homePage({ ...base(c), jobs: jobs.slice(0, 6), total }));
}

const PUBLIC_FILTERS = ['q', 'district', 'category', 'job_type', 'eligibility', 'experience', 'min_salary', 'page'];
const valid = {
  district: (v) => BY_ID.district[v], category: (v) => BY_ID.category[v], job_type: (v) => BY_ID.jobType[v],
  eligibility: (v) => BY_ID.eligibility[v], experience: (v) => BY_ID.experience[v]
};

async function jobs(c) {
  const f = {};
  for (const k of PUBLIC_FILTERS) {
    const v = (c.url.searchParams.get(k) || '').trim().slice(0, 80);
    if (!v) continue;
    if (valid[k] && !valid[k](v)) continue;
    if ((k === 'min_salary' || k === 'page') && !/^\d+$/.test(v)) continue;
    f[k] = v;
  }
  const result = await c.store.searchPublic(f);
  return page(pub.jobsPage({ ...base(c), result, filters: f }));
}

async function publicJob(c, slug) {
  const job = await c.store.getJobBySlug(slug);
  if (!job || !['published', 'expired'].includes(job.status)) return null;
  return job;
}

async function jobDetail(c, slug) {
  const job = await publicJob(c, slug);
  if (!job) return notFound(c);
  const similar = await c.store.similarJobs(job);
  return page(pub.jobPage({ ...base(c), job, similar, origin: c.url.origin }));
}

function isLive(job, now = Date.now()) {
  return job.status === 'published' && new Date(job.expires_at).getTime() > now;
}

async function applyForm(c, slug) {
  const job = await publicJob(c, slug);
  if (!job) return notFound(c);
  if (!isLive(job) || job.apply_method === 'url') return redirect(`/jobs/${slug}`);
  return page(pub.applyPage({ ...base(c), job, turnstileKey: c.env.TURNSTILE_SITE_KEY }));
}

export function normalizePhone(raw) {
  let d = String(raw || '').replace(/[٠-٩]/g, (x) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(x))).replace(/[^\d+]/g, '');
  if (d.startsWith('00')) d = '+' + d.slice(2);
  if (/^05\d{8}$/.test(d)) return '+966' + d.slice(1);
  if (/^5\d{8}$/.test(d)) return '+966' + d;
  if (/^9665\d{8}$/.test(d)) return '+' + d;
  if (/^\+9665\d{8}$/.test(d)) return d;
  if (/^\+\d{9,15}$/.test(d)) return d;
  return null;
}

async function verifyTurnstile(c, token) {
  if (!c.env.TURNSTILE_SECRET) return true;
  if (!token) return false;
  const body = new FormData();
  body.append('secret', c.env.TURNSTILE_SECRET);
  body.append('response', token);
  body.append('remoteip', clientIp(c.request));
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
  const out = await res.json().catch(() => ({}));
  return !!out.success;
}

const CV_TYPES = {
  pdf: { mime: 'application/pdf', magic: [0x25, 0x50, 0x44, 0x46] },
  doc: { mime: 'application/msword', magic: [0xd0, 0xcf, 0x11, 0xe0] },
  docx: { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', magic: [0x50, 0x4b, 0x03, 0x04] }
};

async function applySubmit(c, slug) {
  const job = await publicJob(c, slug);
  if (!job) return notFound(c);
  if (!isLive(job) || job.apply_method === 'url') return redirect(`/jobs/${slug}`);
  const L = (en, ar) => (c.lang === 'ar' ? ar : en);
  const { fields, files } = await readForm(c.request);
  if (fields.website) return redirect(`/jobs/${slug}/applied`); // honeypot: quietly drop
  const errors = {};
  const name = String(fields.name || '').trim().slice(0, 80);
  const phone = normalizePhone(fields.phone);
  if (name.length < 2) errors.name = L('Please enter your name.', 'يرجى كتابة اسمك.');
  if (!phone) errors.phone = L('Please enter a mobile number, like 05x xxx xxxx.', 'يرجى إدخال رقم جوال مثل 05x xxx xxxx.');
  const nationality = ['saudi', 'expat_transfer', 'expat_other'].includes(fields.nationality) ? fields.nationality : null;
  if (!nationality) errors.nationality = L('Please choose one.', 'يرجى الاختيار.');
  if (job.eligibility === 'saudi_only' && nationality && nationality !== 'saudi') {
    errors.nationality = L('This job is for Saudi nationals only.', 'هذه الوظيفة للسعوديين فقط.');
  }
  if (!fields.consent) errors.consent = L('Please agree so we can pass on your application.', 'يرجى الموافقة لنتمكن من إرسال طلبك.');
  if (!(await verifyTurnstile(c, fields['cf-turnstile-response']))) errors._ = L('Please complete the check and try again.', 'يرجى إكمال التحقق والمحاولة مرة أخرى.');
  if (phone && (await c.store.applicationsByPhoneSince(phone, 24)) >= 5) {
    errors._ = L('You have sent several applications today. Please try again tomorrow.', 'أرسلت عدة طلبات اليوم. حاول مرة أخرى غداً.');
  }

  let cv = null;
  const file = files.cv;
  if (file) {
    const ext = String(file.name || '').toLowerCase().split('.').pop();
    const type = CV_TYPES[ext];
    const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    if (!type || !type.magic.every((b, i) => head[i] === b)) errors.cv = L('Please upload a PDF or Word file.', 'يرجى رفع ملف PDF أو Word.');
    else if (file.size > 5 * 1024 * 1024) errors.cv = L('The file is larger than 5 MB.', 'حجم الملف أكبر من 5 ميجابايت.');
    else if (!c.env.CVS) errors.cv = L("CV upload isn't switched on yet. Please send your application without it.", 'رفع السيرة الذاتية غير متاح بعد. أرسل طلبك بدونها.');
    else cv = { file, ext, type };
  }

  if (Object.keys(errors).length) {
    return page(pub.applyPage({ ...base(c), job, values: fields, errors, turnstileKey: c.env.TURNSTILE_SITE_KEY }), { status: 400 });
  }
  let cvKey = null;
  if (cv) {
    cvKey = `cv/${job.id}/${b64url(crypto.getRandomValues(new Uint8Array(12)))}.${cv.ext}`;
    await c.env.CVS.put(cvKey, await cv.file.arrayBuffer(), { httpMetadata: { contentType: cv.type.mime } });
  }
  await c.store.createApplication({
    job_id: job.id, name, phone, email: String(fields.email || '').trim().slice(0, 120) || null, nationality,
    note: String(fields.note || '').trim().slice(0, 600), answer: String(fields.answer || '').trim().slice(0, 600),
    cv_key: cvKey, cv_name: cv ? String(cv.file.name).slice(0, 120) : null, consent: true
  });
  await c.store.log({ jobId: job.id, action: 'application received' });
  return redirect(`/jobs/${slug}/applied`);
}

async function applied(c, slug) {
  const job = await publicJob(c, slug);
  if (!job) return notFound(c);
  return page(pub.appliedPage({ ...base(c), job }));
}

async function reportForm(c, slug) {
  const job = await publicJob(c, slug);
  if (!job) return notFound(c);
  return page(pub.reportPage({ ...base(c), job }));
}

async function reportSubmit(c, slug) {
  const job = await publicJob(c, slug);
  if (!job) return notFound(c);
  const { fields } = await readForm(c.request);
  if (fields.website || !pub.REPORT_REASON_IDS.includes(fields.reason)) return page(pub.reportPage({ ...base(c), job, done: true }));
  const ipHash = await sha256(`${clientIp(c.request)}|${c.env.SESSION_SALT || 'dawam'}`);
  if ((await c.store.reportsFromIp(job.id, ipHash)) === 0) {
    const count = await c.store.createReport({ job_id: job.id, reason: fields.reason, note: String(fields.note || '').slice(0, 600), ip_hash: ipHash });
    if (count >= 3 && job.status === 'published') {
      const flags = [...parseFlags(job.flags).filter((f) => f.code !== 'reported'), { level: 'stop', code: 'reported', msg: `${count} people reported this job. Check it before publishing again.` }];
      await c.store.updateJob(job.id, { flags });
      await c.store.setJobStatus(job.id, 'review', null, `taken down after ${count} reports`);
    }
  }
  return page(pub.reportPage({ ...base(c), job, done: true }));
}

async function companyPublic(c, slug) {
  const company = await c.store.getCompanyBySlug(slug);
  if (!company || BY_ID.industry[company.industry]?.excluded) return notFound(c);
  const all = await c.store.searchPublic({ page: 5 });
  const jobsList = all.jobs.filter((j) => j.company_id === company.id);
  return page(pub.companyPage({ ...base(c), company, jobs: jobsList }));
}

async function postJobSubmit(c) {
  const { fields } = await readForm(c.request);
  const L = (en, ar) => (c.lang === 'ar' ? ar : en);
  if (fields.website) return page(pub.postJobPage({ ...base(c), done: true }));
  const errors = {};
  const req = (k, en, ar) => { if (!String(fields[k] || '').trim()) errors[k] = L(en, ar); };
  req('company', 'Please add the company name.', 'يرجى إضافة اسم الشركة.');
  req('title', 'Please add the job title.', 'يرجى إضافة المسمى الوظيفي.');
  req('details', 'Please describe the job.', 'يرجى وصف الوظيفة.');
  req('contact', 'Please add a way to reach you.', 'يرجى إضافة طريقة للتواصل معك.');
  if (!BY_ID.district[fields.district]) errors.district = L('Please choose the district.', 'يرجى اختيار الحي.');
  if (!BY_ID.eligibility[fields.eligibility]) errors.eligibility = L('Please choose who can apply.', 'يرجى اختيار من يحق له التقديم.');
  if (!/^\d{3,6}$/.test(String(fields.salary_min || ''))) errors.salary = L('Please add the monthly salary in riyals.', 'يرجى إضافة الراتب الشهري بالريال.');
  if (!(await verifyTurnstile(c, fields['cf-turnstile-response']))) errors._ = L('Please complete the check and try again.', 'يرجى إكمال التحقق والمحاولة مرة أخرى.');
  if (Object.keys(errors).length) return page(pub.postJobPage({ ...base(c), values: fields, errors, turnstileKey: c.env.TURNSTILE_SITE_KEY }), { status: 400 });

  const details = String(fields.details).slice(0, 3000);
  const read = readPost(details).jobs[0] || {};
  const titleText = String(fields.title).trim().slice(0, 100);
  const arabic = /[\u0600-\u06ff]/.test(titleText);
  const company = await c.store.findCompanyByName(fields.company);
  const job = {
    title_en: arabic ? '' : titleText,
    title_ar: arabic ? titleText : '',
    company_id: company?.id || null,
    company_name: String(fields.company).trim().slice(0, 100),
    category: read.category || 'other',
    job_type: read.job_type || 'full_time',
    district: fields.district,
    eligibility: fields.eligibility,
    salary_min: Number(fields.salary_min) || null,
    salary_max: Number(fields.salary_max) || null,
    pay_period: 'month',
    allow_housing: read.allow_housing || 0, allow_transport: read.allow_transport || 0, allow_food: read.allow_food || 0,
    hours_en: read.hours_en || null,
    duties_en: arabic ? '' : read.duties_en || '',
    reqs_en: arabic ? '' : read.reqs_en || '',
    experience: read.experience || null,
    source: 'employer',
    original_text: details,
    poster_contact: `${String(fields.contact_name || '').slice(0, 80)} · ${String(fields.contact).slice(0, 120)}${fields.cr ? ` · CR ${String(fields.cr).slice(0, 20)}` : ''}`
  };
  job.dedupe_key = dedupeKey(job);
  const rules = await c.store.getSetting('rules', DEFAULT_RULES);
  job.flags = checkJob(job, { company, rules, duplicates: await c.store.findDuplicates(job) });
  await c.store.createJob({ ...job, status: 'review' });
  return page(pub.postJobPage({ ...base(c), done: true }));
}

async function sitemap(c) {
  const { jobs: list } = await c.store.searchPublic({ page: 50 });
  const urls = ['/', '/jobs', '/post', '/safety', ...list.map((j) => `/jobs/${j.slug}`)];
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `<url><loc>${c.url.origin}${encodeURI(u)}</loc></url>`).join('\n')}\n</urlset>`;
  return new Response(body, { headers: { 'content-type': 'application/xml; charset=utf-8' } });
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

function setFlash(c, data) {
  const value = btoa(unescape(encodeURIComponent(JSON.stringify(data)))).slice(0, 3500);
  c.setCookies.push(cookie(FLASH, value, { maxAge: 60, path: '/admin', sameSite: 'Strict', secure: c.secure }));
}

function takeFlash(c) {
  const v = parseCookies(c.request)[FLASH];
  if (!v) return {};
  c.setCookies.push(cookie(FLASH, '', { maxAge: 0, path: '/admin', sameSite: 'Strict', secure: c.secure }));
  try { return JSON.parse(decodeURIComponent(escape(atob(v)))); } catch { return {}; }
}

async function adminRoute(c, path, method) {
  // The in-browser preview can't set Origin on its own requests; it has no real data.
  if (method === 'POST' && !c.preview && !sameOrigin(c.request)) return text('This form must be sent from the Dawam admin.', { status: 403 });
  const store = c.store;

  if (path === '/admin/login') {
    if (method === 'POST') return loginSubmit(c);
    return page(adm.loginPage({ preview: c.preview, setupNeeded: (await store.userCount()) === 0 }));
  }
  if (path === '/admin/setup') return setup(c, method);
  if (path === '/admin/preview-login' && method === 'POST') return previewLogin(c);

  const user = await currentUser(store, c.request);
  if (!user) return redirect('/admin/login');
  c.user = user;
  if (path === '/admin/logout' && method === 'POST') {
    c.setCookies.push(await endSession(store, c.request, c.secure));
    return redirect('/admin/login');
  }

  const flash = method === 'GET' ? takeFlash(c) : {};
  c.flash = flash;
  c.counts = await store.jobCounts();
  const common = () => ({ user, preview: c.preview, counts: c.counts, flash: flash.msg || '' });
  const need = (role) => {
    if (!hasRole(user, role)) throw Object.assign(new Error('forbidden'), { status: 403 });
  };

  try {
    if (path === '/admin') {
      const last = await store.getSetting('last_daily_run', null);
      if (!last || Date.now() - new Date(last).getTime() > 12 * 3600000) {
        const work = dailyTasks(c.env).catch((err) => console.error('daily tasks', err));
        if (c.ctx && typeof c.ctx.waitUntil === 'function') c.ctx.waitUntil(work); else await work;
      }
      const recent = await store.recentEvents(20);
      return page(adm.dashboardPage({ ...common(), recent, aiOn: !!c.env.ANTHROPIC_API_KEY }));
    }
    if (path === '/admin/add') {
      if (method === 'POST') return quickAddSubmit(c);
      return page(adm.quickAddPage({ ...common(), aiOn: !!c.env.ANTHROPIC_API_KEY, companies: await store.listCompanies(), values: c.preview ? { text: demoPost, source: 'affiliate' } : {} }));
    }
    if (path === '/admin/bulk') return page(adm.bulkPage({ ...common(), aiOn: !!c.env.ANTHROPIC_API_KEY }));
    if (path === '/admin/bulk/preview' && method === 'POST') return bulkPreview(c, common);
    if (path === '/admin/bulk/create' && method === 'POST') return bulkCreate(c);
    if (path === '/admin/review') {
      const { jobs: list } = await store.listAdmin({ status: 'review', order: 'oldest', limit: 100 });
      return page(adm.reviewPage({ ...common(), jobs: list }));
    }
    if (path === '/admin/jobs' && method === 'GET') {
      const f = Object.fromEntries(['status', 'q', 'source', 'category', 'company_id', 'batch_id', 'flagged', 'page']
        .map((k) => [k, (c.url.searchParams.get(k) || '').slice(0, 80)]).filter(([, v]) => v));
      const result = await store.listAdmin(f);
      return page(adm.jobsListPage({ ...common(), result, filters: f, companies: await store.listCompanies() }));
    }
    if (path === '/admin/jobs/bulk' && method === 'POST') return jobsBulkAction(c);
    if (path === '/admin/jobs/new') {
      if (method === 'POST') return saveJob(c, null);
      return page(adm.editorPage({ ...common(), job: { source: 'team', job_type: 'full_time', pay_period: 'month', apply_method: 'site', status: 'draft' }, companies: await store.listCompanies(), flags: [], duplicates: [], events: [] }));
    }
    let m;
    if ((m = path.match(/^\/admin\/jobs\/(\d+)$/))) {
      if (method === 'POST') return saveJob(c, Number(m[1]));
      return editor(c, Number(m[1]), common());
    }
    if (path === '/admin/companies' && method === 'GET') {
      const q = (c.url.searchParams.get('q') || '').slice(0, 80);
      return page(adm.companiesPage({ ...common(), companies: await store.listCompanies({ q }), q }));
    }
    if (path === '/admin/companies/check-due' && method === 'POST') {
      need('reviewer');
      const rules = await store.getSetting('rules', DEFAULT_RULES);
      const due = await store.companiesDue(0, 5);
      const res = [];
      for (const co of due) res.push(await runCompanyCheck(store, co, { rules, fetcher: c.env.FETCHER || fetch }));
      setFlash(c, { msg: res.length ? res.map((r) => `${r.company}: ${r.status}${r.added ? `, ${r.added} new` : ''}`).join('; ') : 'No watched companies to check.' });
      return redirect('/admin/companies');
    }
    if (path === '/admin/companies/new') {
      if (method === 'POST') return saveCompany(c, null);
      return page(adm.companyEditPage({ ...common(), company: { industry: 'other', feed_type: 'none' } }));
    }
    if ((m = path.match(/^\/admin\/companies\/(\d+)$/))) {
      if (method === 'POST') return saveCompany(c, Number(m[1]));
      const company = await store.getCompany(m[1]);
      if (!company) return redirect('/admin/companies');
      return page(adm.companyEditPage({ ...common(), company }));
    }
    if ((m = path.match(/^\/admin\/companies\/(\d+)\/check$/)) && method === 'POST') {
      need('reviewer');
      const company = await store.getCompany(m[1]);
      if (!company) return redirect('/admin/companies');
      const r = await runCompanyCheck(store, company, { rules: await store.getSetting('rules', DEFAULT_RULES), fetcher: c.env.FETCHER || fetch });
      setFlash(c, { msg: `${r.company}: ${r.status}${r.note ? ` (${r.note})` : ''}. ${plural(r.added, 'new job', 'new jobs')} sent for review, ${r.removed} taken down.` });
      return redirect(`/admin/companies/${company.id}`);
    }
    if (path === '/admin/applications') {
      need('reviewer');
      const filters = { job_id: c.url.searchParams.get('job_id') || '', status: c.url.searchParams.get('status') || '' };
      return page(adm.applicationsPage({ ...common(), apps: await store.listApplications(filters), filters }));
    }
    if ((m = path.match(/^\/admin\/applications\/(\d+)$/)) && method === 'POST') {
      need('reviewer');
      const { fields } = await readForm(c.request);
      if (['new', 'forwarded', 'shortlisted', 'not_this_time'].includes(fields.status)) await store.setApplicationStatus(m[1], fields.status);
      return redirect(c.request.headers.get('referer') || '/admin/applications');
    }
    if ((m = path.match(/^\/admin\/applications\/(\d+)\/cv$/))) {
      need('reviewer');
      const a = await store.getApplication(m[1]);
      if (!a?.cv_key || !c.env.CVS) return text('No CV for this application.', { status: 404 });
      const obj = await c.env.CVS.get(a.cv_key);
      if (!obj) return text('The CV file is missing.', { status: 404 });
      await store.log({ jobId: a.job_id, userId: user.id, action: 'CV opened', note: `application #${a.id}` });
      const safeName = String(a.cv_name || 'cv').replace(/[^\w.\- ]+/g, '_');
      return new Response(obj.body, {
        headers: {
          'content-type': obj.httpMetadata?.contentType || 'application/octet-stream',
          'content-disposition': `attachment; filename="${safeName}"`,
          'cache-control': 'private, no-store',
          'x-content-type-options': 'nosniff'
        }
      });
    }
    if (path === '/admin/reports') {
      need('reviewer');
      return page(adm.reportsPage({ ...common(), reports: await store.listReports() }));
    }
    if ((m = path.match(/^\/admin\/reports\/(\d+)\/resolve$/)) && method === 'POST') {
      need('reviewer');
      await store.resolveReports(m[1]);
      await store.log({ jobId: Number(m[1]), userId: user.id, action: 'reports checked' });
      setFlash(c, { msg: 'Marked as checked.' });
      return redirect('/admin/reports');
    }
    if (path === '/admin/rules') {
      need('admin');
      if (method === 'POST') {
        const { fields } = await readForm(c.request);
        if (fields.reset) await store.setSetting('rules', DEFAULT_RULES);
        else {
          const rules = {};
          for (const k of Object.keys(DEFAULT_RULES)) {
            rules[k] = String(fields[k] || '').split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 500);
          }
          await store.setSetting('rules', rules);
        }
        await store.log({ userId: user.id, action: fields.reset ? 'rules restored' : 'rules changed' });
        setFlash(c, { msg: fields.reset ? 'The default rules are back.' : 'Rules saved. They apply the next time each job is saved.' });
        return redirect('/admin/rules');
      }
      return page(adm.rulesPage({ ...common(), rules: await store.getSetting('rules', DEFAULT_RULES) }));
    }
    if (path === '/admin/team') {
      need('admin');
      return page(adm.teamPage({ ...common(), users: await store.listUsers() }));
    }
    if (path === '/admin/team/new' && method === 'POST') {
      need('admin');
      const { fields } = await readForm(c.request);
      const problem = passwordProblem(fields.password)
        || (!/^\S+@\S+\.\S+$/.test(fields.email || '') ? 'Enter a valid email.' : null)
        || (!ROLES.includes(fields.role) ? 'Choose a role.' : null)
        || ((await store.getUserByEmail(fields.email)) ? 'Someone already uses that email.' : null);
      if (problem) return page(adm.teamPage({ ...common(), users: await store.listUsers(), error: problem }), { status: 400 });
      const { hash, salt } = await hashPassword(fields.password);
      await store.createUser({ email: fields.email, name: String(fields.name).slice(0, 80), role: fields.role, pw_hash: hash, pw_salt: salt });
      await store.log({ userId: user.id, action: 'team member added', note: `${fields.name} (${fields.role})` });
      setFlash(c, { msg: `${fields.name} can now sign in.` });
      return redirect('/admin/team');
    }
    if (path === '/admin/team/password' && method === 'POST') {
      const { fields } = await readForm(c.request);
      const full = await store.getUser(user.id);
      const ok = await verifyPassword(String(fields.current || ''), full.pw_hash, full.pw_salt);
      const problem = !ok ? 'Your current password is not right.' : passwordProblem(fields.password);
      if (problem) {
        return page(hasRole(user, 'admin')
          ? adm.teamPage({ ...common(), users: await store.listUsers(), error: problem })
          : adm.passwordOnlyPage({ ...common(), error: problem }), { status: 400 });
      }
      const { hash, salt } = await hashPassword(fields.password);
      await store.updateUser(user.id, { pw_hash: hash, pw_salt: salt });
      setFlash(c, { msg: 'Password changed.' });
      return redirect(hasRole(user, 'admin') ? '/admin/team' : '/admin/account');
    }
    if ((m = path.match(/^\/admin\/team\/(\d+)$/)) && method === 'POST') {
      need('admin');
      if (Number(m[1]) === user.id) return redirect('/admin/team');
      const { fields } = await readForm(c.request);
      const change = {};
      if (ROLES.includes(fields.role)) change.role = fields.role;
      if (fields.active === '0' || fields.active === '1') change.active = Number(fields.active);
      await store.updateUser(m[1], change);
      await store.log({ userId: user.id, action: 'team member changed', note: JSON.stringify(change) });
      return redirect('/admin/team');
    }
    if (path === '/admin/account') return page(adm.passwordOnlyPage(common()));
    if (path === '/admin/activity') return page(adm.activityPage({ ...common(), events: await store.recentEvents(200) }));
    return redirect('/admin');
  } catch (err) {
    if (err.status === 403) return page(adm.adminLayout({ user, title: 'Not allowed', body: '<div class="card"><h1>Your role can\'t open this page</h1><p>Ask an admin if you need it.</p></div>', preview: c.preview, counts: c.counts }), { status: 403 });
    throw err;
  }
}

async function loginSubmit(c) {
  const { fields } = await readForm(c.request);
  const email = String(fields.email || '').trim().toLowerCase();
  const fail = (msg) => page(adm.loginPage({ error: msg, email, preview: c.preview }), { status: 401 });
  if ((await c.store.failedLogins(email)) >= 5) return fail('Too many tries. Please wait 15 minutes.');
  const user = await c.store.getUserByEmail(email);
  if (!user || !Number(user.active) || !(await verifyPassword(String(fields.password || ''), user.pw_hash, user.pw_salt))) {
    await c.store.log({ action: 'login failed', note: email });
    return fail('That email and password do not match.');
  }
  const sc = await startSession(c.store, user.id, c.secure);
  await c.store.log({ userId: user.id, action: 'signed in' });
  c.setCookies.push(sc);
  return redirect('/admin');
}

async function setup(c, method) {
  if ((await c.store.userCount()) > 0) return redirect('/admin/login');
  if (method !== 'POST') return page(adm.setupPage({ preview: c.preview }));
  const { fields } = await readForm(c.request);
  const token = c.env.SETUP_TOKEN;
  const fail = (msg) => page(adm.setupPage({ error: msg, preview: c.preview }), { status: 400 });
  if (!token || token.length < 16) return fail('Set a SETUP_TOKEN secret of 16 characters or more in Cloudflare first.');
  if (fields.token !== token) return fail('That setup token is not right.');
  const problem = passwordProblem(fields.password) || (!/^\S+@\S+\.\S+$/.test(fields.email || '') ? 'Enter a valid email.' : null);
  if (problem) return fail(problem);
  const { hash, salt } = await hashPassword(fields.password);
  const id = await c.store.createUser({ email: fields.email, name: String(fields.name || 'Admin').slice(0, 80), role: 'admin', pw_hash: hash, pw_salt: salt });
  await c.store.log({ userId: id, action: 'first admin created' });
  c.setCookies.push(await startSession(c.store, id, c.secure));
  return redirect('/admin');
}

async function previewLogin(c) {
  if (!c.preview) return redirect('/admin/login');
  const { fields } = await readForm(c.request);
  const role = ROLES.includes(fields.role) ? fields.role : 'editor';
  const email = `${role}@preview.dawam`;
  let user = await c.store.getUserByEmail(email);
  if (!user) {
    const names = { editor: 'Sara (editor)', reviewer: 'Faisal (reviewer)', admin: 'Huda (admin)' };
    const { hash, salt } = await hashPassword(crypto.randomUUID());
    const id = await c.store.createUser({ email, name: names[role], role, pw_hash: hash, pw_salt: salt });
    user = { id };
  }
  c.setCookies.push(await startSession(c.store, user.id, c.secure));
  return redirect('/admin');
}

// ---------- jobs: forms ----------

const TEXT_FIELDS = ['title_en', 'title_ar', 'company_name', 'hours_en', 'hours_ar', 'duties_en', 'duties_ar', 'reqs_en', 'reqs_ar',
  'gig_duration', 'apply_url', 'question', 'source_ref', 'source_url', 'poster_contact', 'original_text', 'review_note'];
const BOOL_FIELDS = ['salary_hidden', 'allow_housing', 'allow_transport', 'allow_food', 'uses_ai_tools', 'licensed_ksa', 'poster_confirmed'];

export function jobFromForm(fields) {
  const job = {};
  for (const k of TEXT_FIELDS) {
    const v = String(fields[k] ?? '').replace(/\r/g, '').trim();
    job[k] = v ? v.slice(0, k === 'original_text' ? 8000 : 2000) : null;
  }
  for (const k of BOOL_FIELDS) job[k] = fields[k] ? 1 : 0;
  for (const k of ['salary_min', 'salary_max']) {
    const n = Number(String(fields[k] ?? '').replace(/[^\d]/g, ''));
    job[k] = n > 0 ? n : null;
  }
  job.company_id = /^\d+$/.test(String(fields.company_id || '')) ? Number(fields.company_id) : null;
  job.category = BY_ID.category[fields.category] ? fields.category : 'other';
  job.job_type = BY_ID.jobType[fields.job_type] ? fields.job_type : 'full_time';
  job.district = BY_ID.district[fields.district] ? fields.district : null;
  job.eligibility = BY_ID.eligibility[fields.eligibility] ? fields.eligibility : null;
  job.experience = BY_ID.experience[fields.experience] ? fields.experience : null;
  job.pay_period = BY_ID.payPeriod[fields.pay_period] ? fields.pay_period : 'month';
  job.gig_route = BY_ID.gigRoute[fields.gig_route] ? fields.gig_route : null;
  job.source = BY_ID.source[fields.source] ? fields.source : 'team';
  job.apply_method = fields.apply_method === 'url' ? 'url' : 'site';
  job.title_en = job.title_en || '';
  return job;
}

async function evaluate(c, job, id = 0, kind = 'job') {
  const company = job.company_id ? await c.store.getCompany(job.company_id) : null;
  if (company && !job.company_name) job.company_name = company.name_en;
  job.dedupe_key = dedupeKey(job);
  const duplicates = await c.store.findDuplicates({ ...job, id });
  const rules = await c.store.getSetting('rules', DEFAULT_RULES);
  const flags = checkJob(job, { company, rules, duplicates, kind });
  return { flags, duplicates, company };
}

async function editor(c, id, common, extra = {}) {
  const job = await c.store.getJob(id);
  if (!job) return redirect('/admin/jobs');
  const companies = await c.store.listCompanies();
  const { duplicates } = await evaluate(c, { ...job }, id);
  const flags = parseFlags(job.flags);
  const events = await c.store.jobEvents(id);
  const apps = await c.store.listApplications({ job_id: id });
  return page(adm.editorPage({
    ...common, job, companies, flags, duplicates, events,
    notes: c.flash?.notes || [], reader: c.flash?.reader, applications: apps.length, ...extra
  }));
}

async function saveJob(c, id) {
  const { fields } = await readForm(c.request);
  const action = String(fields.action || 'save');
  const user = c.user;
  const existing = id ? await c.store.getJob(id) : null;
  if (id && !existing) return redirect('/admin/jobs');
  const data = jobFromForm(fields);
  // Keep the kind of post the reader found (job seeker, visa offer and so on).
  const prevFlags = existing ? parseFlags(existing.flags) : [];
  const kindFlag = prevFlags.find((f) => f.code === 'not_a_job' || f.code === 'reported');
  const { flags } = await evaluate(c, data, id || 0);
  if (kindFlag && !fields.override) flags.unshift(kindFlag);
  data.flags = flags;

  if (action === 'duplicate' && existing) {
    const copy = { ...data, title_en: data.title_en ? `${data.title_en} (copy)` : '', external_id: null, poster_confirmed: data.poster_confirmed };
    const newId = await c.store.createJob({ ...copy, status: 'draft' }, user.id);
    setFlash(c, { msg: 'Copy made. It is a draft.' });
    return redirect(`/admin/jobs/${newId}`);
  }

  let jobId = id;
  if (!id) jobId = await c.store.createJob({ ...data, status: 'draft' }, user.id);
  else {
    await c.store.updateJob(id, data, user.id);
    await c.store.log({ jobId: id, userId: user.id, action: 'edited' });
  }

  const stops = stopFlags(flags);
  const reviewer = hasRole(user, 'reviewer');
  let msg = 'Saved.';
  if (action === 'submit') {
    await c.store.setJobStatus(jobId, 'review', user.id);
    msg = stops.length ? `Sent for review, with ${stops.length} item${stops.length > 1 ? 's' : ''} to fix.` : 'Sent for review.';
  } else if (action === 'publish' && reviewer) {
    const hard = stops.filter((f) => f.code === 'excluded_company');
    if (hard.length) msg = "Not published: this employer is in an excluded industry.";
    else if (stops.length && !(fields.override && data.review_note)) {
      msg = `Not published yet: ${stops.length} item${stops.length > 1 ? 's' : ''} to fix. To publish anyway, tick "Publish anyway" and add a note.`;
    } else {
      await c.store.setJobStatus(jobId, 'published', user.id, stops.length ? `published with override: ${data.review_note}` : data.review_note);
      if (stops.length) await c.store.updateJob(jobId, { flags: flags.map((f) => (f.level === 'stop' ? { ...f, level: 'warn', msg: `Overridden: ${f.msg}` } : f)) }, user.id);
      msg = 'Published. It will stay live for 30 days.';
    }
  } else if (action === 'reject' && reviewer) {
    await c.store.setJobStatus(jobId, 'rejected', user.id, data.review_note || 'rejected');
    msg = 'Rejected.';
  } else if (action === 'expire' && reviewer) {
    await c.store.setJobStatus(jobId, 'expired', user.id, data.review_note);
    msg = 'Taken down.';
  } else if (action === 'renew' && reviewer) {
    await c.store.renewJob(jobId, user.id);
    msg = 'Renewed for 30 days.';
  } else if (action === 'archive' && reviewer) {
    await c.store.setJobStatus(jobId, 'archived', user.id, data.review_note);
    setFlash(c, { msg: 'Archived.' });
    return redirect('/admin/jobs');
  }
  setFlash(c, { msg });
  return redirect(`/admin/jobs/${jobId}`);
}

async function jobsBulkAction(c) {
  const { fields } = await readForm(c.request);
  const ids = [].concat(fields.ids || []).filter((x) => /^\d+$/.test(x)).slice(0, 200);
  const action = fields.action;
  const reviewer = hasRole(c.user, 'reviewer');
  let done = 0;
  let skipped = 0;
  for (const id of ids) {
    const job = await c.store.getJob(id);
    if (!job) continue;
    if (action === 'submit' && ['draft', 'rejected'].includes(job.status)) { await c.store.setJobStatus(id, 'review', c.user.id); done++; }
    else if (action === 'publish' && reviewer && ['draft', 'review'].includes(job.status)) {
      const { flags } = await evaluate(c, { ...job }, Number(id));
      const kind = parseFlags(job.flags).find((f) => f.code === 'not_a_job' || f.code === 'reported');
      if (kind) flags.push(kind);
      if (stopFlags(flags).length) { await c.store.updateJob(id, { flags }); skipped++; continue; }
      await c.store.updateJob(id, { flags });
      await c.store.setJobStatus(id, 'published', c.user.id);
      done++;
    } else if (action === 'renew' && reviewer && ['published', 'expired'].includes(job.status)) { await c.store.renewJob(id, c.user.id); done++; }
    else if (action === 'expire' && reviewer && job.status === 'published') { await c.store.setJobStatus(id, 'expired', c.user.id); done++; }
    else if (action === 'archive' && reviewer) { await c.store.setJobStatus(id, 'archived', c.user.id); done++; }
    else skipped++;
  }
  setFlash(c, { msg: `${done} job${done === 1 ? '' : 's'} updated${skipped ? `, ${skipped} skipped (something to fix, or not allowed for that status)` : ''}.` });
  return redirect(c.request.headers.get('referer') || '/admin/jobs');
}

async function quickAddSubmit(c) {
  const { fields, files } = await readForm(c.request);
  const store = c.store;
  const textIn = String(fields.text || '').slice(0, 12000);
  let image = null;
  if (files.image && c.env.ANTHROPIC_API_KEY) {
    const f = files.image;
    const type = { 'image/jpeg': 1, 'image/png': 1, 'image/webp': 1 }[f.type] ? f.type : null;
    if (!type || f.size > 4 * 1024 * 1024) {
      return page(adm.quickAddPage({ user: c.user, aiOn: true, companies: await store.listCompanies(), values: fields, error: 'Use a JPG, PNG or WebP photo up to 4 MB.', preview: c.preview, counts: c.counts }), { status: 400 });
    }
    const bytes = new Uint8Array(await f.arrayBuffer());
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    image = { data: btoa(bin), media_type: type };
  }
  if (!textIn.trim() && !image) {
    return page(adm.quickAddPage({ user: c.user, aiOn: !!c.env.ANTHROPIC_API_KEY, companies: await store.listCompanies(), values: fields, error: 'Paste a post first.', preview: c.preview, counts: c.counts }), { status: 400 });
  }
  const result = await extract(c.env, { text: textIn, image });
  const batch = `q-${Date.now().toString(36)}`;
  const source = BY_ID.source[fields.source] ? fields.source : 'whatsapp';
  const ref = String(fields.source_ref || '').trim().slice(0, 300);
  const forcedCompany = /^\d+$/.test(String(fields.company_id || '')) ? await store.getCompany(fields.company_id) : null;
  let jobsFound = result.jobs.length ? result.jobs : [{ title_en: '', original_text: cleanPost(textIn), poster_contact: (result.contacts || []).join(', ') }];
  const ids = [];
  for (const j of jobsFound) {
    const company = forcedCompany || (j.company_name ? await store.findCompanyByName(j.company_name) : null);
    const job = {
      ...j,
      company_id: company?.id || null,
      company_name: company?.name_en || j.company_name || null,
      source,
      source_ref: /^https?:\/\//.test(ref) ? null : ref || null,
      source_url: /^https?:\/\//.test(ref) ? ref : null,
      batch_id: batch
    };
    delete job.confidence;
    const { flags } = await evaluate(c, job, 0, result.kind);
    job.flags = flags;
    ids.push(await store.createJob({ ...job, status: 'draft' }, c.user.id));
  }
  const notes = (result.notes || []).slice(0, 8);
  if (result.kind && result.kind !== 'job') notes.unshift(`This looks like a ${result.kind.replace('_', ' ')}, not a job. It is saved as a draft so you can check; archive it if it isn't a job.`);
  if (ids.length === 1) {
    setFlash(c, { notes, reader: result.reader });
    return redirect(`/admin/jobs/${ids[0]}`);
  }
  setFlash(c, { msg: `This post listed ${ids.length} roles, so it became ${ids.length} drafts. Open each one to check it.` });
  return redirect(`/admin/jobs?batch_id=${batch}`);
}

// ---------- bulk add ----------

function parseWaDate(post) {
  const m = post.match(/^\[?(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (!m) return null;
  let [a, b, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (y < 100) y += 2000;
  const [mo, d] = a > 12 ? [b, a] : [a, b];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return Number.isNaN(date.getTime()) ? null : date;
}

const byName = (list) => {
  const map = {};
  for (const x of list) {
    map[x.id] = x.id;
    map[x.en.toLowerCase()] = x.id;
    if (x.ar) map[x.ar] = x.id;
    if (x.short_en) map[x.short_en.toLowerCase()] = x.id;
  }
  return (v) => map[String(v || '').trim().toLowerCase()] || map[String(v || '').trim()] || null;
};
const toDistrict = byName(DISTRICTS);
const toElig = byName(ELIGIBILITY);
const toType = byName(JOB_TYPES);
const toCat = byName(CATEGORIES);

function csvRowToJob(r) {
  const n = (v) => (Number(String(v || '').replace(/[^\d]/g, '')) || null);
  return {
    title_en: r.title_en || r.title || '',
    title_ar: r.title_ar || '',
    company_name: r.company_name || r.company || null,
    district: toDistrict(r.district),
    eligibility: toElig(r.eligibility || r.who_can_apply),
    job_type: toType(r.job_type) || 'full_time',
    category: toCat(r.category) || 'other',
    salary_min: n(r.salary_min), salary_max: n(r.salary_max),
    pay_period: ['month', 'hour', 'task'].includes(r.pay_period) ? r.pay_period : 'month',
    hours_en: r.hours_en || r.hours || null,
    duties_en: String(r.duties_en || r.duties || '').split(/\s*[|;]\s*|\n/).filter(Boolean).join('\n'),
    reqs_en: String(r.reqs_en || r.requirements || '').split(/\s*[|;]\s*|\n/).filter(Boolean).join('\n'),
    apply_url: /^https:\/\//.test(r.apply_url || '') ? r.apply_url : null,
    apply_method: /^https:\/\//.test(r.apply_url || '') ? 'url' : 'site',
    source_url: r.source_url || null,
    original_text: Object.entries(r).map(([k, v]) => `${k}: ${v}`).join('\n').slice(0, 4000)
  };
}

async function bulkPreview(c, common) {
  const { fields, files } = await readForm(c.request);
  let input = String(fields.text || '');
  let isCsv = false;
  if (files.file) {
    if (files.file.size > 2 * 1024 * 1024) return page(adm.bulkPage({ ...common(), aiOn: !!c.env.ANTHROPIC_API_KEY, error: 'That file is larger than 2 MB. Split it, or keep only the latest weeks.' }), { status: 400 });
    input = await files.file.text();
    isCsv = /\.csv$/i.test(files.file.name || '') || /csv/.test(files.file.type || '');
  }
  if (!input.trim()) return page(adm.bulkPage({ ...common(), aiOn: !!c.env.ANTHROPIC_API_KEY, error: 'Paste some posts or choose a file first.' }), { status: 400 });
  const source = BY_ID.source[fields.source] ? fields.source : 'whatsapp';
  const days = Number(fields.days || 0);
  const cutoff = days ? Date.now() - days * 86400000 : 0;
  const useAi = !!fields.use_ai && !!c.env.ANTHROPIC_API_KEY;
  const rules = await c.store.getSetting('rules', DEFAULT_RULES);

  let raw = [];
  if (isCsv) raw = parseCsv(input).slice(0, 300).map((r) => ({ kind: 'job', jobs: [csvRowToJob(r)], notes: [] }));
  const posts = isCsv ? [] : splitPosts(input);
  let tooOld = 0;
  let notJeddah = 0;
  let repeats = 0;
  const seenText = new Set();
  // Cloudflare's free plan gives each request about 10 ms of CPU, which is
  // enough to read about 25 posts. On Workers Paid, set BULK_LIMIT to 300.
  const limit = Math.min(useAi ? 25 : 300, Number(c.env.BULK_LIMIT) || (c.preview ? 300 : 25));
  let readCount = 0;
  let rest = [];
  const pending = [];
  for (let i = 0; i < posts.length; i++) {
    const post = posts[i];
    if (readCount >= limit) { rest = posts.slice(i); break; }
    const date = parseWaDate(post);
    if (cutoff && date && date.getTime() < cutoff) { tooOld++; continue; }
    const cleaned = cleanPost(post);
    const key = cleaned.replace(/\s+/g, ' ').toLowerCase();
    if (seenText.has(key)) { repeats++; continue; }
    seenText.add(key);
    readCount++;
    pending.push({ post, cleaned });
  }
  // The AI reader waits on the network, so read five posts at a time.
  for (let i = 0; i < pending.length; i += 5) {
    const group = pending.slice(i, i + 5);
    const results = await Promise.all(group.map(({ post }) => extract(c.env, { text: post, useAi })));
    results.forEach((r, k) => {
      const cleaned = group[k].cleaned;
      if (fields.jeddah_only && r.kind === 'job' && !r.jobs.some((j) => j.district) && !/jeddah|jidda|jiddah|جدة|جده|ജിദ്ദ/i.test(cleaned)) { notJeddah++; return; }
      raw.push(r);
    });
  }

  const items = [];
  const batchKeys = new Set();
  for (const r of raw) {
    for (const j of (r.jobs.length ? r.jobs : [{ title_en: '', original_text: '' }])) {
      const job = { ...j, source };
      delete job.confidence;
      const company = job.company_name ? await c.store.findCompanyByName(job.company_name) : null;
      if (company) { job.company_id = company.id; job.company_name = company.name_en; }
      job.dedupe_key = dedupeKey(job);
      const duplicates = await c.store.findDuplicates(job);
      const dupInBatch = job.dedupe_key && batchKeys.has(job.dedupe_key);
      if (job.dedupe_key) batchKeys.add(job.dedupe_key);
      const flags = checkJob(job, { company, rules, duplicates, kind: r.kind });
      items.push({
        kind: r.kind, job, flags, duplicate: duplicates.length > 0 || dupInBatch,
        snippet: (job.original_text || '').replace(/\s+/g, ' ').slice(0, 90) + ((job.original_text || '').length > 90 ? '…' : '')
      });
    }
  }
  const jobsN = items.filter((i) => i.kind === 'job').length;
  const stats = isCsv
    ? `Read ${items.length} rows from the CSV.`
    : `Read ${plural(posts.length - rest.length, 'post', 'posts')}: ${jobsN} look like jobs, ${items.length - jobsN} don't, ${plural(repeats, 'was an exact repeat', 'were exact repeats')}${cutoff ? `, ${plural(tooOld, `was older than ${days} days`, `were older than ${days} days`)}` : ''}${fields.jeddah_only ? `, ${notJeddah} didn't mention Jeddah` : ''}.${rest.length ? ` ${plural(rest.length, 'more post is', 'more posts are')} waiting: create drafts from these first, then read the next batch.` : ''}`;
  const next = rest.length ? { text: rest.join('\n-----\n'), source, days: String(days), jeddah_only: fields.jeddah_only ? '1' : '', use_ai: useAi ? '1' : '', count: rest.length } : null;
  return page(adm.bulkPreviewPage({ ...common(), items, stats, source, next }));
}

async function bulkCreate(c) {
  const { fields } = await readForm(c.request);
  const picks = [].concat(fields.pick || []).filter((x) => /^\d+$/.test(x)).slice(0, 300);
  const source = BY_ID.source[fields.source] ? fields.source : 'whatsapp';
  const batch = `b-${Date.now().toString(36)}`;
  let made = 0;
  for (const i of picks) {
    let item;
    try { item = JSON.parse(fields[`item_${i}`] || 'null'); } catch { item = null; }
    if (!item) continue;
    const kind = item.kind || 'job';
    const data = jobFromForm({ ...item, flags: undefined, title_en: fields[`title_${i}`] ?? item.title_en, source, action: undefined,
      salary_hidden: item.salary_hidden ? '1' : '', allow_housing: item.allow_housing ? '1' : '', allow_transport: item.allow_transport ? '1' : '',
      allow_food: item.allow_food ? '1' : '', uses_ai_tools: item.uses_ai_tools ? '1' : '', poster_confirmed: '' });
    data.batch_id = batch;
    data.original_lang = item.original_lang || null;
    const { flags } = await evaluate(c, data, 0, kind);
    data.flags = flags;
    await c.store.createJob({ ...data, status: 'draft' }, c.user.id);
    made++;
  }
  setFlash(c, { msg: `${made} draft${made === 1 ? '' : 's'} created. Open each to fix its flags, then send it for review.` });
  return redirect(`/admin/jobs?batch_id=${batch}`);
}

// ---------- companies ----------

async function saveCompany(c, id) {
  const { fields } = await readForm(c.request);
  const reviewer = hasRole(c.user, 'reviewer');
  const url = (v) => (/^https:\/\/\S+$/.test(String(v || '').trim()) ? String(v).trim() : null);
  const data = {
    name_en: String(fields.name_en || '').trim().slice(0, 120),
    name_ar: String(fields.name_ar || '').trim().slice(0, 120) || null,
    industry: BY_ID.industry[fields.industry] ? fields.industry : 'other',
    website: url(fields.website),
    careers_url: url(fields.careers_url),
    feed_type: ['none', 'greenhouse', 'lever', 'jsonld', 'page'].includes(fields.feed_type) ? fields.feed_type : 'none',
    feed_key: String(fields.feed_key || '').trim().slice(0, 1000) || null,
    watch: fields.watch ? 1 : 0,
    cr_number: String(fields.cr_number || '').trim().slice(0, 30) || null,
    about_en: String(fields.about_en || '').trim().slice(0, 400) || null,
    about_ar: String(fields.about_ar || '').trim().slice(0, 400) || null,
    notes: String(fields.notes || '').trim().slice(0, 2000) || null
  };
  if (reviewer) data.verified = fields.verified ? 1 : 0;
  if (!data.name_en) {
    return page(adm.companyEditPage({ user: c.user, company: { ...data, id }, error: 'Add the company name.', preview: c.preview, counts: c.counts }), { status: 400 });
  }
  if (id) await c.store.updateCompany(id, data, c.user.id);
  else id = await c.store.createCompany(data, c.user.id);
  setFlash(c, { msg: 'Company saved.' });
  return redirect(`/admin/companies/${id}`);
}

export { PAGE_SIZE, nowIso };
