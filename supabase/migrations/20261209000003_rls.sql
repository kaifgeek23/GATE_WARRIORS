-- =====================================================================
-- GATE Warriors — row level security & grants
-- =====================================================================

-- Enable RLS on every app table
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- ---------- grants ----------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant select on public.branches, public.subjects, public.modules, public.topics, public.subtopics to anon;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant select on public.public_profiles to authenticated;
revoke select on public.public_profiles from anon;

-- Internal functions are not callable by clients.
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;
revoke execute on function public.grade_response(uuid, jsonb) from authenticated;
revoke execute on function public.finalize_mock(uuid, public.mock_attempt_status) from authenticated;
revoke execute on function public.award_achievements(uuid) from authenticated;
revoke execute on function public.activity_days(uuid, date) from authenticated;
revoke execute on function public.streak_for(uuid) from authenticated;
revoke execute on function public.in_open_mock(uuid, uuid) from authenticated;
revoke execute on function public.generate_daily_notifications() from authenticated;
revoke execute on function public.generate_weekly_summaries() from authenticated;
revoke execute on function public.expire_stale_mock_attempts() from authenticated;
revoke execute on function public.handle_new_user() from authenticated;
revoke execute on function public.award_weekly_winners() from authenticated;

-- ---------- syllabus & content (read: everyone, write: staff) ---------
create policy "read branches" on public.branches for select using (true);
create policy "staff write branches" on public.branches for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "read subjects" on public.subjects for select using (true);
create policy "staff write subjects" on public.subjects for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "read modules" on public.modules for select using (true);
create policy "staff write modules" on public.modules for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "read topics" on public.topics for select using (true);
create policy "staff write topics" on public.topics for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "read subtopics" on public.subtopics for select using (true);
create policy "staff write subtopics" on public.subtopics for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "read published concepts" on public.concepts for select to authenticated using (status = 'published' or public.is_staff());
create policy "staff write concepts" on public.concepts for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- ---------- question bank ---------------------------------------------
create policy "read sources" on public.question_sources for select to authenticated using (true);
create policy "staff write sources" on public.question_sources for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "read published questions" on public.questions for select to authenticated using (status = 'published' or public.is_staff());
create policy "staff write questions" on public.questions for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "read options" on public.question_options for select to authenticated
  using (exists (select 1 from public.questions q where q.id = question_id and (q.status = 'published' or public.is_staff())));
create policy "staff write options" on public.question_options for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- answer keys & solutions: staff only (students go through get_solution / mock_review)
create policy "staff answers" on public.question_answers for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "staff solutions" on public.solutions for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "own solution views" on public.solution_views for select to authenticated using (user_id = auth.uid());

-- ---------- profiles --------------------------------------------------
create policy "own profile read" on public.profiles for select to authenticated using (id = auth.uid() or public.is_staff());
create policy "own profile update" on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

-- ---------- planner & personal progress -------------------------------
create policy "own plans" on public.study_plans for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own tasks" on public.study_plan_tasks for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.study_plans p where p.id = plan_id and p.user_id = auth.uid()));
create policy "own topic progress" on public.student_topic_progress for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own study sessions read" on public.study_sessions for select to authenticated using (user_id = auth.uid());
create policy "own study sessions insert" on public.study_sessions for insert to authenticated with check (user_id = auth.uid() and started_at <= now() + interval '5 minutes');
create policy "own study sessions delete" on public.study_sessions for delete to authenticated using (user_id = auth.uid());

-- ---------- practice & attempts ---------------------------------------
create policy "own practice sessions" on public.practice_sessions for select to authenticated using (user_id = auth.uid());
create policy "own practice sessions insert" on public.practice_sessions for insert to authenticated with check (user_id = auth.uid());
create policy "own practice sessions finish" on public.practice_sessions for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own practice sessions delete" on public.practice_sessions for delete to authenticated using (user_id = auth.uid());

-- no insert/update/delete policies: only grading functions write attempts
create policy "own attempts read" on public.question_attempts for select to authenticated using (user_id = auth.uid() or public.is_staff());

-- ---------- mock tests ------------------------------------------------
create policy "read published mocks" on public.mock_tests for select to authenticated using (status = 'published' or public.is_staff());
create policy "staff write mocks" on public.mock_tests for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "read mock questions" on public.mock_test_questions for select to authenticated
  using (public.is_staff() or exists (select 1 from public.mock_tests m where m.id = mock_test_id and m.status = 'published'));
create policy "staff write mock questions" on public.mock_test_questions for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "own mock attempts" on public.mock_test_attempts for select to authenticated using (user_id = auth.uid() or public.is_staff());
create policy "own mock responses" on public.mock_test_responses for select to authenticated
  using (exists (select 1 from public.mock_test_attempts a where a.id = attempt_id and (a.user_id = auth.uid() or public.is_staff())));

-- ---------- revision & activities -------------------------------------
create policy "read flashcards" on public.flashcards for select to authenticated using (owner_id is null or owner_id = auth.uid() or public.is_staff());
create policy "own flashcards insert" on public.flashcards for insert to authenticated with check (owner_id = auth.uid() or (owner_id is null and public.is_staff()));
create policy "own flashcards update" on public.flashcards for update to authenticated using (owner_id = auth.uid() or public.is_staff()) with check (owner_id = auth.uid() or public.is_staff());
create policy "own flashcards delete" on public.flashcards for delete to authenticated using (owner_id = auth.uid() or public.is_staff());
create policy "own flashcard reviews" on public.flashcard_reviews for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "read activities" on public.learning_activities for select to authenticated using (status = 'published' or public.is_staff());
create policy "staff write activities" on public.learning_activities for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "own activity attempts read" on public.activity_attempts for select to authenticated using (user_id = auth.uid());
create policy "own activity attempts insert" on public.activity_attempts for insert to authenticated with check (user_id = auth.uid());

-- ---------- notes & bookmarks -----------------------------------------
create policy "own bookmarks" on public.bookmarks for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own notes" on public.notes for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "notes shared to my groups" on public.notes for select to authenticated
  using (exists (select 1 from public.group_posts gp where gp.note_id = notes.id and not gp.is_hidden and public.is_group_member(gp.group_id)));

-- ---------- social ----------------------------------------------------
create policy "see own friendships" on public.friendships for select to authenticated using (auth.uid() in (requester_id, addressee_id));
create policy "send friend request" on public.friendships for insert to authenticated with check (requester_id = auth.uid() and status = 'pending');
create policy "respond to friend request" on public.friendships for update to authenticated
  using (addressee_id = auth.uid()) with check (addressee_id = auth.uid());
create policy "remove friendship" on public.friendships for delete to authenticated using (auth.uid() in (requester_id, addressee_id));

create policy "see my groups" on public.study_groups for select to authenticated using (owner_id = auth.uid() or public.is_group_member(id) or public.is_staff());
create policy "create group" on public.study_groups for insert to authenticated with check (owner_id = auth.uid());
create policy "owner updates group" on public.study_groups for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "owner deletes group" on public.study_groups for delete to authenticated using (owner_id = auth.uid());

create policy "see group members" on public.group_members for select to authenticated using (public.is_group_member(group_id) or public.is_staff());
create policy "leave or remove member" on public.group_members for delete to authenticated
  using ((user_id = auth.uid() and role <> 'owner') or (public.is_group_moderator(group_id) and role <> 'owner'));

create policy "read group posts" on public.group_posts for select to authenticated
  using (public.is_group_member(group_id) and (not is_hidden or user_id = auth.uid() or public.is_group_moderator(group_id)) or public.is_staff());
create policy "write group posts" on public.group_posts for insert to authenticated
  with check (user_id = auth.uid() and public.is_group_member(group_id) and is_hidden = false
              and (note_id is null or exists (select 1 from public.notes n where n.id = note_id and n.user_id = auth.uid())));
create policy "moderate group posts" on public.group_posts for update to authenticated
  using (public.is_group_moderator(group_id) or public.is_staff()) with check (public.is_group_moderator(group_id) or public.is_staff());
create policy "delete own posts" on public.group_posts for delete to authenticated
  using (user_id = auth.uid() or public.is_group_moderator(group_id) or public.is_staff());

create policy "file report" on public.reports for insert to authenticated with check (reporter_id = auth.uid() and status = 'open');
create policy "see reports" on public.reports for select to authenticated using (reporter_id = auth.uid() or public.is_staff());
create policy "staff resolve reports" on public.reports for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- ---------- achievements & notifications ------------------------------
create policy "read achievements" on public.achievements for select to authenticated using (true);
create policy "admin write achievements" on public.achievements for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "own user achievements" on public.user_achievements for select to authenticated using (user_id = auth.uid() or public.is_staff());

create policy "own notifications" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "mark notifications read" on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "delete notifications" on public.notifications for delete to authenticated using (user_id = auth.uid());

-- ---------- AI tutor --------------------------------------------------
create policy "own conversations" on public.ai_conversations for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own messages read" on public.ai_messages for select to authenticated using (user_id = auth.uid());
create policy "own messages insert" on public.ai_messages for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.ai_conversations c where c.id = conversation_id and c.user_id = auth.uid()));
create policy "own messages delete" on public.ai_messages for delete to authenticated using (user_id = auth.uid());

-- Students may only update status-like columns of their own tasks/sessions;
-- column-level privileges tighten what RLS allows.
revoke update on public.practice_sessions from authenticated;
grant update (finished_at) on public.practice_sessions to authenticated;
revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;
revoke update on public.friendships from authenticated;
grant update (status, responded_at) on public.friendships to authenticated;
revoke update on public.group_posts from authenticated;
grant update (is_hidden) on public.group_posts to authenticated;
