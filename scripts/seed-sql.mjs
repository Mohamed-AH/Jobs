// Builds the sample-data SQL from scripts/seed-data.mjs. Pure JavaScript, so
// the browser preview can use it too. scripts/make-seed.mjs writes it to
// seed/seed.sql; the SQL uses SQLite's date functions, so dates are relative
// to the moment you load it and sample jobs always look recent.

import { watchList, sampleCompanies, sampleJobs } from './seed-data.mjs';
import { checkJob, dedupeKey } from '../src/policy.js';
import { slugify } from '../src/db.js';

const q = (v) => {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'object' && v.sql) return v.sql;
  if (typeof v === 'number') return String(v);
  return `'${String(v).replace(/'/g, "''")}'`;
};
const ago = (days, extra = '') => ({ sql: `strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-${days} days'${extra ? `, '${extra}'` : ''})` });
const NOW = { sql: "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')" };
const insert = (table, row) => `INSERT INTO ${table} (${Object.keys(row).join(', ')}) VALUES (${Object.values(row).map(q).join(', ')});`;

export function buildSeedSql({ samples = true } = {}) {
  const lines = [
    '-- Dawam sample data. Made-up employers end in "(sample)".',
    '-- Remove them later with: DELETE FROM applications; DELETE FROM reports; DELETE FROM jobs; DELETE FROM companies WHERE name_en LIKE \'%(sample)\';',
    ''
  ];
  const companyIds = {};
  let id = 0;
  if (!samples) lines.splice(0, 2, '-- The starter watch list from the plan: 19 Jeddah employers, not watched until you turn each one on.');
  for (const c of samples ? [...watchList, ...sampleCompanies] : watchList) {
    id++;
    if (c.key) companyIds[c.key] = { id, ...c };
    lines.push(insert('companies', {
      id, slug: slugify(c.name_en), name_en: c.name_en, name_ar: c.name_ar || null, industry: c.industry,
      website: c.website || null, careers_url: c.careers_url || null, feed_type: c.feed_type || 'none', feed_key: c.feed_key || null,
      watch: c.watch || 0, verified: c.verified || 0, about_en: c.about_en || null, about_ar: c.about_ar || null, notes: c.notes || null,
      created_at: NOW, updated_at: NOW
    }));
  }
  lines.push('');
  if (!samples) return lines.join('\n') + '\n';

  let jobId = 0;
  const slugs = [];
  for (const j of sampleJobs) {
    jobId++;
    const company = j.co ? companyIds[j.co] : null;
    const status = j.status || 'published';
    const row = {
      ...j,
      company_id: company ? company.id : null,
      company_name: company ? company.name_en : j.company_name || null,
      pay_period: j.pay_period || 'month',
      source: j.source || 'team',
      apply_method: j.apply_method || 'site'
    };
    delete row.co; delete row.days; delete row.status;
    row.dedupe_key = dedupeKey(row);
    row.flags = JSON.stringify(checkJob(row, { company }));
    const slug = `${slugify(j.title_en)}-s${jobId}`;
    slugs.push(slug);
    const days = j.days ?? 0;
    lines.push(insert('jobs', {
      id: jobId, slug, status, ...row,
      created_at: ago(days + 1), updated_at: ago(days),
      submitted_at: status === 'review' ? ago(0, '-3 hours') : null,
      published_at: ['published', 'expired'].includes(status) ? ago(days) : null,
      expires_at: ['published', 'expired'].includes(status) ? ago(days, '+30 days') : null
    }));
  }
  lines.push('');
  lines.push(insert('applications', { job_id: 1, name: 'Sample Applicant One', phone: '+966 5X XXX XXXX', nationality: 'saudi', note: 'Made-up application for the preview.', consent: 1, status: 'new', created_at: ago(0, '-2 hours') }));
  lines.push(insert('applications', { job_id: 3, name: 'Sample Applicant Two', phone: '+966 5X XXX XXXX', nationality: 'expat_transfer', answer: 'Yes, valid until 2028.', consent: 1, status: 'forwarded', created_at: ago(1) }));
  lines.push(insert('reports', { job_id: 9, reason: 'filled', note: 'Made-up report for the preview.', resolved: 0, created_at: ago(0, '-5 hours') }));
  lines.push(insert('events', { job_id: 14, action: 'created', note: 'review from affiliate', created_at: ago(0, '-3 hours') }));
  return lines.join('\n') + '\n';
}

