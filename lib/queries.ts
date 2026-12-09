import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { TaskView } from '@/components/plan/task-item';

export const TASK_SELECT = 'id, kind, title, objective, est_minutes, target_count, status, scheduled_date, rescheduled_from, topic_id, day_number, sort_order, topics(slug), subjects(slug, name)';

export const toTaskView = (t: any): TaskView & { day_number: number } => ({
  id: t.id, kind: t.kind, title: t.title, objective: t.objective, est_minutes: t.est_minutes, target_count: t.target_count,
  status: t.status, scheduled_date: t.scheduled_date, rescheduled_from: t.rescheduled_from, topic_id: t.topic_id,
  topic_slug: t.topics?.slug ?? null, subject_slug: t.subjects?.slug ?? null, subject_name: t.subjects?.name ?? null, day_number: t.day_number,
});

export async function activePlan(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase.from('study_plans').select('*').eq('user_id', userId).eq('is_active', true).maybeSingle();
  return data;
}
