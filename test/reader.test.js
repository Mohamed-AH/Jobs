import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readPost, cleanPost, findSalary } from '../src/extract/rules.js';
import { splitPosts, parseCsv } from '../src/extract/index.js';
import { checkJob, findPhrases, DEFAULT_RULES, dedupeKey } from '../src/policy.js';
import { robotsAllows, jobPostingsIn, openingToJob } from '../src/readers/index.js';
import { demoPost } from '../scripts/seed-data.mjs';

test('reads a Malayalam house-driver post like the group export', () => {
  const r = readPost('[7/13/26, 9:02:11 AM] Poster: ‎[Forwarded] ജിദ്ദയിൽ രണ്ടുമാസത്തേക്ക് ഹൗസ് ഡ്രൈവർ ലീവ് വേക്കൻസി ഉണ്ട് സാലറി 2500 താല്പര്യമുള്ളവർ 0512345678 എന്ന വാട്സാപ്പ് നമ്പറിൽ ബന്ധപെടുക');
  assert.equal(r.kind, 'job');
  assert.equal(r.language, 'ml');
  const j = r.jobs[0];
  assert.equal(j.title_en, 'House driver');
  assert.equal(j.category, 'driving');
  assert.equal(j.salary_min, 2500);
  assert.equal(j.poster_contact, '0512345678');
  assert.ok(!j.original_text.includes('Poster:'), 'WhatsApp header removed');
});

test('splits a post that lists several roles', () => {
  const r = readPost(demoPost);
  assert.equal(r.jobs.length, 2);
  assert.deepEqual(r.jobs.map((j) => j.title_en).sort(), ['Accountant', 'Receptionist']);
  for (const j of r.jobs) {
    assert.equal(j.district, 'al_rawdah');
    assert.equal(j.salary_min, 5000);
    assert.equal(j.salary_max, 6500);
    assert.equal(j.eligibility, 'all');
    assert.equal(j.allow_transport, 1);
  }
});

test('tells jobs apart from job seekers, visa offers and shop sales', () => {
  assert.equal(readPost('Looking for a job as accountant in Jeddah, 5 years experience').kind, 'job_seeker');
  assert.equal(readPost('Two house driver visas ready, contact').kind, 'visa_offer');
  assert.equal(readPost('Restaurant for sale in Jeddah Al Safa, good location').kind, 'business_offer');
  assert.equal(readPost('Join our group https://chat.whatsapp.com/abc for more jobs').kind, 'spam');
});

test('reads salary ranges and Arabic posts', () => {
  assert.deepEqual(findSalary('Salary: 3,000 - 3,800 SAR'), { salary_min: 3000, salary_max: 3800, pay_period: 'month' });
  assert.equal(findSalary('SAR 18 per hour').pay_period, 'hour');
  const ar = readPost('مطلوب محاسب لشركة في جدة حي الصفا، الراتب 6000 ريال، للسعوديين فقط');
  assert.equal(ar.language, 'ar');
  assert.equal(ar.jobs[0].title_en, 'Accountant');
  assert.equal(ar.jobs[0].district, 'al_safa');
  assert.equal(ar.jobs[0].eligibility, 'saudi_only');
  assert.equal(ar.jobs[0].salary_min, 6000);
});

test('content policy stops haram jobs but not benefits', () => {
  const base = { title_en: 'Teller', company_name: 'X', district: 'al_safa', eligibility: 'all', salary_min: 5000, duties_en: 'Work at the bank counter' };
  assert.ok(checkJob(base).some((f) => f.code === 'policy'));
  const ok = { ...base, title_en: 'Nurse', duties_en: 'Patient care\nMedical insurance provided' };
  assert.ok(!checkJob(ok).some((f) => f.code === 'policy'));
  assert.deepEqual(findPhrases('Shisha cafe staff', DEFAULT_RULES.policy), ['shisha']);
  assert.deepEqual(findPhrases('Barista needed', DEFAULT_RULES.policy), []);
  assert.ok(checkJob({ ...base, title_en: 'Sales', duties_en: 'Sell car lease-to-own plans' }).some((f) => f.code === 'policy'));
  assert.ok(checkJob({ ...base, title_en: 'موظف مبيعات', duties_en: 'بيع التأجير المنتهي بالتمليك' }).some((f) => f.code === 'policy'));
});

test('flags scams, wording, missing facts, gigs and phone numbers', () => {
  const j = { title_en: 'Driver', company_name: 'X', district: 'al_safa', eligibility: 'expat', salary_min: 2000, duties_en: 'Pay a registration fee first' };
  const codes = (job, ctx) => checkJob(job, ctx).map((f) => f.code);
  assert.ok(codes(j).includes('scam'));
  assert.ok(codes({ ...j, duties_en: 'Driving', reqs_en: 'Age below 35, Indian nationals preferred' }).includes('wording'));
  assert.ok(codes({ title_en: 'Driver' }).includes('no_salary'));
  assert.ok(codes({ ...j, duties_en: 'Call 0551234567' }).includes('phone_public'));
  assert.ok(codes({ ...j, duties_en: 'x', job_type: 'gig', gig_route: 'freelance_doc', eligibility: 'all' }).includes('gig_eligibility'));
  assert.ok(codes({ ...j, duties_en: 'x', source: 'whatsapp' }).includes('not_confirmed'));
  assert.ok(codes({ ...j, duties_en: 'x', original_text: 'Job in Riyadh' }).includes('not_jeddah'));
  assert.ok(!codes({ ...j, duties_en: 'x', original_text: 'Job in Jeddah, not Riyadh' }).includes('not_jeddah'));
  assert.ok(codes({ ...j, duties_en: 'x' }, { kind: 'visa_offer' }).includes('not_a_job'));
});

test('dedupe keys match the same post', () => {
  assert.equal(dedupeKey({ title_en: 'Cashier', company_name: 'Broast House', district: 'al_safa' }), dedupeKey({ title_en: 'cashier ', company_name: 'broast  house', district: 'al_safa' }));
});

test('splits a WhatsApp export into posts and drops media lines', () => {
  const exp = `[12/20/26, 9:00:00 AM] A: Required driver in Jeddah salary 2500
[12/20/26, 9:05:00 AM] A: ‎image omitted
[12/21/26, 10:00:00 AM] B: Urgently required cashier
for a restaurant in Al Safa, Jeddah
[12/21/26, 10:01:00 AM] B: This message was deleted`;
  const posts = splitPosts(exp);
  assert.equal(posts.length, 2);
  assert.match(posts[1], /Al Safa/);
});

test('reads CSV with quotes', () => {
  const rows = parseCsv('title_en,district,salary_min\n"Nurse, ICU",Al Salamah,6000\nCashier,al_safa,3000\n');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].title_en, 'Nurse, ICU');
});

test('robots.txt rules', () => {
  const robots = 'User-agent: *\nDisallow: /private\nAllow: /private/jobs\n\nUser-agent: GPTBot\nDisallow: /';
  assert.equal(robotsAllows(robots, '/careers'), true);
  assert.equal(robotsAllows(robots, '/private/x'), false);
  assert.equal(robotsAllows(robots, '/private/jobs/1'), true);
  assert.equal(robotsAllows('User-agent: *\nDisallow: /', '/careers'), false);
});

test('reads JobPosting markup', () => {
  const html = `<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"JobPosting","title":"HR Officer","identifier":{"value":"77"},"jobLocation":{"address":{"addressLocality":"Jeddah","addressCountry":"SA"}},"description":"&lt;ul&gt;&lt;li&gt;Hire staff&lt;/li&gt;&lt;/ul&gt;","baseSalary":{"currency":"SAR","value":{"minValue":8000,"maxValue":9000,"unitText":"MONTH"}}}]}</script>`;
  const found = jobPostingsIn(html);
  assert.equal(found.length, 1);
  const job = openingToJob({ external_id: '77', title: 'HR Officer', location: 'Jeddah', url: 'https://x.test/77', duties: 'Hire staff', salary: { min: 8000, max: 9000, interval: 'MONTH' } }, { id: 1, name_en: 'X' });
  assert.equal(job.category, 'hr');
  assert.equal(job.salary_min, 8000);
  assert.equal(job.salary_hidden, 0);
  assert.equal(job.apply_method, 'url');
});

test('cleanPost converts Arabic digits', () => {
  assert.equal(cleanPost('الراتب ٣٥٠٠'), 'الراتب 3500');
});
