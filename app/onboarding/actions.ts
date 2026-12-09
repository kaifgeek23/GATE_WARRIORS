'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { buildAndSavePlan } from '@/lib/plan-server';
import type { Profile } from '@/lib/types';

const schema = z.object({
  prep_level: z.enum(['beginner', 'intermediate', 'advanced']),
  completed_subject_ids: z.array(z.string().uuid()).max(20),
  weak_subject_ids: z.array(z.string().uuid()).max(20),
  daily_hours: z.number().min(0.5).max(16),
  preferred_time: z.enum(['early_morning', 'morning', 'afternoon', 'evening', 'night']),
  exam_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  username: z.string().regex(/^[a-z0-9_]{3,24}$/, 'Username: 3–24 lowercase letters, digits or _'),
});

export async function completeOnboarding(input: z.infer<typeof schema>): Promise<{ error: string } | void> {
  const p = schema.safeParse(input);
  if (!p.success) return { error: p.error.issues[0]?.message ?? 'Invalid input' };
  const v = p.data;
  if (v.weak_subject_ids.some((id) => v.completed_subject_ids.includes(id))) return { error: 'A subject cannot be both completed and weak.' };
  if (v.exam_date && v.exam_date < new Date().toISOString().slice(0, 10)) return { error: 'Exam date must be in the future.' };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: profile, error } = await supabase.from('profiles').update({ ...v, onboarded: true }).eq('id', user.id).select('*').single<Profile>();
  if (error) return { error: error.code === '23505' ? 'That username is taken.' : error.message };

  try {
    await buildAndSavePlan(supabase, profile);
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Could not generate your plan' };
  }
  redirect('/dashboard?welcome=1');
}
