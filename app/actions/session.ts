'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { actionUser, fail, type ActionResult } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}

const sessionSchema = z.object({
  minutes: z.number().int().min(1).max(600),
  topicId: z.string().uuid().nullable().optional(),
  startedAt: z.string().datetime().optional(),
});

export async function logStudySession(input: z.infer<typeof sessionSchema>): Promise<ActionResult> {
  try {
    const v = sessionSchema.parse(input);
    const { supabase, user } = await actionUser();
    let subject_id: string | null = null;
    if (v.topicId) {
      const { data } = await supabase.from('topics').select('subject_id').eq('id', v.topicId).single();
      subject_id = data?.subject_id ?? null;
    }
    const startedAt = v.startedAt && Date.parse(v.startedAt) <= Date.now() ? v.startedAt : new Date(Date.now() - v.minutes * 60000).toISOString();
    const { error } = await supabase.from('study_sessions').insert({ user_id: user.id, minutes: v.minutes, topic_id: v.topicId ?? null, subject_id, source: 'timer', started_at: startedAt });
    if (error) throw error;
    revalidatePath('/dashboard');
    return { ok: true, message: `Logged ${v.minutes} minutes of study` };
  } catch (e) { return fail(e); }
}

export async function markNotificationsRead(ids?: string[]): Promise<ActionResult> {
  try {
    const { supabase, user } = await actionUser();
    let q = supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', user.id).is('read_at', null);
    if (ids?.length) q = q.in('id', ids.slice(0, 200));
    const { error } = await q;
    if (error) throw error;
    revalidatePath('/notifications');
    return { ok: true };
  } catch (e) { return fail(e); }
}
