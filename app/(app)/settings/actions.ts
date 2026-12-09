'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { actionUser } from '@/lib/auth';

export type SettingsState = { error?: string; message?: string } | undefined;
const year = new Date().getFullYear();
const opt = <T extends z.ZodTypeAny>(s: T) => z.preprocess((v) => (v === '' || v === null ? null : v), s.nullable());

const profileSchema = z.object({
  full_name: z.string().trim().min(2, 'Name too short').max(100),
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,24}$/, 'Username: 3–24 lowercase letters, digits or _'),
  target_year: z.coerce.number().int().min(year).max(year + 5),
  exam_date: opt(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  prep_level: z.enum(['beginner', 'intermediate', 'advanced']),
  daily_hours: z.coerce.number().min(0.5).max(16),
  target_score: opt(z.coerce.number().min(0).max(100)),
  preferred_time: z.enum(['early_morning', 'morning', 'afternoon', 'evening', 'night']),
  timezone: z.string().refine((tz) => { try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch { return false; } }, 'Unknown timezone'),
  completed_subject_ids: z.array(z.string().uuid()).max(20),
  weak_subject_ids: z.array(z.string().uuid()).max(20),
});

export async function saveProfile(_: SettingsState, fd: FormData): Promise<SettingsState> {
  const p = profileSchema.safeParse({ ...Object.fromEntries(fd), completed_subject_ids: fd.getAll('completed_subject_ids'), weak_subject_ids: fd.getAll('weak_subject_ids') });
  if (!p.success) return { error: p.error.issues[0].message };
  if (p.data.weak_subject_ids.some((x) => p.data.completed_subject_ids.includes(x))) return { error: 'A subject cannot be both completed and weak' };
  const { supabase, user } = await actionUser();
  const { error } = await supabase.from('profiles').update(p.data).eq('id', user.id);
  if (error) return { error: error.code === '23505' ? 'That username is taken' : error.message };
  revalidatePath('/', 'layout');
  return { message: 'Profile saved. Regenerate your plan to apply changed hours or subjects.' };
}

const KEYS = ['daily_reminder', 'pending_tasks', 'revision', 'mock_announcements', 'weekly_summary', 'streak'] as const;
export async function saveNotificationPrefs(_: SettingsState, fd: FormData): Promise<SettingsState> {
  const prefs = Object.fromEntries(KEYS.map((k) => [k, fd.get(k) === 'on']));
  const { supabase, user } = await actionUser();
  const { error } = await supabase.from('profiles').update({ notification_prefs: prefs }).eq('id', user.id);
  if (error) return { error: error.message };
  return { message: 'Notification preferences saved' };
}

export async function changePassword(_: SettingsState, fd: FormData): Promise<SettingsState> {
  const p = z.string().min(8, 'At least 8 characters').regex(/[A-Za-z]/, 'Include a letter').regex(/\d/, 'Include a number').safeParse(fd.get('password'));
  if (!p.success) return { error: p.error.issues[0].message };
  const { supabase } = await actionUser();
  const { error } = await supabase.auth.updateUser({ password: p.data });
  if (error) return { error: error.message };
  return { message: 'Password updated' };
}

export async function setAvatarUrl(url: string | null) {
  const { supabase, user } = await actionUser();
  if (url && !url.startsWith(process.env.NEXT_PUBLIC_SUPABASE_URL + '/storage/v1/object/public/avatars/' + user.id + '/')) throw new Error('Invalid avatar URL');
  await supabase.from('profiles').update({ avatar_url: url }).eq('id', user.id);
  revalidatePath('/', 'layout');
}
