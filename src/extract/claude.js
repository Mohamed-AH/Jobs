// The AI reader: asks Claude to turn a post (text or a flyer photo) into
// listing fields. Used only when ANTHROPIC_API_KEY is set; otherwise the
// built-in rule reader does the job. Phone numbers and emails are taken
// out before the text is sent, and stay in the private "Poster contact".

import Anthropic from '@anthropic-ai/sdk';
import { CATEGORIES, DISTRICTS, ELIGIBILITY, EXPERIENCE, GIG_ROUTES, JOB_TYPES, PAY_PERIODS } from '../taxonomy.js';

export const DEFAULT_MODEL = 'claude-opus-5-6';

const ids = (list) => list.map((x) => x.id);
const nullable = (schema) => ({ anyOf: [schema, { type: 'null' }] });
const str = { type: 'string' };
const strList = { type: 'array', items: str };

const JOB_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'title_en', 'title_ar', 'company_name', 'category', 'job_type', 'district', 'eligibility', 'salary_min', 'salary_max',
    'pay_period', 'allow_housing', 'allow_transport', 'allow_food', 'hours_en', 'hours_ar', 'experience', 'duties_en',
    'duties_ar', 'reqs_en', 'reqs_ar', 'uses_ai_tools', 'gig_route', 'apply_url', 'notes'
  ],
  properties: {
    title_en: str,
    title_ar: str,
    company_name: nullable(str),
    category: { type: 'string', enum: ids(CATEGORIES) },
    job_type: { type: 'string', enum: ids(JOB_TYPES) },
    district: nullable({ type: 'string', enum: ids(DISTRICTS) }),
    eligibility: nullable({ type: 'string', enum: ids(ELIGIBILITY) }),
    salary_min: nullable({ type: 'integer' }),
    salary_max: nullable({ type: 'integer' }),
    pay_period: { type: 'string', enum: ids(PAY_PERIODS) },
    allow_housing: { type: 'boolean' },
    allow_transport: { type: 'boolean' },
    allow_food: { type: 'boolean' },
    hours_en: nullable(str),
    hours_ar: nullable(str),
    experience: nullable({ type: 'string', enum: ids(EXPERIENCE) }),
    duties_en: strList,
    duties_ar: strList,
    reqs_en: strList,
    reqs_ar: strList,
    uses_ai_tools: { type: 'boolean' },
    gig_route: nullable({ type: 'string', enum: ids(GIG_ROUTES) }),
    apply_url: nullable(str),
    notes: strList
  }
};

const OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['kind', 'language', 'jobs'],
  properties: {
    kind: { type: 'string', enum: ['job', 'job_seeker', 'visa_offer', 'business_offer', 'news', 'spam'] },
    language: { type: 'string' },
    jobs: { type: 'array', items: JOB_SCHEMA }
  }
};

const SYSTEM = `You read job posts for Dawam, a job board for Jeddah, Saudi Arabia, and fill in listing fields for the team to check.
Posts come from a WhatsApp group (often forwarded, in English, Arabic, Malayalam, Urdu, Hindi or a mix), from affiliates, from company career pages and from flyer photos.

How to fill the fields:
- First decide what the post is: "job" (an employer hiring), "job_seeker" (a person looking for work), "visa_offer" (selling or offering visas), "business_offer" (shop sales, takeovers, investment or partnership), "news" (notices, announcements) or "spam" (group invites, unrelated). Only a "job" gets entries in jobs; otherwise return an empty jobs list.
- One entry per distinct role. If a post lists several roles, return one entry for each, sharing the common details.
- Write title_en and title_ar as short, plain job titles. Translate duties and requirements into English (duties_en, reqs_en) and Modern Standard Arabic with a Saudi feel (duties_ar, reqs_ar): three to five short lines each, only from what the post says. Never invent facts.
- Leave a field null when the post does not say it. Use salary_min and salary_max in SAR; a single figure goes in salary_min. Use pay_period "hour" or "task" only when the post says so.
- eligibility: "saudi_only" for Saudi nationals only, "expat" when it is for residents or mentions iqama or sponsorship transfer, "all" when both are welcome.
- district: pick from the allowed list only when the post names that Jeddah district. Use "remote" only for remote work.
- Never copy phone numbers, emails or names of private people into any field. Contacts have already been replaced with [contact].
- Put in notes anything the team should check: missing salary or district, age, nationality or gender preferences, fees or deposits asked of applicants, a location outside Jeddah, or anything that looks like a scam.`;

/**
 * Read a post with Claude. `text` has contacts removed already.
 * `image` is optional: { data: base64, media_type }.
 */
export async function readWithClaude({ apiKey, model, text, image }) {
  const client = new Anthropic({ apiKey });
  const content = [];
  if (image) content.push({ type: 'image', source: { type: 'base64', media_type: image.media_type, data: image.data } });
  content.push({ type: 'text', text: text ? `The post:\n\n${text}` : 'The post is the image above.' });

  const response = await client.beta.messages.create({
    model: model || DEFAULT_MODEL,
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: OUTPUT_SCHEMA } },
    system: SYSTEM,
    messages: [{ role: 'user', content }]
  });

  if (response.stop_reason !== 'end_turn') {
    throw new Error(`The AI reader stopped early (${response.stop_reason}).`);
  }
  const block = response.content.find((b) => b.type === 'text');
  if (!block) throw new Error('The AI reader returned no fields.');
  const parsed = JSON.parse(block.text);
  return {
    kind: parsed.kind,
    language: parsed.language,
    jobs: parsed.jobs.map(toFields),
    notes: [...new Set(parsed.jobs.flatMap((j) => j.notes || []))],
    reader: 'claude'
  };
}

function toFields(j) {
  const lines = (a) => (Array.isArray(a) ? a.filter(Boolean).join('\n') : '');
  const bool = (v) => (v ? 1 : 0);
  return {
    title_en: j.title_en || '',
    title_ar: j.title_ar || '',
    company_name: j.company_name || null,
    category: j.category || 'other',
    job_type: j.job_type || 'full_time',
    district: j.district || null,
    eligibility: j.eligibility || null,
    salary_min: j.salary_min ?? null,
    salary_max: j.salary_max ?? null,
    pay_period: j.pay_period || 'month',
    allow_housing: bool(j.allow_housing),
    allow_transport: bool(j.allow_transport),
    allow_food: bool(j.allow_food),
    hours_en: j.hours_en || null,
    hours_ar: j.hours_ar || null,
    experience: j.experience || null,
    duties_en: lines(j.duties_en),
    duties_ar: lines(j.duties_ar),
    reqs_en: lines(j.reqs_en),
    reqs_ar: lines(j.reqs_ar),
    uses_ai_tools: bool(j.uses_ai_tools),
    gig_route: j.gig_route || null,
    apply_url: j.apply_url && /^https:\/\//.test(j.apply_url) ? j.apply_url : null
  };
}
