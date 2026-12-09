import { requireAdmin } from '@/lib/auth';
import { sp } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar } from '@/components/ui/avatar';
import { ActionButton } from '@/components/action-button';
import { setSuspended, setUserRole } from '../actions';

export default async function Users({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const q = sp((await searchParams).q).replace(/[%,()]/g, '').slice(0, 50);
  const { supabase, profile: me } = await requireAdmin();
  let query = supabase.from('profiles').select('id, full_name, username, role, is_suspended, target_year, created_at').order('created_at', { ascending: false }).limit(100);
  if (q) query = query.or(`full_name.ilike.%${q}%,username.ilike.%${q}%`);
  const { data } = await query;
  return (
    <div className="space-y-4">
      <h1 className="page-title">Users &amp; access</h1>
      <form className="flex max-w-md gap-2"><Input name="q" defaultValue={q} placeholder="Name or username" /><Button variant="secondary">Search</Button></form>
      <Card><CardContent className="divide-y p-0">{(data ?? []).map((u) => (
        <div key={u.id} className="flex flex-wrap items-center gap-3 p-3">
          <Avatar name={u.full_name} size={32} />
          <div className="min-w-0 flex-1"><div className="text-sm font-semibold">{u.full_name}</div><div className="text-xs text-muted-foreground">@{u.username ?? '—'} · joined {new Date(u.created_at).toLocaleDateString('en-IN')}</div></div>
          <Badge variant={u.role === 'admin' ? 'danger' : u.role === 'editor' ? 'blue' : 'outline'}>{u.role}</Badge>
          {u.is_suspended && <Badge variant="danger">suspended</Badge>}
          {u.id !== me.id && <div className="flex flex-wrap gap-1">
            {(['student', 'editor', 'admin'] as const).filter((r) => r !== u.role).map((r) => <ActionButton key={r} size="sm" variant="ghost" confirmText={`Make ${u.full_name} ${r}?`} action={setUserRole.bind(null, u.id, r)}>→ {r}</ActionButton>)}
            <ActionButton size="sm" variant={u.is_suspended ? 'outline' : 'ghost'} className={u.is_suspended ? '' : 'text-danger'} confirmText={u.is_suspended ? 'Reinstate user?' : 'Suspend user? They will be signed out of all features.'} action={setSuspended.bind(null, u.id, !u.is_suspended)}>{u.is_suspended ? 'Reinstate' : 'Suspend'}</ActionButton>
          </div>}
        </div>))}</CardContent></Card>
    </div>
  );
}
