import Link from 'next/link';
import { LoginForm } from './login-form';
import { GoogleButton } from '../google-button';
import { sp } from '@/lib/utils';

export const metadata = { title: 'Log in' };
const ERRORS: Record<string, string> = {
  link: 'That link is invalid or has expired. Please try again.',
  google: 'Google sign-in is not available right now.',
  suspended: 'This account has been suspended. Contact support.',
  profile: 'Your profile could not be loaded. Please log in again.',
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  const q = await searchParams;
  return (
    <>
      <h1 className="page-title">Welcome back</h1>
      <p className="page-sub mb-8">Log in to continue your preparation.</p>
      <GoogleButton />
      <LoginForm next={sp(q.next) || '/dashboard'} initialError={ERRORS[sp(q.error)]} />
      <p className="mt-6 text-center text-sm text-muted-foreground">New here? <Link href="/signup" className="font-semibold text-primary hover:underline">Create an account</Link></p>
    </>
  );
}
