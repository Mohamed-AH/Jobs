import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Client, makeEnv, signInAs } from './helpers.js';
import { scheduled, normalizePhone } from '../src/app.js';
import { Store } from '../src/db.js';
import { runCompanyCheck } from '../src/readers/index.js';
import { demoPost } from '../scripts/seed-data.mjs';

const PDF = new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a])], { type: 'application/pdf' });

test('public pages render in English by default and switch to Arabic', async () => {
  const env = makeEnv({ seed: true });
  const c = new Client(env);
  const home = await c.get('/');
  assert.equal(home.status, 200);
  assert.match(home.body, /<html lang="en" dir="ltr">/);
  assert.match(home.body, /Jeddah jobs, made clear/);
  assert.match(home.body, /HR specialist/);
  assert.doesNotMatch(home.body, /Store keeper/, 'expired jobs are not listed');
  assert.doesNotMatch(home.body, /lease-to-own/i, 'drafts are not listed');
  assert.doesNotMatch(home.body, /price|SAR 99|per post/i, 'no pricing on the site');

  const sw = await c.get('/?lang=ar');
  assert.equal(sw.status, 302);
  const ar = await c.get('/');
  assert.match(ar.body, /<html lang="ar" dir="rtl">/);
  assert.match(ar.body, /أخصائي موارد بشرية/);
});

test('search filters by district, eligibility and salary', async () => {
  const env = makeEnv({ seed: true });
  const c = new Client(env);
  const r = await c.get('/jobs?eligibility=saudi_only&min_salary=7000');
  assert.match(r.body, /HR specialist/);
  assert.match(r.body, /Legal counsel/);
  assert.doesNotMatch(r.body, /Cashier/);
  const d = await c.get('/jobs?district=al_salamah');
  assert.match(d.body, /Staff nurse/);
  assert.doesNotMatch(d.body, /Accountant/);
  const q = await c.get('/jobs?q=nurse');
  assert.match(q.body, /Staff nurse/);
  const bad = await c.get('/jobs?district=%3Cscript%3E');
  assert.equal(bad.status, 200);
  assert.doesNotMatch(bad.body, /<script>/);
});

test('job page shows salary, district and who can apply, plus JobPosting markup', async () => {
  const env = makeEnv({ seed: true });
  const c = new Client(env);
  const r = await c.get('/jobs/hr-specialist-s1');
  assert.equal(r.status, 200);
  assert.match(r.body, /SAR 7,000–9,000 a month/);
  assert.match(r.body, /Al Rawdah/);
  assert.match(r.body, /Saudi nationals only/);
  assert.match(r.body, /"@type":"JobPosting"/);
  assert.match(r.body, /never ask you to pay/);
  const hidden = await c.get('/jobs/pharmacist-s13');
  assert.match(hidden.body, /Salary not shared by the company/);
  assert.match(hidden.body, /Apply on the company&#39;s site/);
  const draft = await c.get('/jobs/house-driver-s15');
  assert.equal(draft.status, 404);
});

test('apply flow: validation, Saudi-only rule, CV upload, rate limit', async () => {
  const env = makeEnv({ seed: true });
  const c = new Client(env);
  const bad = await c.post('/jobs/hr-specialist-s1/apply', { name: 'A', phone: '123', nationality: 'expat_other' });
  assert.equal(bad.status, 400);
  assert.match(bad.body, /Saudi nationals only/);
  const ok = await c.post('/jobs/hr-specialist-s1/apply',
    { name: 'Test Person', phone: '0512345678', nationality: 'saudi', consent: '1' },
    { cv: { blob: PDF, name: 'cv.pdf' } });
  assert.equal(ok.status, 303);
  assert.equal(ok.location, '/jobs/hr-specialist-s1/applied');
  const store = new Store(env.DB);
  const apps = await store.listApplications({ job_id: 1 });
  const mine = apps.find((a) => a.name === 'Test Person');
  assert.equal(mine.phone, '+966512345678');
  assert.ok(mine.cv_key && env.CVS.map.has(mine.cv_key));
  const fake = await c.post('/jobs/hr-specialist-s1/apply',
    { name: 'Test Person', phone: '0512345678', nationality: 'saudi', consent: '1' },
    { cv: { blob: new Blob(['not a pdf']), name: 'cv.pdf' } });
  assert.equal(fake.status, 400);
  for (let i = 0; i < 5; i++) await c.post('/jobs/staff-nurse-s3/apply', { name: 'Rate Test', phone: '0599999999', nationality: 'saudi', consent: '1' });
  const limited = await c.post('/jobs/staff-nurse-s3/apply', { name: 'Rate Test', phone: '0599999999', nationality: 'saudi', consent: '1' });
  assert.equal(limited.status, 400);
  assert.equal(normalizePhone('+966 51 234 5678'), '+966512345678');
  assert.equal(normalizePhone('٠٥١٢٣٤٥٦٧٨'), '+966512345678');
});

test('three reports take a job down for review', async () => {
  const env = makeEnv({ seed: true });
  for (let i = 0; i < 3; i++) {
    const c = new Client(env);
    const r = await (async () => {
      const req = new Request('https://dawam.test/jobs/cashier-s9/report', {
        method: 'POST', headers: { origin: 'https://dawam.test', 'cf-connecting-ip': `10.0.0.${i}` },
        body: new URLSearchParams({ reason: 'fee' })
      });
      return (await import('../src/app.js')).handle(req, env);
    })();
    assert.equal(r.status, 200);
  }
  const job = await new Store(env.DB).getJobBySlug('cashier-s9');
  assert.equal(job.status, 'review');
  assert.match(job.flags, /reported/);
});

test('admin: first-admin setup, sign-in and lockout', async () => {
  const env = makeEnv();
  const c = new Client(env);
  assert.equal((await c.get('/admin')).location, '/admin/login');
  assert.match((await c.get('/admin/login')).body, /Create the first admin account/);
  const wrong = await c.post('/admin/setup', { token: 'nope', name: 'Huda', email: 'huda@example.com', password: 'long-password-1' });
  assert.equal(wrong.status, 400);
  const ok = await c.post('/admin/setup', { token: env.SETUP_TOKEN, name: 'Huda', email: 'huda@example.com', password: 'long-password-1' });
  assert.equal(ok.location, '/admin');
  assert.match((await c.get('/admin')).body, /Good to see you, Huda/);
  assert.equal((await new Client(env).get('/admin/setup')).location, '/admin/login', 'setup closes after the first account');

  const other = new Client(env);
  const bad = await other.post('/admin/login', { email: 'huda@example.com', password: 'wrong-password' });
  assert.equal(bad.status, 401);
  const good = await other.post('/admin/login', { email: 'huda@example.com', password: 'long-password-1' });
  assert.equal(good.location, '/admin');

  // A POST without this site's Origin is refused.
  const res = await (await import('../src/app.js')).handle(new Request('https://dawam.test/admin/login', { method: 'POST', body: new URLSearchParams({ email: 'x' }) }), env);
  assert.equal(res.status, 403);
});

test('quick add fills a draft, editor blocks publishing until fixed, then the job goes live', async () => {
  const env = makeEnv({ seed: true });
  const c = await signInAs(env, 'admin');
  const add = await c.post('/admin/add', { text: '[12/26/26, 8:15:00 PM] X: ‎[Forwarded] Urgently required Cashier for a shawarma shop in Jeddah, Al Safa. Salary 3200 SAR + food. Iqama transfer. Call 0533334444', source: 'whatsapp' });
  assert.equal(add.status, 303);
  const editorUrl = add.location;
  const ed = await c.get(editorUrl);
  assert.match(ed.body, /The built-in reader filled in this form/);
  assert.match(ed.body, /value="Cashier"/);
  assert.match(ed.body, /0533334444/, 'contact kept in the private field');
  assert.match(ed.body, /Message the poster/);
  const id = editorUrl.split('/').pop();

  const form = {
    title_en: 'Cashier', title_ar: 'كاشير', company_name: 'Shawarma shop', category: 'sales', job_type: 'full_time',
    district: 'al_safa', eligibility: 'expat', salary_min: '3200', pay_period: 'month', allow_food: '1',
    duties_en: 'Take orders\nClose the till', source: 'whatsapp', apply_method: 'site', original_text: 'x'
  };
  const blocked = await c.follow(`/admin/jobs/${id}`, { ...form, action: 'publish' });
  assert.match(blocked.body, /Not published yet/);
  const fixed = await c.follow(`/admin/jobs/${id}`, { ...form, poster_confirmed: '1', action: 'publish' });
  assert.match(fixed.body, /Published. It will stay live for 30 days/);
  const store = new Store(env.DB);
  const job = await store.getJob(id);
  assert.equal(job.status, 'published');
  const pub = await new Client(env).get(`/jobs/${job.slug}`);
  assert.equal(pub.status, 200);
  assert.doesNotMatch(pub.body, /0533334444/, 'poster contact never public');
});

test('quick add splits a post that lists several roles into drafts', async () => {
  const env = makeEnv({ seed: true });
  const c = await signInAs(env, 'editor');
  const add = await c.post('/admin/add', { text: demoPost, source: 'affiliate', source_ref: 'Sample partner' });
  assert.match(add.location, /^\/admin\/jobs\?batch_id=/);
  const list = await c.get(add.location);
  assert.match(list.body, /Receptionist/);
  assert.match(list.body, /Accountant/);
});

test('editors cannot publish; excluded industries cannot be overridden', async () => {
  const env = makeEnv({ seed: true });
  const editor = await signInAs(env, 'editor');
  const page = await editor.get('/admin/jobs/14');
  assert.doesNotMatch(page.body, /Publish for 30 days/);
  assert.equal((await editor.get('/admin/rules')).status, 403);

  const admin = await signInAs(env, 'admin');
  const r = await admin.follow('/admin/jobs/16', {
    title_en: 'Sales executive', company_id: '28', district: 'al_marwah', eligibility: 'saudi_only', salary_min: '6000',
    duties_en: 'Sell plans', override: '1', review_note: 'checked', action: 'publish', source: 'affiliate'
  });
  assert.match(r.body, /excluded industry/);
  assert.notEqual((await new Store(env.DB).getJob(16)).status, 'published');
});

test('bulk add reads an export, skips old and non-Jeddah posts, and creates drafts', async () => {
  const env = makeEnv({ seed: true });
  const c = await signInAs(env, 'editor');
  const today = new Date();
  const d = `${today.getUTCMonth() + 1}/${today.getUTCDate()}/${String(today.getUTCFullYear()).slice(2)}`;
  const exportText = [
    `[${d}, 9:00:00 AM] A: Required house driver in Jeddah Obhur, salary 2500, transfer iqama`,
    `[${d}, 9:01:00 AM] A: Required house driver in Jeddah Obhur, salary 2500, transfer iqama`,
    `[${d}, 9:02:00 AM] A: Looking for a job as cook, 5 years experience in Jeddah`,
    `[${d}, 9:03:00 AM] A: Required salesman in Riyadh, salary 4000`,
    `[1/2/24, 9:04:00 AM] A: Required cashier in Jeddah`
  ].join('\n');
  const prev = await c.post('/admin/bulk/preview', { text: exportText, source: 'whatsapp', days: '30', jeddah_only: '1' });
  assert.equal(prev.status, 200);
  assert.match(prev.body, /1 was an exact repeat/);
  assert.match(prev.body, /1 was older than 30 days/);
  assert.match(prev.body, /1 didn&#39;t mention Jeddah/);
  assert.match(prev.body, /Job seeker/);
  const items = [...prev.body.matchAll(/name="item_(\d+)" value="([^"]*)"/g)].map((m) => [m[1], m[2].replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')]);
  const form = { source: 'whatsapp', pick: ['0'] };
  for (const [i, v] of items) { form[`item_${i}`] = v; form[`title_${i}`] = i === '0' ? 'House driver' : ''; }
  const made = await c.post('/admin/bulk/create', form);
  assert.match(made.location, /batch_id=b-/);
  const list = await c.get(made.location);
  assert.match(list.body, /House driver/);
});

test('review queue publishes clean jobs in bulk and skips flagged ones', async () => {
  const env = makeEnv({ seed: true });
  const c = await signInAs(env, 'reviewer');
  const store = new Store(env.DB);
  const cleanId = await store.createJob({ title_en: 'Barista', company_name: 'Sample Cafe (sample)', district: 'al_shati', eligibility: 'all', salary_min: 4000, duties_en: 'Make coffee', status: 'review' });
  const r = await c.post('/admin/jobs/bulk', { action: 'publish', ids: [String(cleanId), '15'] });
  assert.equal(r.status, 303);
  assert.equal((await store.getJob(cleanId)).status, 'published');
  assert.equal((await store.getJob(15)).status, 'draft');
});

test('watch list: Greenhouse feed adds Jeddah jobs and takes down removed ones', async () => {
  const env = makeEnv({ seed: true });
  const store = new Store(env.DB);
  const company = (await store.listCompanies()).find((x) => x.feed_type === 'greenhouse');
  let jobsInFeed = [
    { id: 101, title: 'Pharmacy technician', location: { name: 'Jeddah, Saudi Arabia' }, absolute_url: 'https://example.com/j/101', content: '&lt;ul&gt;&lt;li&gt;Fill prescriptions&lt;/li&gt;&lt;/ul&gt;' },
    { id: 102, title: 'Area manager', location: { name: 'Riyadh' }, absolute_url: 'https://example.com/j/102', content: '' }
  ];
  const fetcher = async () => new Response(JSON.stringify({ jobs: jobsInFeed }), { headers: { 'content-type': 'application/json' } });
  const first = await runCompanyCheck(store, company, { fetcher });
  assert.equal(first.added, 1);
  assert.equal(first.skipped, 1);
  assert.equal(first.removed, 1, 'the seeded sample pharmacist is no longer in the feed');
  const added = await store.getByExternal(company.id, '101');
  assert.equal(added.status, 'review');
  assert.equal(added.apply_url, 'https://example.com/j/101');
  await store.setJobStatus(added.id, 'published');
  jobsInFeed = [];
  const second = await runCompanyCheck(store, company, { fetcher });
  assert.equal(second.removed, 1);
  assert.equal((await store.getJob(added.id)).status, 'expired');
});

test('scheduled run expires jobs after 30 days', async () => {
  const env = makeEnv({ seed: true });
  const store = new Store(env.DB);
  await store.run("UPDATE jobs SET expires_at = '2020-01-01T00:00:00.000Z' WHERE id = 1");
  const r = await scheduled(env, { fetcher: async () => new Response('', { status: 404 }) });
  assert.equal(r.expired, 1);
  assert.equal((await store.getJob(1)).status, 'expired');
});

test('every admin page renders for an admin', async () => {
  const env = makeEnv({ seed: true });
  const c = await signInAs(env, 'admin');
  for (const p of ['/admin', '/admin/add', '/admin/bulk', '/admin/review', '/admin/jobs', '/admin/jobs?status=live', '/admin/jobs/new', '/admin/jobs/1',
    '/admin/jobs/15', '/admin/companies', '/admin/companies/1', '/admin/companies/new', '/admin/applications', '/admin/reports', '/admin/rules',
    '/admin/team', '/admin/activity', '/admin/account']) {
    const r = await c.get(p);
    assert.equal(r.status, 200, `${p} → ${r.status}`);
  }
  for (const p of ['/', '/jobs', '/post', '/safety', '/privacy', '/companies/al-noor-trading-sample', '/sitemap.xml', '/robots.txt', '/nope']) {
    const r = await new Client(env).get(p);
    assert.ok([200, 404].includes(r.status), `${p} → ${r.status}`);
  }
});

test('employers can send a job; it waits in review', async () => {
  const env = makeEnv({ seed: true });
  const c = new Client(env);
  const r = await c.post('/post', { company: 'Test Co', title: 'Coordinator', district: 'al_hamra', eligibility: 'all', salary_min: '6000', details: 'Coordinate projects\n- Plan meetings', contact_name: 'Ali', contact: 'ali@example.com' });
  assert.equal(r.status, 200);
  assert.match(r.body, /we have your job/);
  const { jobs } = await new Store(env.DB).listAdmin({ status: 'review' });
  assert.ok(jobs.some((j) => j.title_en === 'Coordinator' && j.source === 'employer'));
});

test('the admin dashboard runs the daily clean-up when no cron has run', async () => {
  const env = makeEnv({ seed: true });
  const store = new Store(env.DB);
  await store.run("UPDATE jobs SET expires_at = '2020-01-01T00:00:00.000Z' WHERE id = 2");
  const c = await signInAs(env, 'admin');
  await c.get('/admin');
  assert.equal((await store.getJob(2)).status, 'expired');
  assert.ok(await store.getSetting('last_daily_run', null));
});
