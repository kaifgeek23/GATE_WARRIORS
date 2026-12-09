import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { generatePlan, type PlanResult } from '@/lib/planner';
import { todayIn } from '@/lib/dates';
import type { Profile } from '@/lib/types';

/** Builds a personalised plan from the DB syllabus and saves it as the user's active plan. */
export async function buildAndSavePlan(
  supabase: SupabaseClient,
  profile: Profile,
  opts: { startDate?: string; totalDays?: number; holidays?: string[]; dailyHours?: number } = {},
): Promise<PlanResult & { planId: string }> {
  const [{ data: subjects, error: e1 }, { data: topics, error: e2 }, { data: progress }] = await Promise.all([
    supabase.from('subjects').select('id, name, exam_weight, sort_order').eq('branch_code', profile.branch_code),
    supabase.from('topics').select('id, subject_id, name, est_hours, sort_order, subjects!inner(branch_code)').eq('subjects.branch_code', profile.branch_code),
    supabase.from('student_topic_progress').select('topic_id').eq('user_id', profile.id).eq('concepts_completed', true),
  ]);
  if (e1 || e2) throw new Error('Could not load the syllabus: ' + (e1 ?? e2)!.message);
  if (!subjects?.length || !topics?.length) throw new Error('The syllabus is empty. Run supabase/seed.sql first.');

  const startDate = opts.startDate ?? todayIn(profile.timezone);
  const dailyHours = opts.dailyHours ?? Number(profile.daily_hours);
  const totalDays = opts.totalDays ?? 60;
  const holidays = (opts.holidays ?? []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(0, 60);

  const result = generatePlan({
    startDate, totalDays, dailyHours, holidays,
    prepLevel: profile.prep_level,
    subjects: subjects.map((s) => ({ ...s, exam_weight: Number(s.exam_weight) })),
    topics: topics.map((t: any) => ({ id: t.id, subject_id: t.subject_id, name: t.name, est_hours: Number(t.est_hours), sort_order: t.sort_order })),
    completedSubjectIds: profile.completed_subject_ids ?? [],
    weakSubjectIds: profile.weak_subject_ids ?? [],
    completedTopicIds: (progress ?? []).map((p) => p.topic_id),
  });

  // deactivate any existing plan (its finished tasks stay for history/streaks)
  await supabase.from('study_plans').update({ is_active: false }).eq('user_id', profile.id).eq('is_active', true);
  const { data: plan, error: pe } = await supabase.from('study_plans').insert({
    user_id: profile.id, start_date: startDate, total_days: totalDays, daily_hours: dailyHours, holidays,
    config: { prep_level: profile.prep_level, weak: profile.weak_subject_ids, completed: profile.completed_subject_ids, unscheduled: result.unscheduledTopics },
  }).select('id').single();
  if (pe || !plan) throw new Error('Could not create plan: ' + pe?.message);

  const rows = result.tasks.map((t) => ({ ...t, plan_id: plan.id, user_id: profile.id }));
  for (let i = 0; i < rows.length; i += 400) {
    const { error } = await supabase.from('study_plan_tasks').insert(rows.slice(i, i + 400));
    if (error) throw new Error('Could not save plan tasks: ' + error.message);
  }
  return { ...result, planId: plan.id };
}
