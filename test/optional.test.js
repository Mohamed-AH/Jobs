import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkJob } from '../src/policy.js';
import { jobCard, salaryText } from '../src/views/ui.js';

test('salary and who can apply are optional', () => {
  const job = { title_en: 'Cashier', source: 'whatsapp', district: 'al_safa', category: 'retail', description: 'Cashier needed in Al Safa, call the shop.' };
  const flags = checkJob(job).flags || checkJob(job);
  const list = Array.isArray(flags) ? flags : flags.flags;
  const codes = Object.fromEntries((list || []).map((f) => [f.code, f.level]));
  assert.equal(codes.no_salary, 'warn');
  assert.equal(codes.no_eligibility, 'warn');
  assert.equal(salaryText(job), 'Salary not stated');
  const card = String(jobCard({ ...job, id: 1, slug: 'cashier', posted_at: new Date().toISOString() }, 'en'));
  assert.ok(!card.includes('Salary not'));
});
