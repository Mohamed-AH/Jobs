// Data access. Every query goes through D1's prepared statements with bound
// values, so user input never becomes SQL.

export const JOB_FIELDS = [
  'title_en', 'title_ar', 'company_id', 'company_name', 'category', 'job_type', 'district', 'eligibility',
  'salary_min', 'salary_max', 'pay_period', 'salary_hidden', 'allow_housing', 'allow_transport', 'allow_food',
  'hours_en', 'hours_ar', 'experience', 'duties_en', 'duties_ar', 'reqs_en', 'reqs_ar', 'uses_ai_tools',
  'licensed_ksa', 'gig_route', 'gig_duration', 'apply_method', 'apply_url', 'question', 'source', 'source_url',
  'source_ref', 'external_id', 'original_text', 'original_lang', 'poster_contact', 'poster_confirmed', 'flags',
  'review_note', 'dedupe_key', 'batch_id'
];

export const COMPANY_FIELDS = [
  'name_en', 'name_ar', 'industry', 'website', 'careers_url', 'feed_type', 'feed_key', 'watch', 'verified',
  'cr_number', 'about_en', 'about_ar', 'notes'
];

export const PAGE_SIZE = 10;
export const EXPIRY_DAYS = 30;

export const nowIso = (d = new Date()) => d.toISOString();
export const addDays = (iso, days) => new Date(new Date(iso).getTime() + days * 86400000).toISOString();

export function slugify(s) {
  const base = String(s || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return base || 'job';
}

function randomSuffix(n = 5) {
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(bytes, (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
}

export class Store {
  constructor(db) { this.db = db; }

  async all(sql, ...args) { return (await this.db.prepare(sql).bind(...args).all()).results || []; }
  async first(sql, ...args) { return (await this.db.prepare(sql).bind(...args).first()) || null; }
  async run(sql, ...args) { return this.db.prepare(sql).bind(...args).run(); }

  // ---------- settings ----------
  async getSetting(key, fallback) {
    const row = await this.first('SELECT value FROM settings WHERE key = ?', key);
    if (!row) return fallback;
    try { return JSON.parse(row.value); } catch { return fallback; }
  }
  async setSetting(key, value) {
    await this.run(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      key, JSON.stringify(value)
    );
  }

  // ---------- events ----------
  async log({ jobId = null, companyId = null, userId = null, action, note = null }) {
    await this.run(
      'INSERT INTO events (job_id, company_id, user_id, action, note, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      jobId, companyId, userId, action, note, nowIso()
    );
  }
  async recentEvents(limit = 50) {
    return this.all(
      `SELECT e.*, u.name AS user_name, j.title_en AS job_title, c.name_en AS company_label
       FROM events e LEFT JOIN users u ON u.id = e.user_id LEFT JOIN jobs j ON j.id = e.job_id
       LEFT JOIN companies c ON c.id = e.company_id ORDER BY e.id DESC LIMIT ?`, limit
    );
  }
  async jobEvents(jobId) {
    return this.all(
      `SELECT e.*, u.name AS user_name FROM events e LEFT JOIN users u ON u.id = e.user_id
       WHERE e.job_id = ? ORDER BY e.id DESC LIMIT 50`, jobId
    );
  }

  // ---------- jobs ----------
  async getJob(id) {
    return this.first(
      `SELECT j.*, c.name_en AS c_name_en, c.name_ar AS c_name_ar, c.verified AS c_verified, c.slug AS c_slug,
              c.industry AS c_industry
       FROM jobs j LEFT JOIN companies c ON c.id = j.company_id WHERE j.id = ?`, Number(id)
    );
  }
  async getJobBySlug(slug) {
    return this.first(
      `SELECT j.*, c.name_en AS c_name_en, c.name_ar AS c_name_ar, c.verified AS c_verified, c.slug AS c_slug,
              c.industry AS c_industry
       FROM jobs j LEFT JOIN companies c ON c.id = j.company_id WHERE j.slug = ?`, slug
    );
  }

  publicWhere(f, now) {
    const where = ["j.status = 'published'", 'j.expires_at > ?'];
    const args = [now];
    if (f.q) {
      const like = `%${String(f.q).trim().toLowerCase()}%`;
      where.push(`(lower(j.title_en) LIKE ? OR j.title_ar LIKE ? OR lower(coalesce(j.company_name, '')) LIKE ?
        OR lower(coalesce(c.name_en, '')) LIKE ? OR lower(coalesce(j.duties_en, '')) LIKE ? OR lower(coalesce(j.reqs_en, '')) LIKE ?)`);
      args.push(like, like, like, like, like, like);
    }
    for (const key of ['district', 'category', 'job_type', 'eligibility', 'experience']) {
      if (f[key]) { where.push(`j.${key} = ?`); args.push(f[key]); }
    }
    if (f.ai) where.push('(j.uses_ai_tools = 1 OR j.category = \'ai_data\')');
    if (f.min_salary) {
      where.push("(j.salary_hidden = 0 AND j.pay_period = 'month' AND coalesce(j.salary_max, j.salary_min) >= ?)");
      args.push(Number(f.min_salary));
    }
    return { sql: where.join(' AND '), args };
  }

  async searchPublic(f = {}, now = nowIso()) {
    const { sql, args } = this.publicWhere(f, now);
    const page = Math.max(1, Number(f.page) || 1);
    const rows = await this.all(
      `SELECT j.*, c.name_en AS c_name_en, c.name_ar AS c_name_ar, c.verified AS c_verified
       FROM jobs j LEFT JOIN companies c ON c.id = j.company_id WHERE ${sql}
       ORDER BY j.published_at DESC, j.id DESC LIMIT ?`,
      ...args, page * PAGE_SIZE + 1
    );
    return { jobs: rows.slice(0, page * PAGE_SIZE), more: rows.length > page * PAGE_SIZE, page };
  }

  async countPublic(now = nowIso()) {
    const row = await this.first("SELECT count(*) AS n FROM jobs WHERE status = 'published' AND expires_at > ?", now);
    return row ? row.n : 0;
  }

  async similarJobs(job, now = nowIso()) {
    return this.all(
      `SELECT j.*, c.name_en AS c_name_en, c.name_ar AS c_name_ar, c.verified AS c_verified
       FROM jobs j LEFT JOIN companies c ON c.id = j.company_id
       WHERE j.status = 'published' AND j.expires_at > ? AND j.id != ? AND (j.category = ? OR j.district = ?)
       ORDER BY (j.category = ?) DESC, j.published_at DESC LIMIT 3`,
      now, job.id, job.category, job.district || '', job.category
    );
  }

  async listAdmin(f = {}) {
    const where = ['1 = 1'];
    const args = [];
    if (f.status === 'live') {
      where.push("j.status = 'published' AND j.expires_at > ?"); args.push(nowIso());
    } else if (f.status === 'expiring') {
      where.push("j.status = 'published' AND j.expires_at > ? AND j.expires_at <= ?");
      args.push(nowIso(), addDays(nowIso(), 3));
    } else if (f.status) {
      where.push('j.status = ?'); args.push(f.status);
    } else {
      where.push("j.status != 'archived'");
    }
    for (const key of ['source', 'category', 'district', 'batch_id']) {
      if (f[key]) { where.push(`j.${key} = ?`); args.push(f[key]); }
    }
    if (f.company_id) { where.push('j.company_id = ?'); args.push(Number(f.company_id)); }
    if (f.flagged) where.push("j.flags != '[]'");
    if (f.q) {
      const like = `%${String(f.q).trim().toLowerCase()}%`;
      where.push(`(lower(j.title_en) LIKE ? OR j.title_ar LIKE ? OR lower(coalesce(j.company_name,'')) LIKE ?
        OR lower(coalesce(c.name_en,'')) LIKE ? OR lower(coalesce(j.original_text,'')) LIKE ?)`);
      args.push(like, like, like, like, like);
    }
    const limit = Math.min(Number(f.limit) || 50, 200);
    const page = Math.max(1, Number(f.page) || 1);
    const order = f.order === 'oldest' ? 'j.updated_at ASC' : 'j.updated_at DESC';
    const rows = await this.all(
      `SELECT j.*, c.name_en AS c_name_en FROM jobs j LEFT JOIN companies c ON c.id = j.company_id
       WHERE ${where.join(' AND ')} ORDER BY ${order}, j.id DESC LIMIT ? OFFSET ?`,
      ...args, limit + 1, (page - 1) * limit
    );
    return { jobs: rows.slice(0, limit), more: rows.length > limit, page };
  }

  async jobCounts() {
    const now = nowIso();
    const rows = await this.all('SELECT status, count(*) AS n FROM jobs GROUP BY status');
    const out = Object.fromEntries(rows.map((r) => [r.status, r.n]));
    const live = await this.first("SELECT count(*) AS n FROM jobs WHERE status = 'published' AND expires_at > ?", now);
    const expiring = await this.first(
      "SELECT count(*) AS n FROM jobs WHERE status = 'published' AND expires_at > ? AND expires_at <= ?",
      now, addDays(now, 3)
    );
    const flagged = await this.first("SELECT count(*) AS n FROM jobs WHERE status IN ('draft','review') AND flags != '[]'");
    const apps = await this.first("SELECT count(*) AS n FROM applications WHERE status = 'new'");
    const reports = await this.first('SELECT count(*) AS n FROM reports WHERE resolved = 0');
    return {
      ...out,
      live: live?.n || 0,
      expiring: expiring?.n || 0,
      flagged: flagged?.n || 0,
      new_applications: apps?.n || 0,
      open_reports: reports?.n || 0
    };
  }

  async uniqueSlug(title) {
    const base = slugify(title);
    for (let i = 0; i < 5; i++) {
      const slug = `${base}-${randomSuffix()}`;
      const hit = await this.first('SELECT id FROM jobs WHERE slug = ?', slug);
      if (!hit) return slug;
    }
    return `${base}-${Date.now().toString(36)}`;
  }

  async createJob(data, userId = null) {
    const now = nowIso();
    const row = pick(data, JOB_FIELDS);
    if (Array.isArray(row.flags)) row.flags = JSON.stringify(row.flags);
    const slug = await this.uniqueSlug(row.title_en || row.title_ar || 'job');
    const status = data.status || 'draft';
    const cols = Object.keys(row);
    const result = await this.run(
      `INSERT INTO jobs (slug, status, ${cols.join(', ')}, created_by, updated_by, created_at, updated_at, submitted_at)
       VALUES (?, ?, ${cols.map(() => '?').join(', ')}, ?, ?, ?, ?, ?)`,
      slug, status, ...cols.map((c) => row[c]), userId, userId, now, now, status === 'review' ? now : null
    );
    const id = result.meta?.last_row_id;
    await this.log({ jobId: id, userId, action: 'created', note: `${status}${data.source ? ' from ' + data.source : ''}` });
    return id;
  }

  async updateJob(id, data, userId = null) {
    const row = pick(data, JOB_FIELDS);
    if (Array.isArray(row.flags)) row.flags = JSON.stringify(row.flags);
    const cols = Object.keys(row);
    if (!cols.length) return;
    await this.run(
      `UPDATE jobs SET ${cols.map((c) => `${c} = ?`).join(', ')}, updated_by = ?, updated_at = ? WHERE id = ?`,
      ...cols.map((c) => row[c]), userId, nowIso(), Number(id)
    );
  }

  async setJobStatus(id, status, userId = null, note = null) {
    const now = nowIso();
    if (status === 'published') {
      await this.run(
        `UPDATE jobs SET status = 'published', published_at = coalesce(published_at, ?), expires_at = ?,
         review_note = ?, updated_by = ?, updated_at = ? WHERE id = ?`,
        now, addDays(now, EXPIRY_DAYS), note, userId, now, Number(id)
      );
    } else if (status === 'review') {
      await this.run(
        "UPDATE jobs SET status = 'review', submitted_at = ?, updated_by = ?, updated_at = ? WHERE id = ?",
        now, userId, now, Number(id)
      );
    } else if (status === 'expired') {
      await this.run(
        "UPDATE jobs SET status = 'expired', expires_at = ?, updated_by = ?, updated_at = ? WHERE id = ?",
        now, userId, now, Number(id)
      );
    } else {
      await this.run(
        'UPDATE jobs SET status = ?, review_note = coalesce(?, review_note), updated_by = ?, updated_at = ? WHERE id = ?',
        status, note, userId, now, Number(id)
      );
    }
    await this.log({ jobId: Number(id), userId, action: status, note });
  }

  /** Renew a live or expired job for another 30 days from today. */
  async renewJob(id, userId = null) {
    const now = nowIso();
    await this.run(
      "UPDATE jobs SET status = 'published', published_at = ?, expires_at = ?, updated_by = ?, updated_at = ? WHERE id = ?",
      now, addDays(now, EXPIRY_DAYS), userId, now, Number(id)
    );
    await this.log({ jobId: Number(id), userId, action: 'renewed', note: `live until ${addDays(now, EXPIRY_DAYS).slice(0, 10)}` });
  }

  async expireDue(now = nowIso()) {
    const due = await this.all("SELECT id FROM jobs WHERE status = 'published' AND expires_at <= ?", now);
    if (!due.length) return 0;
    await this.run("UPDATE jobs SET status = 'expired', updated_at = ? WHERE status = 'published' AND expires_at <= ?", now, now);
    for (const { id } of due) await this.log({ jobId: id, action: 'expired', note: 'reached 30 days' });
    return due.length;
  }

  /** Jobs that look like the same post: same dedupe key, or same title and company. */
  async findDuplicates({ id = 0, dedupe_key, title_en, company_id, company_name }) {
    const args = [Number(id) || 0];
    const ors = [];
    if (dedupe_key) { ors.push('j.dedupe_key = ?'); args.push(dedupe_key); }
    if (title_en && (company_id || company_name)) {
      ors.push(`(lower(j.title_en) = lower(?) AND (j.company_id = ? OR lower(coalesce(j.company_name,'')) = lower(?)))`);
      args.push(title_en, Number(company_id) || -1, company_name || '\u0000');
    }
    if (!ors.length) return [];
    return this.all(
      `SELECT j.id, j.title_en, j.status, j.company_name, j.created_at FROM jobs j
       WHERE j.id != ? AND j.status != 'archived' AND (${ors.join(' OR ')}) ORDER BY j.id DESC LIMIT 5`,
      ...args
    );
  }

  async getByExternal(companyId, externalId) {
    return this.first('SELECT * FROM jobs WHERE company_id = ? AND external_id = ?', companyId, String(externalId));
  }

  async externalJobsFor(companyId) {
    return this.all(
      "SELECT id, external_id, status FROM jobs WHERE company_id = ? AND external_id IS NOT NULL AND status IN ('draft','review','published')",
      companyId
    );
  }

  // ---------- companies ----------
  async listCompanies({ q, watch } = {}) {
    const where = ['1 = 1'];
    const args = [];
    if (q) { where.push('(lower(name_en) LIKE ? OR name_ar LIKE ?)'); args.push(`%${q.toLowerCase()}%`, `%${q}%`); }
    if (watch) where.push('watch = 1');
    return this.all(
      `SELECT c.*, (SELECT count(*) FROM jobs j WHERE j.company_id = c.id AND j.status = 'published') AS live_jobs
       FROM companies c WHERE ${where.join(' AND ')} ORDER BY c.watch DESC, c.name_en`, ...args
    );
  }
  async getCompany(id) { return this.first('SELECT * FROM companies WHERE id = ?', Number(id)); }
  async getCompanyBySlug(slug) { return this.first('SELECT * FROM companies WHERE slug = ?', slug); }
  async findCompanyByName(name) {
    if (!name) return null;
    return this.first('SELECT * FROM companies WHERE lower(name_en) = lower(?) OR name_ar = ?', name.trim(), name.trim());
  }
  async createCompany(data, userId = null) {
    const row = pick(data, COMPANY_FIELDS);
    const now = nowIso();
    let slug = slugify(row.name_en);
    if (await this.getCompanyBySlug(slug)) slug = `${slug}-${randomSuffix(3)}`;
    const cols = Object.keys(row);
    const result = await this.run(
      `INSERT INTO companies (slug, ${cols.join(', ')}, created_at, updated_at) VALUES (?, ${cols.map(() => '?').join(', ')}, ?, ?)`,
      slug, ...cols.map((c) => row[c]), now, now
    );
    const id = result.meta?.last_row_id;
    await this.log({ companyId: id, userId, action: 'company added', note: row.name_en });
    return id;
  }
  async updateCompany(id, data, userId = null) {
    const row = pick(data, COMPANY_FIELDS);
    const cols = Object.keys(row);
    if (!cols.length) return;
    await this.run(
      `UPDATE companies SET ${cols.map((c) => `${c} = ?`).join(', ')}, updated_at = ? WHERE id = ?`,
      ...cols.map((c) => row[c]), nowIso(), Number(id)
    );
    await this.log({ companyId: Number(id), userId, action: 'company updated' });
  }
  async setCompanyCheck(id, { status, hash = null, text = null }) {
    await this.run(
      'UPDATE companies SET last_checked_at = ?, last_status = ?, last_hash = coalesce(?, last_hash), last_text = coalesce(?, last_text) WHERE id = ?',
      nowIso(), status, hash, text, Number(id)
    );
  }
  /** Watched companies not checked in the last `hours`, oldest first. */
  async companiesDue(hours = 12, limit = 8) {
    const cutoff = new Date(Date.now() - hours * 3600000).toISOString();
    return this.all(
      `SELECT * FROM companies WHERE watch = 1 AND feed_type != 'none'
       AND (last_checked_at IS NULL OR last_checked_at < ?) ORDER BY coalesce(last_checked_at, '') ASC LIMIT ?`,
      cutoff, limit
    );
  }

  // ---------- users and sessions ----------
  async userCount() { return (await this.first('SELECT count(*) AS n FROM users'))?.n || 0; }
  async getUserByEmail(email) { return this.first('SELECT * FROM users WHERE email = ?', String(email).trim().toLowerCase()); }
  async getUser(id) { return this.first('SELECT * FROM users WHERE id = ?', Number(id)); }
  async listUsers() { return this.all('SELECT id, email, name, role, active, created_at, last_login_at FROM users ORDER BY name'); }
  async createUser({ email, name, role, pw_hash, pw_salt }) {
    const r = await this.run(
      'INSERT INTO users (email, name, role, pw_hash, pw_salt, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      String(email).trim().toLowerCase(), name, role, pw_hash, pw_salt, nowIso()
    );
    return r.meta?.last_row_id;
  }
  async updateUser(id, fields) {
    const allowed = pick(fields, ['name', 'role', 'active', 'pw_hash', 'pw_salt', 'last_login_at']);
    const cols = Object.keys(allowed);
    if (!cols.length) return;
    await this.run(`UPDATE users SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`, ...cols.map((c) => allowed[c]), Number(id));
  }
  async createSession(idHash, userId, days = 7) {
    const now = nowIso();
    await this.run('INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)', idHash, userId, now, addDays(now, days));
  }
  async getSession(idHash) {
    return this.first(
      `SELECT s.id AS session_id, s.expires_at, u.id, u.email, u.name, u.role, u.active
       FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ? AND s.expires_at > ? AND u.active = 1`,
      idHash, nowIso()
    );
  }
  async deleteSession(idHash) { await this.run('DELETE FROM sessions WHERE id = ?', idHash); }
  async purgeSessions() { await this.run('DELETE FROM sessions WHERE expires_at <= ?', nowIso()); }
  async failedLogins(email, minutes = 15) {
    const since = new Date(Date.now() - minutes * 60000).toISOString();
    return (await this.first("SELECT count(*) AS n FROM events WHERE action = 'login failed' AND note = ? AND created_at > ?", String(email).toLowerCase(), since))?.n || 0;
  }

  // ---------- applications ----------
  async createApplication(a) {
    const r = await this.run(
      `INSERT INTO applications (job_id, name, phone, email, nationality, note, answer, cv_key, cv_name, consent, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      a.job_id, a.name, a.phone, a.email || null, a.nationality || null, a.note || null, a.answer || null,
      a.cv_key || null, a.cv_name || null, a.consent ? 1 : 0, nowIso()
    );
    return r.meta?.last_row_id;
  }
  async applicationsByPhoneSince(phone, hours = 24) {
    const since = new Date(Date.now() - hours * 3600000).toISOString();
    return (await this.first('SELECT count(*) AS n FROM applications WHERE phone = ? AND created_at > ?', phone, since))?.n || 0;
  }
  async listApplications({ job_id, status } = {}) {
    const where = ['1 = 1'];
    const args = [];
    if (job_id) { where.push('a.job_id = ?'); args.push(Number(job_id)); }
    if (status) { where.push('a.status = ?'); args.push(status); }
    return this.all(
      `SELECT a.*, j.title_en AS job_title, j.slug AS job_slug, coalesce(c.name_en, j.company_name) AS company
       FROM applications a JOIN jobs j ON j.id = a.job_id LEFT JOIN companies c ON c.id = j.company_id
       WHERE ${where.join(' AND ')} ORDER BY a.id DESC LIMIT 200`, ...args
    );
  }
  async getApplication(id) { return this.first('SELECT * FROM applications WHERE id = ?', Number(id)); }
  async setApplicationStatus(id, status) { await this.run('UPDATE applications SET status = ? WHERE id = ?', status, Number(id)); }
  async deleteOldApplications(days = 180) {
    const cutoff = new Date(Date.now() - days * 86400000).toISOString();
    const old = await this.all('SELECT id, cv_key FROM applications WHERE created_at < ?', cutoff);
    await this.run('DELETE FROM applications WHERE created_at < ?', cutoff);
    return old;
  }

  // ---------- reports ----------
  async createReport({ job_id, reason, note, ip_hash }) {
    await this.run(
      'INSERT INTO reports (job_id, reason, note, ip_hash, created_at) VALUES (?, ?, ?, ?, ?)',
      job_id, reason, note || null, ip_hash || null, nowIso()
    );
    await this.run('UPDATE jobs SET report_count = report_count + 1 WHERE id = ?', job_id);
    return (await this.first('SELECT report_count FROM jobs WHERE id = ?', job_id))?.report_count || 0;
  }
  async reportsFromIp(jobId, ipHash) {
    return (await this.first('SELECT count(*) AS n FROM reports WHERE job_id = ? AND ip_hash = ?', jobId, ipHash))?.n || 0;
  }
  async listReports({ open = true } = {}) {
    return this.all(
      `SELECT r.*, j.title_en AS job_title, j.status AS job_status, j.slug AS job_slug FROM reports r
       JOIN jobs j ON j.id = r.job_id ${open ? 'WHERE r.resolved = 0' : ''} ORDER BY r.id DESC LIMIT 200`
    );
  }
  async resolveReports(jobId) { await this.run('UPDATE reports SET resolved = 1 WHERE job_id = ?', Number(jobId)); }
}

function pick(obj, keys) {
  const out = {};
  for (const k of keys) if (obj[k] !== undefined) out[k] = obj[k];
  return out;
}
