import Link from 'next/link';
import { Users } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { CreateGroupForm, JoinGroupForm } from './forms';

export const metadata = { title: 'Study Groups' };

export default async function Groups() {
  const { supabase, profile } = await requireUser();
  const { data: memberships } = await supabase.from('group_members').select('role, study_groups(id, name, description, weekly_target_questions, group_members(count))').eq('user_id', profile.id);
  return (
    <div className="space-y-6">
      <div><h1 className="page-title">Study Groups</h1><p className="page-sub">Private groups to set shared targets, discuss tricky questions and share notes.</p></div>
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="grid content-start gap-3 sm:grid-cols-2">
          {(memberships ?? []).length === 0 ? <EmptyState icon={Users} title="You are not in any group" className="sm:col-span-2">Create one and share the invite code, or join with a code from a friend.</EmptyState> :
            (memberships ?? []).map((m: any) => (
              <Link key={m.study_groups.id} href={`/groups/${m.study_groups.id}`}>
                <Card className="h-full p-5 transition-colors hover:border-primary/50">
                  <div className="flex items-center justify-between"><h2 className="font-display font-semibold">{m.study_groups.name}</h2><span className="text-xs capitalize text-muted-foreground">{m.role}</span></div>
                  <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{m.study_groups.description || 'No description'}</p>
                  <p className="mt-3 text-xs text-muted-foreground">{m.study_groups.group_members?.[0]?.count ?? 1} members · target {m.study_groups.weekly_target_questions} q/week</p>
                </Card>
              </Link>))}
        </div>
        <div className="space-y-4">
          <Card><CardHeader><CardTitle>Create a group</CardTitle></CardHeader><CardContent><CreateGroupForm /></CardContent></Card>
          <Card><CardHeader><CardTitle>Join with a code</CardTitle></CardHeader><CardContent><JoinGroupForm /></CardContent></Card>
        </div>
      </div>
    </div>
  );
}
