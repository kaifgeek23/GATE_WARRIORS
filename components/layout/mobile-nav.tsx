'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { NAV, MOBILE_PRIMARY } from './nav-items';
import { NavLinks } from './sidebar';
import { Logo } from './logo';
import { cn } from '@/lib/utils';

export function MobileNav({ isStaff }: { isStaff: boolean }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);
  const primary = NAV.filter((n) => MOBILE_PRIMARY.includes(n.href));
  return (
    <>
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-card/95 backdrop-blur lg:hidden" aria-label="Quick">
        {primary.map(({ href, label, icon: Icon }) => {
          const active = path === href || path.startsWith(href + '/');
          return (
            <Link key={href} href={href} className={cn('flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium', active ? 'text-primary' : 'text-muted-foreground')}>
              <Icon className="h-5 w-5" />{label.replace('My ', '').replace('PYQ ', '')}
            </Link>
          );
        })}
        <button onClick={() => setOpen(true)} className="flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium text-muted-foreground" aria-label="Open menu">
          <Menu className="h-5 w-5" />More
        </button>
      </nav>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-background/70 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 flex-col border-r bg-sidebar p-4 animate-fade-up">
            <div className="mb-4 flex items-center justify-between"><Logo /><button onClick={() => setOpen(false)} aria-label="Close menu"><X className="h-5 w-5" /></button></div>
            <div className="overflow-y-auto"><NavLinks isStaff={isStaff} onNavigate={() => setOpen(false)} /></div>
          </div>
        </div>
      )}
    </>
  );
}
