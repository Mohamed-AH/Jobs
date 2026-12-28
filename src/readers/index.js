// Company career-page readers for the watch list. Each reader returns the
// company's current openings in one shape; runCompanyCheck() then adds new
// Jeddah jobs to the review queue and takes down jobs the company removed.
//
// Ground rules from the plan: read only companies' own career pages, respect
// robots.txt, check each company at most twice a day, and send applicants to
// the company's own page to apply.

import { checkJob, dedupeKey } from '../policy.js';
import { BY_ID, CATEGORIES } from '../taxonomy.js';
import { readPost } from '../extract/rules.js';

export const USER_AGENT = 'DawamBot/0.1 (+job board for Jeddah; reads public career pages twice a day)';
const JEDDAH = /jeddah|jiddah|jidda|جدة|جده|thuwal|kaust|makkah region|western region|saudi arabia - remote/i;

async function get(fetcher, url, accept = 'application/json') {
  const res = await fetcher(url, { headers: { 'user-agent': USER_AGENT, accept }, redirect: 'follow' });
  if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`);
  return res;
}

// ---------- robots.txt ----------
export function robotsAllows(robotsTxt, path, agent = 'dawambot') {
  const groups = [];
  let current = null;
  for (const rawLine of String(robotsTxt || '').split('\n')) {
    const line = rawLine.replace(/#.*/, '').trim();
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const val = m[2].trim();
    if (key === 'user-agent') {
      if (!current || current.rules.length) { current = { agents: [], rules: [] }; groups.push(current); }
      current.agents.push(val.toLowerCase());
    } else if ((key === 'disallow' || key === 'allow') && current) {
      current.rules.push({ allow: key === 'allow', path: val });
    }
  }
  const mine = groups.find((g) => g.agents.some((a) => a !== '*' && agent.includes(a)));
  const group = mine || groups.find((g) => g.agents.includes('*'));
  if (!group) return true;
  let best = null;
  for (const r of group.rules) {
    if (!r.path) continue;
    const pattern = new RegExp('^' + r.path.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$'));
    if (pattern.test(path) && (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow))) best = r;
  }
  return best ? best.allow : true;
}

async function allowedByRobots(fetcher, url) {
  const u = new URL(url);
  try {
    const res = await fetcher(`${u.origin}/robots.txt`, { headers: { 'user-agent': USER_AGENT } });
    if (!res.ok) return true;
    return robotsAllows(await res.text(), u.pathname + u.search);
  } catch {
    return true;
  }
}

// ---------- readers ----------
function textOf(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<(br|p|li|div|h\d|tr)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

function bullets(html, max = 5) {
  const items = [...String(html || '').matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => textOf(m[1])).filter((t) => t && t.length < 200);
  return items.slice(0, max).join('\n');
}

export async function readGreenhouse(fetcher, boardToken) {
  const res = await get(fetcher, `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(boardToken)}/jobs?content=true`);
  const data = await res.json();
  return (data.jobs || []).map((j) => {
    const content = decodeEntities(j.content || '');
    return {
      external_id: String(j.id),
      title: j.title,
      location: j.location?.name || '',
      url: j.absolute_url,
      description: textOf(content),
      duties: bullets(content),
      updated_at: j.updated_at
    };
  });
}

export async function readLever(fetcher, site) {
  const res = await get(fetcher, `https://api.lever.co/v0/postings/${encodeURIComponent(site)}?mode=json`);
  const data = await res.json();
  return (Array.isArray(data) ? data : []).map((j) => ({
    external_id: String(j.id),
    title: j.text,
    location: [j.categories?.location, ...(j.categories?.allLocations || [])].filter(Boolean).join(', '),
    url: j.hostedUrl || j.applyUrl,
    description: j.descriptionPlain || textOf(j.description),
    duties: (j.lists || []).flatMap((l) => [...String(l.content || '').matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => textOf(m[1]))).slice(0, 5).join('\n'),
    commitment: j.categories?.commitment || '',
    salary: j.salaryRange ? { min: j.salaryRange.min, max: j.salaryRange.max, currency: j.salaryRange.currency, interval: j.salaryRange.interval } : null
  }));
}

/** Read schema.org JobPosting markup from one page or a list of job pages. */
export async function readJsonLd(fetcher, urls) {
  const out = [];
  for (const url of urls.slice(0, 15)) {
    if (!(await allowedByRobots(fetcher, url))) continue;
    const res = await get(fetcher, url, 'text/html');
    const html = await res.text();
    for (const posting of jobPostingsIn(html)) {
      const loc = [].concat(posting.jobLocation || []).map((l) => {
        const a = l.address || {};
        return [a.addressLocality, a.addressRegion, a.addressCountry?.name || a.addressCountry].filter(Boolean).join(', ');
      }).join('; ');
      const salary = posting.baseSalary?.value;
      out.push({
        external_id: String(posting.identifier?.value || posting.identifier || posting.url || `${url}#${posting.title}`),
        title: posting.title,
        location: loc || (posting.jobLocationType === 'TELECOMMUTE' ? 'Remote' : ''),
        url: posting.url || url,
        description: textOf(decodeEntities(posting.description || '')),
        duties: bullets(decodeEntities(posting.description || '')),
        employmentType: [].concat(posting.employmentType || []).join(','),
        valid_through: posting.validThrough || null,
        salary: salary && (posting.baseSalary.currency || 'SAR') === 'SAR'
          ? { min: salary.minValue ?? salary.value, max: salary.maxValue ?? null, interval: salary.unitText || 'MONTH' }
          : null
      });
    }
  }
  return out;
}

export function jobPostingsIn(html) {
  const found = [];
  for (const m of String(html).matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let data;
    try { data = JSON.parse(m[1].trim()); } catch { continue; }
    const walk = (node) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) return node.forEach(walk);
      const type = [].concat(node['@type'] || []);
      if (type.includes('JobPosting')) found.push(node);
      if (node['@graph']) walk(node['@graph']);
      if (node.itemListElement) walk(node.itemListElement.map((x) => x.item || x));
    };
    walk(data);
  }
  return found;
}

function decodeEntities(s) {
  return String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}

/** Plain careers page: notice changes and list the new lines for the team. */
export async function watchPage(fetcher, url, previousText) {
  if (!(await allowedByRobots(fetcher, url))) return { blocked: true };
  const res = await get(fetcher, url, 'text/html');
  const text = textOf(await res.text()).slice(0, 20000);
  const hash = await digest(text);
  const before = new Set(String(previousText || '').split('\n').map((l) => l.trim()));
  const added = text.split('\n').map((l) => l.trim()).filter((l) => l.length > 3 && l.length < 160 && !before.has(l));
  return { text, hash, added: previousText ? added.slice(0, 40) : [] };
}

async function digest(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(d).slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('');
}

// ---------- turning openings into Dawam jobs ----------
function guessCategory(title) {
  const t = ` ${String(title).toLowerCase()} `;
  for (const c of CATEGORIES) if (c.kw.some((k) => t.includes(k))) return c.id;
  return 'other';
}

function guessJobType(o) {
  const s = `${o.commitment || ''} ${o.employmentType || ''} ${o.title}`.toLowerCase();
  if (/part[ -_]?time/.test(s)) return 'part_time';
  if (/remote|telecommute/.test(s)) return 'remote';
  if (/contract|temporary|freelance/.test(s)) return 'gig';
  return 'full_time';
}

export function openingToJob(o, company) {
  const hint = readPost(`${o.title}\n${o.location}\n${o.description || ''}`).jobs[0] || {};
  const sal = o.salary;
  const monthly = sal && /month/i.test(sal.interval || 'month');
  return {
    title_en: o.title,
    company_id: company.id,
    company_name: company.name_en,
    category: guessCategory(o.title),
    job_type: guessJobType(o),
    district: hint.district || (/thuwal|kaust/i.test(o.location) ? 'thuwal' : null),
    eligibility: hint.eligibility || null,
    salary_min: monthly ? Math.round(Number(sal.min)) || null : null,
    salary_max: monthly ? Math.round(Number(sal.max)) || null : null,
    pay_period: 'month',
    salary_hidden: monthly && sal.min ? 0 : 1,
    duties_en: o.duties || '',
    reqs_en: '',
    experience: hint.experience || null,
    apply_method: 'url',
    apply_url: o.url,
    source: 'company_site',
    source_url: o.url,
    external_id: o.external_id,
    original_text: `${o.title}\n${o.location}\n\n${(o.description || '').slice(0, 4000)}`
  };
}

/**
 * Check one watched company. Adds new Jeddah openings to the review queue,
 * refreshes nothing that the team already edited, and takes down published
 * jobs that the company removed. Returns a short summary.
 */
export async function runCompanyCheck(store, company, { fetcher = fetch, rules } = {}) {
  const summary = { company: company.name_en, added: 0, skipped: 0, removed: 0, status: 'ok', note: '' };
  if (BY_ID.industry[company.industry]?.excluded) {
    summary.status = 'skipped';
    summary.note = 'excluded industry';
    await store.setCompanyCheck(company.id, { status: 'skipped: excluded industry' });
    return summary;
  }
  try {
    let openings = [];
    if (company.feed_type === 'greenhouse') openings = await readGreenhouse(fetcher, company.feed_key);
    else if (company.feed_type === 'lever') openings = await readLever(fetcher, company.feed_key);
    else if (company.feed_type === 'jsonld') {
      const urls = String(company.feed_key || company.careers_url || '').split(/\s+/).filter((u) => /^https:\/\//.test(u));
      openings = await readJsonLd(fetcher, urls);
    } else if (company.feed_type === 'page') {
      const url = company.feed_key || company.careers_url;
      const res = await watchPage(fetcher, url, company.last_text);
      if (res.blocked) {
        summary.status = 'blocked';
        summary.note = 'robots.txt asks bots not to read this page';
        await store.setCompanyCheck(company.id, { status: 'blocked by robots.txt' });
        return summary;
      }
      const changed = company.last_hash && res.hash !== company.last_hash;
      await store.setCompanyCheck(company.id, { status: changed ? `changed: ${res.added.length} new lines` : 'no change', hash: res.hash, text: res.text });
      if (changed && res.added.length) {
        await store.log({ companyId: company.id, action: 'careers page changed', note: res.added.slice(0, 15).join(' | ').slice(0, 900) });
      }
      summary.status = changed ? 'changed' : 'no change';
      summary.note = changed ? res.added.slice(0, 5).join(' | ') : '';
      return summary;
    } else {
      summary.status = 'skipped';
      return summary;
    }

    const seen = new Set();
    for (const o of openings) {
      seen.add(String(o.external_id));
      if (!JEDDAH.test(`${o.location} ${o.title}`)) { summary.skipped++; continue; }
      if (await store.getByExternal(company.id, o.external_id)) continue;
      const job = openingToJob(o, company);
      job.dedupe_key = dedupeKey(job);
      const duplicates = await store.findDuplicates(job);
      job.flags = checkJob(job, { company, rules, duplicates });
      await store.createJob({ ...job, status: 'review' });
      summary.added++;
    }
    // Take down jobs the company removed from its page.
    for (const j of await store.externalJobsFor(company.id)) {
      if (!seen.has(String(j.external_id))) {
        if (j.status === 'published') await store.setJobStatus(j.id, 'expired', null, 'removed from the company website');
        else await store.setJobStatus(j.id, 'archived', null, 'removed from the company website before review');
        summary.removed++;
      }
    }
    await store.setCompanyCheck(company.id, { status: `ok: ${openings.length} openings, ${summary.added} new for Jeddah` });
  } catch (err) {
    summary.status = 'error';
    summary.note = err.message;
    await store.setCompanyCheck(company.id, { status: `error: ${err.message}`.slice(0, 200) });
  }
  return summary;
}
