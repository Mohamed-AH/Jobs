// Chooses the reader for a pasted post and splits bulk pastes into posts.

import { readPost, cleanPost, findContacts, classify, detectLanguage } from './rules.js';

export { cleanPost };

/**
 * Read one post into listing fields.
 * Uses Claude when env.ANTHROPIC_API_KEY is set, the built-in rules otherwise,
 * and falls back to the rules if the AI call fails.
 */
export async function extract(env, { text = '', image = null, useAi = true }) {
  const rules = readPost(text || '');
  if (!useAi || !env.ANTHROPIC_API_KEY || (!text.trim() && !image)) {
    return rules;
  }
  try {
    const { readWithClaude } = await import('./claude.js');
    let safe = cleanPost(text);
    for (const c of rules.contacts) safe = safe.split(c).join('[contact]');
    const ai = await readWithClaude({ apiKey: env.ANTHROPIC_API_KEY, model: env.ANTHROPIC_MODEL, text: safe, image });
    const shared = {
      original_text: rules.jobs[0]?.original_text || '',
      poster_contact: rules.contacts.join(', '),
      original_lang: text ? detectLanguage(cleanPost(text)) : 'image'
    };
    return {
      kind: ai.kind,
      language: ai.language,
      jobs: ai.jobs.map((j) => ({ ...j, ...shared, apply_method: j.apply_url ? 'url' : 'site' })),
      contacts: rules.contacts,
      notes: [...ai.notes, ...(rules.contacts.length ? ['Contact details were moved to "Poster contact" and kept private.'] : [])],
      reader: 'claude'
    };
  } catch (err) {
    return { ...rules, notes: [`The AI reader failed (${err.message}), so the built-in reader filled the fields.`, ...rules.notes] };
  }
}

const WA_LINE = /^\[?\d{1,2}\/\d{1,2}\/\d{2,4},? \d{1,2}:\d{2}(?::\d{2})?\s?(?:[AP]M)?\]?\s?(?:-\s)?[^:]{1,60}:\s?/i;

/**
 * Split a bulk paste into separate posts.
 * Understands WhatsApp "Export chat" text (one message per timestamp),
 * posts separated by a line of dashes or "===", or by blank lines.
 */
export function splitPosts(input) {
  const text = String(input || '').replace(/\r/g, '').replace(/\u200e|\u200f/g, '');
  const rows = text.split('\n');
  let posts;
  if (rows.filter((l) => WA_LINE.test(l)).length >= 2) {
    posts = [];
    for (const line of rows) {
      if (WA_LINE.test(line)) posts.push(line);
      else if (posts.length) posts[posts.length - 1] += '\n' + line;
    }
  } else if (/^\s*(-{3,}|={3,})\s*$/m.test(text)) {
    posts = text.split(/^\s*(?:-{3,}|={3,})\s*$/m);
  } else {
    posts = text.split(/\n\s*\n\s*\n|\n\s*\n(?=\S)/);
  }
  return posts
    .map((p) => p.trim())
    .filter((p) => p.length > 0)
    .filter((p) => !/^(?:\[?[^\]]*\]?\s*[^:]*:\s*)?(?:<Media omitted>|image omitted|This message was deleted|‎?<attached: [^>]+>|null)$/i.test(p.replace(WA_LINE, '').trim()))
    .filter((p) => cleanPost(p).length >= 15);
}

/**
 * Parse a CSV with a header row. Accepts columns that match field names,
 * such as title_en, company_name, district, salary_min, salary_max,
 * eligibility, job_type, category, duties_en, reqs_en, apply_url.
 */
export function parseCsv(input) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const s = String(input || '').replace(/\r/g, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"' && s[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [header, ...body] = rows.filter((r) => r.some((c) => c.trim()));
  if (!header) return [];
  const keys = header.map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'));
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] || '').trim()])));
}

export { classify, findContacts };
