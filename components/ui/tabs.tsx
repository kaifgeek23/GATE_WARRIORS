import Link from 'next/link';
import { cn } from '@/lib/utils';

/** URL-driven tabs (server-friendly). */
export function LinkTabs({ tabs, active }: { tabs: { href: string; label: string; key: string }[]; active: string }) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-lg border bg-muted/40 p-1">
      {tabs.map((t) => (
        <Link key={t.key} href={t.href} scroll={false}
          className={cn('rounded-md px-3 py-1.5 text-sm font-medium transition-colors', active === t.key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
          {t.label}
        </Link>
      ))}
    </div>
  );
}
