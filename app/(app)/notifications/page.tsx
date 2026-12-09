import Link from 'next/link';
import { Bell } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { relTime } from '@/lib/dates';
import { cn } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ActionButton } from '@/components/action-button';
import { markNotificationsRead } from '@/app/actions/session';

export const metadata = { title: 'Notifications' };

export default async function Notifications() {
  const { supabase, profile } = await requireUser();
  const { data } = await supabase.from('notifications').select('*').eq('user_id', profile.id).order('created_at', { ascending: false }).limit(100);
  const unread = (data ?? []).filter((n) => !n.read_at).length;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-end justify-between gap-3">
        <div><h1 className="page-title">Notifications</h1><p className="page-sub">{unread} unread · manage reminders in Settings</p></div>
        {unread > 0 && <ActionButton variant="outline" size="sm" action={markNotificationsRead.bind(null, undefined)}>Mark all read</ActionButton>}
      </div>
      {(data ?? []).length === 0 ? <EmptyState icon={Bell} title="You are all caught up">Study reminders, mock announcements and achievements appear here.</EmptyState> : (
        <Card><CardContent className="divide-y p-0">{(data ?? []).map((n) => (
          <Link key={n.id} href={n.link ?? '#'} className={cn('flex gap-3 p-4 hover:bg-muted/50', !n.read_at && 'bg-accent/30')}>
            <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.read_at ? 'bg-transparent' : 'bg-primary')} />
            <div className="flex-1"><div className="text-sm font-semibold">{n.title}</div>{n.body && <div className="text-sm text-muted-foreground">{n.body}</div>}</div>
            <span className="shrink-0 text-xs text-muted-foreground">{relTime(n.created_at)}</span>
          </Link>))}</CardContent></Card>
      )}
    </div>
  );
}
