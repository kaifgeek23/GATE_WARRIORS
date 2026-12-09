-- =====================================================================
-- GATE Warriors — functions, triggers, grading & ranking logic
-- Anything that decides a score runs here, server-side, as SECURITY
-- DEFINER, so students can never write their own results.
-- =====================================================================

create table public.solution_views (
  user_id uuid not null references public.profiles(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (user_id, question_id)
);

-- ---------- role helpers ----------------------------------------------
create or replace function public.current_role_name() returns public.user_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('editor', 'admin') and not is_suspended from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' and not is_suspended from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.is_group_member(p_group uuid, p_user uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.group_members where group_id = p_group and user_id = p_user)
$$;

create or replace function public.is_group_moderator(p_group uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.group_members where group_id = p_group and user_id = auth.uid() and role in ('owner', 'moderator'))
$$;

create or replace function public.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.friendships
    where status = 'accepted'
      and ((requester_id = a and addressee_id = b) or (requester_id = b and addressee_id = a))
  )
$$;

-- ---------- new user -> profile ---------------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, full_name, target_year, branch_code, prep_level, daily_hours, target_score, avatar_url)
  values (
    new.id,
    left(coalesce(meta->>'full_name', meta->>'name', split_part(new.email, '@', 1)), 100),
    case when (meta->>'target_year') ~ '^\d{4}$' and (meta->>'target_year')::int between 2024 and 2035 then (meta->>'target_year')::int end,
    case when exists (select 1 from public.branches where code = meta->>'branch_code') then meta->>'branch_code' else 'CS' end,
    case when meta->>'prep_level' in ('beginner', 'intermediate', 'advanced') then (meta->>'prep_level')::public.prep_level else 'beginner' end,
    case when (meta->>'daily_hours') ~ '^\d+(\.\d)?$' and (meta->>'daily_hours')::numeric between 0.5 and 16 then (meta->>'daily_hours')::numeric else 4 end,
    case when (meta->>'target_score') ~ '^\d+(\.\d)?$' and (meta->>'target_score')::numeric between 0 and 100 then (meta->>'target_score')::numeric end,
    meta->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Students cannot promote themselves or lift a suspension.
create or replace function public.guard_profile_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.role is distinct from old.role or new.is_suspended is distinct from old.is_suspended)
     and coalesce(auth.role(), '') <> 'service_role'
     and not public.is_admin() then
    raise exception 'Only administrators can change roles or suspension status' using errcode = '42501';
  end if;
  if new.id = auth.uid() and new.role is distinct from old.role and old.role = 'admin' then
    raise exception 'Administrators cannot change their own role' using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();

-- Group owner becomes a member automatically.
create or replace function public.handle_new_group() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.group_members (group_id, user_id, role) values (new.id, new.owner_id, 'owner')
  on conflict do nothing;
  return new;
end $$;

create trigger on_group_created after insert on public.study_groups
  for each row execute function public.handle_new_group();

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;

create trigger notes_touch before update on public.notes for each row execute function public.touch_updated_at();
create trigger questions_touch before update on public.questions for each row execute function public.touch_updated_at();
create trigger concepts_touch before update on public.concepts for each row execute function public.touch_updated_at();

-- ---------- grading core (internal) -----------------------------------
-- Response shapes: MCQ/MSQ {"selected": ["A","C"]}, NAT {"value": 12.5}
create or replace function public.grade_response(p_question_id uuid, p_response jsonb)
returns table(is_answered boolean, is_correct boolean, marks numeric)
language plpgsql stable security definer set search_path = public as $$
declare
  q record;
  sel text[];
  val numeric;
begin
  select qs.qtype, qs.marks, qs.negative_marks, a.correct_labels, a.nat_min, a.nat_max
    into q
  from public.questions qs join public.question_answers a on a.question_id = qs.id
  where qs.id = p_question_id;
  if not found then
    raise exception 'Question % has no answer key', p_question_id;
  end if;

  if q.qtype in ('MCQ', 'MSQ') then
    select coalesce(array_agg(distinct upper(x) order by upper(x)), '{}')
      into sel
    from jsonb_array_elements_text(coalesce(p_response->'selected', '[]'::jsonb)) x;
    if cardinality(sel) = 0 then
      return query select false, false, 0::numeric; return;
    end if;
    if q.qtype = 'MCQ' and cardinality(sel) > 1 then
      raise exception 'MCQ accepts exactly one option';
    end if;
    if sel = (select array_agg(distinct upper(x) order by upper(x)) from unnest(q.correct_labels) x) then
      return query select true, true, q.marks::numeric;
    else
      return query select true, false, (case when q.qtype = 'MCQ' then -q.negative_marks else 0 end)::numeric;
    end if;
  else
    if p_response ? 'value' and jsonb_typeof(p_response->'value') in ('number', 'string')
       and (p_response->>'value') ~ '^\s*-?\d+(\.\d+)?\s*$' then
      val := (p_response->>'value')::numeric;
    else
      return query select false, false, 0::numeric; return;
    end if;
    if val between q.nat_min and q.nat_max then
      return query select true, true, q.marks::numeric;
    else
      return query select true, false, 0::numeric;
    end if;
  end if;
end $$;

-- Is the question part of a mock the user is currently sitting?
create or replace function public.in_open_mock(p_user uuid, p_question uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.mock_test_attempts a
    join public.mock_test_questions mq on mq.mock_test_id = a.mock_test_id
    where a.user_id = p_user and a.status = 'in_progress' and a.deadline_at + interval '1 minute' > now()
      and mq.question_id = p_question
  )
$$;

-- ---------- achievements ----------------------------------------------
create or replace function public.award_achievements(p_user uuid) returns setof text
language plpgsql security definer set search_path = public as $$
declare
  earned text[] := '{}';
  v_pyq int; v_mocks int; v_acc numeric; v_att int; v_topics int; v_streak int;
begin
  select count(distinct question_id) into v_pyq from public.question_attempts where user_id = p_user;
  if v_pyq >= 100 then earned := array_append(earned, 'first_100_questions'); end if;

  select count(*) into v_mocks from public.mock_test_attempts where user_id = p_user and status in ('submitted', 'expired');
  if v_mocks >= 1 then earned := array_append(earned, 'first_mock'); end if;

  select count(*), avg(case when is_correct then 1 else 0 end) into v_att, v_acc
  from (select is_correct from public.question_attempts where user_id = p_user order by created_at desc limit 50) t;
  if v_att >= 50 and v_acc >= 0.9 then earned := array_append(earned, 'accuracy_90'); end if;

  select count(*) into v_topics from public.student_topic_progress where user_id = p_user and concepts_completed;
  if v_topics >= 10 then earned := array_append(earned, 'ten_topics'); end if;

  v_streak := public.streak_for(p_user);
  if v_streak >= 7 then earned := array_append(earned, 'streak_7'); end if;

  return query
  with ins as (
    insert into public.user_achievements (user_id, achievement_id)
    select p_user, e from unnest(earned) e
    where exists (select 1 from public.achievements where id = e)
    on conflict do nothing
    returning achievement_id
  )
  select achievement_id from ins;
end $$;

-- ---------- activity, streaks -----------------------------------------
create or replace function public.activity_days(p_user uuid, p_since date default null)
returns table(day date)
language sql stable security definer set search_path = public as $$
  with tz as (select coalesce((select timezone from public.profiles where id = p_user), 'Asia/Kolkata') as z)
  select distinct d from (
    select (created_at at time zone (select z from tz))::date d from public.question_attempts where user_id = p_user
    union all select (completed_at at time zone (select z from tz))::date from public.study_plan_tasks where user_id = p_user and status = 'done' and completed_at is not null
    union all select (started_at at time zone (select z from tz))::date from public.study_sessions where user_id = p_user
    union all select (created_at at time zone (select z from tz))::date from public.activity_attempts where user_id = p_user
  ) x where p_since is null or d >= p_since
$$;

create or replace function public.streak_for(p_user uuid) returns int
language plpgsql stable security definer set search_path = public as $$
declare
  today date := (now() at time zone coalesce((select timezone from public.profiles where id = p_user), 'Asia/Kolkata'))::date;
  d date;
  n int := 0;
  days date[];
begin
  select array_agg(day order by day desc) into days from public.activity_days(p_user, today - 400);
  if days is null then return 0; end if;
  -- streak may end today or yesterday
  if days[1] = today then d := today; elsif days[1] = today - 1 then d := today - 1; else return 0; end if;
  foreach today in array days loop
    exit when today <> d;
    n := n + 1; d := d - 1;
  end loop;
  return n;
end $$;

create or replace function public.my_streak() returns int
language sql stable security definer set search_path = public as $$ select public.streak_for(auth.uid()) $$;

create or replace function public.my_activity_days(p_since date) returns setof date
language sql stable security definer set search_path = public as $$ select day from public.activity_days(auth.uid(), p_since) $$;

-- ---------- practice: answer submission -------------------------------
create or replace function public.submit_answer(
  p_question_id uuid,
  p_response jsonb,
  p_time_spent int default 0,
  p_mode public.attempt_mode default 'single',
  p_session_id uuid default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  g record;
  v_first boolean;
  v_topic uuid;
  v_attempt uuid;
  v_new text[];
begin
  if uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  if p_mode = 'mock' then raise exception 'Use the mock test engine for mock answers'; end if;
  if not exists (select 1 from public.questions where id = p_question_id and status = 'published') then
    raise exception 'Question not available';
  end if;
  if public.in_open_mock(uid, p_question_id) then
    raise exception 'This question is part of a mock test you are currently taking';
  end if;
  if p_session_id is not null and not exists (
    select 1 from public.practice_sessions where id = p_session_id and user_id = uid and p_question_id = any(question_ids)
  ) then
    raise exception 'Invalid practice session';
  end if;
  -- simple abuse guard: max 600 graded answers per hour
  if (select count(*) from public.question_attempts where user_id = uid and created_at > now() - interval '1 hour') >= 600 then
    raise exception 'Too many submissions, slow down' using errcode = '54000';
  end if;

  select * into g from public.grade_response(p_question_id, p_response);
  if not g.is_answered then
    raise exception 'No answer provided';
  end if;

  -- counts towards first-attempt accuracy only if no prior attempt and solution not seen first
  v_first := not exists (select 1 from public.question_attempts where user_id = uid and question_id = p_question_id)
         and not exists (select 1 from public.solution_views where user_id = uid and question_id = p_question_id);

  insert into public.question_attempts (user_id, question_id, session_id, mode, response, is_correct, marks_awarded, time_spent_sec, is_first_attempt)
  values (uid, p_question_id, p_session_id, p_mode, p_response, g.is_correct, g.marks, least(greatest(coalesce(p_time_spent, 0), 0), 10800), v_first)
  returning id into v_attempt;

  select topic_id into v_topic from public.questions where id = p_question_id;
  if v_topic is not null then
    insert into public.student_topic_progress (user_id, topic_id, last_studied_at)
    values (uid, v_topic, now())
    on conflict (user_id, topic_id) do update set last_studied_at = now(), updated_at = now();
  end if;

  select coalesce(array_agg(a), '{}') into v_new from public.award_achievements(uid) a;

  return jsonb_build_object(
    'attempt_id', v_attempt,
    'is_correct', g.is_correct,
    'marks_awarded', g.marks,
    'counted_for_accuracy', v_first,
    'new_achievements', to_jsonb(v_new)
  );
end $$;

-- ---------- solutions (gated) -----------------------------------------
create or replace function public.get_solution(p_question_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  res jsonb;
begin
  if uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  if not public.is_staff() then
    if not exists (select 1 from public.questions where id = p_question_id and status = 'published') then
      raise exception 'Question not available';
    end if;
    if public.in_open_mock(uid, p_question_id) then
      raise exception 'Solutions are locked until you submit the mock test';
    end if;
    insert into public.solution_views (user_id, question_id) values (uid, p_question_id) on conflict do nothing;
  end if;

  select jsonb_build_object(
    'question_id', q.id,
    'qtype', q.qtype,
    'correct_labels', a.correct_labels,
    'nat_min', a.nat_min,
    'nat_max', a.nat_max,
    'answer_summary', s.answer_summary,
    'steps_md', s.steps_md,
    'concept_md', s.concept_md,
    'formulas_md', s.formulas_md,
    'common_mistakes_md', s.common_mistakes_md,
    'alternative_md', s.alternative_md,
    'related', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'code', r.code, 'statement', left(r.statement_md, 160)))
      from (select id, code, statement_md from public.questions
            where topic_id = q.topic_id and id <> q.id and status = 'published'
            order by random() limit 3) r
    ), '[]'::jsonb)
  ) into res
  from public.questions q
  left join public.question_answers a on a.question_id = q.id
  left join public.solutions s on s.question_id = q.id
  where q.id = p_question_id;

  return res;
end $$;

-- ---------- mock tests ------------------------------------------------
create or replace function public.start_mock(p_mock_id uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  m record;
  v_attempt uuid;
  v_ranked boolean;
begin
  if uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  select * into m from public.mock_tests where id = p_mock_id and status = 'published';
  if not found then raise exception 'Mock test not available'; end if;
  if m.available_from is not null and now() < m.available_from then raise exception 'This test has not opened yet'; end if;

  -- resume an open attempt if still running
  select id into v_attempt from public.mock_test_attempts
   where mock_test_id = p_mock_id and user_id = uid and status = 'in_progress';
  if found then
    if (select deadline_at from public.mock_test_attempts where id = v_attempt) + interval '1 minute' > now() then
      return v_attempt;
    end if;
    perform public.finalize_mock(v_attempt, 'expired');
  end if;

  -- ranked only for the first attempt, and only within the availability window
  v_ranked := not exists (select 1 from public.mock_test_attempts where mock_test_id = p_mock_id and user_id = uid)
              and (m.available_until is null or now() <= m.available_until);

  insert into public.mock_test_attempts (mock_test_id, user_id, deadline_at, is_ranked)
  values (p_mock_id, uid, now() + make_interval(mins => m.duration_min), v_ranked)
  returning id into v_attempt;
  return v_attempt;
end $$;

create or replace function public.save_mock_response(
  p_attempt_id uuid, p_question_id uuid, p_response jsonb, p_marked boolean default false, p_time_delta int default 0
) returns void
language plpgsql security definer set search_path = public as $$
declare
  a record;
begin
  select * into a from public.mock_test_attempts where id = p_attempt_id and user_id = auth.uid();
  if not found then raise exception 'Attempt not found' using errcode = '42501'; end if;
  if a.status <> 'in_progress' or now() > a.deadline_at + interval '30 seconds' then
    raise exception 'This attempt is closed';
  end if;
  if not exists (select 1 from public.mock_test_questions where mock_test_id = a.mock_test_id and question_id = p_question_id) then
    raise exception 'Question not in this test';
  end if;
  insert into public.mock_test_responses (attempt_id, question_id, response, marked_review, time_spent_sec)
  values (p_attempt_id, p_question_id, p_response, coalesce(p_marked, false), least(greatest(coalesce(p_time_delta, 0), 0), 3600))
  on conflict (attempt_id, question_id) do update
    set response = excluded.response,
        marked_review = excluded.marked_review,
        time_spent_sec = least(public.mock_test_responses.time_spent_sec + excluded.time_spent_sec, 18000),
        updated_at = now();
end $$;

-- internal: grade every question of an attempt
create or replace function public.finalize_mock(p_attempt_id uuid, p_status public.mock_attempt_status default 'submitted')
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  a record;
  r record;
  g record;
  v_score numeric := 0; v_max numeric := 0; v_c int := 0; v_i int := 0; v_u int := 0;
begin
  select * into a from public.mock_test_attempts where id = p_attempt_id for update;
  if a.status <> 'in_progress' then
    return jsonb_build_object('attempt_id', a.id, 'score', a.score, 'already_submitted', true);
  end if;

  for r in
    select mq.question_id, q.marks, resp.response, coalesce(resp.time_spent_sec, 0) as t
    from public.mock_test_questions mq
    join public.questions q on q.id = mq.question_id
    left join public.mock_test_responses resp on resp.attempt_id = a.id and resp.question_id = mq.question_id
    where mq.mock_test_id = a.mock_test_id
  loop
    v_max := v_max + r.marks;
    if r.response is null then
      v_u := v_u + 1;
      continue;
    end if;
    select * into g from public.grade_response(r.question_id, r.response);
    if not g.is_answered then
      v_u := v_u + 1;
      update public.mock_test_responses set is_correct = null, marks_awarded = 0 where attempt_id = a.id and question_id = r.question_id;
      continue;
    end if;
    if g.is_correct then v_c := v_c + 1; else v_i := v_i + 1; end if;
    v_score := v_score + g.marks;
    update public.mock_test_responses set is_correct = g.is_correct, marks_awarded = g.marks
     where attempt_id = a.id and question_id = r.question_id;
    insert into public.question_attempts (user_id, question_id, mode, response, is_correct, marks_awarded, time_spent_sec, is_first_attempt)
    values (a.user_id, r.question_id, 'mock', r.response, g.is_correct, g.marks, least(r.t, 10800),
            not exists (select 1 from public.question_attempts where user_id = a.user_id and question_id = r.question_id)
            and not exists (select 1 from public.solution_views where user_id = a.user_id and question_id = r.question_id));
  end loop;

  update public.mock_test_attempts
     set status = p_status, submitted_at = now(), score = round(v_score, 2), max_score = v_max,
         correct_count = v_c, incorrect_count = v_i, unattempted_count = v_u
   where id = a.id;

  perform public.award_achievements(a.user_id);
  return jsonb_build_object('attempt_id', a.id, 'score', round(v_score, 2), 'max_score', v_max,
                            'correct', v_c, 'incorrect', v_i, 'unattempted', v_u);
end $$;

create or replace function public.submit_mock(p_attempt_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a record;
begin
  select * into a from public.mock_test_attempts where id = p_attempt_id and user_id = auth.uid();
  if not found then raise exception 'Attempt not found' using errcode = '42501'; end if;
  return public.finalize_mock(p_attempt_id, case when now() > a.deadline_at + interval '30 seconds' then 'expired' else 'submitted' end::public.mock_attempt_status);
end $$;

-- close abandoned attempts (call from cron)
create or replace function public.expire_stale_mock_attempts() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select id from public.mock_test_attempts where status = 'in_progress' and deadline_at + interval '1 minute' < now() loop
    perform public.finalize_mock(r.id, 'expired'); n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.mock_review(p_attempt_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a record;
begin
  select * into a from public.mock_test_attempts where id = p_attempt_id and (user_id = auth.uid() or public.is_staff());
  if not found then raise exception 'Attempt not found' using errcode = '42501'; end if;
  if a.status = 'in_progress' then raise exception 'Submit the test to see the review'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'position', mq.position,
      'question_id', q.id,
      'correct_labels', ans.correct_labels,
      'nat_min', ans.nat_min, 'nat_max', ans.nat_max,
      'answer_summary', s.answer_summary,
      'steps_md', s.steps_md,
      'concept_md', s.concept_md,
      'formulas_md', s.formulas_md,
      'common_mistakes_md', s.common_mistakes_md,
      'alternative_md', s.alternative_md
    ) order by mq.position)
    from public.mock_test_questions mq
    join public.questions q on q.id = mq.question_id
    left join public.question_answers ans on ans.question_id = q.id
    left join public.solutions s on s.question_id = q.id
    where mq.mock_test_id = a.mock_test_id
  ), '[]'::jsonb);
end $$;

-- ---------- social ----------------------------------------------------
create or replace view public.public_profiles as
  select id, full_name, username, avatar_url, target_year, branch_code
  from public.profiles where not is_suspended;

create or replace function public.search_students(p_query text) returns setof public.public_profiles
language sql stable security definer set search_path = public as $$
  select * from public.public_profiles
  where id <> auth.uid() and length(trim(p_query)) >= 2
    and (username ilike '%' || trim(p_query) || '%' or full_name ilike '%' || trim(p_query) || '%')
  order by username nulls last limit 20
$$;

create or replace function public.join_group(p_invite_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  select id into g from public.study_groups where invite_code = lower(trim(p_invite_code));
  if not found then raise exception 'Invalid invite code'; end if;
  if (select count(*) from public.group_members where group_id = g) >= 50 then raise exception 'Group is full'; end if;
  insert into public.group_members (group_id, user_id) values (g, auth.uid()) on conflict do nothing;
  return g;
end $$;

create or replace function public.add_friend_to_group(p_group uuid, p_friend uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_group_moderator(p_group) then raise exception 'Only group owners/moderators can invite' using errcode = '42501'; end if;
  if not public.are_friends(auth.uid(), p_friend) then raise exception 'You can only add accepted friends'; end if;
  insert into public.group_members (group_id, user_id) values (p_group, p_friend) on conflict do nothing;
  insert into public.notifications (user_id, kind, title, body, link)
  values (p_friend, 'group', 'You were added to a study group',
          (select name from public.study_groups where id = p_group), '/groups/' || p_group);
end $$;

create or replace function public.group_progress(p_group uuid) returns table(
  user_id uuid, full_name text, username text, avatar_url text, role text,
  questions_this_week bigint, accuracy_this_week numeric, streak int
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_group_member(p_group) then raise exception 'Not a member' using errcode = '42501'; end if;
  return query
  select m.user_id, p.full_name, p.username, p.avatar_url, m.role,
         count(qa.id), round(100.0 * avg(case when qa.is_correct then 1 else 0 end), 1),
         public.streak_for(m.user_id)
  from public.group_members m
  join public.profiles p on p.id = m.user_id
  left join public.question_attempts qa on qa.user_id = m.user_id and qa.created_at >= date_trunc('week', now())
  where m.group_id = p_group
  group by m.user_id, p.full_name, p.username, p.avatar_url, m.role
  order by count(qa.id) desc;
end $$;

-- notify on friend request
create or replace function public.notify_friend_request() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, kind, title, body, link)
    values (new.addressee_id, 'friend_request', 'New friend request',
            coalesce((select full_name from public.profiles where id = new.requester_id), 'A student') || ' wants to be study friends',
            '/friends');
  elsif new.status = 'accepted' and old.status <> 'accepted' then
    insert into public.notifications (user_id, kind, title, body, link)
    values (new.requester_id, 'friend_request', 'Friend request accepted',
            coalesce((select full_name from public.profiles where id = new.addressee_id), 'A student') || ' accepted your request',
            '/friends');
  end if;
  return new;
end $$;
create trigger friendships_notify after insert or update on public.friendships
  for each row execute function public.notify_friend_request();

create or replace function public.notify_achievement() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, kind, title, body, link)
  values (new.user_id, 'achievement', 'Achievement unlocked',
          (select name || ' — ' || description from public.achievements where id = new.achievement_id), '/profile');
  return new;
end $$;
create trigger user_achievements_notify after insert on public.user_achievements
  for each row execute function public.notify_achievement();

-- ---------- leaderboard -----------------------------------------------
-- Fair ranking rules:
--  * Mock score = average % of RANKED attempts (first attempt per test, inside the test window).
--  * Accuracy  = first-attempt accuracy only (re-solving or peeking at the solution first does not count).
--  * Accuracy is damped below 10 first attempts so 1/1 = 100% cannot top the board.
--  * Suspended accounts are excluded.
create or replace function public.leaderboard(p_period text default 'weekly', p_scope text default 'global', p_limit int default 50)
returns table(
  rank bigint, user_id uuid, full_name text, username text, avatar_url text,
  mock_score numeric, accuracy numeric, questions_solved bigint, improvement numeric,
  active_days bigint, streak int, is_me boolean
)
language plpgsql stable security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  v_from timestamptz; v_prev timestamptz;
begin
  if uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  if p_period = 'weekly' then v_from := date_trunc('week', now()); v_prev := v_from - interval '1 week';
  elsif p_period = 'monthly' then v_from := date_trunc('month', now()); v_prev := v_from - interval '1 month';
  elsif p_period = 'consistency' then v_from := now() - interval '30 days'; v_prev := v_from - interval '30 days';
  else v_from := '-infinity'; v_prev := '-infinity'; end if;

  return query
  with pool as (
    select p.id, p.full_name, p.username, p.avatar_url from public.profiles p
    where not p.is_suspended
      and (p_scope <> 'friends' or p.id = uid or public.are_friends(uid, p.id))
  ),
  mocks as (
    select a.user_id,
      avg(case when a.submitted_at >= v_from then 100.0 * a.score / nullif(a.max_score, 0) end) cur,
      avg(case when a.submitted_at >= v_prev and a.submitted_at < v_from then 100.0 * a.score / nullif(a.max_score, 0) end) prev
    from public.mock_test_attempts a
    where a.is_ranked and a.status in ('submitted', 'expired') and a.submitted_at >= v_prev
    group by a.user_id
  ),
  acc as (
    select qa.user_id, count(*) n, avg(case when qa.is_correct then 1.0 else 0 end) a
    from public.question_attempts qa
    where qa.is_first_attempt and qa.created_at >= v_from
    group by qa.user_id
  ),
  act as (
    select pool.id user_id, (select count(*) from public.activity_days(pool.id, (now() - interval '30 days')::date)) d
    from pool where p_period = 'consistency'
  ),
  rows as (
    select pool.*, round(mocks.cur, 1) ms, round(100 * acc.a, 1) ac, coalesce(acc.n, 0) n,
           case when mocks.cur is not null and mocks.prev is not null then round(mocks.cur - mocks.prev, 1) end imp,
           coalesce(act.d, 0) d,
           case when p_period = 'consistency' then public.streak_for(pool.id) else 0 end s,
           coalesce(acc.a, 0) * least(coalesce(acc.n, 0), 10) / 10.0 damped
    from pool
    left join mocks on mocks.user_id = pool.id
    left join acc on acc.user_id = pool.id
    left join act on act.user_id = pool.id
  )
  select row_number() over (order by
           case when p_period = 'consistency' then rows.d end desc nulls last,
           case when p_period = 'consistency' then rows.s end desc nulls last,
           rows.ms desc nulls last, rows.damped desc, rows.n desc, rows.id),
         rows.id, rows.full_name, rows.username, rows.avatar_url,
         rows.ms, rows.ac, rows.n, rows.imp, rows.d, rows.s, rows.id = uid
  from rows
  where (p_period = 'consistency' and rows.d > 0) or (p_period <> 'consistency' and (rows.ms is not null or rows.n > 0))
     or rows.id = uid
  order by 1
  limit greatest(least(p_limit, 200), 1);
end $$;

-- ---------- analytics helpers (caller's own data) ---------------------
create or replace function public.my_topic_stats() returns table(
  topic_id uuid, subject_id uuid, attempted bigint, correct bigint, accuracy numeric, avg_time numeric
)
language sql stable security invoker set search_path = public as $$
  select q.topic_id, q.subject_id, count(*), count(*) filter (where qa.is_correct),
         round(100.0 * avg(case when qa.is_correct then 1 else 0 end), 1),
         round(avg(qa.time_spent_sec), 1)
  from public.question_attempts qa join public.questions q on q.id = qa.question_id
  where qa.user_id = auth.uid()
  group by q.topic_id, q.subject_id
$$;

-- ---------- notifications (cron) --------------------------------------
create or replace function public.generate_daily_notifications() returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0; r record; k text := to_char(now() at time zone 'Asia/Kolkata', 'YYYY-MM-DD');
begin
  for r in
    select p.id, p.notification_prefs np,
      (select count(*) from public.study_plan_tasks t where t.user_id = p.id and t.status = 'pending'
         and t.scheduled_date = (now() at time zone p.timezone)::date) today_tasks,
      (select count(*) from public.study_plan_tasks t where t.user_id = p.id and t.status in ('pending', 'missed')
         and t.scheduled_date < (now() at time zone p.timezone)::date) overdue,
      (select count(*) from public.flashcard_reviews f where f.user_id = p.id and f.next_review_at <= now()) due_cards
    from public.profiles p where p.onboarded and not p.is_suspended
  loop
    if (r.np->>'daily_reminder')::boolean and r.today_tasks > 0 then
      insert into public.notifications (user_id, kind, title, body, link, dedupe_key)
      values (r.id, 'daily_reminder', 'Today''s study plan is ready', r.today_tasks || ' task(s) scheduled for today', '/plan', 'daily:' || k)
      on conflict do nothing; n := n + 1;
    end if;
    if (r.np->>'pending_tasks')::boolean and r.overdue > 0 then
      insert into public.notifications (user_id, kind, title, body, link, dedupe_key)
      values (r.id, 'pending_tasks', 'You have overdue tasks', r.overdue || ' task(s) are pending from earlier days. Reschedule them in one click.', '/plan', 'overdue:' || k)
      on conflict do nothing; n := n + 1;
    end if;
    if (r.np->>'revision')::boolean and r.due_cards > 0 then
      insert into public.notifications (user_id, kind, title, body, link, dedupe_key)
      values (r.id, 'revision', 'Flashcards due for revision', r.due_cards || ' card(s) are due in your memory challenge', '/activities/memory', 'rev:' || k)
      on conflict do nothing; n := n + 1;
    end if;
    if (r.np->>'streak')::boolean and public.streak_for(r.id) >= 3
       and not exists (select 1 from public.activity_days(r.id, (now() at time zone 'Asia/Kolkata')::date)) then
      insert into public.notifications (user_id, kind, title, body, link, dedupe_key)
      values (r.id, 'streak', 'Keep your streak alive', 'You are on a ' || public.streak_for(r.id) || '-day streak. Solve one question today to keep it.', '/practice', 'streak:' || k)
      on conflict do nothing; n := n + 1;
    end if;
  end loop;
  return n;
end $$;

create or replace function public.generate_weekly_summaries() returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0; r record; k text := to_char(now(), 'IYYY-IW');
begin
  for r in
    select p.id,
      count(qa.id) q, round(100.0 * avg(case when qa.is_correct then 1 else 0 end)) acc
    from public.profiles p
    left join public.question_attempts qa on qa.user_id = p.id and qa.created_at >= now() - interval '7 days'
    where p.onboarded and not p.is_suspended and coalesce((p.notification_prefs->>'weekly_summary')::boolean, true)
    group by p.id
  loop
    insert into public.notifications (user_id, kind, title, body, link, dedupe_key)
    values (r.id, 'weekly_summary', 'Your weekly summary',
            case when r.q = 0 then 'No questions solved this week. A fresh week is a fresh start!'
                 else r.q || ' questions solved with ' || r.acc || '% accuracy this week.' end,
            '/analytics', 'weekly:' || k)
    on conflict do nothing; n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.announce_mock(p_mock_id uuid) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_staff() and coalesce(auth.role(), '') <> 'service_role' then raise exception 'Forbidden' using errcode = '42501'; end if;
  insert into public.notifications (user_id, kind, title, body, link, dedupe_key)
  select p.id, 'mock_announcement', 'New mock test: ' || m.title,
         coalesce(m.description, m.duration_min || ' minutes, ' || m.total_marks || ' marks'),
         '/mock-tests/' || m.id, 'mock:' || m.id
  from public.profiles p cross join public.mock_tests m
  where m.id = p_mock_id and m.status = 'published' and not p.is_suspended
    and coalesce((p.notification_prefs->>'mock_announcements')::boolean, true)
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------- admin analytics -------------------------------------------
create or replace function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'Forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'students', (select count(*) from public.profiles where role = 'student'),
    'active_7d', (select count(distinct user_id) from public.question_attempts where created_at > now() - interval '7 days'),
    'questions', (select count(*) from public.questions),
    'official_verified', (select count(*) from public.questions q join public.question_sources s on s.id = q.source_id where s.kind = 'official_pyq' and s.verification_status = 'verified'),
    'attempts_7d', (select count(*) from public.question_attempts where created_at > now() - interval '7 days'),
    'mock_attempts', (select count(*) from public.mock_test_attempts where status <> 'in_progress'),
    'open_reports', (select count(*) from public.reports where status = 'open'),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('day', d, 'attempts', c, 'users', u) order by d), '[]'::jsonb) from (
       select created_at::date d, count(*) c, count(distinct user_id) u from public.question_attempts
       where created_at > now() - interval '14 days' group by 1) x)
  );
end $$;

-- Weekly challenge winner = best average ranked-mock % in the previous ISO week (cron, Mondays).
create or replace function public.award_weekly_winners() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  with prev as (
    select user_id, avg(100.0 * score / nullif(max_score, 0)) pct
    from public.mock_test_attempts
    where is_ranked and status in ('submitted', 'expired')
      and submitted_at >= date_trunc('week', now()) - interval '1 week'
      and submitted_at < date_trunc('week', now())
    group by user_id
  ), top as (
    select user_id from prev where pct = (select max(pct) from prev) and pct > 0
  )
  insert into public.user_achievements (user_id, achievement_id)
  select user_id, 'weekly_winner' from top
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;
