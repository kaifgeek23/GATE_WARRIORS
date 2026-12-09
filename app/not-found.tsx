import Link from 'next/link';
import { Button } from '@/components/ui/button';
export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg py-24 text-center">
      <p className="font-display text-6xl font-bold text-primary">404</p>
      <h1 className="mt-2 font-display text-xl font-semibold">Page not found</h1>
      <Button asChild className="mt-6"><Link href="/dashboard">Back to dashboard</Link></Button>
    </div>
  );
}
