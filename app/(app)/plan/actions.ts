'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { actionUser, fail, type ActionResult } from '@/lib/auth';
import { buildAndSavePlan } from '@/lib/plan-server';
import { rescheduleOverdue } from '@/lib/planner';
import { diffDays, todayIn } from '@/lib/dates';
import type { Profile } from '@/lib/types';

const uuid = z.string().uuid();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const refresh = () => { revalidatePath('/plan'); revalidatePath('/dashboard'); };

export async function setTaskStatus(taskId: string, status: 'pending' | 'done' | 'skipped'): Promise<ActionResult> {
  try {
    uuid.parse(taskId); z.enum(['pending', 'done', 'skipped']).parse(status);
    const { supabase, user } = await actionUser();
    const { data: task, error } = await supabase.from('study_plan_tasks')
      .update({ status, completed_at: status === 'done' ? new Date().toISOString() : null })
      .eq('id', taskId).eq('user_id', user.id).select('topic_id, kind').single();
    if (error) throw error;
    // finishing a "learn" task whose topic has no other pending learn tasks marks the topic's concepts as done
    if (status === 'done' && task.kind === 'learn' && task.topic_id) {
      const { count } = await supabase.from('study_plan_tasks').select('id', { count: 'exact', head: true })
        .eq('user_id', user.id).eq('topic_id', task.topic_id).eq('kind', 'learn').neq('status', 'done');
      if (!count) await supabase.from('student_topic_progress').upsert({ user_id: user.id, topic_id: task.topic_id, concepts_completed: true, last_studied_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    }
    if (status === 'done' && task.kind === 'revision' && task.topic_id) {
      await supabase.from('student_topic_progress').upsert({ user_id: user.id, topic_id: task.topic_id, revision_completed: true, updated_at: new Date().toISOString() }, { onConflict: 'user_id,topic_id', ignoreDuplicates: false });
    }
    refresh();
    return { ok: true };
  } catch (e) { return fail(e); }
}

export async function rescheduleMissed(): Promise<ActionResult> {
  try {
    const { supabase, user } = await actionUser();
    const [{ data: profile }, { data: plan }] = await Promise.all([
      supabase.from('profiles').select('timezone').eq('id', user.id).single(),
      supabase.from('study_plans').select('id, start_date, daily_hours, holidays').eq('user_id', user.id).eq('is_active', true).single(),
    ]);
    if (!plan) throw new Error('No active plan');
    const { data: tasks } = await supabase.from('study_plan_tasks').select('id, scheduled_date, est_minutes, status, day_number').eq('plan_id', plan.id);
    const changes = rescheduleOverdue(tasks ?? [], { today: todayIn(profile?.timezone), dailyMinutes: Number(plan.daily_hours) * 60, holidays: plan.holidays ?? [], planStart: plan.start_date });
    for (const c of changes) {
      const { error } = await supabase.from('study_plan_tasks').update({ scheduled_date: c.scheduled_date, day_number: c.day_number, rescheduled_from: c.rescheduled_from, status: 'pending' }).eq('id', c.id).eq('user_id', user.id);
      if (error) throw error;
    }
    refresh();
    return { ok: true, message: changes.length ? `Rescheduled ${changes.length} task(s) from today onward` : 'Nothing overdue — you are on track' };
  } catch (e) { return fail(e); }
}

/** Marks past pending tasks as missed so they show up clearly in the plan. */
export async function markOverdueMissed(): Promise<void> {
  const { supabase, user } = await actionUser();
  const { data: profile } = await supabase.from('profiles').select('timezone').eq('id', user.id).single();
  await supabase.from('study_plan_tasks').update({ status: 'missed' }).eq('user_id', user.id).eq('status', 'pending').lt('scheduled_date', todayIn(profile?.timezone));
}

const regenSchema = z.object({ dailyHours: z.number().min(0.5).max(16), holidays: z.array(isoDate).max(60), totalDays: z.number().int().min(14).max(120) });

export async function regeneratePlan(input: z.infer<typeof regenSchema>): Promise<ActionResult<{ unscheduled: string[] }>> {
  try {
    const v = regenSchema.parse(input);
    const { supabase, user } = await actionUser();
    const { data: profile, error } = await supabase.from('profiles').update({ daily_hours: v.dailyHours }).eq('id', user.id).select('*').single<Profile>();
    if (error) throw error;
    const r = await buildAndSavePlan(supabase, profile, { dailyHours: v.dailyHours, holidays: v.holidays, totalDays: v.totalDays });
    refresh();
    return { ok: true, data: { unscheduled: r.unscheduledTopics }, message: `New ${v.totalDays}-day plan created with ${r.tasks.length} tasks` };
  } catch (e) { return fail(e); }
}

const customSchema = z.object({ date: isoDate, title: z.string().trim().min(2).max(200), minutes: z.number().int().min(5).max(600), kind: z.enum(['learn', 'pyq', 'revision', 'quiz', 'mock']), topicId: uuid.nullable() });

export async function addCustomTask(input: z.infer<typeof customSchema>): Promise<ActionResult> {
  try {
    const v = customSchema.parse(input);
    const { supabase, user } = await actionUser();
    const { data: plan } = await supabase.from('study_plans').select('id, start_date').eq('user_id', user.id).eq('is_active', true).single();
    if (!plan) throw new Error('Create a plan first');
    let subject_id: string | null = null;
    if (v.topicId) subject_id = (await supabase.from('topics').select('subject_id').eq('id', v.topicId).single()).data?.subject_id ?? null;
    const { error } = await supabase.from('study_plan_tasks').insert({
      plan_id: plan.id, user_id: user.id, day_number: Math.max(1, diffDays(v.date, plan.start_date) + 1), scheduled_date: v.date,
      kind: v.kind, title: v.title, objective: 'Custom task', est_minutes: v.minutes, topic_id: v.topicId, subject_id, sort_order: 99,
    });
    if (error) throw error;
    refresh();
    return { ok: true, message: 'Task added' };
  } catch (e) { return fail(e); }
}

export async function moveTask(taskId: string, date: string): Promise<ActionResult> {
  try {
    uuid.parse(taskId); isoDate.parse(date);
    const { supabase, user } = await actionUser();
    const { data: t } = await supabase.from('study_plan_tasks').select('scheduled_date, study_plans(start_date)').eq('id', taskId).eq('user_id', user.id).single();
    if (!t) throw new Error('Task not found');
    const start = (t as any).study_plans.start_date as string;
    const { error } = await supabase.from('study_plan_tasks').update({ scheduled_date: date, day_number: Math.max(1, diffDays(date, start) + 1), rescheduled_from: t.scheduled_date, status: 'pending' }).eq('id', taskId);
    if (error) throw error;
    refresh();
    return { ok: true, message: 'Task moved' };
  } catch (e) { return fail(e); }
}

export async function deleteTask(taskId: string): Promise<ActionResult> {
  try {
    uuid.parse(taskId);
    const { supabase, user } = await actionUser();
    const { error } = await supabase.from('study_plan_tasks').delete().eq('id', taskId).eq('user_id', user.id);
    if (error) throw error;
    refresh();
    return { ok: true, message: 'Task removed' };
  } catch (e) { return fail(e); }
}
