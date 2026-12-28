-- Dawam database: first version.
-- Times are ISO 8601 strings in UTC. Lists (duties, requirements) are stored
-- as text with one item per line.

CREATE TABLE companies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_ar TEXT,
  industry TEXT NOT NULL DEFAULT 'other',
  website TEXT,
  careers_url TEXT,
  -- How the watch list reads this company: none, greenhouse, lever, jsonld or page
  feed_type TEXT NOT NULL DEFAULT 'none',
  feed_key TEXT,
  watch INTEGER NOT NULL DEFAULT 0,
  verified INTEGER NOT NULL DEFAULT 0,
  cr_number TEXT,
  about_en TEXT,
  about_ar TEXT,
  notes TEXT,
  last_checked_at TEXT,
  last_status TEXT,
  last_hash TEXT,
  last_text TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  -- draft, review, published, rejected, expired, archived
  status TEXT NOT NULL DEFAULT 'draft',
  title_en TEXT NOT NULL DEFAULT '',
  title_ar TEXT,
  company_id INTEGER REFERENCES companies(id),
  company_name TEXT,
  category TEXT NOT NULL DEFAULT 'other',
  job_type TEXT NOT NULL DEFAULT 'full_time',
  district TEXT,
  eligibility TEXT,
  salary_min INTEGER,
  salary_max INTEGER,
  pay_period TEXT NOT NULL DEFAULT 'month',
  salary_hidden INTEGER NOT NULL DEFAULT 0,
  allow_housing INTEGER NOT NULL DEFAULT 0,
  allow_transport INTEGER NOT NULL DEFAULT 0,
  allow_food INTEGER NOT NULL DEFAULT 0,
  hours_en TEXT,
  hours_ar TEXT,
  experience TEXT,
  duties_en TEXT,
  duties_ar TEXT,
  reqs_en TEXT,
  reqs_ar TEXT,
  uses_ai_tools INTEGER NOT NULL DEFAULT 0,
  licensed_ksa INTEGER NOT NULL DEFAULT 0,
  gig_route TEXT,
  gig_duration TEXT,
  -- site: apply on Dawam; url: apply on the company's own page
  apply_method TEXT NOT NULL DEFAULT 'site',
  apply_url TEXT,
  question TEXT,
  -- whatsapp, affiliate, company_site, employer, team
  source TEXT NOT NULL DEFAULT 'team',
  source_url TEXT,
  source_ref TEXT,
  external_id TEXT,
  -- Private: the original post and the poster's contact. Never shown publicly.
  original_text TEXT,
  original_lang TEXT,
  poster_contact TEXT,
  poster_confirmed INTEGER NOT NULL DEFAULT 0,
  flags TEXT NOT NULL DEFAULT '[]',
  review_note TEXT,
  dedupe_key TEXT,
  batch_id TEXT,
  report_count INTEGER NOT NULL DEFAULT 0,
  created_by INTEGER,
  updated_by INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  submitted_at TEXT,
  published_at TEXT,
  expires_at TEXT
);

CREATE INDEX jobs_status_published ON jobs(status, published_at);
CREATE INDEX jobs_status_expires ON jobs(status, expires_at);
CREATE INDEX jobs_company ON jobs(company_id);
CREATE INDEX jobs_dedupe ON jobs(dedupe_key);
CREATE UNIQUE INDEX jobs_external ON jobs(company_id, external_id) WHERE external_id IS NOT NULL;

CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  -- editor, reviewer, admin
  role TEXT NOT NULL DEFAULT 'editor',
  pw_hash TEXT NOT NULL,
  pw_salt TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  last_login_at TEXT
);

CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id INTEGER NOT NULL REFERENCES jobs(id),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  nationality TEXT,
  note TEXT,
  answer TEXT,
  cv_key TEXT,
  cv_name TEXT,
  consent INTEGER NOT NULL DEFAULT 0,
  -- new, forwarded, shortlisted, not_this_time
  status TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL
);
CREATE INDEX applications_job ON applications(job_id, created_at);
CREATE INDEX applications_phone ON applications(phone, created_at);

CREATE TABLE reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id INTEGER NOT NULL REFERENCES jobs(id),
  reason TEXT NOT NULL,
  note TEXT,
  ip_hash TEXT,
  resolved INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id INTEGER,
  company_id INTEGER,
  user_id INTEGER,
  action TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX events_job ON events(job_id, created_at);
CREATE INDEX events_created ON events(created_at);

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
