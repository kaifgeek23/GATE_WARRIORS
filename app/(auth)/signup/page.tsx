import Link from 'next/link';
import { SignupForm } from './signup-form';
import { GoogleButton } from '../google-button';

export const metadata = { title: 'Create account' };
export default function SignupPage() {
  return (
    <>
      <h1 className="page-title">Create your account</h1>
      <p className="page-sub mb-8">We will use this to build your personal 60-day plan.</p>
      <GoogleButton />
      <SignupForm />
      <p className="mt-6 text-center text-sm text-muted-foreground">Already registered? <Link href="/login" className="font-semibold text-primary hover:underline">Log in</Link></p>
    </>
  );
}
