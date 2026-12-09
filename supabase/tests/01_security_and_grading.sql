-- Run against a LOCAL database prepared with 00_local_auth_stub.sql + migrations + seed.
-- psql -v ON_ERROR_STOP=1 -f supabase/tests/01_security_and_grading.sql
-- Every check raises an exception on failure; the script ends with 'ALL DB TESTS PASSED'.

\set ON_ERROR_STOP 1
\set alice '''11111111-1111-4111-a111-111111111111'''
\set bob   '''22222222-2222-4222-a222-222222222222'''

-- fixtures (as superuser)
delete from auth.users where id in (:alice, :bob);
insert into auth.users (id, email, raw_user_meta_data) values
  (:alice, 'alice@test.local', '{"full_name":"Alice Test","target_year":"2027","prep_level":"intermediate","daily_hours":"5"}'),
  (:bob,   'bob@test.local',   '{"full_name":"Bob Test","daily_hours":"999"}');

do $$ begin
  assert (select full_name from public.profiles where id = '11111111-1111-4111-a111-111111111111') = 'Alice Test', 'profile trigger name';
  assert (select target_year from public.profiles where id = '11111111-1111-4111-a111-111111111111') = 2027, 'profile trigger year';
  assert (select daily_hours from public.profiles where id = '22222222-2222-4222-a222-222222222222') = 4, 'invalid metadata falls back to default';
end $$;

create or replace function pg_temp.as_user(u uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, false);
  execute 'set role authenticated';
end $$;

-- ===== 1. answer keys and solutions are hidden from students ==========
select pg_temp.as_user(:alice);
do $$ begin
  assert (select count(*) from public.questions) = 47, 'student sees published questions';
  assert (select count(*) from public.question_options) > 0, 'student sees options';
  assert (select count(*) from public.question_answers) = 0, 'answer keys hidden';
  assert (select count(*) from public.solutions) = 0, 'solutions hidden';
end $$;

-- ===== 2. students cannot write results or escalate ====================
do $$ begin
  begin
    insert into public.question_attempts (user_id, question_id, mode, response, is_correct)
    select '11111111-1111-4111-a111-111111111111', id, 'single', '{}', true from public.questions limit 1;
    raise exception 'FAIL: direct attempt insert allowed';
  exception when insufficient_privilege then null; end;

  begin
    update public.profiles set role = 'admin' where id = '11111111-1111-4111-a111-111111111111';
    raise exception 'FAIL: role escalation allowed';
  exception when insufficient_privilege then null; end;

  begin
    perform public.grade_response((select id from public.questions limit 1), '{}');
    raise exception 'FAIL: internal grader callable';
  exception when insufficient_privilege then null; end;

  update public.profiles set full_name = 'Alice T', onboarded = true where id = '11111111-1111-4111-a111-111111111111';
  assert (select full_name from public.profiles where id = '11111111-1111-4111-a111-111111111111') = 'Alice T', 'own profile editable';
  assert (select count(*) from public.profiles) = 1, 'cannot read other profiles';
end $$;

-- ===== 3. grading: MCQ, MSQ, NAT, negative marks ========================
do $$
declare r jsonb; q uuid;
begin
  -- MCQ 1 mark, correct B
  select id into q from public.questions where code = 'GW-EM-0003';
  r := public.submit_answer(q, '{"selected":["A"]}', 30, 'single');
  assert (r->>'is_correct')::boolean = false and (r->>'marks_awarded')::numeric = -0.333, 'MCQ wrong → -1/3';
  assert (r->>'counted_for_accuracy')::boolean, 'first attempt counted';
  r := public.submit_answer(q, '{"selected":["b"]}', 20, 'single');
  assert (r->>'is_correct')::boolean and (r->>'marks_awarded')::numeric = 1, 'MCQ right (case-insensitive)';
  assert not (r->>'counted_for_accuracy')::boolean, 're-attempt not counted';

  -- MSQ correct A,B,C ; partial = wrong, no negative
  select id into q from public.questions where code = 'GW-DM-0005';
  r := public.submit_answer(q, '{"selected":["A","B"]}', 10, 'single');
  assert not (r->>'is_correct')::boolean and (r->>'marks_awarded')::numeric = 0, 'MSQ partial = 0';
  r := public.submit_answer(q, '{"selected":["C","A","B"]}', 10, 'single');
  assert (r->>'is_correct')::boolean and (r->>'marks_awarded')::numeric = 2, 'MSQ order-insensitive';

  -- NAT range
  select id into q from public.questions where code = 'GW-CO-0003';
  r := public.submit_answer(q, '{"value":"170.7"}', 60, 'single');
  assert (r->>'is_correct')::boolean, 'NAT in range';
  r := public.submit_answer(q, '{"value":171}', 60, 'single');
  assert not (r->>'is_correct')::boolean, 'NAT out of range';

  begin
    perform public.submit_answer(q, '{"value":"abc"}', 0, 'single');
    raise exception 'FAIL: garbage NAT accepted';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
  end;
end $$;

-- ===== 4. peeking at the solution removes first-attempt credit ==========
do $$
declare r jsonb; q uuid; sol jsonb;
begin
  select id into q from public.questions where code = 'GW-OS-0002';
  sol := public.get_solution(q);
  assert sol->>'answer_summary' = '9' and (sol->>'nat_min')::numeric = 9, 'solution returned';
  r := public.submit_answer(q, '{"value":9}', 5, 'single');
  assert (r->>'is_correct')::boolean and not (r->>'counted_for_accuracy')::boolean, 'peeked answer not counted';
end $$;

-- ===== 5. mock test engine & anti-cheat =================================
do $$
declare
  m uuid := (select id from public.mock_tests limit 1);
  a uuid; a2 uuid; q uuid; res jsonb; rv jsonb;
begin
  a := public.start_mock(m);
  assert public.start_mock(m) = a, 'resume open attempt';
  assert (select is_ranked from public.mock_test_attempts where id = a), 'first attempt ranked';

  select question_id into q from public.mock_test_questions where mock_test_id = m and position = 1;
  begin
    perform public.get_solution(q);
    raise exception 'FAIL: solution visible during mock';
  exception when raise_exception then if sqlerrm like 'FAIL%' then raise; end if; end;
  begin
    perform public.submit_answer(q, '{"value":2}', 0, 'single');
    raise exception 'FAIL: practice answer allowed during mock';
  exception when raise_exception then if sqlerrm like 'FAIL%' then raise; end if; end;
  begin
    perform public.mock_review(a);
    raise exception 'FAIL: review before submit';
  exception when raise_exception then if sqlerrm like 'FAIL%' then raise; end if; end;

  -- answer Q1 (GW-EM-0001, NAT 2) correctly, Q2 (GW-EM-0003 MCQ, B) wrongly, mark Q3 for review w/o answer
  perform public.save_mock_response(a, q, '{"value":2}', false, 40);
  perform public.save_mock_response(a, (select question_id from public.mock_test_questions where mock_test_id = m and position = 2), '{"selected":["C"]}', false, 30);
  perform public.save_mock_response(a, (select question_id from public.mock_test_questions where mock_test_id = m and position = 3), null, true, 10);
  -- overwrite Q1 keeps cumulative time
  perform public.save_mock_response(a, q, '{"value":2}', false, 5);
  assert (select time_spent_sec from public.mock_test_responses where attempt_id = a and question_id = q) = 45, 'time accumulates';

  begin
    perform public.save_mock_response(a, (select id from public.questions where code = 'GW-GA-0002' and id not in (select question_id from public.mock_test_questions where mock_test_id = m)), '{"selected":["A"]}', false, 1);
    raise exception 'FAIL: foreign question accepted';
  exception when raise_exception then if sqlerrm like 'FAIL%' then raise; end if; when not_null_violation then null; end;

  res := public.submit_mock(a);
  assert (res->>'correct')::int = 1 and (res->>'incorrect')::int = 1, 'mock counts ' || res::text;
  assert (res->>'score')::numeric = round(1 - 0.333, 2), 'mock score with negative marking ' || res::text;
  assert (res->>'unattempted')::int = 18, 'unattempted';
  assert (public.submit_mock(a)->>'already_submitted')::boolean, 'double submit is idempotent';

  begin
    perform public.save_mock_response(a, q, '{"value":3}', false, 1);
    raise exception 'FAIL: write after submit';
  exception when raise_exception then if sqlerrm like 'FAIL%' then raise; end if; end;

  rv := public.mock_review(a);
  assert jsonb_array_length(rv) = 20, 'review has all questions';
  perform public.get_solution(q); -- unlocked after submit

  a2 := public.start_mock(m);
  assert a2 <> a and not (select is_ranked from public.mock_test_attempts where id = a2), 're-attempt is unranked';
  perform public.submit_mock(a2);
  assert exists (select 1 from public.user_achievements where achievement_id = 'first_mock'), 'first_mock achievement';
  assert exists (select 1 from public.notifications where kind = 'achievement'), 'achievement notification';
end $$;

-- ===== 6. planner, notes, isolation ====================================
do $$
declare p uuid;
begin
  insert into public.study_plans (user_id, start_date, daily_hours) values ('11111111-1111-4111-a111-111111111111', current_date, 5) returning id into p;
  insert into public.study_plan_tasks (plan_id, user_id, day_number, scheduled_date, kind, title, est_minutes)
  values (p, '11111111-1111-4111-a111-111111111111', 1, current_date, 'learn', 'Study rank', 60);
  update public.study_plan_tasks set status = 'done', completed_at = now() where plan_id = p;
  insert into public.notes (user_id, title, body_md, tags) values ('11111111-1111-4111-a111-111111111111', 'Banker note', 'Need = Max - Allocation', '{os}');
  begin
    insert into public.notes (user_id, title) values ('22222222-2222-4222-a222-222222222222', 'forged');
    raise exception 'FAIL: wrote note for another user';
  exception when insufficient_privilege then null; end;
  assert public.my_streak() = 1, 'streak counts today';
  assert (select count(*) from public.my_topic_stats()) >= 3, 'topic stats';
  assert (select questions from public.my_totals()) >= 8, 'totals count own attempts';
  assert (select sum(tasks_done) from public.my_daily_stats(7)) = 1, 'daily stats include plan tasks';
end $$;

reset role;
select pg_temp.as_user(:bob);
do $$ begin
  assert (select count(*) from public.question_attempts) = 0, 'bob cannot see alice attempts';
  assert (select count(*) from public.notes) = 0, 'bob cannot see alice notes';
  assert (select count(*) from public.study_plan_tasks) = 0, 'bob cannot see alice tasks';
  assert (select count(*) from public.mock_test_attempts) = 0, 'bob cannot see alice mocks';
  assert (select count(*) from public.public_profiles) = 2, 'public profile view exposes safe columns only';
end $$;

-- ===== 7. social: friends, groups, leaderboard ==========================
do $$
declare g uuid; code text; lb record;
begin
  insert into public.friendships (requester_id, addressee_id) values ('22222222-2222-4222-a222-222222222222', '11111111-1111-4111-a111-111111111111');
  begin
    insert into public.friendships (requester_id, addressee_id, status) values ('22222222-2222-4222-a222-222222222222', '11111111-1111-4111-a111-111111111111', 'accepted');
    raise exception 'FAIL: self-accepted friendship';
  exception when insufficient_privilege or unique_violation then null; end;
  insert into public.study_groups (name, owner_id) values ('Bob''s OS crew', '22222222-2222-4222-a222-222222222222') returning id, invite_code into g, code;
  assert public.is_group_member(g), 'owner auto-joined';
  perform set_config('test.code', code, false);
  perform set_config('test.group', g::text, false);
end $$;

reset role;
select pg_temp.as_user(:alice);
do $$
declare g uuid; lb record; n int;
begin
  assert (select count(*) from public.notifications where kind = 'friend_request') = 1, 'friend request notified';
  update public.friendships set status = 'accepted', responded_at = now() where addressee_id = '11111111-1111-4111-a111-111111111111';
  assert (select count(*) from public.study_groups) = 0, 'non-member cannot see group';
  g := public.join_group(current_setting('test.code'));
  assert g::text = current_setting('test.group'), 'joined by invite code';
  insert into public.group_posts (group_id, user_id, body) values (g, '11111111-1111-4111-a111-111111111111', 'How do I approach Banker''s algorithm questions?');
  assert (select count(*) from public.group_progress(g)) = 2, 'group progress lists members';

  select count(*) into n from public.leaderboard('weekly', 'global');
  assert n >= 1, 'leaderboard has rows';
  select * into lb from public.leaderboard('overall', 'friends') where is_me;
  assert lb.rank >= 1 and lb.mock_score is not null, 'my leaderboard row has ranked mock score';
  select count(*) into n from public.leaderboard('consistency', 'friends');
  assert n >= 1, 'consistency board';
  assert (select count(*) from public.search_students('bob')) = 1, 'student search';
end $$;

reset role;
do $$ begin
  assert public.generate_daily_notifications() >= 0, 'daily notifications run';
  assert public.generate_weekly_summaries() >= 1, 'weekly summaries run';
  assert public.expire_stale_mock_attempts() = 0, 'no stale attempts';
end $$;

-- cleanup
delete from auth.users where id in (:alice, :bob);
select 'ALL DB TESTS PASSED' as result;
