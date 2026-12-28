// The built-in reader: turns a pasted job post into listing fields with
// simple rules, without any AI service. It handles English, Arabic and the
// most common Malayalam words in the team's WhatsApp group. It is meant to
// fill the form quickly; the team checks every field before publishing.

import { CATEGORIES } from '../taxonomy.js';

// Role words, longest first, mapped to an English title and category.
const ROLES = [
  ['document controller', 'Document controller', 'doc_control'], ['document control', 'Document controller', 'doc_control'],
  ['government relations', 'Government relations officer', 'gov'], ['government relation', 'Government relations officer', 'gov'],
  ['executive assistant', 'Executive assistant', 'office'], ['administrative assistant', 'Administrative assistant', 'office'],
  ['admin assistant', 'Administrative assistant', 'office'], ['office manager', 'Office manager', 'office'],
  ['office boy', 'Office assistant', 'office'], ['data entry', 'Data entry clerk', 'office'],
  ['hr manager', 'HR manager', 'hr'], ['hr officer', 'HR officer', 'hr'], ['hr specialist', 'HR specialist', 'hr'],
  ['hr assistant', 'HR assistant', 'hr'], ['recruiter', 'Recruiter', 'hr'], ['payroll', 'Payroll officer', 'hr'],
  ['legal counsel', 'Legal counsel', 'legal'], ['lawyer', 'Lawyer', 'legal'], ['paralegal', 'Paralegal', 'legal'],
  ['operations manager', 'Operations manager', 'operations'], ['operations coordinator', 'Operations coordinator', 'operations'],
  ['logistics coordinator', 'Logistics coordinator', 'operations'], ['project coordinator', 'Project coordinator', 'coordinator'],
  ['coordinator', 'Coordinator', 'coordinator'], ['storekeeper', 'Storekeeper', 'operations'], ['store keeper', 'Storekeeper', 'operations'],
  ['warehouse', 'Warehouse worker', 'operations'],
  ['accountant', 'Accountant', 'accounting'], ['auditor', 'Auditor', 'accounting'], ['bookkeeper', 'Bookkeeper', 'accounting'],
  ['staff nurse', 'Staff nurse', 'medical'], ['nurse', 'Nurse', 'medical'], ['pharmacist', 'Pharmacist', 'medical'],
  ['dentist', 'Dentist', 'medical'], ['lab technician', 'Lab technician', 'medical'], ['physiotherapist', 'Physiotherapist', 'medical'],
  ['doctor', 'Doctor', 'medical'], ['receptionist', 'Receptionist', 'office'], ['secretary', 'Secretary', 'office'],
  ['data analyst', 'Data analyst', 'ai_data'], ['data scientist', 'Data scientist', 'ai_data'], ['machine learning', 'Machine learning engineer', 'ai_data'],
  ['data labelling', 'Data labelling specialist', 'ai_data'], ['data labeling', 'Data labelling specialist', 'ai_data'],
  ['software developer', 'Software developer', 'it'], ['web developer', 'Web developer', 'it'], ['developer', 'Developer', 'it'],
  ['it support', 'IT support', 'it'], ['graphic designer', 'Graphic designer', 'it'],
  ['sales executive', 'Sales executive', 'sales'], ['sales representative', 'Sales representative', 'sales'],
  ['salesman', 'Salesman', 'sales'], ['saleswoman', 'Saleswoman', 'sales'], ['sales staff', 'Sales staff', 'sales'],
  ['merchandiser', 'Merchandiser', 'sales'], ['cashier', 'Cashier', 'sales'], ['shop assistant', 'Shop assistant', 'sales'],
  ['house driver', 'House driver', 'driving'], ['heavy driver', 'Heavy driver', 'driving'], ['light driver', 'Light driver', 'driving'],
  ['delivery driver', 'Delivery driver', 'driving'], ['driver', 'Driver', 'driving'], ['delivery', 'Delivery rider', 'driving'],
  ['chef', 'Chef', 'hospitality'], ['cook', 'Cook', 'hospitality'], ['waiter', 'Waiter', 'hospitality'], ['barista', 'Barista', 'hospitality'],
  ['shawarma maker', 'Shawarma maker', 'hospitality'], ['baker', 'Baker', 'hospitality'], ['kitchen helper', 'Kitchen helper', 'hospitality'],
  ['housekeeping', 'Housekeeping staff', 'hospitality'],
  ['electrician', 'Electrician', 'technical'], ['plumber', 'Plumber', 'technical'], ['ac technician', 'AC technician', 'technical'],
  ['mechanic', 'Mechanic', 'technical'], ['technician', 'Technician', 'technical'], ['welder', 'Welder', 'technical'],
  ['carpenter', 'Carpenter', 'technical'], ['painter', 'Painter', 'technical'], ['mason', 'Mason', 'technical'],
  ['civil engineer', 'Civil engineer', 'technical'], ['engineer', 'Engineer', 'technical'], ['foreman', 'Foreman', 'technical'],
  ['security guard', 'Security guard', 'other'], ['cleaner', 'Cleaner', 'other'], ['helper', 'Helper', 'other'],
  ['labour', 'Labourer', 'other'], ['labor', 'Labourer', 'other'], ['tailor', 'Tailor', 'other'], ['teacher', 'Teacher', 'other'],
  // Arabic
  ['مراقب وثائق', 'Document controller', 'doc_control'], ['علاقات حكومية', 'Government relations officer', 'gov'],
  ['معقب', 'Government relations officer', 'gov'], ['مندوب', 'Government relations officer', 'gov'],
  ['مدير مكتب', 'Office manager', 'office'], ['سكرتيرة', 'Secretary', 'office'], ['سكرتير', 'Secretary', 'office'],
  ['موظف استقبال', 'Receptionist', 'office'], ['موظفة استقبال', 'Receptionist', 'office'], ['مدخل بيانات', 'Data entry clerk', 'office'],
  ['أخصائي موارد بشرية', 'HR specialist', 'hr'], ['موارد بشرية', 'HR officer', 'hr'], ['محامي', 'Lawyer', 'legal'],
  ['محاسب', 'Accountant', 'accounting'], ['ممرضة', 'Nurse', 'medical'], ['ممرض', 'Nurse', 'medical'], ['صيدلي', 'Pharmacist', 'medical'],
  ['طبيب', 'Doctor', 'medical'], ['منسق', 'Coordinator', 'coordinator'], ['كاشير', 'Cashier', 'sales'], ['بائع', 'Salesman', 'sales'],
  ['مبيعات', 'Sales representative', 'sales'], ['سائق', 'Driver', 'driving'], ['طباخ', 'Cook', 'hospitality'], ['شيف', 'Chef', 'hospitality'],
  ['كهربائي', 'Electrician', 'technical'], ['سباك', 'Plumber', 'technical'], ['فني', 'Technician', 'technical'], ['مهندس', 'Engineer', 'technical'],
  ['حارس أمن', 'Security guard', 'other'], ['عامل نظافة', 'Cleaner', 'other'],
  // Malayalam (the most common words in the group's posts)
  ['ഹൗസ് ഡ്രൈവർ', 'House driver', 'driving'], ['ഡ്രൈവർ', 'Driver', 'driving'], ['സെയിൽസ്മാൻ', 'Salesman', 'sales'],
  ['സെയിൽസ്', 'Sales staff', 'sales'], ['കാഷ്യർ', 'Cashier', 'sales'], ['അക്കൗണ്ടന്റ്', 'Accountant', 'accounting'],
  ['നഴ്സ്', 'Nurse', 'medical'], ['കുക്ക്', 'Cook', 'hospitality'], ['ഷെഫ്', 'Chef', 'hospitality'], ['ബാരിസ്റ്റ', 'Barista', 'hospitality'],
  ['വെയിറ്റർ', 'Waiter', 'hospitality'], ['ഇലക്ട്രീഷ്യൻ', 'Electrician', 'technical'], ['പ്ലംബർ', 'Plumber', 'technical'],
  ['മെക്കാനിക്ക്', 'Mechanic', 'technical'], ['ടെക്നീഷ്യൻ', 'Technician', 'technical'], ['ഹെൽപ്പർ', 'Helper', 'other'],
  ['ഡെലിവറി', 'Delivery rider', 'driving'], ['സ്റ്റോർ കീപ്പർ', 'Storekeeper', 'operations']
].sort((a, b) => b[0].length - a[0].length);

// District spellings people use, mapped to the district list.
const DISTRICT_WORDS = [
  ['al_rawdah', ['rawdah', 'rawda', 'rowdah', 'الروضة']], ['al_salamah', ['salamah', 'salama', 'السلامة']],
  ['al_hamra', ['hamra', 'hamraa', 'الحمراء']], ['obhur_north', ['north obhur', 'obhur north', 'abhur north', 'أبحر الشمالية']],
  ['obhur_south', ['south obhur', 'obhur south', 'أبحر الجنوبية']], ['al_safa', ['safa', 'الصفا']],
  ['al_zahra', ['zahra', 'الزهراء']], ['al_naeem', ['naeem', 'naim', 'النعيم']], ['al_andalus', ['andalus', 'الأندلس', 'الاندلس']],
  ['al_baghdadiyah', ['baghdadiyah', 'baghdadia', 'البغدادية']], ['al_balad', ['balad', 'البلد']],
  ['al_aziziyah', ['aziziyah', 'aziziya', 'azizia', 'العزيزية']], ['al_faisaliyah', ['faisaliyah', 'faisaliya', 'الفيصلية']],
  ['al_marwah', ['marwah', 'marwa', 'المروة']], ['al_nahdah', ['nahdah', 'nahda', 'النهضة']], ['al_shati', ['shati', 'shatee', 'الشاطئ']],
  ['al_basateen', ['basateen', 'البساتين']], ['al_muhammadiyah', ['muhammadiyah', 'mohammadiya', 'المحمدية']],
  ['al_rehab', ['rehab', 'rihab', 'الرحاب']], ['al_sulaimaniyah', ['sulaimaniyah', 'sulaimaniya', 'السليمانية']],
  ['al_khalidiyah', ['khalidiyah', 'khalidiya', 'الخالدية']], ['al_ruwais', ['ruwais', 'الرويس']], ['mushrifah', ['mushrifah', 'mushrifa', 'مشرفة']],
  ['al_bawadi', ['bawadi', 'البوادي']], ['al_nuzhah', ['nuzhah', 'nuzha', 'النزهة']], ['al_rabwah', ['rabwah', 'rabwa', 'الربوة']],
  ['al_hamdaniyah', ['hamdaniyah', 'hamdaniya', 'الحمدانية']], ['al_sanabel', ['sanabel', 'السنابل']], ['bani_malik', ['bani malik', 'بني مالك']],
  ['al_waziriyah', ['waziriyah', 'waziriya', 'الوزيرية']], ['al_jamiah', ['jamiah', 'jamia', 'الجامعة']], ['al_khumrah', ['khumrah', 'khumra', 'الخمرة']],
  ['industrial_city', ['industrial city', 'industrial area', 'المدينة الصناعية']], ['airport', ['airport', 'المطار']],
  ['thuwal', ['thuwal', 'kaust', 'ثول', 'كاوست']]
];

const LANGS = [
  ['ar', /[\u0600-\u06ff]/g], ['ml', /[\u0d00-\u0d7f]/g], ['hi', /[\u0900-\u097f]/g], ['bn', /[\u0980-\u09ff]/g], ['en', /[a-zA-Z]/g]
];

const PHONE_GLOBAL = /(?:\+|00)?\d[\d\s-]{7,}\d/g;
const EMAIL_GLOBAL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const URL_GLOBAL = /https?:\/\/[^\s)>\]]+/g;

export function detectLanguage(text) {
  let best = 'en';
  let max = 0;
  for (const [code, re] of LANGS) {
    const n = (text.match(re) || []).length * (code === 'en' ? 0.6 : 1);
    if (n > max) { max = n; best = code; }
  }
  return best;
}

/** Remove WhatsApp export headers and markers from a pasted message. */
export function cleanPost(text) {
  return String(text || '')
    .replace(/\u200e|\u200f|\u202a|\u202c/g, '')
    .replace(/^\[\d{1,2}\/\d{1,2}\/\d{2,4},? \d{1,2}:\d{2}(?::\d{2})?\s?(?:[AP]M)?\]\s[^:]{1,60}:\s?/gim, '')
    .replace(/^\d{1,2}\/\d{1,2}\/\d{2,4},? \d{1,2}:\d{2}\s?(?:[AP]M)?\s-\s[^:]{1,60}:\s?/gim, '')
    .replace(/<This message was edited>|\[?Forwarded\]?|Forwarded many times/gi, '')
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/\r/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function findContacts(text) {
  const phones = (text.match(PHONE_GLOBAL) || [])
    .map((p) => p.trim())
    .filter((p) => p.replace(/\D/g, '').length >= 9 && p.replace(/\D/g, '').length <= 15);
  const emails = text.match(EMAIL_GLOBAL) || [];
  return [...new Set([...phones, ...emails])];
}

function has(text, words) { return words.some((w) => text.includes(w)); }

export function classify(lower) {
  if (/chat\.whatsapp\.com|join (our|this|my) group|t\.me\//.test(lower)) return 'spam';
  if (has(lower, ['looking for job', 'looking for a job', 'looking for work', 'seeking job', 'seeking a job', 'need job', 'need a job',
    'job wanted', 'i am looking', 'my cv', 'my resume', 'أبحث عن عمل', 'ابحث عن عمل', 'أبحث عن وظيفة', 'ابحث عن وظيفة',
    'ജോലി ആവശ്യമുണ്ട്', 'ജോലി അന്വേഷിക്കുന്നു'])) return 'job_seeker';
  if (has(lower, ['shop for sale', 'for sale', 'takeover', 'take over', 'تقبيل', 'للبيع', 'investment opportunity', 'business opportunity'])) return 'business_offer';
  if (/\bvisas? (available|ready|for sale)\b|free visa|ready visa|visa ready|تأشيرة للبيع|فيزا للبيع/.test(lower)) return 'visa_offer';
  if (has(lower, ['psc notification', 'kerala psc', 'news:', 'ministry announced', 'warning to expats', 'عاجل'])) return 'news';
  return 'job';
}

function findRoles(text) {
  const lower = text.toLowerCase();
  const found = [];
  for (const [word, title, cat] of ROLES) {
    let from = 0;
    while (true) {
      const i = lower.indexOf(word, from);
      if (i < 0) break;
      const before = i === 0 ? ' ' : lower[i - 1];
      const after = lower[i + word.length] || ' ';
      const latin = /[a-z]/.test(word);
      const edge = !latin || (!/[a-z]/.test(before) && !/[a-z]/.test(after.replace(/s/, ' ')));
      const covered = found.some((f) => i >= f.at && i < f.at + f.len);
      if (edge && !covered) found.push({ at: i, len: word.length, title, cat });
      from = i + word.length;
    }
  }
  return found.sort((a, b) => a.at - b.at);
}

function headedTitle(text) {
  const m = text.match(/(?:position|job title|vacancy|post|role|urgently required|urgent requirement|required|hiring|we are hiring|wanted|مطلوب|وظيفة)\s*[:\-–]?\s*([^\n.,!:]{3,60})/i);
  if (!m) return null;
  const t = m[1].replace(/\b(for|in|at)\b.*$/i, '').replace(/[*_]/g, '').trim();
  if (t.length < 3 || /^\d/.test(t)) return null;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function findDistrict(lower) {
  for (const [id, words] of DISTRICT_WORDS) {
    for (const w of words) {
      if (/[a-z]/.test(w)) {
        const re = new RegExp(`(^|[^a-z])(al[- ])?${w.replace(/ /g, '[ -]')}([^a-z]|$)`);
        if (re.test(lower)) return id;
      } else if (lower.includes(w)) return id;
    }
  }
  return null;
}

export function findSalary(text) {
  const lower = text.toLowerCase();
  const money = '(?:sar|sr|s\\.r|riyals?|ريال|ر\\.س|rs)';
  const num = '(\\d{1,2}[,.]?\\d{3}|\\d{3,5})';
  const range = new RegExp(`${num}\\s*(?:-|–|to|الى|إلى|~)\\s*${num}\\s*${money}?`, 'i');
  const single = [
    new RegExp(`${money}\\s*[:.]?\\s*${num}`, 'i'),
    new RegExp(`${num}\\s*${money}`, 'i'),
    new RegExp(`(?:salary|sallary|سാലറി|സാലറി|راتب|الراتب|pay)\\s*[:\\-]?\\s*(?:${money}\\s*)?${num}`, 'i')
  ];
  const toN = (s) => Number(String(s).replace(/[,.]/g, ''));
  let min = null;
  let max = null;
  const salaryContext = /(salary|sallary|سാലറി|സാലറി|راتب|sar|riyal|ريال|pay)/i.test(lower);
  const r = lower.match(range);
  if (r && salaryContext) { min = toN(r[1]); max = toN(r[2]); }
  if (min === null) {
    for (const re of single) {
      const m = lower.match(re);
      if (m) { min = toN(m[1]); break; }
    }
  }
  if (min !== null && (min < 100 || min > 100000)) min = null;
  if (max !== null && (max < 100 || max > 100000)) max = null;
  let period = 'month';
  if (/per hour|\/ ?hr|\/ ?hour|hourly|بالساعة|للساعة/.test(lower)) period = 'hour';
  else if (/per task|per job|للمهمة/.test(lower)) period = 'task';
  return { salary_min: min, salary_max: max ?? null, pay_period: period };
}

function findEligibility(lower) {
  if (/saudi(s)? only|saudi nationals?|for saudis|saudization|سعوديين فقط|للسعوديين|سعودي الجنسية|سعودة/.test(lower)) return 'saudi_only';
  if (/saudi and (non-saudi|expat)|both saudi|saudis and expats|للسعوديين والمقيمين/.test(lower)) return 'all';
  if (/transfer|tanazul|تنازل|نقل كفالة|نقل الكفالة|ട്രാൻസ്ഫർ|transferable|iqama/.test(lower)) return 'expat';
  return null;
}

function findJobType(lower) {
  if (/freelance|gig\b|per task|عمل حر|مهمة مؤقتة/.test(lower)) return 'gig';
  if (/part[ -]?time|دوام جزئي|പാർട്ട് ടൈം/.test(lower)) return 'part_time';
  if (/work from home|remote|عن بعد/.test(lower)) return 'remote';
  if (/\bshifts?\b|night shift|ورديات|ഷിഫ്റ്റ്/.test(lower)) return 'shifts';
  return 'full_time';
}

function findExperience(lower) {
  if (/fresher|no experience|without experience|بدون خبرة|freshers/.test(lower)) return 'none';
  const m = lower.match(/(\d{1,2})\s*\+?\s*(?:-\s*\d+\s*)?(?:years?|yrs?|سنوات|سنة|വർഷ)/);
  if (m) return Number(m[1]) >= 3 ? '3_plus' : '1_3';
  return null;
}

function bulletLines(text) {
  return text.split('\n')
    .map((l) => l.trim())
    .filter((l) => /^([-•*▪➤✔✅◾️●]|\d{1,2}[.)])\s*\S/.test(l))
    .map((l) => l.replace(/^([-•*▪➤✔✅◾️●]|\d{1,2}[.)])\s*/, '').trim())
    .filter((l) => l.length > 2 && l.length < 140);
}

const REQ_WORDS = /must|should|required|requirement|license|licence|experience|degree|diploma|iqama|speak|language|knowledge|ability|skills?|age|nationality|valid|certif|خبرة|رخصة|شهادة|إقامة|يجيد/i;

function categoryFor(title, text) {
  const t = ` ${title.toLowerCase()} `;
  for (const c of CATEGORIES) if (c.kw.some((k) => t.includes(k))) return c.id;
  const all = ` ${text.toLowerCase()} `;
  for (const c of CATEGORIES) if (c.kw.some((k) => all.includes(k))) return c.id;
  return 'other';
}

/**
 * Read one post. Returns { kind, jobs: [fields...], contacts, language, notes }.
 * A post that lists several roles becomes several jobs sharing the rest.
 */
export function readPost(input) {
  const original = cleanPost(input);
  const contacts = findContacts(original);
  let text = original;
  for (const c of contacts) text = text.split(c).join(' ');
  const lower = text.toLowerCase();
  const language = detectLanguage(original);
  const kind = classify(lower);

  const salary = findSalary(text);
  const base = {
    company_name: findCompany(text),
    district: findDistrict(lower),
    eligibility: findEligibility(lower),
    job_type: findJobType(lower),
    experience: findExperience(lower),
    ...salary,
    allow_housing: /accommodation|housing|سكن|താമസം|room provided/.test(lower) ? 1 : 0,
    allow_transport: /transport|transportation|مواصلات|ട്രാൻസ്പോർട്ട്/.test(lower) ? 1 : 0,
    allow_food: /\bfood\b|meals|طعام|وجبات|ഭക്ഷണം/.test(lower) ? 1 : 0,
    uses_ai_tools: /\bai tools?\b|chatgpt|copilot|claude|generative ai/.test(lower) ? 1 : 0,
    apply_url: (original.match(URL_GLOBAL) || []).find((u) => /^https:/.test(u) && !/bit\.ly|tinyurl|wa\.me|chat\.whatsapp/.test(u)) || null,
    hours_en: findHours(text),
    original_lang: language,
    mentions_jeddah: /jeddah|jidda|jiddah|جدة|جده|ജിദ്ദ/i.test(original)
  };
  if (base.apply_url) base.apply_method = 'url';

  const roles = findRoles(text);
  const bullets = language === 'en' ? bulletLines(text) : [];
  const reqs = bullets.filter((l) => REQ_WORDS.test(l));
  const duties = bullets.filter((l) => !REQ_WORDS.test(l) && !findRoles(l).length);

  // Several roles listed on their own lines: one job per role.
  const roleLines = text.split('\n').filter((l) => {
    const r = findRoles(l);
    return r.length === 1 && l.replace(/[^\p{L}]/gu, '').length < 45;
  });
  const distinct = [...new Map(roleLines.map((l) => { const r = findRoles(l)[0]; return [r.title, r]; })).values()];

  const notes = [];
  let jobs;
  if (distinct.length >= 2) {
    jobs = distinct.slice(0, 8).map((r) => ({ ...base, title_en: r.title, category: r.cat, duties_en: '', reqs_en: reqs.slice(0, 5).join('\n') }));
    notes.push(`This post lists ${distinct.length} roles, so it became ${jobs.length} jobs.`);
  } else {
    const headed = language === 'en' ? headedTitle(text) : null;
    const first = roles[0];
    const title = (headed && headed.split(' ').length <= 6 ? headed : null) || first?.title || '';
    jobs = [{
      ...base,
      title_en: title,
      category: first?.cat || categoryFor(title, text),
      duties_en: duties.slice(0, 5).join('\n'),
      reqs_en: reqs.slice(0, 5).join('\n')
    }];
  }
  if (!base.salary_min) notes.push('Salary missing: ask the poster.');
  if (!base.district) notes.push(base.mentions_jeddah ? 'District missing: ask the poster.' : 'No district or Jeddah mention: check the location.');
  if (!base.eligibility) notes.push('Who can apply is not stated: ask the poster.');
  if (language !== 'en') notes.push('The post is not in English: check the title, and add the duties in English and Arabic.');
  if (contacts.length) notes.push('Contact details were moved to "Poster contact" and kept private.');

  for (const j of jobs) {
    j.original_text = original;
    j.poster_contact = contacts.join(', ');
    j.confidence = score(j);
    delete j.mentions_jeddah;
  }
  return { kind, jobs, contacts, language, notes, reader: 'rules' };
}

function findHours(text) {
  const line = text.split('\n').find((l) => /\b(\d{1,2})\s*(hours|hrs)\b|duty time|working hours|timing|shift\s*:|ساعات العمل|دوام من/i.test(l));
  if (!line) return null;
  const clean = line.replace(/^[^\p{L}\d]+/u, '').trim();
  return clean.length <= 80 && !/[\u0d00-\u0d7f]/.test(clean) ? clean : null;
}

function findCompany(text) {
  const m = text.match(/(?:company|employer|client|establishment|شركة|مؤسسة)\s*[:\-–]\s*([^\n,]{3,60})/i)
    || text.match(/(?:at|join)\s+([A-Z][\w&.'-]*(?:\s+[A-Z][\w&.'-]*){0,4}\s+(?:Company|Co\.|Group|Hospital|Clinic|Restaurant|Est\.|Trading|Contracting|Medical Center))/);
  return m ? m[1].trim() : null;
}

function score(j) {
  let s = 0;
  if (j.title_en) s += 0.3;
  if (j.district) s += 0.2;
  if (j.salary_min) s += 0.2;
  if (j.eligibility) s += 0.15;
  if (j.company_name) s += 0.15;
  return Math.round(s * 100) / 100;
}
