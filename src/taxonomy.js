// Fixed lists the whole site shares: categories, job types, who can apply,
// gig routes and Jeddah districts. Each entry has English and Arabic labels.
// Keywords help the rule-based reader guess a category from free text.

export const CATEGORIES = [
  { id: 'hr', en: 'HR', ar: 'الموارد البشرية', kw: ['hr ', 'human resource', 'recruit', 'talent acquisition', 'payroll officer', 'موارد بشرية', 'توظيف'] },
  { id: 'legal', en: 'Legal', ar: 'قانوني', kw: ['legal', 'lawyer', 'counsel', 'paralegal', 'محامي', 'قانوني', 'مستشار قانوني'] },
  { id: 'gov', en: 'Government relations', ar: 'علاقات حكومية', kw: ['government relation', 'gro', 'mandoob', 'pro officer', 'liaison', 'معقب', 'علاقات حكومية', 'مندوب'] },
  { id: 'medical', en: 'Medical', ar: 'طبي', kw: ['nurse', 'doctor', 'physician', 'pharmac', 'dentist', 'dental', 'clinic', 'hospital', 'medical', 'lab tech', 'radiolog', 'ممرض', 'طبيب', 'صيدل', 'نഴ്സ്'] },
  { id: 'accounting', en: 'Accounting', ar: 'المحاسبة', kw: ['accountant', 'accounting', 'auditor', 'bookkeep', 'finance officer', 'cashier supervisor', 'محاسب', 'അക്കൗണ്ടന്റ്'] },
  { id: 'doc_control', en: 'Document control', ar: 'التحكم بالوثائق', kw: ['document control', 'doc controller', 'records', 'archiv', 'مراقب وثائق'] },
  { id: 'operations', en: 'Operations', ar: 'العمليات', kw: ['operations', 'ops ', 'logistics coordinator', 'supply chain', 'warehouse supervisor', 'عمليات'] },
  { id: 'coordinator', en: 'Coordinator', ar: 'منسق', kw: ['coordinator', 'منسق'] },
  { id: 'office', en: 'Office and admin', ar: 'إدارة ومكاتب', kw: ['office manager', 'secretary', 'admin', 'receptionist', 'executive assistant', 'data entry', 'سكرتير', 'مدير مكتب', 'إداري', 'استقبال'] },
  { id: 'ai_data', en: 'AI and data', ar: 'الذكاء الاصطناعي والبيانات', kw: ['machine learning', ' ai ', 'artificial intelligence', 'data scien', 'data analyst', 'data label', 'prompt', 'llm', 'ذكاء اصطناعي', 'بيانات'] },
  { id: 'sales', en: 'Sales and retail', ar: 'المبيعات والتجزئة', kw: ['sales', 'salesman', 'shop', 'retail', 'merchandis', 'cashier', 'مبيعات', 'بائع', 'كاشير', 'സെയിൽസ്'] },
  { id: 'hospitality', en: 'Hospitality and food', ar: 'الضيافة والمطاعم', kw: ['cook', 'chef', 'waiter', 'barista', 'restaurant', 'hotel', 'housekeep', 'kitchen', 'shawarma', 'طباخ', 'مطعم', 'فندق', 'കുക്ക്'] },
  { id: 'driving', en: 'Driving and delivery', ar: 'القيادة والتوصيل', kw: ['driver', 'delivery', 'courier', 'heavy license', 'سائق', 'توصيل', 'ഡ്രൈവർ'] },
  { id: 'technical', en: 'Engineering and trades', ar: 'الهندسة والحرف', kw: ['engineer', 'technician', 'electrician', 'plumber', 'mechanic', 'ac tech', 'welder', 'carpenter', 'مهندس', 'فني', 'كهربائي', 'ഇലക്ട്രീഷ്യൻ'] },
  { id: 'it', en: 'IT and software', ar: 'تقنية المعلومات', kw: ['developer', 'software', 'it support', 'network', 'programmer', 'web design', 'مطور', 'تقنية معلومات'] },
  { id: 'other', en: 'Other', ar: 'أخرى', kw: [] }
];

// Shortcut chips on the home page, in the order the plan gives.
export const HOME_CHIPS = ['hr', 'legal', 'gov', 'medical', 'accounting', 'office', 'ai_data'];

export const JOB_TYPES = [
  { id: 'full_time', en: 'Full time', ar: 'دوام كامل' },
  { id: 'part_time', en: 'Part time', ar: 'دوام جزئي' },
  { id: 'shifts', en: 'Shifts', ar: 'ورديات' },
  { id: 'remote', en: 'Remote', ar: 'عن بعد' },
  { id: 'gig', en: 'Gig', ar: 'عمل مؤقت' }
];

// Who can apply. "Saudi / expat / both" in the team's words.
export const ELIGIBILITY = [
  { id: 'saudi_only', en: 'Saudi nationals only', ar: 'للسعوديين فقط', short_en: 'Saudi only', short_ar: 'سعودي فقط' },
  { id: 'all', en: 'Open to Saudis and expats', ar: 'للسعوديين والمقيمين', short_en: 'Saudis and expats', short_ar: 'سعودي ومقيم' },
  { id: 'expat', en: 'Expats welcome, iqama transfer OK', ar: 'للمقيمين، نقل الكفالة متاح', short_en: 'Expats, iqama transfer OK', short_ar: 'مقيم، نقل كفالة' }
];

// Legal routes for gigs. Saudi rules decide who can take one.
export const GIG_ROUTES = [
  { id: 'freelance_doc', en: 'Freelance work document (Saudi citizens)', ar: 'وثيقة العمل الحر (للسعوديين)', saudiOnly: true },
  { id: 'flexible', en: 'Flexible hourly work contract (Saudi citizens)', ar: 'العمل المرن بالساعة (للسعوديين)', saudiOnly: true },
  { id: 'employer', en: "Through the worker's current employer", ar: 'عن طريق صاحب العمل الحالي', saudiOnly: false }
];

export const PAY_PERIODS = [
  { id: 'month', en: 'a month', ar: 'شهرياً' },
  { id: 'hour', en: 'an hour', ar: 'للساعة' },
  { id: 'task', en: 'a task', ar: 'للمهمة' }
];

export const EXPERIENCE = [
  { id: 'none', en: 'No experience needed', ar: 'بدون خبرة' },
  { id: '1_3', en: '1 to 3 years', ar: 'من سنة إلى 3 سنوات' },
  { id: '3_plus', en: '3 years or more', ar: '3 سنوات أو أكثر' }
];

export const SOURCES = [
  { id: 'whatsapp', en: 'WhatsApp group (entered by the team)', ar: 'مجموعة واتساب' },
  { id: 'affiliate', en: 'Affiliate suggestion', ar: 'اقتراح من شريك' },
  { id: 'company_site', en: "Company's own website", ar: 'موقع الشركة' },
  { id: 'employer', en: 'Sent by the employer', ar: 'من صاحب العمل' },
  { id: 'team', en: 'Entered by the team', ar: 'أدخله الفريق' }
];

// Industries the content policy excludes. Companies carry one industry.
export const INDUSTRIES = [
  { id: 'healthcare', en: 'Healthcare', ar: 'الرعاية الصحية' },
  { id: 'retail', en: 'Retail and supermarkets', ar: 'التجزئة' },
  { id: 'food', en: 'Food and restaurants', ar: 'الأغذية والمطاعم' },
  { id: 'hospitality', en: 'Hotels and hospitality', ar: 'الفنادق والضيافة' },
  { id: 'logistics', en: 'Logistics, ports and aviation', ar: 'الخدمات اللوجستية والطيران' },
  { id: 'industrial', en: 'Industrial and manufacturing', ar: 'الصناعة' },
  { id: 'construction', en: 'Construction and engineering', ar: 'البناء والهندسة' },
  { id: 'education', en: 'Education', ar: 'التعليم' },
  { id: 'automotive', en: 'Automotive (no lease-to-own)', ar: 'السيارات' },
  { id: 'tech', en: 'Technology', ar: 'التقنية' },
  { id: 'professional', en: 'Professional services', ar: 'الخدمات المهنية' },
  { id: 'diversified', en: 'Diversified group', ar: 'مجموعة متنوعة' },
  { id: 'government', en: 'Government and semi-government', ar: 'حكومي وشبه حكومي' },
  { id: 'private', en: 'Private employer (household)', ar: 'صاحب عمل فرد' },
  { id: 'other', en: 'Other', ar: 'أخرى' },
  // Excluded by the content policy: listed so the team can mark a company,
  // which stops all its jobs from being listed.
  { id: 'x_bank', en: 'Banking and interest-based finance (excluded)', ar: 'البنوك والتمويل الربوي (مستبعد)', excluded: true },
  { id: 'x_insurance', en: 'Conventional insurance (excluded)', ar: 'التأمين التجاري (مستبعد)', excluded: true },
  { id: 'x_lease', en: 'Lease-to-own or rent-to-own sales (excluded)', ar: 'التأجير المنتهي بالتمليك (مستبعد)', excluded: true },
  { id: 'x_tobacco', en: 'Tobacco and shisha (excluded)', ar: 'التبغ والشيشة (مستبعد)', excluded: true },
  { id: 'x_entertainment', en: 'Music and entertainment (excluded)', ar: 'الموسيقى والترفيه (مستبعد)', excluded: true }
];

// Jeddah districts, plus Thuwal for KAUST and two catch-alls.
export const DISTRICTS = [
  ['al_rawdah', 'Al Rawdah', 'الروضة'],
  ['al_salamah', 'Al Salamah', 'السلامة'],
  ['al_hamra', 'Al Hamra', 'الحمراء'],
  ['obhur_north', 'Obhur North', 'أبحر الشمالية'],
  ['obhur_south', 'Obhur South', 'أبحر الجنوبية'],
  ['al_safa', 'Al Safa', 'الصفا'],
  ['al_zahra', 'Al Zahra', 'الزهراء'],
  ['al_naeem', 'Al Naeem', 'النعيم'],
  ['al_andalus', 'Al Andalus', 'الأندلس'],
  ['al_baghdadiyah', 'Al Baghdadiyah', 'البغدادية'],
  ['al_balad', 'Al Balad', 'البلد'],
  ['al_aziziyah', 'Al Aziziyah', 'العزيزية'],
  ['al_faisaliyah', 'Al Faisaliyah', 'الفيصلية'],
  ['al_marwah', 'Al Marwah', 'المروة'],
  ['al_nahdah', 'Al Nahdah', 'النهضة'],
  ['al_shati', 'Al Shati', 'الشاطئ'],
  ['al_basateen', 'Al Basateen', 'البساتين'],
  ['al_muhammadiyah', 'Al Muhammadiyah', 'المحمدية'],
  ['al_rehab', 'Al Rehab', 'الرحاب'],
  ['al_sulaimaniyah', 'Al Sulaimaniyah', 'السليمانية'],
  ['al_khalidiyah', 'Al Khalidiyah', 'الخالدية'],
  ['al_ruwais', 'Al Ruwais', 'الرويس'],
  ['mushrifah', 'Mushrifah', 'مشرفة'],
  ['al_bawadi', 'Al Bawadi', 'البوادي'],
  ['al_nuzhah', 'Al Nuzhah', 'النزهة'],
  ['al_rabwah', 'Al Rabwah', 'الربوة'],
  ['al_hamdaniyah', 'Al Hamdaniyah', 'الحمدانية'],
  ['al_sanabel', 'Al Sanabel', 'السنابل'],
  ['bani_malik', 'Bani Malik', 'بني مالك'],
  ['al_waziriyah', 'Al Waziriyah', 'الوزيرية'],
  ['al_jamiah', 'Al Jamiah', 'الجامعة'],
  ['al_khumrah', 'Al Khumrah', 'الخمرة'],
  ['industrial_city', 'Industrial City', 'المدينة الصناعية'],
  ['airport', 'Airport area', 'منطقة المطار'],
  ['thuwal', 'Thuwal (KAUST)', 'ثول (كاوست)'],
  ['multiple', 'Several districts', 'عدة أحياء'],
  ['remote', 'Remote', 'عن بعد']
].map(([id, en, ar]) => ({ id, en, ar }));

const index = (list) => Object.fromEntries(list.map((x) => [x.id, x]));
export const BY_ID = {
  category: index(CATEGORIES),
  jobType: index(JOB_TYPES),
  eligibility: index(ELIGIBILITY),
  gigRoute: index(GIG_ROUTES),
  payPeriod: index(PAY_PERIODS),
  experience: index(EXPERIENCE),
  source: index(SOURCES),
  industry: index(INDUSTRIES),
  district: index(DISTRICTS)
};

/** Label of an item in the given language, or '' when unknown. */
export function label(kind, id, lang = 'en') {
  const item = BY_ID[kind]?.[id];
  if (!item) return '';
  return lang === 'ar' ? item.ar : item.en;
}
