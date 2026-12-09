'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

export function AdminNav({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname();
  const items = [['/admin', 'Overview'], ['/admin/questions', 'Questions'], ['/admin/import', 'Bulk import'], ['/admin/mock-tests', 'Mock tests'], ['/admin/content', 'Content'], ['/admin/reports', 'Reports'], ...(isAdmin ? [['/admin/users', 'Users']] : [])];
  return (
    <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-2" aria-label="Admin">
      {items.map(([href, label]) => {
        const active = href === '/admin' ? path === '/admin' : path.startsWith(href);
        return <Link key={href} href={href} className={cn('whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium', active ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:text-foreground')}>{label}</Link>;
      })}
    </nav>
  );
}
