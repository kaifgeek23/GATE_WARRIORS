'use client';
import { useTransition } from 'react';
import { Loader2 } from 'lucide-react';
import { Button, type ButtonProps } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import type { ActionResult } from '@/lib/auth';

/** Generic button that runs a bound server action and toasts its result. */
export function ActionButton({ action, confirmText, children, ...p }: ButtonProps & { action: () => Promise<ActionResult<any>>; confirmText?: string }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <Button {...p} disabled={pending || p.disabled} onClick={() => {
      if (confirmText && !confirm(confirmText)) return;
      start(async () => { const r = await action(); toast(r.ok ? { title: r.message ?? 'Done', tone: 'success' } : { title: r.error, tone: 'error' }); });
    }}>{pending && <Loader2 className="animate-spin" />}{children}</Button>
  );
}
