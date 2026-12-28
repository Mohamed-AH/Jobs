// Sample data for a first look. Every sample employer is made up and ends
// in "(sample)"; no phone numbers or names come from real posts.
// The watch-list companies are the starter list from the plan: real
// employers with their public careers pages, not watched until the team
// turns each one on.

export const watchList = [
  ['Dr. Soliman Fakeeh Hospital', 'مستشفى د. سليمان فقيه', 'healthcare', 'https://en.dsfhjeddah.fakeeh.care/career-vacancy/medical-director'],
  ['International Medical Center', 'المركز الطبي الدولي', 'healthcare', null],
  ['Saudi German Health', 'السعودي الألماني الصحية', 'healthcare', 'https://career.saudigermanhealth.com/departments/physicians-opportunities'],
  ['Nahdi Medical', 'النهدي الطبية', 'healthcare', null],
  ['Tamer Group', 'مجموعة تمر', 'healthcare', null],
  ['Abdul Latif Jameel', 'عبد اللطيف جميل', 'automotive', 'https://careers.alj.com/Mobility/job/Jeddah-KAUST/857173323/', 'List only roles outside its finance and lease-to-own business.'],
  ['Saudi Ground Services', 'الخدمات الأرضية السعودية', 'logistics', null],
  ['Catrion', 'كاتريون', 'logistics', 'https://careers.catrion.com/en/'],
  ['Saudia', 'السعودية', 'logistics', null],
  ['KAUST', 'كاوست', 'education', 'https://careers.kaust.edu.sa/KAUST/go/Administration-and-Support-Services-Jobs/2988801/'],
  ['Savola Group', 'مجموعة صافولا', 'food', null],
  ['Almarai', 'المراعي', 'food', 'https://www.almarai.com/en/careers'],
  ['Albaik', 'البيك', 'food', null],
  ['BinDawood Holding', 'بن داود القابضة', 'retail', null],
  ['Petromin', 'بترومين', 'automotive', null],
  ['Red Sea Gateway Terminal', 'محطة بوابة البحر الأحمر', 'logistics', null],
  ['Alesayi Holding', 'العيسائي القابضة', 'diversified', null],
  ['Zahid Group', 'مجموعة زاهد', 'diversified', 'https://www.zahid.com/'],
  ['Xenel Industries', 'زينل للصناعات', 'industrial', 'https://xenel.com/about-us/']
].map(([name_en, name_ar, industry, careers_url, notes]) => ({
  name_en, name_ar, industry, careers_url, notes: notes || 'From the starter watch list in the plan. Find its careers page and hiring system before turning on watching.',
  feed_type: careers_url ? 'page' : 'none', watch: 0, verified: 0
}));

export const sampleCompanies = [
  { key: 'noor', name_en: 'Al Noor Trading (sample)', name_ar: 'النور للتجارة (تجريبي)', industry: 'retail', verified: 1, about_en: 'A made-up trading company used to show how Dawam looks.', about_ar: 'شركة تجارية افتراضية لعرض شكل دوام.' },
  { key: 'redcoast', name_en: 'Red Coast Logistics (sample)', name_ar: 'الساحل الأحمر للخدمات اللوجستية (تجريبي)', industry: 'logistics', verified: 1 },
  { key: 'emc', name_en: 'Example Medical Centre (sample)', name_ar: 'المركز الطبي النموذجي (تجريبي)', industry: 'healthcare', verified: 1 },
  { key: 'harbour', name_en: 'Harbour Contracting (sample)', name_ar: 'المرفأ للمقاولات (تجريبي)', industry: 'construction', verified: 1 },
  { key: 'dental', name_en: 'Sample Dental Clinic (sample)', name_ar: 'عيادة الأسنان النموذجية (تجريبي)', industry: 'healthcare', verified: 0 },
  { key: 'ailab', name_en: 'Example AI Lab (sample)', name_ar: 'مختبر الذكاء الاصطناعي النموذجي (تجريبي)', industry: 'tech', verified: 1 },
  { key: 'broast', name_en: 'Sample Broast House (sample)', name_ar: 'بيت البروست النموذجي (تجريبي)', industry: 'food', verified: 1 },
  { key: 'pharmacy', name_en: 'Example Pharmacy (sample)', name_ar: 'الصيدلية النموذجية (تجريبي)', industry: 'healthcare', verified: 1, feed_type: 'greenhouse', feed_key: 'example-pharmacy-sample' },
  { key: 'motors', name_en: 'Sample Motors (sample)', name_ar: 'السيارات النموذجية (تجريبي)', industry: 'x_lease', verified: 0 }
];

// days: when it was published (days ago). status defaults to published.
export const sampleJobs = [
  {
    co: 'noor', days: 1, title_en: 'HR specialist', title_ar: 'أخصائي موارد بشرية', category: 'hr', job_type: 'full_time',
    district: 'al_rawdah', eligibility: 'saudi_only', salary_min: 7000, salary_max: 9000, allow_housing: 1, allow_transport: 1,
    hours_en: 'Sun–Thu, 8 am to 5 pm', hours_ar: 'من الأحد إلى الخميس، من 8 صباحاً إلى 5 مساءً', experience: '1_3',
    duties_en: 'Run hiring for shop and office roles\nKeep employee files and contracts up to date\nHandle Qiwa and GOSI updates\nWelcome and train new staff',
    duties_ar: 'إدارة التوظيف لوظائف المعارض والمكاتب\nتحديث ملفات الموظفين والعقود\nمتابعة تحديثات قوى والتأمينات الاجتماعية\nاستقبال الموظفين الجدد وتدريبهم',
    reqs_en: "Bachelor's degree in HR or business\nGood Arabic and English\nKnows the Saudi labour law",
    reqs_ar: 'بكالوريوس في الموارد البشرية أو إدارة الأعمال\nإجادة العربية والإنجليزية\nمعرفة بنظام العمل السعودي'
  },
  {
    co: 'redcoast', days: 2, title_en: 'Government relations officer', title_ar: 'مسؤول علاقات حكومية', category: 'gov', job_type: 'full_time',
    district: 'al_khumrah', eligibility: 'saudi_only', salary_min: 6500, salary_max: 8000, allow_transport: 1,
    hours_en: 'Sun–Thu, day shift', hours_ar: 'من الأحد إلى الخميس، دوام صباحي', experience: '1_3',
    duties_en: 'Follow up company files with government offices\nRenew licences and commercial registration\nHandle Muqeem and Absher business requests',
    duties_ar: 'متابعة معاملات الشركة لدى الجهات الحكومية\nتجديد التراخيص والسجل التجاري\nإنجاز طلبات مقيم وأبشر أعمال',
    reqs_en: 'Saudi driving licence\nTwo years in a similar role', reqs_ar: 'رخصة قيادة سعودية\nخبرة سنتين في وظيفة مماثلة'
  },
  {
    co: 'emc', days: 3, title_en: 'Staff nurse', title_ar: 'ممرض/ممرضة', category: 'medical', job_type: 'shifts',
    district: 'al_salamah', eligibility: 'all', salary_min: 5500, salary_max: 7500, allow_housing: 1, allow_transport: 1, licensed_ksa: 1,
    hours_en: 'Rotating 12-hour shifts', hours_ar: 'ورديات متناوبة 12 ساعة', experience: '1_3',
    duties_en: 'Care for patients in the outpatient clinics\nGive medicines and keep records\nSupport doctors during procedures',
    duties_ar: 'رعاية المرضى في العيادات الخارجية\nإعطاء الأدوية وتوثيق السجلات\nمساعدة الأطباء أثناء الإجراءات',
    reqs_en: 'Licensed by the Saudi Commission for Health Specialties\nBLS certificate', reqs_ar: 'ترخيص الهيئة السعودية للتخصصات الصحية\nشهادة الإنعاش القلبي الأساسي',
    question: 'Do you hold a valid Saudi nursing licence?'
  },
  {
    co: 'noor', days: 4, title_en: 'Accountant', title_ar: 'محاسب', category: 'accounting', job_type: 'full_time',
    district: 'al_rawdah', eligibility: 'all', salary_min: 6000, salary_max: 8000, uses_ai_tools: 1,
    hours_en: 'Sun–Thu, 9 am to 6 pm', hours_ar: 'من الأحد إلى الخميس، من 9 صباحاً إلى 6 مساءً', experience: '3_plus',
    duties_en: 'Keep the books and monthly closing\nPrepare VAT returns\nUse AI tools to match invoices and payments',
    duties_ar: 'مسك الدفاتر والإقفال الشهري\nإعداد إقرارات ضريبة القيمة المضافة\nاستخدام أدوات الذكاء الاصطناعي لمطابقة الفواتير والمدفوعات',
    reqs_en: 'Three years of accounting in Saudi Arabia\nKnows Zakat and VAT rules', reqs_ar: 'ثلاث سنوات خبرة محاسبية في السعودية\nمعرفة بأنظمة الزكاة وضريبة القيمة المضافة'
  },
  {
    co: 'harbour', days: 5, title_en: 'Document controller', title_ar: 'مراقب وثائق', category: 'doc_control', job_type: 'full_time',
    district: 'industrial_city', eligibility: 'expat', salary_min: 5000, salary_max: 6000, allow_housing: 1,
    hours_en: 'Sat–Thu, 7 am to 4 pm', hours_ar: 'من السبت إلى الخميس، من 7 صباحاً إلى 4 مساءً', experience: '1_3',
    duties_en: 'Register and file project drawings and letters\nTrack document approvals\nKeep the archive in order',
    duties_ar: 'تسجيل وأرشفة مخططات المشاريع والخطابات\nمتابعة اعتماد المستندات\nتنظيم الأرشيف',
    reqs_en: 'Transferable iqama\nGood with Excel and Aconex or a similar system', reqs_ar: 'إقامة قابلة للنقل\nإجادة إكسل وأنظمة إدارة الوثائق'
  },
  {
    co: 'dental', days: 6, title_en: 'Office manager', title_ar: 'مدير مكتب', category: 'office', job_type: 'full_time',
    district: 'al_andalus', eligibility: 'saudi_only', salary_min: 7000, salary_max: 8500,
    hours_en: 'Sat–Thu, afternoon and evening', hours_ar: 'من السبت إلى الخميس، فترة مسائية', experience: '1_3',
    duties_en: 'Run the front office and the appointment book\nOrder supplies and pay suppliers\nLead the reception team',
    duties_ar: 'إدارة الاستقبال وجدول المواعيد\nطلب المستلزمات ومتابعة الموردين\nقيادة فريق الاستقبال',
    reqs_en: 'Two years managing an office or clinic', reqs_ar: 'خبرة سنتين في إدارة مكتب أو عيادة'
  },
  {
    co: 'redcoast', days: 7, title_en: 'Operations coordinator', title_ar: 'منسق عمليات', category: 'operations', job_type: 'full_time',
    district: 'airport', eligibility: 'all', salary_min: 6000, salary_max: 7000, allow_transport: 1,
    hours_en: 'Rotating day and evening shifts', hours_ar: 'ورديات صباحية ومسائية', experience: '1_3',
    duties_en: 'Plan daily deliveries and drivers\nTrack shipments and fix delays\nReport to the operations manager',
    duties_ar: 'تخطيط التوصيلات والسائقين يومياً\nمتابعة الشحنات ومعالجة التأخير\nرفع التقارير لمدير العمليات',
    reqs_en: 'Good English and Arabic\nComfortable with spreadsheets', reqs_ar: 'إجادة الإنجليزية والعربية\nإجادة جداول البيانات'
  },
  {
    co: 'ailab', days: 2, title_en: 'Arabic data labelling specialist', title_ar: 'أخصائي تصنيف بيانات عربية', category: 'ai_data', job_type: 'gig',
    district: 'remote', eligibility: 'saudi_only', salary_min: 60, salary_max: 80, pay_period: 'hour', gig_route: 'flexible', gig_duration: '4 weeks, about 20 hours a week',
    hours_en: 'Flexible hours', hours_ar: 'ساعات مرنة', experience: 'none',
    duties_en: 'Review and label Arabic text for AI training\nCheck AI answers for accuracy and tone\nFlag unclear examples',
    duties_ar: 'مراجعة النصوص العربية وتصنيفها لتدريب الذكاء الاصطناعي\nتقييم دقة إجابات الذكاء الاصطناعي وأسلوبها\nالإشارة إلى الأمثلة غير الواضحة',
    reqs_en: 'Excellent written Arabic\nA laptop and a steady connection', reqs_ar: 'إتقان الكتابة بالعربية\nجهاز حاسوب واتصال ثابت'
  },
  {
    co: 'broast', days: 1, title_en: 'Cashier', title_ar: 'كاشير', category: 'sales', job_type: 'full_time',
    district: 'al_safa', eligibility: 'expat', salary_min: 3000, salary_max: 3800, allow_housing: 1, allow_food: 1,
    hours_en: 'Evening shift, Sat–Thu', hours_ar: 'وردية مسائية، من السبت إلى الخميس', experience: '1_3',
    duties_en: 'Take orders and payments at the counter\nHandle delivery-app orders\nClose the till at the end of the shift',
    duties_ar: 'استقبال الطلبات والمدفوعات\nمتابعة طلبات تطبيقات التوصيل\nإقفال الصندوق نهاية الوردية',
    reqs_en: 'Cashier experience in a restaurant\nBasic Arabic and English\nTransferable iqama', reqs_ar: 'خبرة كاشير في مطعم\nعربي وإنجليزي أساسي\nإقامة قابلة للنقل'
  },
  {
    co: null, company_name: 'Private employer', days: 3, title_en: 'House driver (2-month leave cover)', title_ar: 'سائق خاص (بديل إجازة لمدة شهرين)', category: 'driving', job_type: 'full_time',
    district: 'obhur_north', eligibility: 'expat', salary_min: 2500, allow_housing: 1, allow_food: 1,
    hours_en: 'School runs and family errands', hours_ar: 'توصيل المدارس ومشاوير العائلة', experience: '1_3',
    duties_en: 'Drive the family safely around Jeddah\nKeep the car clean and serviced',
    duties_ar: 'قيادة السيارة بالعائلة داخل جدة بأمان\nالعناية بنظافة السيارة وصيانتها',
    reqs_en: 'Valid Saudi driving licence\nTransferable iqama', reqs_ar: 'رخصة قيادة سعودية سارية\nإقامة قابلة للنقل',
    source: 'whatsapp', poster_confirmed: 1
  },
  {
    co: 'harbour', days: 8, title_en: 'Legal counsel', title_ar: 'مستشار قانوني', category: 'legal', job_type: 'full_time',
    district: 'al_hamra', eligibility: 'saudi_only', salary_min: 14000, salary_max: 18000, allow_housing: 1, allow_transport: 1,
    hours_en: 'Sun–Thu, office hours', hours_ar: 'من الأحد إلى الخميس، دوام مكتبي', experience: '3_plus',
    duties_en: 'Review contracts with clients and subcontractors\nHandle labour cases and disputes\nAdvise managers on Saudi regulations',
    duties_ar: 'مراجعة العقود مع العملاء ومقاولي الباطن\nمتابعة القضايا العمالية والنزاعات\nتقديم المشورة للإدارة حول الأنظمة السعودية',
    reqs_en: 'Licensed lawyer in Saudi Arabia\nFive years of practice', reqs_ar: 'محامٍ مرخص في السعودية\nخبرة خمس سنوات'
  },
  {
    co: 'emc', days: 9, title_en: 'Medical secretary', title_ar: 'سكرتير طبي', category: 'office', job_type: 'full_time',
    district: 'al_salamah', eligibility: 'saudi_only', salary_min: 5000, salary_max: 6000, allow_transport: 1,
    hours_en: 'Two shifts, Sat–Thu', hours_ar: 'فترتان، من السبت إلى الخميس', experience: 'none',
    duties_en: 'Book patient appointments\nManage files and insurance approvals\nAnswer calls in Arabic and English',
    duties_ar: 'حجز مواعيد المرضى\nإدارة الملفات وموافقات التأمين الطبي\nالرد على الاتصالات بالعربية والإنجليزية',
    reqs_en: 'High school or diploma\nGood with computers', reqs_ar: 'ثانوية عامة أو دبلوم\nإجادة استخدام الحاسب'
  },
  {
    co: 'pharmacy', days: 2, title_en: 'Pharmacist', title_ar: 'صيدلي', category: 'medical', job_type: 'shifts',
    district: 'al_zahra', eligibility: 'all', salary_hidden: 1, licensed_ksa: 1, experience: '1_3',
    duties_en: 'Dispense prescriptions and advise patients\nManage stock and expiry dates',
    duties_ar: 'صرف الوصفات الطبية وتقديم المشورة للمرضى\nإدارة المخزون وتواريخ الصلاحية',
    reqs_en: 'Licensed pharmacist in Saudi Arabia', reqs_ar: 'صيدلي مرخص في السعودية',
    source: 'company_site', apply_method: 'url', apply_url: 'https://example.com/careers/pharmacist', external_id: 'sample-ph-1'
  },
  // For the admin: waiting for review, drafts, and one expired.
  {
    co: null, company_name: 'Sample Hotel (sample)', status: 'review', title_en: 'Receptionist', title_ar: 'موظف استقبال', category: 'hospitality', job_type: 'shifts',
    district: 'al_shati', eligibility: 'all', salary_min: 4500, salary_max: 5500, hours_en: 'Rotating shifts',
    duties_en: 'Check guests in and out\nAnswer guest questions', reqs_en: 'Good English\nHotel experience preferred', source: 'affiliate', source_ref: 'Affiliate: sample partner'
  },
  {
    co: null, status: 'draft', title_en: 'House driver', category: 'driving', job_type: 'full_time', eligibility: 'expat', salary_min: 2500,
    source: 'whatsapp', poster_contact: '[number hidden in the sample]', original_lang: 'ml',
    original_text: 'ജിദ്ദയിൽ രണ്ടുമാസത്തേക്ക് ഹൗസ് ഡ്രൈവർ ലീവ് വേക്കൻസി ഉണ്ട് സാലറി 2500 താല്പര്യമുള്ളവർ [number hidden] എന്ന വാട്സാപ്പ് നമ്പറിൽ ബന്ധപെടുക'
  },
  {
    co: 'motors', status: 'draft', title_en: 'Sales executive, lease-to-own cars', category: 'sales', job_type: 'full_time',
    district: 'al_marwah', eligibility: 'saudi_only', salary_min: 6000, salary_max: 9000, duties_en: 'Sell lease-to-own car plans to customers', source: 'affiliate'
  },
  {
    co: 'noor', days: 35, status: 'expired', title_en: 'Store keeper', title_ar: 'أمين مستودع', category: 'operations', job_type: 'full_time',
    district: 'industrial_city', eligibility: 'expat', salary_min: 3500, salary_max: 4200, duties_en: 'Receive and issue stock'
  }
];

// A post to try in Quick add during the preview. Made up for the demo.
export const demoPost = `*URGENT REQUIREMENT* 📢
Required for a clinic in Jeddah, Al Rawdah district:

1. Medical receptionist
2. Accountant

Salary 5000 - 6500 SAR + transport
Saudi and expats with transferable iqama can apply
Duty time: 9 am to 5 pm, Sat to Thu
Send CV on WhatsApp: 05X XXX XXXX (sample)`;
