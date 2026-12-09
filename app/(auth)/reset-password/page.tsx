'use client';
import { useActionState } from 'react';
import { Input, Label, FieldError } from '@/components/ui/input';
import { SubmitButton } from '@/components/ui/submit-button';
import { FormAlert } from '@/components/auth-form-bits';
import { resetPassword } from '../actions';

export default function ResetPasswordPage() {
  const [state, action] = useActionState(resetPassword, undefined);
  return (
    <>
      <h1 className="page-title">Choose a new password</h1>
      <p className="page-sub mb-8">You are signed in from your reset link.</p>
      <form action={action} className="space-y-4" noValidate>
        <FormAlert error={state?.error} />
        <div><Label htmlFor="password">New password</Label><Input id="password" name="password" type="password" autoComplete="new-password" className="mt-1.5" /><FieldError>{state?.fieldErrors?.password}</FieldError></div>
        <div><Label htmlFor="confirm">Confirm password</Label><Input id="confirm" name="confirm" type="password" autoComplete="new-password" className="mt-1.5" /><FieldError>{state?.fieldErrors?.confirm}</FieldError></div>
        <SubmitButton className="w-full" pendingText="Saving…">Update password</SubmitButton>
      </form>
    </>
  );
}
