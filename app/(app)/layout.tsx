import { requireUser } from '@/lib/auth';
import { Sidebar } from '@/components/layout/sidebar';
import { MobileNav } from '@/components/layout/mobile-nav';
import { Topbar } from '@/components/layout/topbar';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, profile } = await requireUser();
  const [{ count: unread }, { data: streak }] = await Promise.all([
    supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', profile.id).is('read_at', null),
    supabase.rpc('my_streak'),
  ]);
  const isStaff = profile.role === 'editor' || profile.role === 'admin';
  return (
    <div className="flex min-h-screen">
      <Sidebar isStaff={isStaff} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar name={profile.full_name} avatar={profile.avatar_url} unread={unread ?? 0} streak={Number(streak ?? 0)} />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-24 pt-6 sm:px-6 lg:pb-10">{children}</main>
      </div>
      <MobileNav isStaff={isStaff} />
    </div>
  );
}
