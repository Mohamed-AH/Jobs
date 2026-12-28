// Public pages: home, search, job, apply, report, company, post a job,
// stay safe and privacy. English by default, Arabic one tap away.

import { html, raw } from '../http.js';
import { BY_ID, CATEGORIES, DISTRICTS, ELIGIBILITY, EXPERIENCE, HOME_CHIPS, JOB_TYPES, label } from '../taxonomy.js';
import {
  L, allowanceText, companyName, daysAgo, districtName, hasSalary, icon, jobCard, listIn, options, salaryText, sourceBadge, title
} from './ui.js';

const SITE = 'Dawam';

export function layout({ lang = 'en', title: pageTitle, description, body, path = '/', canonical, preview = false, jsonLd = null, noindex = false }) {
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  const other = lang === 'ar' ? 'en' : 'ar';
  const switchHref = `${path}${path.includes('?') ? '&' : '?'}lang=${other}`;
  return html`<html lang="${lang}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${pageTitle ? `${pageTitle} · ${SITE}` : `${SITE}: ${L(lang, 'Jeddah jobs, made clear', 'وظائف جدة بوضوح')}`}</title>
<meta name="description" content="${description || L(lang, 'Jobs across Jeddah, checked by our team and never older than 30 days.', 'وظائف في أنحاء جدة، يراجعها فريقنا ولا يزيد عمرها عن 30 يوماً.')}">
${noindex ? raw('<meta name="robots" content="noindex">') : ''}
${canonical ? html`<link rel="canonical" href="${canonical}">` : ''}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap">
<link rel="stylesheet" href="/styles.css">
${jsonLd ? html`<script type="application/ld+json">${raw(JSON.stringify(jsonLd).replace(/</g, '\\u003c'))}</script>` : ''}
</head>
<body class="site">
${preview ? html`<div class="preview-bar">${L(lang, 'Preview with made-up jobs. Nothing here is real.', 'معاينة بوظائف تجريبية. لا شيء هنا حقيقي.')}</div>` : ''}
<header class="top">
  <div class="wrap top-row">
    <a class="brand" href="/" aria-label="${SITE}">${logo()}<span class="brand-name">${L(lang, 'Dawam', 'دوام')}</span></a>
    <nav class="nav" aria-label="${L(lang, 'Main', 'الرئيسية')}">
      <a href="/jobs">${L(lang, 'Find jobs', 'ابحث عن وظيفة')}</a>
      <a href="/post">${L(lang, 'For employers', 'لأصحاب العمل')}</a>
      <a href="/safety">${L(lang, 'Stay safe', 'احمِ نفسك')}</a>
    </nav>
    <a class="lang" href="${switchHref}" hreflang="${other}" lang="${other}">${lang === 'ar' ? 'English' : 'العربية'}</a>
  </div>
</header>
<main id="main">${body}</main>
<footer class="foot">
  <div class="wrap foot-grid">
    <div>
      <a class="brand brand-foot" href="/">${logo()}<span class="brand-name">${L(lang, 'Dawam', 'دوام')}</span></a>
      <p>${L(lang, 'Jeddah jobs, checked by our team before they go live and taken down after 30 days.', 'وظائف جدة، يراجعها فريقنا قبل نشرها وتُحذف بعد 30 يوماً.')}</p>
    </div>
    <div>
      <h2>${L(lang, 'Job seekers', 'الباحثون عن عمل')}</h2>
      <a href="/jobs">${L(lang, 'All jobs', 'كل الوظائف')}</a>
      <a href="/jobs?eligibility=saudi_only">${L(lang, 'Jobs for Saudi nationals', 'وظائف للسعوديين')}</a>
      <a href="/jobs?eligibility=expat">${L(lang, 'Jobs open to expats', 'وظائف للمقيمين')}</a>
      <a href="/safety">${L(lang, 'Stay safe', 'احمِ نفسك')}</a>
    </div>
    <div>
      <h2>${L(lang, 'Employers', 'أصحاب العمل')}</h2>
      <a href="/post">${L(lang, 'Send us a job', 'أرسل لنا وظيفة')}</a>
      <a href="/privacy">${L(lang, 'Privacy', 'الخصوصية')}</a>
    </div>
  </div>
  <div class="wrap foot-note">${L(lang, 'Dawam and real employers never ask you to pay.', 'دوام وأصحاب العمل الحقيقيون لا يطلبون منك أي مبلغ.')}</div>
</footer>
<script src="/app.js" defer></script>
</body>
</html>`;
}

export function logo() {
  // An eight-point star drawn from two squares: a nod to Al Balad's lattice work.
  return raw('<svg class="logo" viewBox="0 0 40 40" aria-hidden="true"><rect x="9" y="9" width="22" height="22" rx="3"/><rect x="9" y="9" width="22" height="22" rx="3" transform="rotate(45 20 20)"/><circle cx="20" cy="20" r="4.2"/></svg>');
}

function neverPay(lang) {
  return html`<p class="never-pay">${icon.shield}<span>${L(lang, 'Dawam and real employers never ask you to pay.', 'دوام وأصحاب العمل الحقيقيون لا يطلبون منك أي مبلغ.')}</span></p>`;
}

function searchForm(lang, f = {}, { compact = false } = {}) {
  return html`<form class="search${compact ? ' search-compact' : ''}" action="/jobs" method="get" role="search">
    <label class="field grow"><span>${L(lang, 'What job?', 'ما الوظيفة؟')}</span>
      <input type="search" name="q" value="${f.q || ''}" placeholder="${L(lang, 'HR, nurse, accountant…', 'موارد بشرية، ممرض، محاسب…')}" autocomplete="off"></label>
    <label class="field"><span>${L(lang, 'District', 'الحي')}</span>
      <select name="district">${options(DISTRICTS, f.district, lang, { blank: L(lang, 'All of Jeddah', 'كل جدة') })}</select></label>
    <button class="btn btn-primary" type="submit">${icon.search}<span>${L(lang, 'Search', 'ابحث')}</span></button>
  </form>`;
}

export function homePage({ lang, jobs, total, preview, now }) {
  const chips = HOME_CHIPS.map((id) => BY_ID.category[id]);
  const body = html`
<section class="hero">
  <div class="wrap hero-inner">
    <p class="kicker"><span class="kicker-dot"></span>${L(lang, `${total} live jobs in Jeddah`, `${total} وظيفة متاحة في جدة`)}</p>
    <h1>${L(lang, 'Jeddah jobs, made clear', 'وظائف جدة، بكل وضوح')}</h1>
    <p class="lede">${L(lang, 'Jobs across Jeddah, checked by our team and never older than 30 days.', 'وظائف في أنحاء جدة، يراجعها فريقنا ولا يزيد عمرها عن 30 يوماً.')}</p>
    ${searchForm(lang)}
    <div class="chips" aria-label="${L(lang, 'Popular categories', 'تصنيفات شائعة')}">
      ${chips.map((c) => html`<a class="chip" href="/jobs?category=${c.id}">${lang === 'ar' ? c.ar : c.en}</a>`)}
      <a class="chip chip-soft" href="/jobs?job_type=gig">${L(lang, 'Gigs', 'أعمال مؤقتة')}</a>
    </div>
    ${neverPay(lang)}
  </div>
</section>

<section class="band">
  <div class="wrap">
    <div class="section-head">
      <h2>${L(lang, 'Latest jobs', 'أحدث الوظائف')}</h2>
      <a class="more" href="/jobs">${L(lang, 'See all jobs', 'كل الوظائف')}${icon.arrow}</a>
    </div>
    ${jobs.length
      ? html`<div class="grid-cards">${jobs.map((j) => jobCard(j, lang, { href: `/jobs/${j.slug}`, now }))}</div>`
      : html`<p class="empty">${L(lang, 'New jobs are on their way. Check back soon.', 'وظائف جديدة في الطريق. عُد قريباً.')}</p>`}
  </div>
</section>

<section class="band band-alt">
  <div class="wrap">
    <div class="section-head center">
      <h2>${L(lang, 'What you can count on', 'ما يمكنك الاعتماد عليه')}</h2>
      <p>${L(lang, 'Three things you can count on with every job.', 'ثلاثة أمور يمكنك الاعتماد عليها في كل وظيفة.')}</p>
    </div>
    <div class="promises">
      <div class="promise">${icon.pin}<h3>${L(lang, 'Jeddah only, by district', 'جدة فقط، حسب الحي')}</h3>
        <p>${L(lang, 'Every job is in Jeddah, so you can search close to home.', 'كل الوظائف في جدة، لتبحث بالقرب من بيتك.')}</p></div>
      <div class="promise">${icon.calendar}<h3>${L(lang, 'Nothing older than 30 days', 'لا شيء أقدم من 30 يوماً')}</h3>
        <p>${L(lang, 'Jobs come down after 30 days, and each one shows when it was posted.', 'تُحذف الوظائف بعد 30 يوماً، وتظهر مدة نشر كل وظيفة.')}</p></div>
      <div class="promise">${icon.shield}<h3>${L(lang, 'Checked before it goes live', 'مراجعة قبل النشر')}</h3>
        <p>${L(lang, 'Our team reads every job first and leaves out any that ask you to pay.', 'يقرأ فريقنا كل وظيفة أولاً ويستبعد أي إعلان يطلب منك الدفع.')}</p></div>
    </div>
  </div>
</section>

<section class="cta">
  <div class="wrap cta-inner">
    <div>
      <h2>${L(lang, 'Hiring in Jeddah?', 'توظّف في جدة؟')}</h2>
      <p>${L(lang, 'Send us your job. Our team checks it and puts it in front of people who live nearby.', 'أرسل لنا وظيفتك. يراجعها فريقنا ويعرضها لمن يسكنون بالقرب منك.')}</p>
    </div>
    <a class="btn btn-light" href="/post">${L(lang, 'Send a job', 'أرسل وظيفة')}${icon.arrow}</a>
  </div>
</section>`;
  return layout({ lang, body, path: '/', preview });
}

export function jobsPage({ lang, result, filters, preview, now, path }) {
  const f = filters;
  const active = ['q', 'district', 'category', 'job_type', 'eligibility', 'experience', 'min_salary'].filter((k) => f[k]);
  const nextQs = new URLSearchParams({ ...Object.fromEntries(active.map((k) => [k, f[k]])), page: String(result.page + 1) });
  const body = html`
<section class="page-head">
  <div class="wrap">
    <h1>${f.category ? label('category', f.category, lang) : L(lang, 'Jobs in Jeddah', 'وظائف في جدة')}</h1>
    ${searchForm(lang, f, { compact: true })}
  </div>
</section>
<section class="band">
  <div class="wrap results">
    <form class="filters" action="/jobs" method="get" aria-label="${L(lang, 'Filters', 'التصفية')}">
      ${f.q ? html`<input type="hidden" name="q" value="${f.q}">` : ''}
      ${f.district ? html`<input type="hidden" name="district" value="${f.district}">` : ''}
      <label class="field"><span>${L(lang, 'Category', 'التصنيف')}</span>
        <select name="category">${options(CATEGORIES, f.category, lang, { blank: L(lang, 'Any', 'الكل') })}</select></label>
      <label class="field"><span>${L(lang, 'Job type', 'نوع الوظيفة')}</span>
        <select name="job_type">${options(JOB_TYPES, f.job_type, lang, { blank: L(lang, 'Any', 'الكل') })}</select></label>
      <label class="field"><span>${L(lang, 'Who can apply', 'من يحق له التقديم')}</span>
        <select name="eligibility">${options(ELIGIBILITY, f.eligibility, lang, { blank: L(lang, 'Anyone', 'الجميع') })}</select></label>
      <label class="field"><span>${L(lang, 'Experience', 'الخبرة')}</span>
        <select name="experience">${options(EXPERIENCE, f.experience, lang, { blank: L(lang, 'Any', 'الكل') })}</select></label>
      <label class="field"><span>${L(lang, 'Lowest monthly salary (SAR)', 'أقل راتب شهري (ريال)')}</span>
        <input type="number" name="min_salary" min="0" step="500" inputmode="numeric" value="${f.min_salary || ''}" placeholder="4000"></label>
      <div class="filter-actions">
        <button class="btn btn-primary" type="submit">${L(lang, 'Apply filters', 'طبّق')}</button>
        ${active.length ? html`<a class="btn btn-ghost" href="/jobs">${L(lang, 'Clear', 'مسح')}</a>` : ''}
      </div>
    </form>
    <div class="result-list">
      <p class="count">${result.jobs.length
        ? L(lang, `Showing ${result.jobs.length}${result.more ? '+' : ''} jobs, newest first`, `عرض ${result.jobs.length}${result.more ? '+' : ''} وظيفة، الأحدث أولاً`)
        : ''}</p>
      ${result.jobs.length
        ? html`<div class="stack-cards">${result.jobs.map((j) => jobCard(j, lang, { href: `/jobs/${j.slug}`, now }))}</div>`
        : html`<div class="empty-box"><h2>${L(lang, 'No jobs match yet', 'لا توجد وظائف مطابقة بعد')}</h2>
            <p>${L(lang, 'Try another district or fewer filters.', 'جرّب حياً آخر أو قلّل التصفية.')}</p>
            <a class="btn btn-ghost" href="/jobs">${L(lang, 'See all jobs', 'كل الوظائف')}</a></div>`}
      ${result.more ? html`<a class="btn btn-ghost show-more" href="/jobs?${nextQs.toString()}">${L(lang, 'Show more', 'عرض المزيد')}</a>` : ''}
    </div>
  </div>
</section>`;
  return layout({ lang, body, title: L(lang, 'Jobs in Jeddah', 'وظائف في جدة'), path, preview });
}

export function jobJsonLd(job, origin) {
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: job.title_en,
    description: [...listIn(job, 'duties', 'en'), ...listIn(job, 'reqs', 'en')].join('. ') || job.title_en,
    datePosted: job.published_at,
    validThrough: job.expires_at,
    employmentType: { full_time: 'FULL_TIME', part_time: 'PART_TIME', shifts: 'FULL_TIME', remote: 'FULL_TIME', gig: 'CONTRACTOR' }[job.job_type] || 'FULL_TIME',
    hiringOrganization: { '@type': 'Organization', name: job.c_name_en || job.company_name || 'Private employer' },
    jobLocation: {
      '@type': 'Place',
      address: { '@type': 'PostalAddress', addressLocality: 'Jeddah', addressRegion: districtName(job.district, 'en'), addressCountry: 'SA' }
    },
    url: `${origin}/jobs/${job.slug}`
  };
  if (job.job_type === 'remote') ld.jobLocationType = 'TELECOMMUTE';
  if (!Number(job.salary_hidden) && job.salary_min) {
    ld.baseSalary = {
      '@type': 'MonetaryAmount', currency: 'SAR',
      value: { '@type': 'QuantitativeValue', minValue: job.salary_min, maxValue: job.salary_max || job.salary_min, unitText: { month: 'MONTH', hour: 'HOUR', task: 'DAY' }[job.pay_period] || 'MONTH' }
    };
  }
  return ld;
}

export function jobPage({ lang, job, similar, preview, now, origin, path, notice }) {
  const elig = BY_ID.eligibility[job.eligibility];
  const duties = listIn(job, 'duties', lang);
  const reqs = listIn(job, 'reqs', lang);
  const hours = (lang === 'ar' ? job.hours_ar || job.hours_en : job.hours_en || job.hours_ar) || '';
  const live = job.status === 'published' && new Date(job.expires_at).getTime() > now;
  const gig = job.job_type === 'gig' ? BY_ID.gigRoute[job.gig_route] : null;
  const applyHref = job.apply_method === 'url' && job.apply_url ? job.apply_url : `/jobs/${job.slug}/apply`;
  const body = html`
<section class="job-head">
  <div class="wrap">
    <a class="back" href="/jobs">${icon.back}${L(lang, 'All jobs', 'كل الوظائف')}</a>
    ${!live ? html`<p class="banner banner-warn">${L(lang, 'This job is no longer taking applications.', 'هذه الوظيفة لم تعد تستقبل طلبات.')}</p>` : ''}
    ${notice ? html`<p class="banner banner-ok">${notice}</p>` : ''}
    <h1>${title(job, lang)}</h1>
    <p class="job-co">
      ${job.c_slug ? html`<a href="/companies/${job.c_slug}">${companyName(job, lang)}</a>` : companyName(job, lang)}
      ${Number(job.c_verified) ? html`<span class="verified">${icon.verified}${L(lang, 'Verified employer', 'صاحب عمل موثّق')}</span>` : ''}
    </p>
    <p class="job-meta">${icon.pin}${districtName(job.district, lang)}${job.district !== 'remote' ? L(lang, ', Jeddah', '، جدة') : ''}<span class="dot">·</span>${daysAgo(job.published_at, lang, now)}</p>
  </div>
</section>
<section class="band job-body">
  <div class="wrap job-grid">
    <article class="job-main">
      <div class="salary-box">
        <span class="label">${L(lang, 'Salary', 'الراتب')}</span>
        <strong class="${hasSalary(job) ? '' : 'hidden-salary'}">${salaryText(job, lang)}</strong>
        ${hasSalary(job) ? '' : html`<span class="sub">${L(lang, 'You can ask the employer about pay when they contact you.', 'يمكنك السؤال عن الراتب عندما يتواصل معك صاحب العمل.')}</span>`}
        ${allowanceText(job, lang) ? html`<span class="sub">${allowanceText(job, lang)}</span>` : ''}
        ${job.eligibility === 'saudi_only' && job.pay_period === 'month' && Number(job.salary_min) >= 4000
          ? html`<span class="sub">${L(lang, 'Counts fully toward Nitaqat at SAR 4,000 or more.', 'يُحتسب كاملاً في نطاقات عند 4,000 ريال أو أكثر.')}</span>` : ''}
      </div>
      <dl class="facts">
        <div><dt>${L(lang, 'Who can apply', 'من يحق له التقديم')}</dt><dd>${elig ? (lang === 'ar' ? elig.ar : elig.en) : L(lang, 'Not stated: check the details below', 'غير مذكور: راجع التفاصيل أدناه')}</dd></div>
        <div><dt>${L(lang, 'Job type', 'نوع الوظيفة')}</dt><dd>${label('jobType', job.job_type, lang)}</dd></div>
        <div><dt>${L(lang, 'Hours', 'ساعات العمل')}</dt><dd>${hours || L(lang, 'Ask the employer', 'اسأل صاحب العمل')}</dd></div>
        <div><dt>${L(lang, 'Experience', 'الخبرة')}</dt><dd>${label('experience', job.experience, lang) || L(lang, 'Not stated', 'غير محددة')}</dd></div>
        ${gig ? html`<div class="wide"><dt>${L(lang, 'How this gig works', 'طريقة العمل المؤقت')}</dt><dd>${lang === 'ar' ? gig.ar : gig.en}${job.gig_duration ? ` · ${job.gig_duration}` : ''}</dd></div>` : ''}
        ${Number(job.licensed_ksa) ? html`<div class="wide"><dt>${L(lang, 'Licence', 'الترخيص')}</dt><dd>${L(lang, 'Must be licensed to practise in Saudi Arabia', 'يشترط الترخيص المهني في السعودية')}</dd></div>` : ''}
      </dl>
      ${duties.length ? html`<h2>${L(lang, "What you'll do", 'المهام')}</h2><ul class="ticks">${duties.map((d) => html`<li>${icon.check}<span>${d}</span></li>`)}</ul>` : ''}
      ${reqs.length ? html`<h2>${L(lang, 'What you need', 'المتطلبات')}</h2><ul class="ticks">${reqs.map((d) => html`<li>${icon.check}<span>${d}</span></li>`)}</ul>` : ''}
      <p class="source-note">${sourceBadge(job, lang)}</p>
      <a class="report-link" href="/jobs/${job.slug}/report">${icon.flag}${L(lang, 'Report this job', 'أبلغ عن هذه الوظيفة')}</a>
    </article>
    <aside class="apply-box">
      ${live ? html`
        <a class="btn btn-primary btn-block" href="${applyHref}"${job.apply_method === 'url' ? raw(' rel="noopener nofollow" target="_blank"') : ''}>
          ${job.apply_method === 'url' ? L(lang, "Apply on the company's site", 'قدّم عبر موقع الشركة') : L(lang, 'Apply in 1 minute', 'قدّم في دقيقة')}</a>
        <p class="small">${job.apply_method === 'url'
          ? L(lang, "You'll apply on the company's own careers page.", 'ستقدّم عبر صفحة الوظائف الرسمية للشركة.')
          : L(lang, 'Name and mobile number. A CV is optional.', 'الاسم ورقم الجوال. السيرة الذاتية اختيارية.')}</p>` : ''}
      ${neverPay(lang)}
    </aside>
  </div>
</section>
${similar.length ? html`<section class="band band-alt"><div class="wrap">
  <div class="section-head"><h2>${L(lang, 'Similar jobs', 'وظائف مشابهة')}</h2></div>
  <div class="grid-cards">${similar.map((j) => jobCard(j, lang, { href: `/jobs/${j.slug}`, now }))}</div>
</div></section>` : ''}
${live && job.apply_method !== 'url' ? html`<div class="sticky-apply"><a class="btn btn-primary btn-block" href="${applyHref}">${L(lang, 'Apply in 1 minute', 'قدّم في دقيقة')}</a></div>` : ''}`;
  return layout({
    lang, body, path, preview,
    title: `${title(job, lang)}, ${companyName(job, lang)}`,
    description: [hasSalary(job) ? salaryText(job, lang) : '', districtName(job.district, lang), elig ? (lang === 'ar' ? elig.ar : elig.en) : ''].filter(Boolean).join(' · '),
    canonical: origin ? `${origin}/jobs/${job.slug}` : null,
    jsonLd: live && origin ? jobJsonLd(job, origin) : null,
    noindex: !live
  });
}

export function applyPage({ lang, job, values = {}, errors = {}, preview, turnstileKey, path }) {
  const err = (k) => (errors[k] ? html`<span class="error">${errors[k]}</span>` : '');
  const body = html`
<section class="band narrow">
  <div class="wrap wrap-narrow">
    <a class="back" href="/jobs/${job.slug}">${icon.back}${title(job, lang)}</a>
    <h1>${L(lang, 'Apply for this job', 'قدّم على هذه الوظيفة')}</h1>
    <p class="muted">${[title(job, lang), companyName(job, lang), hasSalary(job) ? salaryText(job, lang) : ''].filter(Boolean).join(' · ')}</p>
    ${errors._ ? html`<p class="banner banner-warn">${errors._}</p>` : ''}
    <form class="card form" method="post" action="/jobs/${job.slug}/apply" enctype="multipart/form-data">
      <label class="field"><span>${L(lang, 'Full name', 'الاسم الكامل')}</span>
        <input name="name" required maxlength="80" autocomplete="name" value="${values.name || ''}">${err('name')}</label>
      <label class="field"><span>${L(lang, 'Mobile number', 'رقم الجوال')}</span>
        <input name="phone" required inputmode="tel" autocomplete="tel" placeholder="05x xxx xxxx" value="${values.phone || ''}">${err('phone')}</label>
      <label class="field"><span>${L(lang, 'Email (optional)', 'البريد الإلكتروني (اختياري)')}</span>
        <input name="email" type="email" autocomplete="email" value="${values.email || ''}"></label>
      <fieldset class="field"><legend>${L(lang, 'You are', 'أنت')}</legend>
        <label class="radio"><input type="radio" name="nationality" value="saudi"${values.nationality === 'saudi' ? raw(' checked') : ''} required> ${L(lang, 'A Saudi national', 'مواطن سعودي')}</label>
        <label class="radio"><input type="radio" name="nationality" value="expat_transfer"${values.nationality === 'expat_transfer' ? raw(' checked') : ''}> ${L(lang, 'An expat with a transferable iqama', 'مقيم وإقامتي قابلة للنقل')}</label>
        <label class="radio"><input type="radio" name="nationality" value="expat_other"${values.nationality === 'expat_other' ? raw(' checked') : ''}> ${L(lang, 'An expat, other situation', 'مقيم، وضع آخر')}</label>
        ${err('nationality')}
      </fieldset>
      ${job.question ? html`<label class="field"><span>${job.question}</span><textarea name="answer" rows="3" maxlength="600">${values.answer || ''}</textarea></label>` : ''}
      <label class="field"><span>${L(lang, 'CV (optional, PDF or Word, up to 5 MB)', 'السيرة الذاتية (اختياري، PDF أو Word حتى 5 ميجابايت)')}</span>
        <input type="file" name="cv" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document">${err('cv')}</label>
      <label class="field"><span>${L(lang, 'A short note (optional)', 'ملاحظة قصيرة (اختياري)')}</span>
        <textarea name="note" rows="3" maxlength="600">${values.note || ''}</textarea></label>
      <label class="check"><input type="checkbox" name="consent" value="1" required${values.consent ? raw(' checked') : ''}>
        <span>${L(lang, 'Dawam can share my application with this employer only.', 'أوافق على أن يشارك دوام طلبي مع صاحب هذا العمل فقط.')}</span></label>
      ${err('consent')}
      <input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      ${turnstileKey ? html`<div class="cf-turnstile" data-sitekey="${turnstileKey}"></div><script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>` : ''}
      <button class="btn btn-primary btn-block" type="submit">${L(lang, 'Send my application', 'أرسل طلبي')}</button>
      ${neverPay(lang)}
    </form>
  </div>
</section>`;
  return layout({ lang, body, path, preview, title: L(lang, 'Apply', 'التقديم'), noindex: true });
}

export function appliedPage({ lang, job, preview, path }) {
  const body = html`
<section class="band narrow"><div class="wrap wrap-narrow center">
  <div class="done-mark">${icon.check}</div>
  <h1>${L(lang, 'Your application is in', 'وصل طلبك')}</h1>
  <p>${L(lang, `We've passed it to ${companyName(job, 'en')}. If they shortlist you, they'll contact you on the number you gave.`, `أرسلناه إلى ${companyName(job, 'ar')}. إذا تم اختيارك سيتواصلون معك على الرقم الذي أدخلته.`)}</p>
  ${neverPay(lang)}
  <a class="btn btn-ghost" href="/jobs">${L(lang, 'Back to jobs', 'العودة إلى الوظائف')}</a>
</div></section>`;
  return layout({ lang, body, path, preview, title: L(lang, 'Application sent', 'تم الإرسال'), noindex: true });
}

const REPORT_REASONS = [
  ['fee', 'They asked me to pay', 'طلبوا مني دفع مبلغ'],
  ['fake', 'The job or company seems fake', 'الوظيفة أو الشركة تبدو وهمية'],
  ['filled', 'The job is already filled', 'تم شغل الوظيفة'],
  ['wrong', 'The details are wrong', 'التفاصيل غير صحيحة'],
  ['policy', "It shouldn't be listed on Dawam", 'لا ينبغي نشرها على دوام'],
  ['other', 'Something else', 'سبب آخر']
];

export function reportPage({ lang, job, done, preview, path }) {
  const body = done
    ? html`<section class="band narrow"><div class="wrap wrap-narrow center"><div class="done-mark">${icon.check}</div>
        <h1>${L(lang, 'Thank you for telling us', 'شكراً لإبلاغنا')}</h1>
        <p>${L(lang, 'Our team will look at this job.', 'سيراجع فريقنا هذه الوظيفة.')}</p>
        <a class="btn btn-ghost" href="/jobs">${L(lang, 'Back to jobs', 'العودة إلى الوظائف')}</a></div></section>`
    : html`<section class="band narrow"><div class="wrap wrap-narrow">
        <a class="back" href="/jobs/${job.slug}">${icon.back}${title(job, lang)}</a>
        <h1>${L(lang, 'Report this job', 'الإبلاغ عن الوظيفة')}</h1>
        <form class="card form" method="post" action="/jobs/${job.slug}/report">
          <fieldset class="field"><legend>${L(lang, "What's wrong?", 'ما المشكلة؟')}</legend>
            ${REPORT_REASONS.map(([id, en, ar], i) => html`<label class="radio"><input type="radio" name="reason" value="${id}"${i === 0 ? raw(' required') : ''}> ${L(lang, en, ar)}</label>`)}
          </fieldset>
          <label class="field"><span>${L(lang, 'Anything else we should know? (optional)', 'هل هناك ما يجب أن نعرفه؟ (اختياري)')}</span>
            <textarea name="note" rows="3" maxlength="600"></textarea></label>
          <input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
          <button class="btn btn-primary" type="submit">${L(lang, 'Send report', 'أرسل البلاغ')}</button>
        </form></div></section>`;
  return layout({ lang, body, path, preview, title: L(lang, 'Report a job', 'الإبلاغ'), noindex: true });
}

export const REPORT_REASON_IDS = REPORT_REASONS.map((r) => r[0]);

export function companyPage({ lang, company, jobs, preview, now, path }) {
  const name = lang === 'ar' && company.name_ar ? company.name_ar : company.name_en;
  const about = lang === 'ar' ? company.about_ar || company.about_en : company.about_en || company.about_ar;
  const body = html`
<section class="page-head"><div class="wrap">
  <h1>${name}${Number(company.verified) ? html` <span class="verified big">${icon.verified}<span class="sr">${L(lang, 'Verified', 'موثّق')}</span></span>` : ''}</h1>
  ${about ? html`<p class="lede">${about}</p>` : ''}
  <p class="muted">${label('industry', company.industry, lang)}</p>
</div></section>
<section class="band"><div class="wrap">
  <div class="section-head"><h2>${L(lang, 'Open jobs', 'الوظائف المتاحة')}</h2></div>
  ${jobs.length ? html`<div class="grid-cards">${jobs.map((j) => jobCard(j, lang, { href: `/jobs/${j.slug}`, now }))}</div>`
    : html`<p class="empty">${L(lang, 'No open jobs right now.', 'لا توجد وظائف متاحة حالياً.')}</p>`}
</div></section>`;
  return layout({ lang, body, path, preview, title: name });
}

export function postJobPage({ lang, values = {}, errors = {}, done, preview, turnstileKey, path }) {
  const err = (k) => (errors[k] ? html`<span class="error">${errors[k]}</span>` : '');
  const body = done
    ? html`<section class="band narrow"><div class="wrap wrap-narrow center"><div class="done-mark">${icon.check}</div>
        <h1>${L(lang, 'Thank you, we have your job', 'شكراً، وصلتنا وظيفتك')}</h1>
        <p>${L(lang, 'Our team checks every job before it goes live. We may contact you to confirm the details.', 'يراجع فريقنا كل وظيفة قبل نشرها، وقد نتواصل معك لتأكيد التفاصيل.')}</p>
        <a class="btn btn-ghost" href="/">${L(lang, 'Back to Dawam', 'العودة إلى دوام')}</a></div></section>`
    : html`
<section class="page-head"><div class="wrap">
  <h1>${L(lang, 'Send us a job in Jeddah', 'أرسل لنا وظيفة في جدة')}</h1>
  <p class="lede">${L(lang, 'Tell us the basics. Our team checks the job and your company, then publishes it for 30 days.', 'أخبرنا بالأساسيات. يراجع فريقنا الوظيفة وشركتك ثم ينشرها لمدة 30 يوماً.')}</p>
</div></section>
<section class="band"><div class="wrap wrap-narrow">
  ${errors._ ? html`<p class="banner banner-warn">${errors._}</p>` : ''}
  <form class="card form" method="post" action="/post">
    <div class="two">
      <label class="field"><span>${L(lang, 'Company name', 'اسم الشركة')}</span><input name="company" required maxlength="100" value="${values.company || ''}">${err('company')}</label>
      <label class="field"><span>${L(lang, 'Commercial registration (CR) number', 'رقم السجل التجاري')}</span><input name="cr" inputmode="numeric" maxlength="20" value="${values.cr || ''}"></label>
    </div>
    <label class="field"><span>${L(lang, 'Job title', 'المسمى الوظيفي')}</span><input name="title" required maxlength="100" value="${values.title || ''}">${err('title')}</label>
    <div class="two">
      <label class="field"><span>${L(lang, 'District', 'الحي')}</span><select name="district" required>${options(DISTRICTS, values.district, lang, { blank: L(lang, 'Choose', 'اختر') })}</select>${err('district')}</label>
      <label class="field"><span>${L(lang, 'Who can apply', 'من يحق له التقديم')}</span><select name="eligibility">${options(ELIGIBILITY, values.eligibility, lang, { blank: L(lang, 'Not sure yet', 'غير محدد بعد') })}</select>${err('eligibility')}</label>
    </div>
    <div class="two">
      <label class="field"><span>${L(lang, 'Salary from (SAR a month, optional)', 'الراتب من (ريال شهرياً، اختياري)')}</span><input name="salary_min" type="number" min="0" inputmode="numeric" value="${values.salary_min || ''}">${err('salary')}</label>
      <label class="field"><span>${L(lang, 'Salary to (SAR a month, optional)', 'الراتب إلى (ريال شهرياً، اختياري)')}</span><input name="salary_max" type="number" min="0" inputmode="numeric" value="${values.salary_max || ''}"></label>
    </div>
    <label class="field"><span>${L(lang, 'The job in a few lines: duties, requirements, hours', 'الوظيفة في أسطر: المهام والمتطلبات وساعات العمل')}</span>
      <textarea name="details" rows="6" required maxlength="3000">${values.details || ''}</textarea>${err('details')}</label>
    <div class="two">
      <label class="field"><span>${L(lang, 'Your name', 'اسمك')}</span><input name="contact_name" required maxlength="80" value="${values.contact_name || ''}"></label>
      <label class="field"><span>${L(lang, 'Your mobile or work email', 'جوالك أو بريدك المهني')}</span><input name="contact" required maxlength="120" value="${values.contact || ''}">${err('contact')}</label>
    </div>
    <p class="small muted">${L(lang, 'We use your contact details only to check this job with you. They are not shown on the site.', 'نستخدم بيانات التواصل للتحقق من الوظيفة فقط، ولا تظهر على الموقع.')}</p>
    <input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
    ${turnstileKey ? html`<div class="cf-turnstile" data-sitekey="${turnstileKey}"></div><script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>` : ''}
    <button class="btn btn-primary" type="submit">${L(lang, 'Send the job', 'أرسل الوظيفة')}</button>
  </form>
</div></section>`;
  return layout({ lang, body, path, preview, title: L(lang, 'For employers', 'لأصحاب العمل') });
}

export function safetyPage({ lang, preview, path }) {
  const tips = [
    ['Never pay to get a job.', 'لا تدفع أي مبلغ للحصول على وظيفة.', 'No real employer asks for a fee for a file, training, a visa or a uniform.', 'صاحب العمل الحقيقي لا يطلب رسوماً لملف أو تدريب أو تأشيرة أو زي.'],
    ['Never share codes.', 'لا تشارك رموز التحقق.', 'Nobody needs the codes sent to your phone, your Absher or your bank details to interview you.', 'لا أحد يحتاج رموز جوالك أو أبشر أو بيانات بنكك لإجراء مقابلة.'],
    ['Check the company.', 'تحقق من الشركة.', 'Look for the verified mark, the company website and an office address you can visit.', 'ابحث عن علامة التوثيق وموقع الشركة وعنوان مكتب يمكنك زيارته.'],
    ['Be careful with personal numbers.', 'احذر من الأرقام الشخصية.', 'A big brand hiring from a personal WhatsApp number is a warning sign.', 'شركة كبيرة توظّف من رقم واتساب شخصي علامة تحذير.'],
    ['Too good to be true usually is.', 'العرض المبالغ فيه غالباً غير حقيقي.', 'Very high pay for no experience is a common trick.', 'الراتب المرتفع جداً بدون خبرة حيلة شائعة.'],
    ['Tell us.', 'أخبرنا.', 'Use "Report this job" on any listing that worries you. We check every report.', 'استخدم "أبلغ عن هذه الوظيفة" في أي إعلان يقلقك. نراجع كل بلاغ.']
  ];
  const body = html`
<section class="page-head"><div class="wrap"><h1>${L(lang, 'Stay safe while you look for work', 'احمِ نفسك أثناء البحث عن عمل')}</h1>
  <p class="lede">${L(lang, 'Scams target job seekers. These six habits keep you safe.', 'المحتالون يستهدفون الباحثين عن عمل. هذه العادات الست تحميك.')}</p></div></section>
<section class="band"><div class="wrap"><div class="promises tips">
  ${tips.map(([h, ha, p, pa]) => html`<div class="promise">${icon.shield}<h3>${L(lang, h, ha)}</h3><p>${L(lang, p, pa)}</p></div>`)}
</div></div></section>`;
  return layout({ lang, body, path, preview, title: L(lang, 'Stay safe', 'احمِ نفسك') });
}

export function privacyPage({ lang, preview, path }) {
  const body = html`
<section class="page-head"><div class="wrap"><h1>${L(lang, 'Privacy', 'الخصوصية')}</h1></div></section>
<section class="band"><div class="wrap wrap-narrow prose">
  <h2>${L(lang, 'What we collect', 'ما نجمعه')}</h2>
  <p>${L(lang, 'When you apply: your name, mobile number, optional email, whether you are a Saudi national or an expat, an optional CV and note. When you send a job: the job details and how to reach you.', 'عند التقديم: اسمك ورقم جوالك وبريدك (اختياري) وهل أنت مواطن أم مقيم وسيرتك الذاتية وملاحظتك (اختياريتان). عند إرسال وظيفة: تفاصيلها وطريقة التواصل معك.')}</p>
  <h2>${L(lang, 'Who sees it', 'من يطّلع عليها')}</h2>
  <p>${L(lang, 'Only the Dawam team and the employer you applied to. We never sell your data or show your number on the site.', 'فريق دوام وصاحب العمل الذي قدّمت إليه فقط. لا نبيع بياناتك ولا نعرض رقمك على الموقع.')}</p>
  <h2>${L(lang, 'How long we keep it', 'مدة الاحتفاظ')}</h2>
  <p>${L(lang, 'Applications and CVs are deleted after 6 months.', 'نحذف الطلبات والسير الذاتية بعد 6 أشهر.')}</p>
  <h2>${L(lang, 'Your choices', 'خياراتك')}</h2>
  <p>${L(lang, 'To see or delete what we hold about you, contact the Dawam team.', 'لرؤية بياناتك أو حذفها، تواصل مع فريق دوام.')}</p>
</div></section>`;
  return layout({ lang, body, path, preview, title: L(lang, 'Privacy', 'الخصوصية') });
}

export function notFoundPage({ lang, preview, path }) {
  const body = html`<section class="band narrow"><div class="wrap wrap-narrow center">
    <h1>${L(lang, "We couldn't find that page", 'لم نجد هذه الصفحة')}</h1>
    <p>${L(lang, 'The job may have expired or been taken down.', 'ربما انتهت الوظيفة أو أُزيلت.')}</p>
    <a class="btn btn-primary" href="/jobs">${L(lang, 'See current jobs', 'الوظائف الحالية')}</a></div></section>`;
  return layout({ lang, body, path, preview, title: L(lang, 'Not found', 'غير موجودة'), noindex: true });
}
