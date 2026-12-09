'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Shield } from 'lucide-react';
import { NAV } from './nav-items';
import { Logo } from './logo';
import { cn } from '@/lib/utils';

export function NavLinks({ isStaff, onNavigate }: { isStaff: boolean; onNavigate?: () => void }) {
  const path = usePathname();
  const items = [...NAV, ...(isStaff ? [{ href: '/admin', label: 'Admin Panel', icon: Shield }] : [])];
  return (
    <nav className="flex flex-col gap-0.5" aria-label="Main">
      {items.map(({ href, label, icon: Icon }) => {
        const active = path === href || path.startsWith(href + '/');
        return (
          <Link key={href} href={href} onClick={onNavigate} aria-current={active ? 'page' : undefined}
            className={cn('group flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
              active ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
            <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-primary' : 'opacity-70 group-hover:opacity-100')} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function Sidebar({ isStaff }: { isStaff: boolean }) {
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r bg-sidebar lg:flex">
      <div className="flex h-16 items-center px-5"><Logo /></div>
      <div className="flex-1 overflow-y-auto px-3 pb-6"><NavLinks isStaff={isStaff} /></div>
      <div className="border-t p-4 text-[11px] leading-snug text-muted-foreground">
        Sample questions are marked <span className="font-semibold">SAMPLE</span>. Official PYQs show year &amp; paper.
      </div>
    </aside>
  );
}
