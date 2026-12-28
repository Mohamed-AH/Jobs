# Dawam

A calm, Jeddah-only job board. Every job shows the salary, the district and who can apply (Saudi nationals, expats, or both). Jobs expire after 30 days, and the team reviews every job before it goes live. English is the default; visitors can switch to Arabic on any page, and the site remembers it.

It runs on Cloudflare's free plan: one Worker for the pages and the admin, a D1 database, an R2 bucket for CVs, and one daily cron run.

## What's in it

**For job seekers**
- Home page with search by job and district, shortcut chips (HR, Legal, Government relations, Medical, Accounting, Office and admin, AI and data, Gigs) and the latest jobs.
- Search with filters: category, job type, who can apply, experience and lowest monthly salary.
- Job pages with salary, allowances, district, who can apply, hours, duties and requirements, plus Google job markup (JobPosting) so jobs can show in Google's job search.
- Apply in a minute: name, mobile, Saudi or expat, optional CV (PDF or Word, checked by file signature) and an optional answer to the employer's question. Saudi-only jobs only accept Saudi applicants. Jobs from company websites send people to the company's own apply page.
- Report a job. Three reports take a job down until a reviewer checks it.
- Company pages, a "Stay safe" page and a privacy page.
- "Dawam and real employers never ask you to pay" on every job and form. No prices anywhere.

**For the team** (at `/admin`)
- **Quick add:** paste a WhatsApp post, an affiliate's message or a company's job text. The reader fills in title, category, district, salary, allowances, who can apply, job type, hours, duties and requirements. Phone numbers and emails move to a private "Poster contact" field. A post listing several roles becomes several drafts. With an Anthropic API key, the AI reader is used instead, can read flyer photos, and writes the duties in English and Arabic.
- **Bulk add:** paste many posts, upload a WhatsApp "Export chat" .txt file, or a CSV. You see every post first, marked as job, job seeker, visa offer, business offer, news or spam, with repeats and non-Jeddah or old posts skipped, and choose which become drafts.
- **Editor:** English and Arabic side by side, a live preview of the job card, checks that update on every save, the original post, and keyboard shortcuts (Ctrl+S saves, Ctrl+Enter publishes or sends for review). Duplicate, renew for 30 days, take down, reject and archive.
- **Checks on every job:** missing salary, district, employer or who can apply; the content policy; scam signs (fees, deposits, codes, investment offers, short links); age, nationality or gender wording to rephrase; posts outside Jeddah; phone numbers in public text; likely repeats; gig routes that don't match who can apply; and the 2026 Saudization rule for admin support titles. WhatsApp posts can't be published until someone ticks "Poster agreed to publish".
- **Review queue:** oldest first, with each job's card and checks. Reviewers can publish several at once; jobs with something to fix are skipped.
- **Companies and watch list:** the 19 starter employers from the plan, each with industry, careers page and how to read it. Watched companies are checked at most twice a day: Greenhouse and Lever boards, pages with Google job markup, or plain careers pages where Dawam notes what changed. New Jeddah openings go to the review queue, and jobs a company removes are taken down. robots.txt is respected.
- **Applications** with status (new, sent to employer, shortlisted, not this time) and CV download. Applications and CVs are deleted after 6 months.
- **Reports, content rules** (editable keyword lists), **team** (editor, reviewer, admin roles) and an **activity** log.

**Content policy.** Dawam doesn't list jobs in banks or interest-based finance, conventional insurance, car lease-to-own or home rent-to-own sales, tobacco and shisha, or music and entertainment. Mark an employer with an excluded industry and none of its jobs can be published; keyword matches stop publishing until a reviewer checks them. "Medical insurance" as a benefit and similar phrases are allowed. The lists are on the admin's Content rules page.

**Roles.** Editors add and edit jobs and send them for review. Reviewers also publish, take down, handle applications and reports, and run company checks. Admins also manage the team and the content rules.

## Project layout

```
src/worker.js          Cloudflare entry point (fetch and cron)
src/app.js             Routes, forms and the scheduled jobs
src/db.js              All database queries (D1)
src/policy.js          Content rules and job checks
src/extract/rules.js   Built-in post reader (English, Arabic, common Malayalam words)
src/extract/claude.js  AI reader (used only when ANTHROPIC_API_KEY is set)
src/readers/index.js   Company career-page readers and robots.txt
src/views/             Public pages and admin pages
src/taxonomy.js        Categories, districts, job types, who can apply
public/                styles.css, app.js (small enhancements), favicon
migrations/            Database tables
seed/watchlist.sql     The 19 starter employers (for production)
seed/seed.sql          Watch list plus made-up sample jobs (for local testing)
scripts/               Seed builder and the preview builder
preview/               The in-browser preview (runs this same code on sample data)
test/                  Tests (npm test)
```

## Run it on your computer

You need Node.js 22 or newer.

```bash
npm install
cp .dev.vars.example .dev.vars          # then edit SETUP_TOKEN
npm run db:migrate:local
npm run db:seed:local                   # sample jobs, all marked "(sample)"
npm run dev                             # http://localhost:8787
```

Open http://localhost:8787/admin/setup and enter the SETUP_TOKEN from `.dev.vars` to create the first admin account.

`npm test` runs the tests. `npm run preview:build` rebuilds the clickable preview in `preview/dist`.

## Put it on Cloudflare (free plan)

The site runs as a Cloudflare Worker with static assets. In the dashboard this lives under **Workers & Pages**, on the same free plan as Pages.

1. **Sign in from your computer:** `npx wrangler login`
2. **Create the database:** `npx wrangler d1 create dawam`. Copy the `database_id` it prints into `wrangler.toml`, replacing `REPLACE_WITH_YOUR_D1_DATABASE_ID`.
3. **Create the CV bucket:** turn on R2 in the dashboard, then `npx wrangler r2 bucket create dawam-cvs`. Cloudflare may ask for a payment card to turn on R2, even though the first 10 GB a month are free. If you'd rather skip CV uploads for now, delete the `[[r2_buckets]]` block in `wrangler.toml`; applying still works without a CV.
4. **Create the tables:** `npm run db:migrate:remote`
5. **Add the starter watch list (optional):** `npm run db:watchlist:remote`. Don't load `seed/seed.sql` into the live database; it has made-up jobs.
6. **Set the secrets:**
   - `npx wrangler secret put SETUP_TOKEN` and enter any long random text (16 characters or more). You use it once.
   - Optional: `npx wrangler secret put ANTHROPIC_API_KEY` to turn on the AI reader (get a key at https://platform.claude.com).
   - Optional: `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET` from Cloudflare Turnstile to block spam on the apply and "send a job" forms.
   - Optional: `SESSION_SALT`, any random text, used to hash the IP addresses of people who report jobs.
7. **Deploy:** `npm run deploy`. Wrangler prints the address, like `https://dawam.<your-subdomain>.workers.dev`.
8. **Create the first admin:** open `/admin/setup` on that address and enter your SETUP_TOKEN. The page closes once an account exists. Add the rest of the team on the Team page.

**Deploy on every push.** After steps 1 to 6, you can connect your GitHub repository instead of running `npm run deploy`: in the dashboard go to Workers & Pages, open the `dawam` Worker, then Settings, then Builds, and connect the repository. Keep the deploy command as `npx wrangler deploy`. Each push to the main branch then goes live.

**Your own domain.** When you've chosen one, add it under the Worker's Settings, Domains & Routes. Nothing in the code depends on the domain.

**Database changes later.** New files in `migrations/` are applied with `npm run db:migrate:remote`.

### Using the D1 console in the dashboard

The D1 console joins what you paste into one line, so any `--` comment hides the
rest of the SQL and you get "incomplete input". Paste `seed/schema-for-console.sql`
to create the tables; it has no comments and is safe to run twice. Before you
paste `seed/watchlist.sql`, delete its first line, which is a comment.

## Settings

| Setting | Where | What it does |
|---|---|---|
| `SETUP_TOKEN` | secret | Lets you create the first admin at `/admin/setup`. |
| `ANTHROPIC_API_KEY` | secret | Turns on the AI reader for Quick add and Bulk add. Without it, the built-in reader is used. |
| `ANTHROPIC_MODEL` | `[vars]` | AI model for the reader. Default `claude-opus-5-6`; that model needs 30-day data retention on your Anthropic account. |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET` | secrets | Spam check on public forms. |
| `SESSION_SALT` | secret | Hashes reporters' IP addresses. |
| `BULK_LIMIT` | `[vars]` | Posts read per Bulk add batch. Default 25 on the free plan; set 300 on Workers Paid. |

## Things to know

- **Cron triggers.** A free Cloudflare account allows 5 cron triggers across all its Workers. Dawam uses one. If the deploy says the account has reached that limit, delete the `[triggers]` lines in `wrangler.toml`: the admin dashboard then runs the expiry and clean-up itself whenever it hasn't run for 12 hours, and "Check the watch list now" on the Companies page reads the companies. Expired jobs never show on the public site either way.
- **Free plan limits.** Workers Free gives each request about 10 ms of CPU and 100,000 requests a day. That's why Bulk add reads 25 posts per batch and offers "Read the next batch". Sign-in hashing is set to fit too. If the team does a lot of bulk work, Workers Paid ($5 a month) removes the squeeze; then set `BULK_LIMIT` to 300.
- **Where data is stored.** Cloudflare may keep D1 and R2 data outside Saudi Arabia. The plan flags this for your lawyer under the personal data law (PDPL), together with the privacy page wording, the "who can apply" labels and the gig rules.
- **The AI reader** sends the post's text (with phone numbers and emails removed) or the flyer photo to Anthropic. The team still checks every field before publishing.
- **WhatsApp is manual.** The team copies posts in and messages each poster to confirm before publishing. There's no WhatsApp bot in this version.
- **Company pages are read politely:** only companies' own career pages, never other job boards, at most twice a day, following robots.txt, with the user agent `DawamBot/0.1`. Plain careers pages only tell the team what changed; the team adds the jobs with Quick add.
- **Sample data** uses made-up employers ending in "(sample)" and no real phone numbers.
- **Security.** Team sessions use HttpOnly, SameSite=Strict cookies; admin forms only accept posts from the site itself; sign-in locks for 15 minutes after 5 wrong passwords; every page sends a strict Content-Security-Policy; all database queries use bound values.
