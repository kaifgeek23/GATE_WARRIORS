'use server';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { siteUrl } from '@/lib/env';

export type FormState = { error?: string; fieldErrors?: Record<string, string>; message?: string } | undefined;

const fieldErrors = (e: z.ZodError) => Object.fromEntries(e.issues.map((i) => [String(i.path[0]), i.message]));
const origin = async () => {
  const h = await headers();
  return h.get('origin') ?? siteUrl();
};
const safeNext = (n: unknown) => (typeof n === 'string' && n.startsWith('/') && !n.startsWith('//') ? n : '/dashboard');

const loginSchema = z.object({ email: z.string().trim().email('Enter a valid email'), password: z.string().min(1, 'Enter your password') });

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const p = loginSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { fieldErrors: fieldErrors(p.error) };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(p.data);
  if (error) return { error: error.message === 'Invalid login credentials' ? 'Incorrect email or password.' : error.message };
  redirect(safeNext(fd.get('next')));
}

const year = new Date().getFullYear();
const signupSchema = z.object({
  full_name: z.string().trim().min(2, 'Enter your name').max(100),
  email: z.string().trim().email('Enter a valid email'),
  password: z.string().min(8, 'At least 8 characters').regex(/[A-Za-z]/, 'Include a letter').regex(/\d/, 'Include a number'),
  target_year: z.coerce.number().int().min(year, `${year} or later`).max(year + 5),
  branch_code: z.enum(['CS']),
  prep_level: z.enum(['beginner', 'intermediate', 'advanced']),
  daily_hours: z.coerce.number().min(0.5, 'At least 0.5 h').max(16, 'At most 16 h'),
  target_score: z.union([z.literal(''), z.coerce.number().min(0).max(100)]).optional(),
});

export async function signup(_: FormState, fd: FormData): Promise<FormState> {
  const p = signupSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { fieldErrors: fieldErrors(p.error) };
  const { email, password, ...meta } = p.data;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email, password,
    options: {
      emailRedirectTo: `${await origin()}/auth/callback?next=/onboarding`,
      data: { ...meta, target_year: String(meta.target_year), daily_hours: String(meta.daily_hours), target_score: meta.target_score === '' || meta.target_score === undefined ? null : String(meta.target_score) },
    },
  });
  if (error) return { error: error.message };
  if (!data.session) return { message: 'Check your inbox to confirm your email, then log in.' };
  redirect('/onboarding');
}

export async function forgotPassword(_: FormState, fd: FormData): Promise<FormState> {
  const p = z.object({ email: z.string().trim().email('Enter a valid email') }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { fieldErrors: fieldErrors(p.error) };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(p.data.email, { redirectTo: `${await origin()}/auth/callback?next=/reset-password` });
  if (error) return { error: error.message };
  // same message whether or not the account exists (no account enumeration)
  return { message: 'If an account exists for that email, a reset link is on its way.' };
}

export async function resetPassword(_: FormState, fd: FormData): Promise<FormState> {
  const p = z.object({
    password: z.string().min(8, 'At least 8 characters').regex(/[A-Za-z]/, 'Include a letter').regex(/\d/, 'Include a number'),
    confirm: z.string(),
  }).refine((v) => v.password === v.confirm, { message: 'Passwords do not match', path: ['confirm'] }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { fieldErrors: fieldErrors(p.error) };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: p.data.password });
  if (error) return { error: error.message.includes('session') ? 'Your reset link has expired. Request a new one.' : error.message };
  redirect('/dashboard?pw=1');
}

export async function googleSignIn() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${await origin()}/auth/callback` } });
  if (error || !data.url) redirect('/login?error=google');
  redirect(data.url);
}
