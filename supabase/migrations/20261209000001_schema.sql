-- =====================================================================
-- GATE Warriors — core schema
-- Users live in auth.users (Supabase Auth). Everything app-specific
-- hangs off public.profiles (1:1 with auth.users).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- enums ----------------------------------------------------
create type public.user_role as enum ('student', 'editor', 'admin');
create type public.prep_level as enum ('beginner', 'intermediate', 'advanced');
create type public.question_type as enum ('MCQ', 'MSQ', 'NAT');
create type public.difficulty as enum ('easy', 'medium', 'hard');
create type public.source_kind as enum ('official_pyq', 'sample', 'editor_original', 'ai_generated');
create type public.verification_status as enum ('verified', 'unverified', 'rejected');
create type public.content_status as enum ('draft', 'published', 'archived');
create type public.task_kind as enum ('learn', 'pyq', 'revision', 'mock', 'quiz');
create type public.task_status as enum ('pending', 'done', 'missed', 'skipped');
create type public.attempt_mode as enum ('topic', 'subject', 'paper', 'custom', 'weak', 'single', 'revision', 'rapid_fire', 'daily_quiz', 'mock');
create type public.mock_attempt_status as enum ('in_progress', 'submitted', 'expired');
create type public.friendship_status as enum ('pending', 'accepted', 'declined');

-- ---------- reference: branches & syllabus ----------------------------
create table public.branches (
  code text primary key check (code ~ '^[A-Z]{2,4}$'),
  name text not null,
  is_active boolean not null default true
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  branch_code text not null references public.branches(code) on update cascade,
  slug text not null check (slug ~ '^[a-z0-9-]+$'),
  name text not null check (length(name) between 2 and 120),
  description text,
  icon text,
  exam_weight numeric(4,1) not null default 0 check (exam_weight >= 0), -- approx marks in paper
  sort_order int not null default 0,
  unique (branch_code, slug)
);

create table public.modules (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  name text not null,
  sort_order int not null default 0
);

create table public.topics (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  module_id uuid references public.modules(id) on delete set null,
  slug text not null check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  summary text,
  est_hours numeric(4,1) not null default 3 check (est_hours > 0 and est_hours <= 50),
  sort_order int not null default 0,
  unique (subject_id, slug)
);

create table public.subtopics (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.topics(id) on delete cascade,
  name text not null,
  sort_order int not null default 0
);

create table public.concepts (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.topics(id) on delete cascade,
  subtopic_id uuid references public.subtopics(id) on delete set null,
  kind text not null default 'explanation'
    check (kind in ('explanation', 'definition', 'property', 'example', 'formula', 'observation', 'summary')),
  title text not null,
  body_md text not null,
  sort_order int not null default 0,
  status public.content_status not null default 'published',
  updated_at timestamptz not null default now(),
  search tsvector generated always as (to_tsvector('english', coalesce(title, '') || ' ' || coalesce(body_md, ''))) stored
);

-- ---------- users / profiles ------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (length(full_name) <= 100),
  username text unique check (username ~ '^[a-z0-9_]{3,24}$'),
  avatar_url text,
  role public.user_role not null default 'student',
  branch_code text not null default 'CS' references public.branches(code),
  target_year int check (target_year between 2024 and 2035),
  exam_date date,
  prep_level public.prep_level not null default 'beginner',
  daily_hours numeric(3,1) not null default 4 check (daily_hours between 0.5 and 16),
  target_score numeric(5,1) check (target_score between 0 and 100),
  preferred_time text check (preferred_time in ('early_morning', 'morning', 'afternoon', 'evening', 'night')),
  completed_subject_ids uuid[] not null default '{}',
  weak_subject_ids uuid[] not null default '{}',
  timezone text not null default 'Asia/Kolkata',
  onboarded boolean not null default false,
  is_suspended boolean not null default false,
  notification_prefs jsonb not null default
    '{"daily_reminder": true, "pending_tasks": true, "revision": true, "mock_announcements": true, "weekly_summary": true, "streak": true}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- question bank ---------------------------------------------
create table public.question_sources (
  id uuid primary key default gen_random_uuid(),
  kind public.source_kind not null,
  exam_year int check (exam_year between 1991 and 2100),
  paper text,                 -- e.g. 'CS', 'CS-1', 'CS-2'
  session_label text,         -- e.g. 'Set 1', 'Forenoon'
  question_number int,        -- number in the official paper
  source_name text not null,  -- where it was taken from (official paper PDF, book, editor)
  source_url text,
  verification_status public.verification_status not null default 'unverified',
  verified_by uuid references public.profiles(id),
  verified_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  -- an official PYQ must carry its year and paper
  check (kind <> 'official_pyq' or (exam_year is not null and paper is not null))
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  code text unique,                       -- human-readable id, e.g. GW-OS-0012
  source_id uuid not null references public.question_sources(id) on delete restrict,
  subject_id uuid not null references public.subjects(id) on delete restrict,
  topic_id uuid references public.topics(id) on delete set null,
  subtopic_id uuid references public.subtopics(id) on delete set null,
  qtype public.question_type not null,
  statement_md text not null check (length(statement_md) between 5 and 20000),
  image_url text,
  marks numeric(3,1) not null check (marks in (1, 2)),
  negative_marks numeric(4,3) not null default 0 check (negative_marks >= 0 and negative_marks <= 1),
  difficulty public.difficulty not null default 'medium',
  status public.content_status not null default 'published',
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search tsvector generated always as (to_tsvector('english', statement_md)) stored,
  -- GATE rule: NAT and MSQ have no negative marking
  check (qtype = 'MCQ' or negative_marks = 0)
);

-- Options are visible to students; correctness is NOT stored here.
create table public.question_options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  label text not null check (label ~ '^[A-H]$'),
  body_md text not null,
  sort_order int not null default 0,
  unique (question_id, label)
);

-- Answer key — readable only by editors/admins and by SECURITY DEFINER functions.
create table public.question_answers (
  question_id uuid primary key references public.questions(id) on delete cascade,
  correct_labels text[] not null default '{}',   -- MCQ: exactly one, MSQ: one or more
  nat_min numeric,
  nat_max numeric,
  check (nat_min is null or nat_max is null or nat_min <= nat_max)
);

create table public.solutions (
  question_id uuid primary key references public.questions(id) on delete cascade,
  answer_summary text not null,
  steps_md text not null,
  concept_md text,
  formulas_md text,
  common_mistakes_md text,
  alternative_md text,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);

-- ---------- study planner ---------------------------------------------
create table public.study_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  start_date date not null,
  total_days int not null default 60 check (total_days between 7 and 365),
  daily_hours numeric(3,1) not null check (daily_hours between 0.5 and 16),
  holidays date[] not null default '{}',
  is_active boolean not null default true,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create unique index study_plans_one_active on public.study_plans(user_id) where is_active;

create table public.study_plan_tasks (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.study_plans(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  day_number int not null check (day_number >= 1),
  scheduled_date date not null,
  subject_id uuid references public.subjects(id) on delete set null,
  topic_id uuid references public.topics(id) on delete set null,
  kind public.task_kind not null,
  title text not null check (length(title) between 2 and 200),
  objective text,
  est_minutes int not null default 60 check (est_minutes between 5 and 600),
  target_count int check (target_count between 0 and 200),
  status public.task_status not null default 'pending',
  completed_at timestamptz,
  rescheduled_from date,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table public.student_topic_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  topic_id uuid not null references public.topics(id) on delete cascade,
  concepts_completed boolean not null default false,
  revision_completed boolean not null default false,
  last_studied_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, topic_id)
);

create table public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  topic_id uuid references public.topics(id) on delete set null,
  source text not null default 'timer' check (source in ('timer', 'manual', 'practice', 'mock', 'activity')),
  started_at timestamptz not null default now(),
  minutes int not null check (minutes between 1 and 600),
  note text
);

-- ---------- practice & attempts ---------------------------------------
create table public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  mode public.attempt_mode not null,
  title text not null,
  config jsonb not null default '{}'::jsonb,
  question_ids uuid[] not null check (cardinality(question_ids) between 1 and 100),
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

-- Written ONLY by SECURITY DEFINER grading functions.
create table public.question_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  session_id uuid references public.practice_sessions(id) on delete set null,
  mode public.attempt_mode not null,
  response jsonb not null,
  is_correct boolean not null,
  marks_awarded numeric(5,3) not null default 0,
  time_spent_sec int not null default 0 check (time_spent_sec between 0 and 10800),
  is_first_attempt boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- mock tests ------------------------------------------------
create table public.mock_tests (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  branch_code text not null default 'CS' references public.branches(code),
  duration_min int not null check (duration_min between 5 and 300),
  total_marks numeric(5,1) not null check (total_marks > 0),
  is_weekly boolean not null default false,
  available_from timestamptz,
  available_until timestamptz,
  status public.content_status not null default 'draft',
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  check (available_until is null or available_from is null or available_until > available_from)
);

create table public.mock_test_questions (
  mock_test_id uuid not null references public.mock_tests(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete restrict,
  position int not null check (position >= 1),
  section text not null default 'Technical',
  primary key (mock_test_id, question_id),
  unique (mock_test_id, position)
);

create table public.mock_test_attempts (
  id uuid primary key default gen_random_uuid(),
  mock_test_id uuid not null references public.mock_tests(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  started_at timestamptz not null default now(),
  deadline_at timestamptz not null,
  submitted_at timestamptz,
  status public.mock_attempt_status not null default 'in_progress',
  is_ranked boolean not null default false,
  score numeric(6,2),
  max_score numeric(6,2),
  correct_count int,
  incorrect_count int,
  unattempted_count int
);
-- only one ranked attempt per user per test (anti-duplicate)
create unique index mock_attempts_one_ranked on public.mock_test_attempts(mock_test_id, user_id) where is_ranked;
-- only one in-progress attempt per user per test
create unique index mock_attempts_one_open on public.mock_test_attempts(mock_test_id, user_id) where status = 'in_progress';

create table public.mock_test_responses (
  attempt_id uuid not null references public.mock_test_attempts(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  response jsonb,
  marked_review boolean not null default false,
  visited boolean not null default true,
  time_spent_sec int not null default 0 check (time_spent_sec between 0 and 18000),
  is_correct boolean,
  marks_awarded numeric(5,3),
  updated_at timestamptz not null default now(),
  primary key (attempt_id, question_id)
);

-- ---------- revision & activities -------------------------------------
create table public.flashcards (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid references public.topics(id) on delete cascade,
  owner_id uuid references public.profiles(id) on delete cascade, -- null = platform card
  front text not null check (length(front) between 1 and 1000),
  back text not null check (length(back) between 1 and 3000),
  is_ai_generated boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.flashcard_reviews (
  user_id uuid not null references public.profiles(id) on delete cascade,
  flashcard_id uuid not null references public.flashcards(id) on delete cascade,
  status text not null check (status in ('known', 'difficult')),
  interval_days int not null default 1 check (interval_days between 0 and 365),
  next_review_at timestamptz not null default now(),
  review_count int not null default 1,
  updated_at timestamptz not null default now(),
  primary key (user_id, flashcard_id)
);

create table public.learning_activities (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('match', 'fill_blank', 'formula')),
  topic_id uuid references public.topics(id) on delete cascade,
  title text not null,
  content jsonb not null,
  status public.content_status not null default 'published',
  created_at timestamptz not null default now()
);

create table public.activity_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  activity_id uuid references public.learning_activities(id) on delete set null,
  kind text not null check (kind in ('flashcards', 'rapid_fire', 'match', 'fill_blank', 'formula', 'daily_quiz', 'memory', 'revision')),
  score numeric(6,2) not null check (score >= 0),
  max_score numeric(6,2) not null check (max_score > 0 and score <= max_score),
  best_streak int not null default 0,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------- notes & bookmarks -----------------------------------------
create table public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  question_id uuid references public.questions(id) on delete cascade,
  topic_id uuid references public.topics(id) on delete cascade,
  concept_id uuid references public.concepts(id) on delete cascade,
  list_name text not null default 'Saved' check (length(list_name) between 1 and 60),
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  check (num_nonnulls(question_id, topic_id, concept_id) = 1)
);
create unique index bookmarks_unique_q on public.bookmarks(user_id, question_id, list_name) where question_id is not null;
create unique index bookmarks_unique_t on public.bookmarks(user_id, topic_id, list_name) where topic_id is not null;
create unique index bookmarks_unique_c on public.bookmarks(user_id, concept_id, list_name) where concept_id is not null;

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  topic_id uuid references public.topics(id) on delete set null,
  title text not null check (length(title) between 1 and 200),
  body_md text not null default '' check (length(body_md) <= 50000),
  tags text[] not null default '{}',
  in_revision_list boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search tsvector generated always as (to_tsvector('english', coalesce(title, '') || ' ' || coalesce(body_md, ''))) stored
);

-- ---------- social ----------------------------------------------------
create table public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  status public.friendship_status not null default 'pending',
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (requester_id <> addressee_id)
);
create unique index friendships_pair on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));

create table public.study_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 3 and 60),
  description text check (length(description) <= 500),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  invite_code text not null unique default encode(gen_random_bytes(6), 'hex'),
  weekly_target_questions int not null default 50 check (weekly_target_questions between 0 and 5000),
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.study_groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'moderator', 'member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table public.group_posts (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.study_groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null default 'discussion' check (kind in ('discussion', 'note', 'achievement', 'question')),
  body text not null check (length(body) between 1 and 5000),
  question_id uuid references public.questions(id) on delete set null,
  note_id uuid references public.notes(id) on delete set null,
  is_hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('question', 'post', 'solution')),
  target_id uuid not null,
  reason text not null check (length(reason) between 3 and 1000),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  resolution_note text,
  resolved_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

-- ---------- achievements & notifications ------------------------------
create table public.achievements (
  id text primary key,
  name text not null,
  description text not null,
  icon text not null default 'trophy',
  sort_order int not null default 0
);

create table public.user_achievements (
  user_id uuid not null references public.profiles(id) on delete cascade,
  achievement_id text not null references public.achievements(id) on delete cascade,
  earned_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('daily_reminder', 'pending_tasks', 'revision', 'mock_announcement', 'weekly_summary', 'streak', 'friend_request', 'achievement', 'group', 'system')),
  title text not null,
  body text,
  link text,
  dedupe_key text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index notifications_dedupe on public.notifications(user_id, dedupe_key) where dedupe_key is not null;

-- ---------- AI tutor --------------------------------------------------
create table public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default 'New conversation',
  level text not null default 'gate' check (level in ('beginner', 'intermediate', 'advanced', 'gate')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (length(content) <= 40000),
  sources jsonb not null default '[]'::jsonb,
  had_image boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- indexes ---------------------------------------------------
create index on public.subjects(branch_code, sort_order);
create index on public.modules(subject_id, sort_order);
create index on public.topics(subject_id, sort_order);
create index on public.subtopics(topic_id);
create index on public.concepts(topic_id, sort_order);
create index concepts_search_idx on public.concepts using gin(search);
create index on public.questions(subject_id, topic_id);
create index on public.questions(source_id);
create index on public.questions(status, qtype, difficulty);
create index questions_search_idx on public.questions using gin(search);
create index on public.question_sources(kind, exam_year);
create index on public.question_options(question_id, sort_order);
create index on public.study_plan_tasks(user_id, scheduled_date);
create index on public.study_plan_tasks(plan_id, day_number);
create index on public.question_attempts(user_id, created_at desc);
create index on public.question_attempts(user_id, question_id);
create index on public.question_attempts(session_id);
create index on public.practice_sessions(user_id, started_at desc);
create index on public.mock_test_attempts(user_id, started_at desc);
create index on public.mock_test_attempts(mock_test_id, status);
create index on public.study_sessions(user_id, started_at desc);
create index on public.activity_attempts(user_id, created_at desc);
create index on public.bookmarks(user_id, created_at desc);
create index on public.notes(user_id, updated_at desc);
create index notes_search_idx on public.notes using gin(search);
create index on public.friendships(addressee_id, status);
create index on public.friendships(requester_id, status);
create index on public.group_members(user_id);
create index on public.group_posts(group_id, created_at desc);
create index on public.notifications(user_id, created_at desc);
create index on public.ai_messages(conversation_id, created_at);
create index on public.ai_messages(user_id, created_at desc);
create index on public.flashcards(topic_id);
create index on public.reports(status, created_at desc);
