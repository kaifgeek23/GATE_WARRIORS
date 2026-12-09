import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { Profile } from '@/lib/types';

/** Current user + profile, or redirect to /login. Cached per request. */
export const requireUser = cache(async (opts: { allowNotOnboarded?: boolean } = {}) => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single<Profile>();
  if (!profile) redirect('/login?error=profile');
  if (profile.is_suspended) redirect('/login?error=suspended');
  if (!profile.onboarded && !opts.allowNotOnboarded) redirect('/onboarding');
  return { supabase, user, profile };
});

export async function requireStaff() {
  const ctx = await requireUser();
  if (ctx.profile.role !== 'editor' && ctx.profile.role !== 'admin') redirect('/dashboard');
  return ctx;
}

export async function requireAdmin() {
  const ctx = await requireUser();
  if (ctx.profile.role !== 'admin') redirect('/admin');
  return ctx;
}

/** Use in server actions: returns ctx or throws (no redirect side-effects on mutations). */
export async function actionUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('You are signed out. Please log in again.');
  return { supabase, user };
}

export type ActionResult<T = undefined> = { ok: true; data?: T; message?: string } | { ok: false; error: string };
export const fail = (error: unknown): { ok: false; error: string } => ({
  ok: false,
  error: error instanceof Error ? error.message : typeof error === 'object' && error && 'message' in error ? String((error as any).message) : 'Something went wrong',
});
