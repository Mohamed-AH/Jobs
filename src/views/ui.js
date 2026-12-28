// Display helpers shared by the public pages and the admin.

import { html, raw } from '../http.js';
import { BY_ID, label } from '../taxonomy.js';

/** Pick the English or Arabic wording. */
export const L = (lang, en, ar) => (lang === 'ar' ? ar : en);

export const fmt = (n) => Number(n).toLocaleString('en-US');

export const hasSalary = (job) => !Number(job.salary_hidden) && !!(job.salary_min || job.salary_max);

export function salaryText(job, lang = 'en') {
  if (!hasSalary(job)) {
    return job.source === 'company_site'
      ? L(lang, 'Salary not shared by the company', 'الراتب غير معلن من الشركة')
      : L(lang, 'Salary not stated', 'الراتب غير مذكور');
  }
  const min = job.salary_min ? fmt(job.salary_min) : null;
  const max = job.salary_max ? fmt(job.salary_max) : null;
  const amount = min && max && min !== max ? `${min}–${max}` : min || max;
  const per = label('payPeriod', job.pay_period || 'month', lang);
  return lang === 'ar' ? `${amount} ريال ${per}` : `SAR ${amount} ${per}`;
}

export function allowanceText(job, lang = 'en') {
  const items = [];
  if (Number(job.allow_housing)) items.push(L(lang, 'housing', 'سكن'));
  if (Number(job.allow_transport)) items.push(L(lang, 'transport', 'مواصلات'));
  if (Number(job.allow_food)) items.push(L(lang, 'food', 'طعام'));
  if (!items.length) return '';
  return lang === 'ar' ? `مع بدل ${items.join(' و')}` : `Plus ${joinList(items)} allowance`;
}

function joinList(items) {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

export function daysAgo(iso, lang = 'en', now = Date.now()) {
  if (!iso) return '';
  const days = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 86400000));
  if (lang === 'ar') {
    if (days === 0) return 'نُشر اليوم';
    if (days === 1) return 'منذ يوم';
    if (days === 2) return 'منذ يومين';
    if (days <= 10) return `منذ ${days} أيام`;
    return `منذ ${days} يوماً`;
  }
  if (days === 0) return 'Posted today';
  if (days === 1) return '1 day ago';
  return `${days} days ago`;
}

export function daysLeft(iso, now = Date.now()) {
  if (!iso) return null;
  return Math.ceil((new Date(iso).getTime() - now) / 86400000);
}

export function companyName(job, lang = 'en') {
  if (lang === 'ar' && job.c_name_ar) return job.c_name_ar;
  return job.c_name_en || job.company_name || L(lang, 'Private employer', 'صاحب عمل');
}

export function title(job, lang = 'en') {
  if (lang === 'ar') return job.title_ar || job.title_en;
  return job.title_en || job.title_ar;
}

/** Duties or requirements in the chosen language, falling back to the other. */
export function listIn(job, field, lang = 'en') {
  const primary = job[`${field}_${lang}`];
  const other = job[`${field}_${lang === 'ar' ? 'en' : 'ar'}`];
  const text = primary && primary.trim() ? primary : other || '';
  return text.split('\n').map((s) => s.trim()).filter(Boolean);
}

export function districtName(id, lang = 'en') {
  return label('district', id, lang) || '';
}

export function sourceBadge(job, lang = 'en') {
  if (job.source === 'company_site') return L(lang, "From the company's website", 'من موقع الشركة');
  if (job.source === 'affiliate') return L(lang, 'Shared by a Dawam partner, checked by our team', 'من شريك لدوام، وراجعه فريقنا');
  return L(lang, 'Checked by the Dawam team', 'راجعه فريق دوام');
}

export const icon = {
  pin: raw('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>'),
  people: raw('<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c.6-3.4 3-5.5 6-5.5s5.4 2.1 6 5.5"/><path d="M16 5.5a3 3 0 0 1 0 5.6M18.5 14.8c1.4.8 2.3 2.4 2.5 4.2"/></svg>'),
  clock: raw('<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>'),
  check: raw('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'),
  shield: raw('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5.5c0 4.6-3 8-7 9.5-4-1.5-7-4.9-7-9.5V6z"/><path d="M9 12l2.2 2.2L15.5 10"/></svg>'),
  coin: raw('<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/></svg>'),
  calendar: raw('<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5.5" width="16" height="14" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/></svg>'),
  search: raw('<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/></svg>'),
  arrow: raw('<svg viewBox="0 0 24 24" aria-hidden="true" class="flip"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'),
  back: raw('<svg viewBox="0 0 24 24" aria-hidden="true" class="flip"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>'),
  flag: raw('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>'),
  verified: raw('<svg viewBox="0 0 24 24" aria-hidden="true" class="ver"><path d="M12 2.5l2.4 1.8 3 .1.9 2.9 2.4 1.8-.9 2.9.9 2.9-2.4 1.8-.9 2.9-3 .1L12 21.5l-2.4-1.8-3-.1-.9-2.9-2.4-1.8.9-2.9-.9-2.9 2.4-1.8.9-2.9 3-.1z"/><path d="M8.5 12l2.4 2.4 4.6-4.8" class="tick"/></svg>')
};

/** The job card used in lists, and as the live preview in the editor. */
export function jobCard(job, lang = 'en', { href, now = Date.now() } = {}) {
  const elig = BY_ID.eligibility[job.eligibility];
  const type = label('jobType', job.job_type, lang);
  const district = districtName(job.district, lang);
  const inner = html`
    <div class="card-top">
      <h3 class="card-title">${title(job, lang) || L(lang, 'Job title', 'المسمى الوظيفي')}</h3>
      <span class="card-age">${job.published_at ? daysAgo(job.published_at, lang, now) : L(lang, 'Not published', 'غير منشور')}</span>
    </div>
    <div class="card-co">
      ${companyName(job, lang)}${Number(job.c_verified) ? html` <span class="verified" title="${L(lang, 'Verified employer', 'صاحب عمل موثّق')}">${icon.verified}<span class="sr">${L(lang, 'Verified', 'موثّق')}</span></span>` : ''}
      ${district ? html`<span class="dot">·</span><span class="card-place">${icon.pin}${district}</span>` : ''}
    </div>
    ${hasSalary(job) ? html`<div class="card-salary">${salaryText(job, lang)}</div>` : ''}
    <div class="tags">
      ${type ? html`<span class="tag">${type}</span>` : ''}
      ${elig ? html`<span class="tag tag-elig tag-${job.eligibility}">${lang === 'ar' ? elig.short_ar : elig.short_en}</span>` : ''}
      ${Number(job.uses_ai_tools) && job.category !== 'ai_data' ? html`<span class="tag tag-ai">${L(lang, 'Uses AI tools', 'يستخدم أدوات الذكاء الاصطناعي')}</span>` : ''}
    </div>`;
  return href
    ? html`<a class="card job-card" href="${href}">${inner}</a>`
    : html`<div class="card job-card">${inner}</div>`;
}

export function options(list, selected, lang = 'en', { blank } = {}) {
  return html`${blank !== undefined ? html`<option value="">${blank}</option>` : ''}${list.map(
    (x) => html`<option value="${x.id}"${String(selected ?? '') === x.id ? raw(' selected') : ''}>${lang === 'ar' ? x.ar : x.en}</option>`
  )}`;
}
