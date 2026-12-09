import Link from 'next/link';
import { Bell, Flame, LogOut } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from './theme-toggle';
import { FocusTimer } from './focus-timer';
import { Logo } from './logo';
import { signOut } from '@/app/actions/session';

export function Topbar({ name, avatar, unread, streak }: { name: string; avatar: string | null; unread: number; streak: number }) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b bg-background/80 px-4 backdrop-blur sm:px-6">
      <div className="lg:hidden"><Logo compact /></div>
      <div className="flex-1" />
      <span className="hidden items-center gap-1 rounded-full bg-warning/10 px-2.5 py-1 text-xs font-semibold text-warning sm:inline-flex" title="Current study streak">
        <Flame className="h-3.5 w-3.5" /> {streak} day{streak === 1 ? '' : 's'}
      </span>
      <FocusTimer />
      <Button asChild variant="ghost" size="icon" aria-label={`Notifications${unread ? ` (${unread} unread)` : ''}`}>
        <Link href="/notifications" className="relative">
          <Bell />
          {unread > 0 && <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}
        </Link>
      </Button>
      <ThemeToggle />
      <Link href="/settings" className="ml-1 hidden sm:block" aria-label="Profile"><Avatar name={name} url={avatar} size={32} /></Link>
      <form action={signOut}><Button variant="ghost" size="icon" aria-label="Sign out"><LogOut /></Button></form>
    </header>
  );
}
