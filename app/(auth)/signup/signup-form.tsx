'use client';
import { useActionState } from 'react';
import { Input, Label, FieldError, Select } from '@/components/ui/input';
import { SubmitButton } from '@/components/ui/submit-button';
import { FormAlert } from '@/components/auth-form-bits';
import { signup } from '../actions';

export function SignupForm() {
  const [state, action] = useActionState(signup, undefined);
  const fe = state?.fieldErrors ?? {};
  const year = new Date().getFullYear();
  const years = Array.from({ length: 4 }, (_, i) => year + i + (new Date().getMonth() >= 2 ? 1 : 0));
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormAlert error={state?.error} message={state?.message} />
      <div><Label htmlFor="full_name">Full name</Label><Input id="full_name" name="full_name" autoComplete="name" required className="mt-1.5" aria-invalid={!!fe.full_name} /><FieldError>{fe.full_name}</FieldError></div>
      <div><Label htmlFor="email">Email address</Label><Input id="email" name="email" type="email" autoComplete="email" required className="mt-1.5" aria-invalid={!!fe.email} /><FieldError>{fe.email}</FieldError></div>
      <div><Label htmlFor="password">Password</Label><Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} className="mt-1.5" aria-invalid={!!fe.password} />
        <p className="mt-1 text-xs text-muted-foreground">At least 8 characters with a letter and a number.</p><FieldError>{fe.password}</FieldError></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><Label htmlFor="target_year">Target GATE year</Label>
          <Select id="target_year" name="target_year" className="mt-1.5" defaultValue={years[0]}>{years.map((y) => <option key={y} value={y}>GATE {y}</option>)}</Select><FieldError>{fe.target_year}</FieldError></div>
        <div><Label htmlFor="branch_code">GATE branch</Label>
          <Select id="branch_code" name="branch_code" className="mt-1.5" defaultValue="CS"><option value="CS">Computer Science &amp; IT (CS)</option></Select>
          <p className="mt-1 text-xs text-muted-foreground">More branches coming soon.</p></div>
        <div><Label htmlFor="prep_level">Preparation level</Label>
          <Select id="prep_level" name="prep_level" className="mt-1.5" defaultValue="beginner">
            <option value="beginner">Beginner — starting out</option><option value="intermediate">Intermediate — covered some subjects</option><option value="advanced">Advanced — revising &amp; mocks</option>
          </Select></div>
        <div><Label htmlFor="daily_hours">Daily study hours</Label><Input id="daily_hours" name="daily_hours" type="number" step="0.5" min="0.5" max="16" defaultValue="4" className="mt-1.5" aria-invalid={!!fe.daily_hours} /><FieldError>{fe.daily_hours}</FieldError></div>
      </div>
      <div><Label htmlFor="target_score">Target score out of 100 <span className="text-muted-foreground">(optional)</span></Label><Input id="target_score" name="target_score" type="number" min="0" max="100" step="1" className="mt-1.5" aria-invalid={!!fe.target_score} /><FieldError>{fe.target_score}</FieldError></div>
      <SubmitButton className="w-full" pendingText="Creating account…">Create account</SubmitButton>
    </form>
  );
}
