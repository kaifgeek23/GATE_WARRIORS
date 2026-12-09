'use client';
import Link from 'next/link';
import { useActionState } from 'react';
import { Input, Label, FieldError } from '@/components/ui/input';
import { SubmitButton } from '@/components/ui/submit-button';
import { FormAlert } from '@/components/auth-form-bits';
import { login } from '../actions';

export function LoginForm({ next, initialError }: { next: string; initialError?: string }) {
  const [state, action] = useActionState(login, initialError ? { error: initialError } : undefined);
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormAlert error={state?.error} message={state?.message} />
      <input type="hidden" name="next" value={next} />
      <div><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" autoComplete="email" required className="mt-1.5" aria-invalid={!!state?.fieldErrors?.email} /><FieldError>{state?.fieldErrors?.email}</FieldError></div>
      <div>
        <div className="flex items-center justify-between"><Label htmlFor="password">Password</Label><Link href="/forgot-password" className="text-xs text-primary hover:underline">Forgot password?</Link></div>
        <Input id="password" name="password" type="password" autoComplete="current-password" required className="mt-1.5" aria-invalid={!!state?.fieldErrors?.password} /><FieldError>{state?.fieldErrors?.password}</FieldError>
      </div>
      <SubmitButton className="w-full" pendingText="Signing in…">Log in</SubmitButton>
    </form>
  );
}
