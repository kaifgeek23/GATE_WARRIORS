import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronLeft, EyeOff, Flag, Flame, Trash2, Trophy, UserPlus } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { relTime } from '@/lib/dates';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Markdown } from '@/components/markdown';
import { ActionButton } from '@/components/action-button';
import { PostComposer, TargetEditor } from '../forms';
import { addFriendToGroup, deletePost, leaveGroup, moderatePost, removeMember, reportPost } from '../actions';

export default async function GroupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, profile } = await requireUser();
  const { data: group } = await supabase.from('study_groups').select('*').eq('id', id).maybeSingle();
  if (!group) notFound();
  const [{ data: members }, { data: posts }, { data: myNotes }, { data: friendships }] = await Promise.all([
    supabase.rpc('group_progress', { p_group: id }),
    supabase.from('group_posts').select('*, notes(id, title, body_md), questions(id, code)').eq('group_id', id).order('created_at', { ascending: false }).limit(50),
    supabase.from('notes').select('id, title').eq('user_id', profile.id).order('updated_at', { ascending: false }).limit(50),
    supabase.from('friendships').select('requester_id, addressee_id').eq('status', 'accepted'),
  ]);
  const list = (members as any[]) ?? [];
  const me = list.find((m) => m.user_id === profile.id);
  const isMod = me?.role === 'owner' || me?.role === 'moderator';
  const isOwner = group.owner_id === profile.id;
  const memberIds = new Set(list.map((m) => m.user_id));
  const friendIds = (friendships ?? []).map((f) => (f.requester_id === profile.id ? f.addressee_id : f.requester_id)).filter((x) => !memberIds.has(x));
  const { data: friends } = friendIds.length ? await supabase.from('public_profiles').select('id, full_name').in('id', friendIds) : { data: [] as any[] };
  const name = new Map(list.map((m) => [m.user_id, m]));
  const groupTotal = list.reduce((a, m) => a + Number(m.questions_this_week), 0);
  const groupTarget = group.weekly_target_questions * list.length;

  return (
    <div className="space-y-6">
      <Link href="/groups" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="h-4 w-4" /> Groups</Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><h1 className="page-title">{group.name}</h1><p className="page-sub">{group.description}</p></div>
        <form action={leaveGroup.bind(null, id, isOwner)}><Button variant="ghost" size="sm" className="text-danger">{isOwner ? 'Delete group' : 'Leave group'}</Button></form>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <Card><CardHeader><CardTitle>Discussion</CardTitle><CardDescription>Discuss difficult questions, share notes and celebrate wins.</CardDescription></CardHeader>
            <CardContent><PostComposer groupId={id} notes={myNotes ?? []} /></CardContent></Card>
          {(posts ?? []).map((p: any) => {
            const author = name.get(p.user_id);
            return (
              <Card key={p.id} className={p.is_hidden ? 'opacity-60' : ''}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={author?.full_name} url={author?.avatar_url} size={30} />
                    <div className="flex-1"><div className="text-sm font-semibold">{author?.full_name ?? 'Former member'}</div><div className="text-xs text-muted-foreground">{relTime(p.created_at)}</div></div>
                    {p.kind !== 'discussion' && <Badge variant={p.kind === 'achievement' ? 'warning' : 'outline'}>{p.kind === 'achievement' ? <><Trophy /> achievement</> : p.kind}</Badge>}
                    {p.is_hidden && <Badge variant="danger">hidden</Badge>}
                  </div>
                  <p className="mt-3 whitespace-pre-wrap text-sm">{p.body}</p>
                  {p.questions && <Link href={`/practice/q/${p.questions.id}`} className="mt-2 inline-block rounded-md border px-3 py-1.5 text-xs font-medium text-primary hover:bg-accent">Open question {p.questions.code}</Link>}
                  {p.notes && <details className="mt-2 rounded-md border"><summary className="cursor-pointer px-3 py-2 text-sm font-medium">Shared note: {p.notes.title}</summary><Markdown className="border-t px-3 py-2 text-sm">{p.notes.body_md}</Markdown></details>}
                  <div className="mt-3 flex gap-1">
                    {p.user_id !== profile.id && <ActionButton size="sm" variant="ghost" action={reportPost.bind(null, p.id)}><Flag /> Report</ActionButton>}
                    {isMod && <ActionButton size="sm" variant="ghost" action={moderatePost.bind(null, id, p.id, !p.is_hidden)}><EyeOff /> {p.is_hidden ? 'Unhide' : 'Hide'}</ActionButton>}
                    {(p.user_id === profile.id || isMod) && <ActionButton size="sm" variant="ghost" confirmText="Delete this post?" action={deletePost.bind(null, id, p.id)}><Trash2 /> Delete</ActionButton>}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
        <div className="space-y-4">
          <Card><CardHeader><CardTitle>Group progress this week</CardTitle><CardDescription>{groupTotal}/{groupTarget} questions towards the group target</CardDescription></CardHeader>
            <CardContent>
              <Progress value={groupTarget ? (100 * groupTotal) / groupTarget : 0} className="mb-4" tone="cyan" />
              <ul className="space-y-3">{list.map((m) => (
                <li key={m.user_id} className="flex items-center gap-2.5">
                  <Avatar name={m.full_name} url={m.avatar_url} size={28} />
                  <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{m.full_name}{m.role !== 'member' && <span className="ml-1 text-xs text-muted-foreground">({m.role})</span>}</div>
                    <Progress value={group.weekly_target_questions ? (100 * Number(m.questions_this_week)) / group.weekly_target_questions : 0} className="mt-1 h-1.5" /></div>
                  <div className="text-right text-xs"><div className="font-mono">{m.questions_this_week}/{group.weekly_target_questions}</div><div className="text-muted-foreground">{m.accuracy_this_week ?? '—'}% · <Flame className="inline h-3 w-3 text-warning" />{m.streak}</div></div>
                  {isMod && m.role === 'member' && <ActionButton size="icon" variant="ghost" aria-label="Remove member" confirmText={`Remove ${m.full_name}?`} action={removeMember.bind(null, id, m.user_id)}><Trash2 /></ActionButton>}
                </li>))}</ul>
              {isOwner && <div className="mt-4 border-t pt-4"><TargetEditor groupId={id} value={group.weekly_target_questions} /></div>}
            </CardContent></Card>
          <Card><CardHeader><CardTitle>Invite</CardTitle><CardDescription>Share this code — anyone with it can join (max 50 members).</CardDescription></CardHeader>
            <CardContent>
              <code className="block rounded-md border bg-muted px-3 py-2 text-center font-mono text-lg tracking-widest">{group.invite_code}</code>
              {isMod && (friends ?? []).length > 0 && <div className="mt-4 space-y-2"><p className="text-xs font-semibold text-muted-foreground">Add a friend directly</p>
                {(friends ?? []).map((f) => <div key={f.id} className="flex items-center justify-between text-sm"><span>{f.full_name}</span><ActionButton size="sm" variant="outline" action={addFriendToGroup.bind(null, id, f.id)}><UserPlus /> Add</ActionButton></div>)}</div>}
            </CardContent></Card>
        </div>
      </div>
    </div>
  );
}
