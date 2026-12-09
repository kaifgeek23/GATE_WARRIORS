-- Aggregates for dashboards/analytics. SECURITY INVOKER: they run under the
-- caller's RLS, so a student can only ever aggregate their own rows.

create or replace function public.my_daily_stats(p_days int default 30)
returns table(day date, questions bigint, correct bigint, minutes numeric, tasks_done bigint, tasks_total bigint, activities bigint)
language sql stable security invoker set search_path = public as $$
  with me as (select id, timezone from public.profiles where id = auth.uid()),
  days as (
    select generate_series(((now() at time zone (select timezone from me))::date - (least(greatest(p_days, 1), 365) - 1)),
                           (now() at time zone (select timezone from me))::date, interval '1 day')::date d
  ),
  qa as (
    select (created_at at time zone (select timezone from me))::date d, count(*) n, count(*) filter (where is_correct) c, sum(time_spent_sec) / 60.0 m
    from public.question_attempts where user_id = (select id from me) and created_at > now() - make_interval(days => p_days + 1)
    group by 1
  ),
  ss as (
    select (started_at at time zone (select timezone from me))::date d, sum(minutes) m
    from public.study_sessions where user_id = (select id from me) and started_at > now() - make_interval(days => p_days + 1)
    group by 1
  ),
  tk as (
    select t.scheduled_date d, count(*) filter (where t.status = 'done') done, count(*) total
    from public.study_plan_tasks t join public.study_plans p on p.id = t.plan_id and p.is_active
    where t.user_id = (select id from me) group by 1
  ),
  ac as (
    select (created_at at time zone (select timezone from me))::date d, count(*) n
    from public.activity_attempts where user_id = (select id from me) and created_at > now() - make_interval(days => p_days + 1)
    group by 1
  )
  select days.d, coalesce(qa.n, 0), coalesce(qa.c, 0), round(coalesce(qa.m, 0) + coalesce(ss.m, 0), 1),
         coalesce(tk.done, 0), coalesce(tk.total, 0), coalesce(ac.n, 0)
  from days
  left join qa on qa.d = days.d left join ss on ss.d = days.d left join tk on tk.d = days.d left join ac on ac.d = days.d
  order by days.d
$$;

create or replace function public.my_totals()
returns table(questions bigint, distinct_questions bigint, correct bigint, minutes numeric, mocks bigint, topics_completed bigint, subjects_completed bigint)
language sql stable security invoker set search_path = public as $$
  select
    (select count(*) from public.question_attempts where user_id = auth.uid()),
    (select count(distinct question_id) from public.question_attempts where user_id = auth.uid()),
    (select count(*) from public.question_attempts where user_id = auth.uid() and is_correct),
    round(coalesce((select sum(time_spent_sec) from public.question_attempts where user_id = auth.uid()), 0) / 60.0
          + coalesce((select sum(minutes) from public.study_sessions where user_id = auth.uid()), 0), 1),
    (select count(*) from public.mock_test_attempts where user_id = auth.uid() and status <> 'in_progress'),
    (select count(*) from public.student_topic_progress where user_id = auth.uid() and concepts_completed),
    (select count(*) from public.subjects s
      where s.branch_code = (select branch_code from public.profiles where id = auth.uid())
        and exists (select 1 from public.topics t where t.subject_id = s.id)
        and not exists (
          select 1 from public.topics t where t.subject_id = s.id
            and not exists (select 1 from public.student_topic_progress p where p.user_id = auth.uid() and p.topic_id = t.id and p.concepts_completed)))
$$;

grant execute on function public.my_daily_stats(int) to authenticated;
grant execute on function public.my_totals() to authenticated;
