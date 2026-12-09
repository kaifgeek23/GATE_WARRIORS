# GATE Warriors — Architecture

## 1. System overview

```
Browser (Next.js React UI, Tailwind, Recharts)
   │  server components render pages · server actions handle mutations
   ▼
Next.js 15 App Router on Vercel ──────────────► LLM provider (Anthropic / OpenAI-compatible)
   │  @supabase/ssr (user's JWT in cookies)        only from /api/tutor, key server-side
   ▼
Supabase
   ├─ Auth (email/password, Google, password recovery)
   ├─ Postgres + Row Level Security (every table)
   │    └─ SECURITY DEFINER functions: grading, mock engine, leaderboards, achievements, reminders
   └─ Storage (avatars bucket, per-user folders)
Vercel Cron ──► /api/cron/daily, /api/cron/weekly (service-role client, CRON_SECRET)
```

**Key decision: scores are computed only in Postgres.** Students can read questions and options but
never the answer key (`question_answers`) or solutions directly. Answers go through
`submit_answer()`, mocks through `start_mock() / save_mock_response() / submit_mock()`, solutions
through `get_solution()`. There are no insert policies on `question_attempts` or
`mock_test_attempts`, so a student cannot forge a result even with their own JWT and the REST API.

## 2. Folder structure

```
app/
  (auth)/             login, signup, forgot/reset password + server actions
  auth/callback/      OAuth / email-link code exchange
  onboarding/         5-step wizard → profile + first plan
  (app)/              authenticated shell (sidebar, topbar, mobile nav)
    dashboard/ plan/ subjects/[slug]/[topic]/ practice/{q,session}/ mock-tests/{[id],attempt,result}/
    analytics/ leaderboard/ friends/ groups/[id]/ activities/[kind]/ tutor/ notes/ notifications/ settings/
  admin/              staff-only: overview, questions (+editor), bulk import, mock tests, content, reports, users
  api/tutor/          AI tutor endpoint (auth, rate limit, retrieval, provider call)
  api/cron/           daily + weekly jobs
components/           ui primitives, layout, charts, question player, exam runner, games
lib/
  planner.ts          pure 60-day plan generator + rescheduler (unit tested)
  analytics.ts        weakness detection + mock recommendations (unit tested)
  question-schema.ts  zod schema shared by question editor and bulk import (unit tested)
  plan-server.ts      loads syllabus, runs planner, saves plan
  tutor/              provider adapter, retrieval (Postgres FTS), system prompt
  supabase/           server/browser/admin clients + session middleware
supabase/
  migrations/         0001 schema · 0002 functions · 0003 RLS · 0004 stats · 0005 storage
  seed.sql            GENERATED from content/ by scripts/build-seed.mjs
  tests/              local auth stub + SQL security/grading test suite
content/              syllabus, concept notes, sample questions, flashcards, activities (source for seed)
tests/                vitest unit tests
```

## 3. Data model (normalised)

| Area | Tables |
|---|---|
| Identity | `auth.users` (Supabase) · `profiles` (role, branch, prep level, hours, weak/completed subjects, notification prefs) |
| Syllabus | `branches` → `subjects` → `modules` → `topics` → `subtopics`; `concepts` (notes, formulas, summaries) |
| Question bank | `question_sources` (provenance: kind, year, paper, session, Q no., URL, verification) → `questions` → `question_options`; `question_answers` (hidden key); `solutions` (hidden until requested); `solution_views` |
| Planning | `study_plans` (one active per user) → `study_plan_tasks`; `student_topic_progress`; `study_sessions` |
| Practice | `practice_sessions`; `question_attempts` (function-written, `is_first_attempt` for fair accuracy) |
| Mock tests | `mock_tests` → `mock_test_questions`; `mock_test_attempts` (one ranked + one open per user/test via partial unique indexes) → `mock_test_responses` |
| Revision | `flashcards`, `flashcard_reviews` (spaced repetition), `learning_activities`, `activity_attempts` |
| Personal | `bookmarks` (question/topic/concept, lists, tags), `notes` (FTS search column, tags, revision list) |
| Social | `friendships`, `study_groups`, `group_members`, `group_posts`, `reports` |
| Engagement | `achievements`, `user_achievements`, `notifications` (dedupe keys) |
| AI | `ai_conversations`, `ai_messages` (also used for rate limiting) |

The spec's `users` table is Supabase's `auth.users`; `profiles` is its 1:1 extension. Branch support
is data-driven (`branches.code`), so adding e.g. DA means inserting a branch, its subjects and topics.

## 4. Security model

- RLS enabled on every table; students see only their own rows. `public_profiles` exposes only
  name/username/avatar/target year for search and leaderboards (never email).
- Role changes and suspensions are blocked by a trigger unless the caller is an admin.
- Staff-only tables: `question_answers`, `solutions`; writes to content tables require `is_staff()`.
- Internal functions (`grade_response`, `finalize_mock`, `award_achievements`, cron jobs) have
  EXECUTE revoked from clients.
- Server actions validate every input with zod and re-check the user; admin actions re-check role.
- AI: key only on the server, per-user hourly limit, 6 000-char messages, image type/size checks.
- Uploads: avatars ≤1 MB, PNG/JPEG/WebP, bucket policy restricts writes to `<uid>/…`.
- Markdown rendering never renders raw HTML; external links get `rel="noopener noreferrer nofollow"`.
- Security headers (X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy) in `next.config.ts`.

## 5. Fairness rules (leaderboards)

1. Mock score = average % of *ranked* attempts (first attempt, inside the test window).
2. Accuracy = first attempts only; answering after viewing the solution never counts.
3. Accuracy is damped below 10 first attempts in the period.
4. Duplicate/parallel attempts are prevented by partial unique indexes; submits are idempotent.
5. Mock timers are enforced on the server (`deadline_at` + 30 s grace for saves); stale attempts are
   auto-finalised by `expire_stale_mock_attempts()`.

## 6. External dependencies

| Dependency | Needed for | Without it |
|---|---|---|
| Supabase project | everything | app shows `/setup` instructions |
| Google OAuth in Supabase + `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true` | Google sign-in | button hidden |
| `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` | AI tutor | tutor page states it is not configured; sending disabled |
| `SUPABASE_SERVICE_ROLE_KEY` + `CRON_SECRET` + Vercel Cron | scheduled reminders, weekly winners | in-app notifications from friend requests/achievements still work; scheduled ones don't run |
| SMTP in Supabase | confirmation & reset emails at volume | Supabase's built-in rate-limited mailer |

## 7. Roadmap / phases

| Phase | Status |
|---|---|
| 1 Foundation — setup, design system, auth, DB, onboarding, dashboard | done |
| 2 Learning — hierarchy, topic pages, concepts, PYQ bank, solutions, practice modes | done |
| 3 Planning — 60-day planner, tasks, progress, rescheduling, revision | done |
| 4 Testing — mock engine, palette, timer, scoring, analysis | done |
| 5 Competition — leaderboards, friends, groups, achievements | done |
| 6 Intelligence — AI tutor (RAG over platform content), weakness detection, activities | done |
| 7 Finalisation — tests, security review, responsiveness, docs | done for MVP; see "Next steps" in README |

**Next steps worth doing:** import and verify real PYQs (the seed contains none); write concept notes for the
remaining topics; add pgvector embeddings next to the FTS retrieval; email/push delivery of
notifications; end-to-end browser tests against a staging Supabase project.
