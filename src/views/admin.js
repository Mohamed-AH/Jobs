// The team's admin: dashboard, quick add, bulk add, editor, review queue,
// jobs, companies and the watch list, applications, reports, content rules,
// team and activity. English only for now.

import { html, raw } from '../http.js';
import {
  BY_ID, CATEGORIES, DISTRICTS, ELIGIBILITY, EXPERIENCE, GIG_ROUTES, INDUSTRIES, JOB_TYPES, PAY_PERIODS, SOURCES, label
} from '../taxonomy.js';
import { logo } from './public.js';
import { daysAgo, daysLeft, fmt, jobCard, options, salaryText } from './ui.js';
import { hasRole } from '../auth.js';
import { parseFlags } from '../policy.js';

const STATUS_LABEL = {
  draft: 'Draft', review: 'In review', published: 'Live', rejected: 'Rejected', expired: 'Expired', archived: 'Archived'
};

export function statusPill(job, now = Date.now()) {
  let s = job.status;
  if (s === 'published' && job.expires_at && new Date(job.expires_at).getTime() <= now) s = 'expired';
  return html`<span class="pill pill-${s}">${STATUS_LABEL[s] || s}</span>`;
}

function flagList(flags) {
  if (!flags.length) return html`<p class="ok-line">No problems found.</p>`;
  return html`<ul class="flags">${flags.map((f) => html`<li class="flag flag-${f.level}"><strong>${f.level === 'stop' ? 'Fix' : 'Check'}</strong> ${f.msg}</li>`)}</ul>`;
}

const NAV = [
  ['/admin', 'Dashboard', 'editor'],
  ['/admin/add', 'Quick add', 'editor'],
  ['/admin/bulk', 'Bulk add', 'editor'],
  ['/admin/review', 'Review queue', 'editor'],
  ['/admin/jobs', 'All jobs', 'editor'],
  ['/admin/companies', 'Companies and watch list', 'editor'],
  ['/admin/applications', 'Applications', 'reviewer'],
  ['/admin/reports', 'Reports', 'reviewer'],
  ['/admin/rules', 'Content rules', 'admin'],
  ['/admin/team', 'Team', 'admin'],
  ['/admin/activity', 'Activity', 'editor']
];

export function adminLayout({ user, title, body, active = '', flash = '', preview = false, counts = null }) {
  const badge = (href) => {
    if (!counts) return '';
    const n = { '/admin/review': counts.review, '/admin/applications': counts.new_applications, '/admin/reports': counts.open_reports }[href];
    return n ? html`<span class="nav-count">${n}</span>` : '';
  };
  return html`<html lang="en" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${title} · Dawam admin</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap">
<link rel="stylesheet" href="/styles.css">
</head>
<body class="admin">
${preview ? html`<div class="preview-bar">Preview: made-up jobs, and nothing is saved after you close the page.</div>` : ''}
<div class="admin-shell">
  <aside class="side">
    <a class="brand" href="/admin">${logo()}<span class="brand-name">Dawam</span><span class="brand-tag">team</span></a>
    ${user ? html`<nav class="side-nav">${NAV.filter(([, , role]) => hasRole(user, role)).map(([href, text]) =>
      html`<a href="${href}" class="${active === href ? 'on' : ''}">${text}${badge(href)}</a>`)}</nav>
    <div class="side-foot">
      <span>${user.name}</span><span class="muted small">${user.role}</span>
      <a href="/admin/account">Your account</a>
      <a href="/" target="_blank" rel="noopener">View site</a>
      <form method="post" action="/admin/logout"><button class="linklike" type="submit">Sign out</button></form>
    </div>` : ''}
  </aside>
  <main class="admin-main">
    ${flash ? html`<p class="banner banner-ok">${flash}</p>` : ''}
    ${body}
  </main>
</div>
<script src="/app.js" defer></script>
</body>
</html>`;
}

// ---------- sign in ----------
export function loginPage({ error, email = '', preview, setupNeeded }) {
  const body = html`<div class="login card">
    <h1>Sign in to the Dawam team area</h1>
    ${error ? html`<p class="banner banner-warn">${error}</p>` : ''}
    ${setupNeeded ? html`<p class="banner">No team accounts yet. <a href="/admin/setup">Create the first admin account</a>.</p>` : ''}
    <form method="post" action="/admin/login" class="form">
      <label class="field"><span>Email</span><input name="email" type="email" autocomplete="username" required value="${email}"></label>
      <label class="field"><span>Password</span><input name="password" type="password" autocomplete="current-password" required></label>
      <button class="btn btn-primary btn-block" type="submit">Sign in</button>
    </form>
    ${preview ? html`<div class="preview-login">
      <p class="small">In this preview you can sign in with one tap as each role:</p>
      <form method="post" action="/admin/preview-login" class="row-gap">
        <button class="btn btn-ghost" name="role" value="editor">Editor</button>
        <button class="btn btn-ghost" name="role" value="reviewer">Reviewer</button>
        <button class="btn btn-primary" name="role" value="admin">Admin</button>
      </form></div>` : ''}
  </div>`;
  return adminLayout({ user: null, title: 'Sign in', body, preview });
}

export function setupPage({ error, preview }) {
  const body = html`<div class="login card">
    <h1>Create the first admin account</h1>
    <p class="muted small">Enter the setup token you saved as the SETUP_TOKEN secret in Cloudflare. This page closes once an account exists.</p>
    ${error ? html`<p class="banner banner-warn">${error}</p>` : ''}
    <form method="post" action="/admin/setup" class="form">
      <label class="field"><span>Setup token</span><input name="token" type="password" required autocomplete="off"></label>
      <label class="field"><span>Your name</span><input name="name" required></label>
      <label class="field"><span>Email</span><input name="email" type="email" required autocomplete="username"></label>
      <label class="field"><span>Password (10 characters or more)</span><input name="password" type="password" minlength="10" required autocomplete="new-password"></label>
      <button class="btn btn-primary btn-block" type="submit">Create account</button>
    </form>
  </div>`;
  return adminLayout({ user: null, title: 'Set up', body, preview });
}

// ---------- dashboard ----------
export function dashboardPage({ user, counts, recent, aiOn, flash, preview }) {
  const tiles = [
    ['In review', counts.review || 0, '/admin/review', 'Waiting for a reviewer'],
    ['Drafts', counts.draft || 0, '/admin/jobs?status=draft', 'Started, not sent for review'],
    ['Live', counts.live || 0, '/admin/jobs?status=live', 'On the site now'],
    ['Expiring in 3 days', counts.expiring || 0, '/admin/jobs?status=expiring', 'Renew or let them go'],
    ['New applications', counts.new_applications || 0, '/admin/applications?status=new', 'Not yet sent to employers'],
    ['Open reports', counts.open_reports || 0, '/admin/reports', 'From job seekers']
  ];
  const body = html`
  <div class="admin-head"><h1>Good to see you, ${user.name.split(' ')[0]}</h1>
    <div class="row-gap"><a class="btn btn-primary" href="/admin/add">Quick add a job</a><a class="btn btn-ghost" href="/admin/bulk">Bulk add</a></div></div>
  <div class="tiles">${tiles.map(([t, n, href, sub]) => html`<a class="tile" href="${href}"><span class="tile-n">${n}</span><span class="tile-t">${t}</span><span class="tile-s">${sub}</span></a>`)}</div>
  <div class="two-col">
    <section class="card">
      <h2>How a job gets onto Dawam</h2>
      <ol class="steps">
        <li><strong>Add it.</strong> Paste a WhatsApp post or an affiliate's suggestion in Quick add, or many at once in Bulk add. ${aiOn ? 'The AI reader fills in the fields.' : 'The built-in reader fills in what it can. Add an Anthropic API key to use the AI reader.'}</li>
        <li><strong>Fix the flags.</strong> The editor shows what's missing or against the content rules. For WhatsApp posts, message the poster to confirm and to ask for the salary and district.</li>
        <li><strong>Review.</strong> A reviewer publishes it. It stays live for 30 days, then expires by itself.</li>
      </ol>
    </section>
    <section class="card">
      <h2>Recent activity</h2>
      ${activityList(recent.slice(0, 12))}
      <a class="more" href="/admin/activity">All activity</a>
    </section>
  </div>`;
  return adminLayout({ user, title: 'Dashboard', body, active: '/admin', flash, preview, counts });
}

function activityList(events) {
  if (!events.length) return html`<p class="muted">Nothing yet.</p>`;
  return html`<ul class="activity">${events.map((e) => html`<li>
    <span class="muted small">${new Date(e.created_at).toISOString().slice(0, 16).replace('T', ' ')}</span>
    <span>${e.user_name || 'System'} · ${e.action}${e.job_id ? html` · <a href="/admin/jobs/${e.job_id}">${e.job_title || `job #${e.job_id}`}</a>` : ''}${e.company_id ? html` · <a href="/admin/companies/${e.company_id}">${e.company_label || 'company'}</a>` : ''}</span>
    ${e.note ? html`<span class="muted small note">${e.note}</span>` : ''}</li>`)}</ul>`;
}

// ---------- quick add ----------
export function quickAddPage({ user, aiOn, companies, values = {}, error, preview, counts }) {
  const body = html`
  <div class="admin-head"><h1>Quick add</h1><a class="btn btn-ghost" href="/admin/jobs/new">Start from a blank form</a></div>
  <form class="card form" method="post" action="/admin/add" enctype="multipart/form-data" data-shortcut-submit>
    ${error ? html`<p class="banner banner-warn">${error}</p>` : ''}
    <label class="field"><span>Paste the post</span>
      <textarea name="text" rows="12" class="mono" placeholder="Paste a WhatsApp post, an affiliate's message or the text of a company's job page. Phone numbers are moved to a private field." autofocus>${values.text || ''}</textarea></label>
    ${aiOn ? html`<label class="field"><span>Or a flyer photo (JPG or PNG, up to 4 MB)</span><input type="file" name="image" accept="image/jpeg,image/png,image/webp"></label>` : ''}
    <div class="three">
      <label class="field"><span>Where it came from</span><select name="source">${options(SOURCES, values.source || 'whatsapp')}</select></label>
      <label class="field"><span>Employer (if known)</span>
        <select name="company_id"><option value="">Read it from the post</option>${companies.map((c) => html`<option value="${c.id}"${String(values.company_id) === String(c.id) ? raw(' selected') : ''}>${c.name_en}</option>`)}</select></label>
      <label class="field"><span>Affiliate or link (optional)</span><input name="source_ref" value="${values.source_ref || ''}" placeholder="Affiliate name or the post's link"></label>
    </div>
    <div class="row-gap">
      <button class="btn btn-primary" type="submit">Fill in the fields</button>
      <span class="muted small">${aiOn ? 'Uses the AI reader. ' : 'Uses the built-in reader. '}Ctrl+Enter also works. Nothing goes live until a reviewer publishes it.</span>
    </div>
  </form>`;
  return adminLayout({ user, title: 'Quick add', body, active: '/admin/add', preview, counts });
}

// ---------- bulk add ----------
export function bulkPage({ user, aiOn, error, preview, counts }) {
  const body = html`
  <div class="admin-head"><h1>Bulk add</h1></div>
  <form class="card form" method="post" action="/admin/bulk/preview" enctype="multipart/form-data" data-shortcut-submit>
    ${error ? html`<p class="banner banner-warn">${error}</p>` : ''}
    <p class="muted">Paste many posts at once, or upload a WhatsApp "Export chat" .txt file or a .csv. You'll see every post before anything is saved, and each one becomes a draft for review.</p>
    <label class="field"><span>Paste posts (separate them with a blank line or a line of ---)</span>
      <textarea name="text" rows="12" class="mono"></textarea></label>
    <div class="three">
      <label class="field"><span>Or upload a file (.txt or .csv, up to 2 MB)</span><input type="file" name="file" accept=".txt,.csv,text/plain,text/csv"></label>
      <label class="field"><span>Where they came from</span><select name="source">${options(SOURCES, 'whatsapp')}</select></label>
      <label class="field"><span>Only posts from the last</span><select name="days">
        <option value="7">7 days</option><option value="30" selected>30 days</option><option value="90">90 days</option><option value="0">Any date</option></select></label>
    </div>
    <label class="check"><input type="checkbox" name="jeddah_only" value="1" checked><span>Skip posts that don't mention Jeddah or a Jeddah district</span></label>
    ${aiOn ? html`<label class="check"><input type="checkbox" name="use_ai" value="1"><span>Use the AI reader (up to 25 posts per batch; slower, better with Malayalam and Arabic)</span></label>` : ''}
    <button class="btn btn-primary" type="submit">Read the posts</button>
  </form>
  <section class="card">
    <h2>CSV columns</h2>
    <p class="muted small">Use a header row. Known columns: title_en, title_ar, company_name, district, eligibility, salary_min, salary_max, pay_period, job_type, category, hours_en, duties_en, reqs_en, apply_url, source_url. District, eligibility, job type and category take the ids shown on the Rules page, or plain names like "Al Rawdah" or "Saudi nationals only".</p>
  </section>`;
  return adminLayout({ user, title: 'Bulk add', body, active: '/admin/bulk', preview, counts });
}

export function bulkPreviewPage({ user, items, stats, source, next = null, preview, counts }) {
  const kindLabel = { job: 'Job', job_seeker: 'Job seeker', visa_offer: 'Visa offer', business_offer: 'Business offer', news: 'News', spam: 'Spam' };
  const body = html`
  <div class="admin-head"><h1>Check ${items.length} posts</h1><a class="btn btn-ghost" href="/admin/bulk">Start over</a></div>
  <p class="muted">${stats}</p>
  <form method="post" action="/admin/bulk/create" class="bulk-form">
    <input type="hidden" name="source" value="${source}">
    <div class="row-gap sticky-actions">
      <label class="check"><input type="checkbox" data-check-all="pick"><span>Select all</span></label>
      <button class="btn btn-primary" type="submit">Create drafts from the selected posts</button>
    </div>
    <div class="table-wrap"><table class="table bulk">
      <thead><tr><th></th><th>Title</th><th>What it is</th><th>District</th><th>Salary</th><th>Flags</th><th>Post</th></tr></thead>
      <tbody>${items.map((it, i) => html`<tr class="${it.kind !== 'job' ? 'dim' : ''}">
        <td><input type="checkbox" name="pick" value="${i}"${it.kind === 'job' && !it.duplicate ? raw(' checked') : ''} aria-label="Include"></td>
        <td><input name="title_${i}" value="${it.job.title_en || ''}" placeholder="Add a title"></td>
        <td><span class="pill pill-${it.kind === 'job' ? 'review' : 'rejected'}">${kindLabel[it.kind] || it.kind}</span>${it.duplicate ? html` <span class="pill pill-expired">Repeat</span>` : ''}</td>
        <td>${label('district', it.job.district) || html`<span class="muted">—</span>`}</td>
        <td>${it.job.salary_min ? salaryText(it.job) : html`<span class="muted">—</span>`}</td>
        <td>${it.flags.filter((f) => f.level === 'stop').length} to fix</td>
        <td><details><summary>${it.snippet}</summary><pre class="post">${it.job.original_text}</pre></details>
          <input type="hidden" name="item_${i}" value="${JSON.stringify({ ...it.job, kind: it.kind })}"></td>
      </tr>`)}</tbody>
    </table></div>
  </form>
  ${next ? html`<form method="post" action="/admin/bulk/preview" class="card form">
    <p>${next.count} more posts are waiting. Create drafts from the posts above first, because reading the next batch replaces this list.</p>
    <textarea name="text" hidden>${next.text}</textarea>
    <input type="hidden" name="source" value="${next.source}"><input type="hidden" name="days" value="${next.days}">
    ${next.jeddah_only ? html`<input type="hidden" name="jeddah_only" value="1">` : ''}${next.use_ai ? html`<input type="hidden" name="use_ai" value="1">` : ''}
    <button class="btn btn-ghost" type="submit">Read the next batch</button>
  </form>` : ''}`;
  return adminLayout({ user, title: 'Bulk add', body, active: '/admin/bulk', preview, counts });
}

// ---------- jobs list ----------
export function jobsListPage({ user, result, filters, companies, preview, counts, flash }) {
  const f = filters;
  const tabs = [['', 'All'], ['draft', 'Drafts'], ['review', 'In review'], ['live', 'Live'], ['expiring', 'Expiring'], ['expired', 'Expired'], ['rejected', 'Rejected'], ['archived', 'Archived']];
  const qs = (extra) => new URLSearchParams({ ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)), ...extra }).toString();
  const now = Date.now();
  const body = html`
  <div class="admin-head"><h1>All jobs</h1><div class="row-gap"><a class="btn btn-primary" href="/admin/add">Quick add</a><a class="btn btn-ghost" href="/admin/jobs/new">Blank form</a></div></div>
  <nav class="tabs">${tabs.map(([s, t]) => html`<a href="/admin/jobs?${qs({ status: s, page: '' })}" class="${(f.status || '') === s ? 'on' : ''}">${t}</a>`)}</nav>
  <form class="filters-row" method="get" action="/admin/jobs">
    <input type="hidden" name="status" value="${f.status || ''}">
    <input type="search" name="q" value="${f.q || ''}" placeholder="Search titles, companies and original posts">
    <select name="source">${options(SOURCES, f.source, 'en', { blank: 'Any source' })}</select>
    <select name="category">${options(CATEGORIES, f.category, 'en', { blank: 'Any category' })}</select>
    <select name="company_id"><option value="">Any company</option>${companies.map((c) => html`<option value="${c.id}"${String(f.company_id) === String(c.id) ? raw(' selected') : ''}>${c.name_en}</option>`)}</select>
    <label class="check"><input type="checkbox" name="flagged" value="1"${f.flagged ? raw(' checked') : ''}><span>Has flags</span></label>
    <button class="btn btn-ghost" type="submit">Filter</button>
  </form>
  <form method="post" action="/admin/jobs/bulk">
    <div class="row-gap sticky-actions">
      <label class="check"><input type="checkbox" data-check-all="ids"><span>Select all</span></label>
      <select name="action" required>
        <option value="">With selected…</option>
        <option value="submit">Send for review</option>
        ${hasRole(user, 'reviewer') ? html`<option value="publish">Publish (only those with nothing to fix)</option><option value="renew">Renew for 30 days</option><option value="expire">Expire now</option><option value="archive">Archive</option>` : ''}
      </select>
      <button class="btn btn-ghost" type="submit">Apply</button>
    </div>
    <div class="table-wrap"><table class="table">
      <thead><tr><th></th><th>Job</th><th>Status</th><th>District</th><th>Salary</th><th>Source</th><th>Flags</th><th>Updated</th></tr></thead>
      <tbody>${result.jobs.length ? result.jobs.map((j) => {
        const flags = parseFlags(j.flags);
        const left = j.status === 'published' ? daysLeft(j.expires_at, now) : null;
        return html`<tr>
          <td><input type="checkbox" name="ids" value="${j.id}" aria-label="Select"></td>
          <td><a href="/admin/jobs/${j.id}"><strong>${j.title_en || j.title_ar || 'Untitled'}</strong></a><br><span class="muted small">${j.c_name_en || j.company_name || 'No employer'}</span></td>
          <td>${statusPill(j, now)}${left !== null && left > 0 ? html`<br><span class="muted small">${left} days left</span>` : ''}</td>
          <td>${label('district', j.district) || '—'}</td>
          <td class="nowrap">${j.salary_min || j.salary_max || Number(j.salary_hidden) ? salaryText(j) : '—'}</td>
          <td>${label('source', j.source)}</td>
          <td>${flags.filter((x) => x.level === 'stop').length ? html`<span class="pill pill-rejected">${flags.filter((x) => x.level === 'stop').length} to fix</span>` : flags.length ? html`<span class="pill pill-expired">${flags.length} to check</span>` : html`<span class="muted">—</span>`}</td>
          <td class="muted small nowrap">${String(j.updated_at).slice(0, 10)}</td>
        </tr>`;
      }) : html`<tr><td colspan="8" class="muted">No jobs here.</td></tr>`}</tbody>
    </table></div>
  </form>
  <div class="row-gap">
    ${result.page > 1 ? html`<a class="btn btn-ghost" href="/admin/jobs?${qs({ page: String(result.page - 1) })}">Previous</a>` : ''}
    ${result.more ? html`<a class="btn btn-ghost" href="/admin/jobs?${qs({ page: String(result.page + 1) })}">Next</a>` : ''}
  </div>`;
  return adminLayout({ user, title: 'All jobs', body, active: '/admin/jobs', preview, counts, flash });
}

// ---------- review queue ----------
export function reviewPage({ user, jobs, preview, counts, flash }) {
  const now = Date.now();
  const canPublish = hasRole(user, 'reviewer');
  const body = html`
  <div class="admin-head"><h1>Review queue</h1><span class="muted">${jobs.length} waiting, oldest first</span></div>
  ${!canPublish ? html`<p class="banner">You can prepare jobs here. A reviewer or admin publishes them.</p>` : ''}
  ${jobs.length ? html`<form method="post" action="/admin/jobs/bulk">
    ${canPublish ? html`<div class="row-gap sticky-actions">
      <label class="check"><input type="checkbox" data-check-all="ids"><span>Select all</span></label>
      <button class="btn btn-primary" name="action" value="publish" type="submit">Publish selected</button>
      <span class="muted small">Jobs with something to fix are skipped.</span></div>` : ''}
    <div class="review-list">${jobs.map((j) => {
      const flags = parseFlags(j.flags);
      const stops = flags.filter((f) => f.level === 'stop');
      return html`<div class="review-item card">
        <div class="review-check">${canPublish ? html`<input type="checkbox" name="ids" value="${j.id}" aria-label="Select"${stops.length ? raw(' disabled') : ''}>` : ''}</div>
        <div class="review-card">${jobCard(j, 'en', { now })}</div>
        <div class="review-flags">
          <p class="muted small">${label('source', j.source)}${j.source_ref ? ` · ${j.source_ref}` : ''} · sent ${daysAgo(j.submitted_at || j.updated_at, 'en', now).toLowerCase()}</p>
          ${flagList(flags)}
          <a class="btn btn-ghost" href="/admin/jobs/${j.id}">Open in editor</a>
        </div>
      </div>`;
    })}</div></form>` : html`<div class="card empty-box"><h2>Nothing waiting</h2><p>New jobs from Quick add, Bulk add, employers and the watch list arrive here.</p></div>`}`;
  return adminLayout({ user, title: 'Review queue', body, active: '/admin/review', preview, counts, flash });
}

// ---------- editor ----------
export function editorPage({ user, job, companies, flags, duplicates, events, notes = [], reader, preview, counts, flash, applications = 0 }) {
  const isNew = !job.id;
  const v = (k) => job[k] ?? '';
  const checked = (k) => (Number(job[k]) ? raw(' checked') : '');
  const canPublish = hasRole(user, 'reviewer');
  const stops = flags.filter((f) => f.level === 'stop');
  const now = Date.now();
  const left = job.status === 'published' ? daysLeft(job.expires_at, now) : null;
  const body = html`
  <div class="admin-head">
    <div><a class="back" href="${job.status === 'review' ? '/admin/review' : '/admin/jobs'}">Back</a>
      <h1>${isNew ? 'New job' : job.title_en || job.title_ar || 'Untitled job'} ${isNew ? '' : statusPill(job, now)}</h1>
      ${!isNew ? html`<p class="muted small">#${job.id} · created ${String(job.created_at).slice(0, 10)}${left !== null ? ` · ${left > 0 ? `${left} days left` : 'past its 30 days'}` : ''}${job.status === 'published' ? html` · <a href="/jobs/${job.slug}" target="_blank" rel="noopener">See it on the site</a>` : ''}${applications ? html` · <a href="/admin/applications?job_id=${job.id}">${applications} applications</a>` : ''}</p>` : ''}
    </div>
  </div>
  ${notes.length ? html`<div class="banner"><strong>${reader === 'claude' ? 'The AI reader' : 'The built-in reader'} filled in this form.</strong><ul>${notes.map((n) => html`<li>${n}</li>`)}</ul></div>` : ''}
  <form method="post" action="${isNew ? '/admin/jobs/new' : `/admin/jobs/${job.id}`}" class="editor" data-editor>
    <div class="editor-main">
      <section class="card form">
        <h2>The job</h2>
        <div class="two">
          <label class="field"><span>Title in English</span><input name="title_en" value="${v('title_en')}" maxlength="100" data-pv="title"></label>
          <label class="field" dir="rtl"><span>المسمى بالعربية</span><input name="title_ar" value="${v('title_ar')}" maxlength="100" lang="ar"></label>
        </div>
        <div class="two">
          <label class="field"><span>Employer from the list</span>
            <select name="company_id" data-pv="company_id"><option value="">Not in the list</option>${companies.map((c) => html`<option value="${c.id}"${String(job.company_id) === String(c.id) ? raw(' selected') : ''}>${c.name_en}${BY_ID.industry[c.industry]?.excluded ? ' (excluded)' : ''}</option>`)}</select></label>
          <label class="field"><span>Or the employer's name</span><input name="company_name" value="${v('company_name')}" maxlength="100" placeholder="Private employer" data-pv="company_name"></label>
        </div>
        <div class="three">
          <label class="field"><span>Category</span><select name="category">${options(CATEGORIES, job.category || 'other')}</select></label>
          <label class="field"><span>Job type</span><select name="job_type" data-pv="job_type" data-toggle-gig>${options(JOB_TYPES, job.job_type || 'full_time')}</select></label>
          <label class="field"><span>District</span><select name="district" data-pv="district">${options(DISTRICTS, job.district, 'en', { blank: 'Choose' })}</select></label>
        </div>
        <div class="two">
          <label class="field"><span>Who can apply</span><select name="eligibility" data-pv="eligibility">${options(ELIGIBILITY, job.eligibility, 'en', { blank: 'Choose' })}</select></label>
          <label class="field"><span>Experience</span><select name="experience">${options(EXPERIENCE, job.experience, 'en', { blank: 'Not stated' })}</select></label>
        </div>
        <div class="gig-fields" data-gig>
          <div class="two">
            <label class="field"><span>Gig route (who can legally take it)</span><select name="gig_route">${options(GIG_ROUTES, job.gig_route, 'en', { blank: 'Choose' })}</select></label>
            <label class="field"><span>How long it lasts</span><input name="gig_duration" value="${v('gig_duration')}" placeholder="2 weeks, 20 hours…"></label>
          </div>
        </div>
      </section>

      <section class="card form">
        <h2>Pay and hours</h2>
        <div class="three">
          <label class="field"><span>Salary from (SAR)</span><input name="salary_min" type="number" min="0" inputmode="numeric" value="${v('salary_min')}" data-pv="salary_min"></label>
          <label class="field"><span>Salary to (SAR)</span><input name="salary_max" type="number" min="0" inputmode="numeric" value="${v('salary_max')}" data-pv="salary_max"></label>
          <label class="field"><span>Per</span><select name="pay_period" data-pv="pay_period">${options(PAY_PERIODS, job.pay_period || 'month')}</select></label>
        </div>
        <div class="row-gap wrap-row">
          <label class="check"><input type="checkbox" name="allow_housing" value="1"${checked('allow_housing')}><span>Housing allowance</span></label>
          <label class="check"><input type="checkbox" name="allow_transport" value="1"${checked('allow_transport')}><span>Transport allowance</span></label>
          <label class="check"><input type="checkbox" name="allow_food" value="1"${checked('allow_food')}><span>Food allowance</span></label>
          <label class="check"><input type="checkbox" name="salary_hidden" value="1"${checked('salary_hidden')} data-pv="salary_hidden"><span>Salary not shared (company-site and affiliate jobs only)</span></label>
        </div>
        <div class="two">
          <label class="field"><span>Hours</span><input name="hours_en" value="${v('hours_en')}" placeholder="Sun–Thu, 8 am to 5 pm"></label>
          <label class="field" dir="rtl"><span>ساعات العمل</span><input name="hours_ar" value="${v('hours_ar')}" lang="ar"></label>
        </div>
      </section>

      <section class="card form">
        <h2>Duties and requirements <span class="muted small">one per line, three to five each</span></h2>
        <div class="two">
          <label class="field"><span>Duties in English</span><textarea name="duties_en" rows="5">${v('duties_en')}</textarea></label>
          <label class="field" dir="rtl"><span>المهام بالعربية</span><textarea name="duties_ar" rows="5" lang="ar">${v('duties_ar')}</textarea></label>
          <label class="field"><span>Requirements in English</span><textarea name="reqs_en" rows="5">${v('reqs_en')}</textarea></label>
          <label class="field" dir="rtl"><span>المتطلبات بالعربية</span><textarea name="reqs_ar" rows="5" lang="ar">${v('reqs_ar')}</textarea></label>
        </div>
        <div class="row-gap wrap-row">
          <label class="check"><input type="checkbox" name="uses_ai_tools" value="1"${checked('uses_ai_tools')} data-pv="uses_ai_tools"><span>Uses AI tools</span></label>
          <label class="check"><input type="checkbox" name="licensed_ksa" value="1"${checked('licensed_ksa')}><span>Must be licensed to practise in Saudi Arabia (medical)</span></label>
        </div>
      </section>

      <section class="card form">
        <h2>How people apply</h2>
        <div class="two">
          <label class="field"><span>Apply</span><select name="apply_method">
            <option value="site"${job.apply_method !== 'url' ? raw(' selected') : ''}>On Dawam (we pass applications on)</option>
            <option value="url"${job.apply_method === 'url' ? raw(' selected') : ''}>On the company's own page</option></select></label>
          <label class="field"><span>Company apply link (https)</span><input name="apply_url" value="${v('apply_url')}" placeholder="https://"></label>
        </div>
        <label class="field"><span>One question for applicants (optional)</span><input name="question" value="${v('question')}" maxlength="140" placeholder="Do you have a valid Saudi driving licence?"></label>
      </section>

      <section class="card form private">
        <h2>Private: only the team sees this</h2>
        <div class="three">
          <label class="field"><span>Source</span><select name="source">${options(SOURCES, job.source || 'team')}</select></label>
          <label class="field"><span>Affiliate or reference</span><input name="source_ref" value="${v('source_ref')}"></label>
          <label class="field"><span>Link to the original</span><input name="source_url" value="${v('source_url')}"></label>
        </div>
        <label class="field"><span>Poster contact (never shown on the site)</span><input name="poster_contact" value="${v('poster_contact')}"></label>
        <label class="check strong"><input type="checkbox" name="poster_confirmed" value="1"${checked('poster_confirmed')}><span>Poster agreed to publish, and confirmed the salary and district</span></label>
        <details${job.original_text ? raw(' open') : ''}><summary>Original post</summary>
          <textarea name="original_text" rows="8" class="mono">${v('original_text')}</textarea></details>
      </section>
    </div>

    <aside class="editor-side">
      <div class="side-sticky">
        <section class="card">
          <h2>Card preview</h2>
          <div data-preview-card>${jobCard({ ...job, published_at: job.published_at || null }, 'en', { now })}</div>
          <script type="application/json" data-labels>${raw(JSON.stringify({
            district: Object.fromEntries(DISTRICTS.map((d) => [d.id, d.en])),
            jobType: Object.fromEntries(JOB_TYPES.map((d) => [d.id, d.en])),
            eligibility: Object.fromEntries(ELIGIBILITY.map((d) => [d.id, d.short_en])),
            period: Object.fromEntries(PAY_PERIODS.map((d) => [d.id, d.en])),
            company: Object.fromEntries(companies.map((c) => [c.id, c.name_en]))
          }).replace(/</g, '\\u003c'))}</script>
        </section>
        <section class="card">
          <h2>Checks</h2>
          ${flagList(flags)}
          ${duplicates.length ? html`<p class="small">Possible repeats: ${duplicates.map((d) => html`<a href="/admin/jobs/${d.id}">#${d.id}</a> `)}</p>` : ''}
          <p class="muted small">Checks run again every time you save.</p>
        </section>
        <section class="card actions">
          <label class="field"><span>Note for the team or the reason for a decision</span><textarea name="review_note" rows="2">${v('review_note')}</textarea></label>
          ${stops.length && canPublish ? html`<label class="check"><input type="checkbox" name="override" value="1"><span>Publish anyway: I checked the items to fix (add a note)</span></label>` : ''}
          <div class="action-grid">
            <button class="btn btn-ghost" name="action" value="save" type="submit" data-key="s">Save</button>
            ${!canPublish || job.status === 'draft' || isNew ? html`<button class="btn ${canPublish ? 'btn-ghost' : 'btn-primary'}" name="action" value="submit" type="submit">Send for review</button>` : ''}
            ${canPublish && job.status !== 'published' ? html`<button class="btn btn-primary" name="action" value="publish" type="submit" data-key="enter">Publish for 30 days</button>` : ''}
            ${canPublish && job.status === 'published' ? html`<button class="btn btn-primary" name="action" value="save" type="submit" data-key="enter">Save live job</button><button class="btn btn-ghost" name="action" value="expire" type="submit">Take down now</button>` : ''}
            ${canPublish && ['published', 'expired'].includes(job.status) ? html`<button class="btn btn-ghost" name="action" value="renew" type="submit">Renew for 30 days</button>` : ''}
            ${canPublish && ['review', 'draft'].includes(job.status) && !isNew ? html`<button class="btn btn-ghost" name="action" value="reject" type="submit">Reject</button>` : ''}
            ${!isNew ? html`<button class="btn btn-ghost" name="action" value="duplicate" type="submit">Duplicate</button>` : ''}
            ${!isNew && canPublish && job.status !== 'archived' ? html`<button class="btn btn-danger" name="action" value="archive" type="submit" data-confirm="Click again to archive">Archive</button>` : ''}
          </div>
          <p class="muted small">Ctrl+S saves. Ctrl+Enter ${canPublish ? 'publishes' : 'sends for review'}.</p>
        </section>
        ${events.length ? html`<section class="card"><h2>History</h2><ul class="activity">${events.map((e) => html`<li><span class="muted small">${String(e.created_at).slice(0, 16).replace('T', ' ')}</span><span>${e.user_name || 'System'} · ${e.action}</span>${e.note ? html`<span class="muted small note">${e.note}</span>` : ''}</li>`)}</ul></section>` : ''}
      </div>
    </aside>
  </form>`;
  return adminLayout({ user, title: isNew ? 'New job' : `Edit job #${job.id}`, body, active: '/admin/jobs', preview, counts, flash });
}

// ---------- companies ----------
const FEEDS = [
  { id: 'none', en: 'Not watched automatically' },
  { id: 'greenhouse', en: 'Greenhouse job board' },
  { id: 'lever', en: 'Lever job board' },
  { id: 'jsonld', en: 'Job pages with Google job markup' },
  { id: 'page', en: 'Plain careers page: tell us when it changes' }
];

export function companiesPage({ user, companies, q, preview, counts, flash }) {
  const body = html`
  <div class="admin-head"><h1>Companies and watch list</h1><a class="btn btn-primary" href="/admin/companies/new">Add a company</a></div>
  <p class="muted">Watched companies are checked automatically, at most twice a day. New Jeddah openings arrive in the review queue, and jobs the company removes are taken down.</p>
  <form class="filters-row" method="get" action="/admin/companies"><input type="search" name="q" value="${q || ''}" placeholder="Search companies"><button class="btn btn-ghost">Search</button>
    ${hasRole(user, 'reviewer') ? html`<button class="btn btn-ghost" formmethod="post" formaction="/admin/companies/check-due" type="submit">Check the watch list now</button>` : ''}</form>
  <div class="table-wrap"><table class="table">
    <thead><tr><th>Company</th><th>Industry</th><th>How it's read</th><th>Watched</th><th>Last check</th><th>Live jobs</th></tr></thead>
    <tbody>${companies.map((c) => html`<tr class="${BY_ID.industry[c.industry]?.excluded ? 'dim' : ''}">
      <td><a href="/admin/companies/${c.id}"><strong>${c.name_en}</strong></a>${Number(c.verified) ? html` <span class="pill pill-published">Verified</span>` : ''}${c.name_ar ? html`<br><span class="muted small" lang="ar">${c.name_ar}</span>` : ''}</td>
      <td>${label('industry', c.industry)}</td>
      <td>${FEEDS.find((x) => x.id === c.feed_type)?.en || c.feed_type}</td>
      <td>${Number(c.watch) ? 'Yes' : 'No'}</td>
      <td class="small">${c.last_checked_at ? html`${String(c.last_checked_at).slice(0, 16).replace('T', ' ')}<br><span class="muted">${c.last_status}</span>` : html`<span class="muted">Never</span>`}</td>
      <td>${c.live_jobs}</td></tr>`)}</tbody></table></div>`;
  return adminLayout({ user, title: 'Companies', body, active: '/admin/companies', preview, counts, flash });
}

export function companyEditPage({ user, company, preview, counts, flash, error }) {
  const isNew = !company.id;
  const v = (k) => company[k] ?? '';
  const canEdit = hasRole(user, 'reviewer');
  const body = html`
  <div class="admin-head"><div><a class="back" href="/admin/companies">Back</a><h1>${isNew ? 'Add a company' : company.name_en}</h1></div>
    ${!isNew ? html`<div class="row-gap"><a class="btn btn-ghost" href="/admin/jobs?company_id=${company.id}">Its jobs</a>${company.slug ? html`<a class="btn btn-ghost" href="/companies/${company.slug}" target="_blank" rel="noopener">Public page</a>` : ''}</div>` : ''}</div>
  ${error ? html`<p class="banner banner-warn">${error}</p>` : ''}
  <form class="card form" method="post" action="${isNew ? '/admin/companies/new' : `/admin/companies/${company.id}`}">
    <div class="two">
      <label class="field"><span>Name in English</span><input name="name_en" required value="${v('name_en')}"></label>
      <label class="field" dir="rtl"><span>الاسم بالعربية</span><input name="name_ar" value="${v('name_ar')}" lang="ar"></label>
    </div>
    <div class="three">
      <label class="field"><span>Industry</span><select name="industry">${options(INDUSTRIES, company.industry || 'other')}</select></label>
      <label class="field"><span>Commercial registration (CR)</span><input name="cr_number" value="${v('cr_number')}"></label>
      <label class="check"><input type="checkbox" name="verified" value="1"${Number(company.verified) ? raw(' checked') : ''}${canEdit ? '' : raw(' disabled')}><span>Verified employer (CR checked)</span></label>
    </div>
    <div class="two">
      <label class="field"><span>Website</span><input name="website" value="${v('website')}" placeholder="https://"></label>
      <label class="field"><span>Careers page</span><input name="careers_url" value="${v('careers_url')}" placeholder="https://"></label>
    </div>
    <div class="three">
      <label class="field"><span>How to read its jobs</span><select name="feed_type">${options(FEEDS, company.feed_type || 'none')}</select></label>
      <label class="field"><span>Board name, or page links</span><input name="feed_key" value="${v('feed_key')}" placeholder="Greenhouse or Lever board name, or https links"></label>
      <label class="check"><input type="checkbox" name="watch" value="1"${Number(company.watch) ? raw(' checked') : ''}><span>Watch automatically</span></label>
    </div>
    <div class="two">
      <label class="field"><span>About, in English (two lines)</span><textarea name="about_en" rows="2">${v('about_en')}</textarea></label>
      <label class="field" dir="rtl"><span>نبذة بالعربية</span><textarea name="about_ar" rows="2" lang="ar">${v('about_ar')}</textarea></label>
    </div>
    <label class="field"><span>Team notes</span><textarea name="notes" rows="2">${v('notes')}</textarea></label>
    <div class="row-gap">
      <button class="btn btn-primary" type="submit">${isNew ? 'Add company' : 'Save'}</button>
      ${!isNew && company.feed_type !== 'none' && canEdit ? html`<button class="btn btn-ghost" formaction="/admin/companies/${company.id}/check" type="submit">Check now</button>` : ''}
    </div>
    ${!isNew && company.last_checked_at ? html`<p class="muted small">Last checked ${String(company.last_checked_at).slice(0, 16).replace('T', ' ')}: ${company.last_status}</p>` : ''}
  </form>
  <section class="card"><h2>Which option to choose</h2><ul class="small">
    <li><strong>Greenhouse:</strong> the careers page address has boards.greenhouse.io/<em>name</em>. Enter the name.</li>
    <li><strong>Lever:</strong> the address has jobs.lever.co/<em>name</em>. Enter the name.</li>
    <li><strong>Google job markup:</strong> job pages that show in Google's job search usually have it. Enter one or more page links.</li>
    <li><strong>Plain page:</strong> for SuccessFactors, Oracle, Workday, PDFs or simple pages. Dawam notes when the page changes, and the team adds the new jobs with Quick add.</li>
    <li>Choose an excluded industry for banks, conventional insurers and the like: their jobs are never listed.</li>
  </ul></section>`;
  return adminLayout({ user, title: isNew ? 'Add a company' : company.name_en, body, active: '/admin/companies', preview, counts, flash });
}

// ---------- applications ----------
export function applicationsPage({ user, apps, filters, preview, counts, flash }) {
  const st = [['new', 'New'], ['forwarded', 'Sent to employer'], ['shortlisted', 'Shortlisted'], ['not_this_time', 'Not this time']];
  const nat = { saudi: 'Saudi national', expat_transfer: 'Expat, transferable iqama', expat_other: 'Expat, other' };
  const body = html`
  <div class="admin-head"><h1>Applications</h1></div>
  <nav class="tabs"><a href="/admin/applications" class="${!filters.status ? 'on' : ''}">All</a>${st.map(([id, t]) => html`<a href="/admin/applications?status=${id}" class="${filters.status === id ? 'on' : ''}">${t}</a>`)}</nav>
  <p class="muted small">Applications and CVs are deleted automatically after 6 months.</p>
  <div class="table-wrap"><table class="table">
    <thead><tr><th>Applicant</th><th>Job</th><th>Details</th><th>CV</th><th>Status</th></tr></thead>
    <tbody>${apps.length ? apps.map((a) => html`<tr>
      <td><strong>${a.name}</strong><br><span class="small">${a.phone}</span>${a.email ? html`<br><span class="small">${a.email}</span>` : ''}</td>
      <td><a href="/admin/jobs/${a.job_id}">${a.job_title}</a><br><span class="muted small">${a.company || ''}</span></td>
      <td class="small">${nat[a.nationality] || ''}${a.answer ? html`<br>Answer: ${a.answer}` : ''}${a.note ? html`<br>Note: ${a.note}` : ''}<br><span class="muted">${String(a.created_at).slice(0, 16).replace('T', ' ')}</span></td>
      <td>${a.cv_key ? html`<a href="/admin/applications/${a.id}/cv">${a.cv_name || 'CV'}</a>` : html`<span class="muted">—</span>`}</td>
      <td><form method="post" action="/admin/applications/${a.id}" class="inline"><select name="status" data-autosubmit>${st.map(([id, t]) => html`<option value="${id}"${a.status === id ? raw(' selected') : ''}>${t}</option>`)}</select><noscript><button class="btn btn-ghost">Save</button></noscript></form></td>
    </tr>`) : html`<tr><td colspan="5" class="muted">No applications here.</td></tr>`}</tbody></table></div>`;
  return adminLayout({ user, title: 'Applications', body, active: '/admin/applications', preview, counts, flash });
}

// ---------- reports ----------
export function reportsPage({ user, reports, preview, counts, flash }) {
  const body = html`
  <div class="admin-head"><h1>Reports from job seekers</h1></div>
  <p class="muted">Three reports take a job down until a reviewer looks at it.</p>
  <div class="table-wrap"><table class="table">
    <thead><tr><th>Job</th><th>Reason</th><th>Note</th><th>When</th><th></th></tr></thead>
    <tbody>${reports.length ? reports.map((r) => html`<tr>
      <td><a href="/admin/jobs/${r.job_id}">${r.job_title}</a> ${statusPill({ status: r.job_status })}</td>
      <td>${r.reason}</td><td class="small">${r.note || ''}</td><td class="small muted">${String(r.created_at).slice(0, 16).replace('T', ' ')}</td>
      <td><form method="post" action="/admin/reports/${r.job_id}/resolve"><button class="btn btn-ghost">Mark checked</button></form></td></tr>`)
    : html`<tr><td colspan="5" class="muted">No open reports.</td></tr>`}</tbody></table></div>`;
  return adminLayout({ user, title: 'Reports', body, active: '/admin/reports', preview, counts, flash });
}

// ---------- rules ----------
export function rulesPage({ user, rules, preview, counts, flash }) {
  const box = (key, title, help) => html`<label class="field"><span>${title}</span><span class="muted small">${help}</span>
    <textarea name="${key}" rows="6" class="mono">${(rules[key] || []).join('\n')}</textarea></label>`;
  const body = html`
  <div class="admin-head"><h1>Content rules</h1></div>
  <form class="card form" method="post" action="/admin/rules">
    <p class="muted">One word or phrase per line, in any language. English words match whole words; Arabic matches anywhere. Every job is checked against these when it's saved.</p>
    <div class="two">
      ${box('policy', 'Jobs Dawam does not list', 'A match stops publishing: banks and interest-based finance, conventional insurance, lease-to-own and rent-to-own sales, tobacco and shisha, music and entertainment.')}
      ${box('allowed', 'Allowed phrases', 'Phrases that contain a word above but are fine, like "medical insurance" as a benefit.')}
      ${box('scam', 'Scam signs', 'A match stops publishing until a reviewer checks it.')}
      ${box('hold', 'Wording to rephrase', 'Age limits and nationality or gender preferences. Ask the poster to rephrase.')}
      ${box('elsewhere', 'Places outside Jeddah', 'A post that names one of these and not Jeddah is held.')}
    </div>
    <div class="row-gap"><button class="btn btn-primary" type="submit">Save rules</button>
      <button class="btn btn-ghost" name="reset" value="1" type="submit" data-confirm="Click again to restore the defaults">Restore defaults</button></div>
  </form>
  <section class="card"><h2>Ids for CSV files</h2>
    <div class="ids">
      <div><h3>Districts</h3><p class="small mono">${DISTRICTS.map((d) => d.id).join(', ')}</p></div>
      <div><h3>Categories</h3><p class="small mono">${CATEGORIES.map((d) => d.id).join(', ')}</p></div>
      <div><h3>Who can apply</h3><p class="small mono">${ELIGIBILITY.map((d) => `${d.id} (${d.short_en})`).join(', ')}</p></div>
      <div><h3>Job types</h3><p class="small mono">${JOB_TYPES.map((d) => d.id).join(', ')}</p></div>
    </div></section>`;
  return adminLayout({ user, title: 'Content rules', body, active: '/admin/rules', preview, counts, flash });
}

// ---------- team ----------
export function teamPage({ user, users, preview, counts, flash, error }) {
  const roles = [['editor', 'Editor: adds and edits jobs'], ['reviewer', 'Reviewer: also publishes, handles applications and reports'], ['admin', 'Admin: also manages the team and rules']];
  const body = html`
  <div class="admin-head"><h1>Team</h1></div>
  ${error ? html`<p class="banner banner-warn">${error}</p>` : ''}
  <div class="table-wrap"><table class="table">
    <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Last sign-in</th><th></th></tr></thead>
    <tbody>${users.map((u) => html`<tr class="${Number(u.active) ? '' : 'dim'}">
      <td>${u.name}</td><td>${u.email}</td>
      <td><form method="post" action="/admin/team/${u.id}" class="inline"><select name="role" data-autosubmit${u.id === user.id ? raw(' disabled') : ''}>${roles.map(([id]) => html`<option value="${id}"${u.role === id ? raw(' selected') : ''}>${id}</option>`)}</select></form></td>
      <td class="small muted">${u.last_login_at ? String(u.last_login_at).slice(0, 16).replace('T', ' ') : 'Never'}</td>
      <td>${u.id !== user.id ? html`<form method="post" action="/admin/team/${u.id}" class="inline"><input type="hidden" name="active" value="${Number(u.active) ? '0' : '1'}"><button class="btn btn-ghost">${Number(u.active) ? 'Turn off' : 'Turn on'}</button></form>` : ''}</td>
    </tr>`)}</tbody></table></div>
  <form class="card form" method="post" action="/admin/team/new">
    <h2>Add a team member</h2>
    <div class="three">
      <label class="field"><span>Name</span><input name="name" required></label>
      <label class="field"><span>Email</span><input name="email" type="email" required></label>
      <label class="field"><span>Role</span><select name="role">${roles.map(([id, t]) => html`<option value="${id}">${t}</option>`)}</select></label>
    </div>
    <label class="field"><span>Temporary password (10 characters or more; share it with them in person)</span><input name="password" type="password" minlength="10" required autocomplete="new-password"></label>
    <button class="btn btn-primary" type="submit">Add</button>
  </form>
  <form class="card form" method="post" action="/admin/team/password">
    <h2>Change your password</h2>
    <div class="two">
      <label class="field"><span>Current password</span><input name="current" type="password" required autocomplete="current-password"></label>
      <label class="field"><span>New password</span><input name="password" type="password" minlength="10" required autocomplete="new-password"></label>
    </div>
    <button class="btn btn-ghost" type="submit">Change password</button>
  </form>`;
  return adminLayout({ user, title: 'Team', body, active: '/admin/team', preview, counts, flash });
}

export function passwordOnlyPage({ user, preview, counts, flash, error }) {
  const body = html`<div class="admin-head"><h1>Your account</h1></div>
  ${error ? html`<p class="banner banner-warn">${error}</p>` : ''}
  <form class="card form" method="post" action="/admin/team/password"><h2>Change your password</h2>
    <div class="two"><label class="field"><span>Current password</span><input name="current" type="password" required></label>
    <label class="field"><span>New password</span><input name="password" type="password" minlength="10" required></label></div>
    <button class="btn btn-ghost" type="submit">Change password</button></form>`;
  return adminLayout({ user, title: 'Account', body, preview, counts, flash });
}

export function activityPage({ user, events, preview, counts }) {
  const body = html`<div class="admin-head"><h1>Activity</h1></div><section class="card">${activityList(events)}</section>`;
  return adminLayout({ user, title: 'Activity', body, active: '/admin/activity', preview, counts });
}

export { fmt };
