# GATE Warriors

A GATE CS/IT preparation platform: personalised 60-day study plans, subject → module → topic learning,
a provenance-aware question bank with on-demand solutions, five practice modes, a GATE-style mock test
engine, analytics with weakness detection, leaderboards, friends and study groups, gamified revision,
and an AI tutor.

Stack: Next.js 15 (App Router, TypeScript) · Tailwind CSS with shadcn-style components · Lucide ·
Recharts · Supabase (Auth, Postgres + RLS, Storage) · Vercel.

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the system design, schema and security model.

---

## About the questions in this repo

**The seed contains no official GATE previous-year questions.** It ships 47 original questions written
in GATE format, stored with source kind `sample` and shown to students with a
"Sample · not official PYQ" badge. Official PYQs appear (with a year/paper badge) only after an editor
imports them with `source_kind=official_pyq`, `exam_year` and `paper`, and marks them `verified`.
Unverified official claims are shown as "unverified". AI-generated questions are always labelled.

The seed also includes the full GATE CS syllabus tree (12 subjects including General Aptitude, 61 topics),
44 concept notes across 34 topics, 37 flashcards, 9 activity sets, 6 achievements and one always-open sample
mock test. The 2021+ GATE CS syllabus no longer has Software Engineering, so it is not seeded; add it
from **Admin → Content** if you need it.

---

## Quick start (local)

Prerequisites: Node 20+, a Supabase project (free tier is fine).

```bash
npm install
cp .env.example .env.local      # fill NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
```

**Database.** In the Supabase SQL editor, run these files in order:

1. `supabase/migrations/20261209000001_schema.sql`
2. `supabase/migrations/20261209000002_functions.sql`
3. `supabase/migrations/20261209000003_rls.sql`
4. `supabase/migrations/20261209000004_stats.sql`
5. `supabase/migrations/20261209000005_storage.sql` (creates the `avatars` bucket)
6. `supabase/seed.sql`

With the Supabase CLI you can run `supabase link` then `supabase db push`, and then run `seed.sql`.

**Auth settings** (Supabase → Authentication → URL configuration): set Site URL to
`http://localhost:3000` and add `http://localhost:3000/auth/callback` to the redirect URLs.

```bash
npm run dev     # http://localhost:3000
```

Sign up, complete onboarding, and your plan and dashboard are generated from your answers.

**Make yourself an admin.** Run this in the SQL editor:
`update profiles set role = 'admin' where id = (select id from auth.users where email = 'you@example.com');`.
The **Admin Panel** link then appears in the sidebar.

## Configuration

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Supabase project |
| `NEXT_PUBLIC_SITE_URL` | yes in production | auth redirects |
| `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true` | optional | shows "Continue with Google". First enable the Google provider in Supabase → Auth → Providers. |
| `AI_PROVIDER` (`anthropic` or `openai`), `ANTHROPIC_API_KEY` or `OPENAI_API_KEY`, `AI_MODEL`, `OPENAI_BASE_URL` | optional | AI tutor. `openai` works with any OpenAI-compatible endpoint. |
| `AI_RATE_LIMIT_PER_HOUR` | optional (30) | tutor messages per user per hour |
| `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET` | optional | scheduled reminders and weekly winners via `/api/cron/*`. Server only. |

Any feature without its credentials says so in the UI rather than pretending to work. Without Supabase,
every route redirects to `/setup`. Without an AI key, the tutor page shows a configuration notice and
sending is disabled.

## Deploy (Vercel + Supabase)

1. Push the repo and import it in Vercel. Add the environment variables above.
2. In Supabase Auth, add `https://YOUR-DOMAIN/auth/callback` to the redirect URLs and set the Site URL.
3. `vercel.json` schedules `/api/cron/daily` (07:00 IST: reminders and expiring abandoned mocks) and
   `/api/cron/weekly` (Monday: weekly winners and summaries). Vercel sends `Authorization: Bearer $CRON_SECRET`.
4. Optional: configure custom SMTP in Supabase for production email volume.

## Testing

```bash
npm run typecheck     # TypeScript
npm run lint          # ESLint
npm test              # vitest: planner, rescheduler, weakness detection, question validation (13 tests)
npm run build         # production build
# Database: migrations + RLS + grading/mock/leaderboard tests against a THROWAWAY local Postgres
PGHOST=localhost PGUSER=postgres PGDATABASE=gw_test npm run test:db
```

`test:db` drops and recreates the `public` schema of the database you point it at. Never run it
against your Supabase project. It loads `supabase/tests/00_local_auth_stub.sql` to emulate Supabase's
roles and `auth.uid()`. It then checks hidden answer keys, the absence of client-side result writes, role
escalation, MCQ/MSQ/NAT grading and negative marking, solution locking during mocks, ranked vs
practice attempts, timing, RLS isolation between two students, friends, groups, leaderboards,
stats and notifications.

## Using it

- **Students:** Dashboard → today's tasks → *Start* opens the concept page, a pre-filled practice set,
  a quiz or the mock list → tick tasks off → analytics shows weak topics with "practise N" buttons. The
  **Focus** button in the top bar logs real study minutes.
- **Editors:** Admin → Questions (full editor with provenance, answer key and six solution sections),
  Bulk import (CSV/JSON with per-row validation; template downloadable), Mock tests (schedule windows;
  publishing notifies students), Content (topics and concept notes), Reports.
- **Admins:** additionally Users (roles, suspension).

## Regenerating the seed

Edit files in `content/` and run `npm run db:seed-sql`. This rewrites `supabase/seed.sql`, which is
idempotent (`on conflict do nothing`).
