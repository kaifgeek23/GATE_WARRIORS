import Link from 'next/link';
import { requireStaff } from '@/lib/auth';
import { relTime } from '@/lib/dates';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { ActionButton } from '@/components/action-button';
import { Flag } from 'lucide-react';
import { hidePost, resolveReport } from '../actions';

export default async function Reports() {
  const { supabase } = await requireStaff();
  const { data } = await supabase.from('reports').select('*').order('status').order('created_at', { ascending: false }).limit(200);
  const postIds = (data ?? []).filter((r) => r.target_type === 'post').map((r) => r.target_id);
  const { data: posts } = postIds.length ? await supabase.from('group_posts').select('id, body, is_hidden').in('id', postIds) : { data: [] as any[] };
  const post = new Map((posts ?? []).map((p) => [p.id, p]));
  return (
    <div className="space-y-4">
      <h1 className="page-title">Reported content</h1>
      {(data ?? []).length === 0 ? <EmptyState icon={Flag} title="No reports">Reports from students about questions and group posts appear here.</EmptyState> : (
        <Card><CardContent className="divide-y p-0">{(data ?? []).map((r) => (
          <div key={r.id} className="space-y-2 p-4">
            <div className="flex flex-wrap items-center gap-2 text-sm"><Badge variant={r.status === 'open' ? 'danger' : 'outline'}>{r.status}</Badge><Badge variant="outline">{r.target_type}</Badge><span className="text-muted-foreground">{relTime(r.created_at)}</span>
              {r.target_type === 'question' && <Link href={`/admin/questions/${r.target_id}`} className="text-primary hover:underline">Open question</Link>}</div>
            <p className="text-sm">{r.reason}</p>
            {r.target_type === 'post' && post.get(r.target_id) && <blockquote className="border-l-2 pl-3 text-sm text-muted-foreground">{post.get(r.target_id)!.body.slice(0, 300)}</blockquote>}
            {r.resolution_note && <p className="text-xs text-muted-foreground">Resolution: {r.resolution_note}</p>}
            {r.status === 'open' && <div className="flex gap-2">
              <ActionButton size="sm" action={resolveReport.bind(null, r.id, 'resolved', 'Fixed')}>Mark fixed</ActionButton>
              <ActionButton size="sm" variant="outline" action={resolveReport.bind(null, r.id, 'dismissed', 'No issue found')}>Dismiss</ActionButton>
              {r.target_type === 'post' && !post.get(r.target_id)?.is_hidden && <ActionButton size="sm" variant="danger" action={hidePost.bind(null, r.target_id)}>Hide post</ActionButton>}
            </div>}
          </div>))}</CardContent></Card>
      )}
    </div>
  );
}
