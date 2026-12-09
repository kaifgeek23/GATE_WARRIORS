import { Search, UserPlus, Users } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { sp } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Avatar } from '@/components/ui/avatar';
import { EmptyState } from '@/components/ui/empty-state';
import { ActionButton } from '@/components/action-button';
import { removeFriend, respondFriendRequest, sendFriendRequest } from './actions';

export const metadata = { title: 'Friends' };

export default async function Friends({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const query = sp((await searchParams).q).slice(0, 40);
  const { supabase, profile } = await requireUser();
  const [{ data: rel }, { data: results }] = await Promise.all([
    supabase.from('friendships').select('*').or(`requester_id.eq.${profile.id},addressee_id.eq.${profile.id}`),
    query.length >= 2 ? supabase.rpc('search_students', { p_query: query }) : Promise.resolve({ data: [] as any[] }),
  ]);
  const otherIds = [...new Set((rel ?? []).map((r) => (r.requester_id === profile.id ? r.addressee_id : r.requester_id)))];
  const { data: people } = otherIds.length ? await supabase.from('public_profiles').select('*').in('id', otherIds) : { data: [] as any[] };
  const person = new Map((people ?? []).map((p) => [p.id, p]));
  const incoming = (rel ?? []).filter((r) => r.addressee_id === profile.id && r.status === 'pending');
  const outgoing = (rel ?? []).filter((r) => r.requester_id === profile.id && r.status === 'pending');
  const friends = (rel ?? []).filter((r) => r.status === 'accepted');
  const known = new Map((rel ?? []).map((r) => [r.requester_id === profile.id ? r.addressee_id : r.requester_id, r.status]));
  const Row = ({ id, children }: { id: string; children?: React.ReactNode }) => {
    const p = person.get(id) ?? (results as any[])?.find((x: any) => x.id === id);
    return (
      <div className="flex items-center gap-3 py-2.5">
        <Avatar name={p?.full_name} url={p?.avatar_url} />
        <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{p?.full_name ?? 'Student'}</div><div className="text-xs text-muted-foreground">@{p?.username ?? '—'}{p?.target_year ? ` · GATE ${p.target_year}` : ''}</div></div>
        <div className="flex gap-1">{children}</div>
      </div>
    );
  };
  return (
    <div className="space-y-6">
      <div><h1 className="page-title">Friends</h1><p className="page-sub">Study friends appear on your friends leaderboard. Only your name, username and scores are shared — never your email.</p></div>
      <Card>
        <CardHeader><CardTitle>Find students</CardTitle></CardHeader>
        <CardContent>
          <form className="flex gap-2"><Input name="q" defaultValue={query} placeholder="Search by name or username" minLength={2} aria-label="Search students" /><Button variant="secondary"><Search /> Search</Button></form>
          {query.length >= 2 && <div className="mt-3 divide-y">{((results as any[]) ?? []).length === 0 ? <p className="py-3 text-sm text-muted-foreground">No students found.</p> : (results as any[]).map((r) => (
            <Row key={r.id} id={r.id}>{known.has(r.id) ? <span className="text-xs capitalize text-muted-foreground">{known.get(r.id)}</span> : <ActionButton size="sm" action={sendFriendRequest.bind(null, r.id)}><UserPlus /> Add</ActionButton>}</Row>))}</div>}
        </CardContent>
      </Card>
      {incoming.length > 0 && <Card className="border-primary/40"><CardHeader><CardTitle>Requests for you</CardTitle></CardHeader><CardContent className="divide-y">{incoming.map((r) => (
        <Row key={r.id} id={r.requester_id}><ActionButton size="sm" action={respondFriendRequest.bind(null, r.id, true)}>Accept</ActionButton><ActionButton size="sm" variant="ghost" action={respondFriendRequest.bind(null, r.id, false)}>Decline</ActionButton></Row>))}</CardContent></Card>}
      <Card><CardHeader><CardTitle>Your friends ({friends.length})</CardTitle><CardDescription>{outgoing.length ? `${outgoing.length} request(s) awaiting reply` : ''}</CardDescription></CardHeader>
        <CardContent className="divide-y">
          {friends.length === 0 ? <EmptyState icon={Users} title="No friends yet" className="border-0">Search for classmates above and send a request.</EmptyState> : friends.map((r) => {
            const other = r.requester_id === profile.id ? r.addressee_id : r.requester_id;
            return <Row key={r.id} id={other}><ActionButton size="sm" variant="ghost" confirmText="Remove this friend?" action={removeFriend.bind(null, r.id)}>Remove</ActionButton></Row>;
          })}
          {outgoing.map((r) => <Row key={r.id} id={r.addressee_id}><span className="text-xs text-muted-foreground">Pending</span><ActionButton size="sm" variant="ghost" action={removeFriend.bind(null, r.id)}>Cancel</ActionButton></Row>)}
        </CardContent></Card>
    </div>
  );
}
