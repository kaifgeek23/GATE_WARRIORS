'use client';
import Link from 'next/link';
import { useActionState } from 'react';
import { Input, Label, FieldError } from '@/components/ui/input';
import { SubmitButton } from '@/components/ui/submit-button';
import { FormAlert } from '@/components/auth-form-bits';
import { forgotPassword } from '../actions';

export default function ForgotPasswordPage() {
  const [state, action] = useActionState(forgotPassword, undefined);
  return (
    <>
      <h1 className="page-title">Reset your password</h1>
      <p className="page-sub mb-8">We will email you a secure link.</p>
      <form action={action} className="space-y-4" noValidate>
        <FormAlert error={state?.error} message={state?.message} />
        <div><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" required className="mt-1.5" /><FieldError>{state?.fieldErrors?.email}</FieldError></div>
        <SubmitButton className="w-full" pendingText="Sending…">Send reset link</SubmitButton>
      </form>
      <p className="mt-6 text-center text-sm"><Link href="/login" className="text-primary hover:underline">Back to log in</Link></p>
    </>
  );
}
