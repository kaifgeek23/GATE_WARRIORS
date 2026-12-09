'use client';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <AlertTriangle className="mx-auto h-10 w-10 text-danger" />
      <h1 className="mt-4 font-display text-xl font-semibold">Something went wrong</h1>
      <p className="mt-2 text-sm text-muted-foreground">{error.message || 'An unexpected error occurred.'}</p>
      <Button className="mt-6" onClick={reset}>Try again</Button>
    </div>
  );
}
