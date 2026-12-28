// Content rules and checks. Every job gets a list of flags when it is saved.
// A "stop" flag blocks publishing until it is fixed, or until a reviewer
// overrides it with a note. A "warn" flag is shown to the reviewer only.

import { BY_ID } from './taxonomy.js';

// The defaults. The team can edit the keyword lists on the Rules page;
// the edited lists are kept in the settings table under "rules".
export const DEFAULT_RULES = {
  // Jobs Dawam doesn't list (the team's content policy, Dec 28 2026).
  policy: [
    'bank', 'banking', 'banker', 'mortgage', 'loan officer', 'loans', 'credit card', 'interest rate', 'consumer finance',
    'pay later', 'buy now pay later', 'insurance', 'insurer', 'underwriter', 'actuary',
    'lease to own', 'lease-to-own', 'rent to own', 'rent-to-own', 'car leasing sales',
    'tobacco', 'cigarette', 'vape', 'shisha', 'hookah', 'sheesha', 'mu\'assel',
    'music', 'musician', 'singer', 'dj', 'nightclub', 'concert', 'entertainment', 'cinema', 'casino', 'alcohol', 'liquor',
    'بنك', 'مصرف', 'مصرفي', 'قرض', 'قروض', 'بطاقة ائتمان', 'بطاقات ائتمان', 'تمويل شخصي', 'تأمين', 'شركة تأمين',
    'منتهي بالتمليك', 'تبغ', 'دخان', 'سجائر', 'شيشة', 'معسل',
    'موسيقى', 'مغني', 'مطرب', 'ترفيه', 'سينما'
  ],
  // Phrases that contain a policy word but are fine, such as a benefit.
  allowed: [
    'medical insurance', 'health insurance', 'insurance provided', 'insurance coverage', 'gosi', 'social insurance',
    'insurance approval', 'insurance approvals', 'insurance card', 'insurance claims processing at the clinic',
    'تأمين طبي', 'تأمين صحي', 'التأمين الطبي', 'التأمين الصحي', 'تأمينات اجتماعية', 'التأمينات الاجتماعية',
    'bank transfer', 'salary through bank',
    'food bank', 'blood bank'
  ],
  // Signs of a scam: fees, deposits, codes, investment offers, short links.
  scam: [
    'registration fee', 'processing fee', 'training fee', 'visa fee', 'pay a fee', 'pay fee', 'fees apply', 'deposit',
    'advance payment', 'send money', 'money transfer', 'transfer the amount', 'verification code', 'otp', 'investment',
    'investor', 'partnership', 'partner wanted', 'earn daily', 'per day income', 'crypto', 'forex', 'bitcoin',
    'bit.ly', 'tinyurl', 'cutt.ly', 'shorturl', 'chat.whatsapp.com',
    'رسوم', 'إيداع', 'ايداع', 'تحويل مبلغ', 'كود التحقق', 'رمز التحقق', 'استثمار', 'مستثمر', 'شراكة', 'ربح يومي'
  ],
  // Wording to rephrase before publishing: age limits, nationality or gender preference.
  hold: [
    'age limit', 'age below', 'below 30', 'below 35', 'below 40', 'under 30', 'under 35', 'under 40', 'age:', 'years old',
    'indian', 'pakistani', 'bangladeshi', 'filipino', 'nepali', 'egyptian', 'sudanese', 'kerala', 'malayali',
    'nationals preferred', 'nationality', 'female only', 'male only', 'females only', 'males only', 'ladies only',
    'female candidates', 'male candidates', 'female preferred', 'male preferred', 'bachelor only',
    'العمر', 'عمر لا يزيد', 'الجنسية', 'رجال فقط', 'نساء فقط', 'للنساء فقط', 'للرجال فقط'
  ],
  // Places that mean the job is not in Jeddah.
  elsewhere: [
    'riyadh', 'dammam', 'khobar', 'jubail', 'yanbu', 'tabuk', 'abha', 'qassim', 'hail', 'jazan', 'najran', 'taif',
    'makkah', 'mecca', 'madinah', 'medina', 'dubai', 'abu dhabi', 'sharjah', 'doha', 'qatar', 'kuwait', 'bahrain',
    'oman', 'muscat', 'kerala', 'india', 'pakistan',
    'الرياض', 'الدمام', 'الخبر', 'الجبيل', 'ينبع', 'تبوك', 'أبها', 'القصيم', 'حائل', 'جازان', 'نجران', 'الطائف',
    'مكة', 'المدينة المنورة', 'دبي'
  ]
};

// Admin support job titles on the 100% Saudization list (phased in during 2026).
const SAUDI_ADMIN_TITLES = [
  'secretary', 'office manager', 'receptionist', 'admin assistant', 'administrative assistant', 'executive assistant',
  'data entry', 'office clerk', 'سكرتير', 'مدير مكتب', 'موظف استقبال', 'مساعد إداري', 'مدخل بيانات'
];

const LATIN = /[a-z]/;

/** Does the text contain the phrase? Latin words match on word edges. */
export function hasPhrase(text, phrase) {
  if (!text || !phrase) return false;
  const t = text.toLowerCase();
  const p = phrase.toLowerCase();
  if (!LATIN.test(p)) return t.includes(p);
  let from = 0;
  while (true) {
    const i = t.indexOf(p, from);
    if (i < 0) return false;
    const before = i === 0 ? '' : t[i - 1];
    const after = t[i + p.length] || '';
    if (!/[a-z0-9]/.test(before) && !/[a-z0-9]/.test(after)) return true;
    from = i + 1;
  }
}

/** Phrases from the list found in text, ignoring any inside an allowed phrase. */
export function findPhrases(text, list, allowed = []) {
  if (!text) return [];
  let scrubbed = text.toLowerCase();
  for (const a of allowed) scrubbed = scrubbed.split(a.toLowerCase()).join(' ');
  return [...new Set(list.filter((p) => hasPhrase(scrubbed, p)))];
}

const PHONE_RE = /(?:\+?966|00966|\b0)?\s?5\d(?:[\s-]?\d){7}\b|\+\d{1,3}[\s-]?\d{2,4}[\s-]?\d{3,4}[\s-]?\d{3,4}|\b\d{10,12}\b/;
export function containsPhone(text) { return PHONE_RE.test(text || ''); }

function lines(v) { return String(v || '').split('\n').map((s) => s.trim()).filter(Boolean); }

/**
 * Work out the flags for a job.
 * @param job      the job's fields (as stored)
 * @param ctx      { company, rules, duplicates, kind }
 */
export function checkJob(job, ctx = {}) {
  const rules = { ...DEFAULT_RULES, ...(ctx.rules || {}) };
  const flags = [];
  const add = (level, code, msg) => flags.push({ level, code, msg });
  const company = ctx.company || null;

  // What kind of post this is, from the reader.
  if (ctx.kind && ctx.kind !== 'job') {
    const kinds = {
      job_seeker: 'This looks like someone looking for work, not a job.',
      visa_offer: 'This looks like a visa offer, not a job.',
      business_offer: 'This looks like a business or investment offer, not a job.',
      news: 'This looks like news or a notice, not a job.',
      spam: 'This looks like spam.'
    };
    add('stop', 'not_a_job', kinds[ctx.kind] || 'This may not be a job.');
  }

  // Required facts.
  if (!job.title_en && !job.title_ar) add('stop', 'no_title', 'Add a job title.');
  if (!job.title_en) add('warn', 'no_title_en', 'Add an English title: English is the default language.');
  if (!job.company_id && !job.company_name) add('stop', 'no_company', 'Add the employer, or "Private employer".');
  if (!job.district) add('stop', 'no_district', 'Add the district.');
  if (!job.eligibility) add('stop', 'no_eligibility', 'Choose who can apply.');
  const noSalary = !job.salary_min && !job.salary_max;
  if (noSalary && !Number(job.salary_hidden)) add('stop', 'no_salary', 'Add the salary, or tick "Salary not shared" for company-site jobs.');
  if (Number(job.salary_hidden) && !['company_site', 'affiliate'].includes(job.source)) {
    add('stop', 'salary_hidden_source', 'Only jobs from company websites or affiliates can hide the salary.');
  }
  if (job.salary_min && job.salary_max && Number(job.salary_min) > Number(job.salary_max)) {
    add('stop', 'salary_order', 'The lowest salary is higher than the highest.');
  }
  if (job.pay_period === 'month' && job.salary_min && Number(job.salary_min) < 400) {
    add('warn', 'salary_low', 'The monthly salary looks very low. Is it per hour or per day?');
  }
  if (lines(job.duties_en).length === 0 && lines(job.duties_ar).length === 0) add('warn', 'no_duties', 'Add a few duties.');
  if (job.apply_method === 'url') {
    if (!/^https:\/\//i.test(job.apply_url || '')) add('stop', 'apply_url', 'The apply link must start with https://.');
  }
  if (job.source === 'whatsapp' && !Number(job.poster_confirmed)) {
    add('stop', 'not_confirmed', 'Message the poster and tick "Poster agreed to publish" first.');
  }

  // Gigs and who can take them.
  if (job.job_type === 'gig') {
    const route = BY_ID.gigRoute[job.gig_route];
    if (!route) add('stop', 'gig_route', 'Choose the legal route for this gig.');
    else if (route.saudiOnly && job.eligibility && job.eligibility !== 'saudi_only') {
      add('stop', 'gig_eligibility', 'This gig route is for Saudi citizens only. Set who can apply to Saudi nationals only.');
    }
  }

  // Saudization hint for admin support titles.
  const title = `${job.title_en || ''} ${job.title_ar || ''}`;
  if (SAUDI_ADMIN_TITLES.some((t) => hasPhrase(title, t)) && job.eligibility && job.eligibility !== 'saudi_only') {
    add('warn', 'saudization', 'Admin support roles like this are 100% Saudi from 2026. Check who can apply.');
  }

  // Content policy: excluded industries and keywords.
  if (company && BY_ID.industry[company.industry]?.excluded) {
    add('stop', 'excluded_company', `${company.name_en} is in an excluded industry. Dawam doesn't list its jobs.`);
  }
  const publicText = [job.title_en, job.title_ar, job.company_name, company?.name_en, job.duties_en, job.duties_ar].filter(Boolean).join('\n');
  const policyHits = findPhrases(publicText, rules.policy, rules.allowed);
  if (policyHits.length) add('stop', 'policy', `May be outside the content policy: ${policyHits.join(', ')}.`);
  const fullText = [publicText, job.reqs_en, job.reqs_ar, job.original_text].filter(Boolean).join('\n');
  const policyInPost = findPhrases(job.original_text, rules.policy, rules.allowed).filter((p) => !policyHits.includes(p));
  if (policyInPost.length) add('warn', 'policy_post', `The original post mentions: ${policyInPost.join(', ')}.`);

  const scamHits = findPhrases(fullText, rules.scam);
  if (scamHits.length) add('stop', 'scam', `Possible scam signs: ${scamHits.join(', ')}.`);
  if (Number(job.salary_min) >= 12000 && job.experience === 'none' && job.pay_period === 'month') {
    add('warn', 'too_good', 'High pay for no experience is a common scam sign.');
  }

  const holdHits = findPhrases([job.title_en, job.title_ar, job.duties_en, job.duties_ar, job.reqs_en, job.reqs_ar].join('\n'), rules.hold);
  if (holdHits.length) add('stop', 'wording', `Rephrase before publishing (age, nationality or gender): ${holdHits.join(', ')}.`);

  if (!job.district || job.district !== 'remote') {
    const elsewhere = findPhrases(fullText, rules.elsewhere);
    const mentionsJeddah = /jeddah|jidda|جدة|جده|ജിദ്ദ|thuwal|kaust/i.test(fullText);
    if (elsewhere.length && !mentionsJeddah) add('stop', 'not_jeddah', `May be outside Jeddah: ${elsewhere.join(', ')}.`);
  }

  // Private details must not leak into public text.
  const shown = [job.title_en, job.title_ar, job.duties_en, job.duties_ar, job.reqs_en, job.reqs_ar, job.hours_en, job.hours_ar, job.question].join('\n');
  if (containsPhone(shown)) add('stop', 'phone_public', 'Remove the phone number from the public text. Keep it in "Poster contact".');
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(shown)) add('warn', 'email_public', 'An email address is in the public text.');

  for (const d of ctx.duplicates || []) {
    add('warn', 'duplicate', `Looks like job #${d.id} (${d.title_en || 'untitled'}, ${d.status}).`);
  }
  return flags;
}

export const stopFlags = (flags) => (flags || []).filter((f) => f.level === 'stop');

export function parseFlags(value) {
  if (Array.isArray(value)) return value;
  try { return JSON.parse(value || '[]'); } catch { return []; }
}

/** A short key for spotting the same post twice. */
export function dedupeKey({ title_en, company_name, company_id, district, poster_contact }) {
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, '');
  const who = company_id ? `c${company_id}` : norm(company_name) || norm(poster_contact).slice(-9);
  const t = norm(title_en);
  if (!t || !who) return null;
  return `${t}|${who}|${norm(district)}`;
}
