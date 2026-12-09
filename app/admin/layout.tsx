import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { requireStaff } from '@/lib/auth';
import { Logo } from '@/components/layout/logo';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { AdminNav } from './nav';

export const metadata = { title: { default: 'Admin', template: '%s · Admin · GATE Warriors' } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireStaff();
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-4">
          <Logo /><span className="rounded bg-danger/15 px-2 py-0.5 text-[11px] font-bold uppercase text-danger">{profile.role}</span>
          <div className="flex-1" /><ThemeToggle />
          <Link href="/dashboard" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />Back to app</Link>
        </div>
        <AdminNav isAdmin={profile.role === 'admin'} />
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </div>
  );
}
