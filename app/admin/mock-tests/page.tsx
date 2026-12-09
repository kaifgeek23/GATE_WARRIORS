import { requireStaff } from '@/lib/auth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ActionButton } from '@/components/action-button';
import { MockForm } from '../forms';
import { setMockStatus } from '../actions';

export default async function AdminMocks() {
  const { supabase } = await requireStaff();
  const [{ data: mocks }, { data: subjects }] = await Promise.all([
    supabase.from('mock_tests').select('*, mock_test_questions(count), mock_test_attempts(count)').order('created_at', { ascending: false }),
    supabase.from('subjects').select('id, name').order('sort_order'),
  ]);
  return (
    <div className="space-y-6">
      <h1 className="page-title">Mock tests</h1>
      <Card><CardHeader><CardTitle>Create &amp; schedule</CardTitle></CardHeader><CardContent><MockForm subjects={subjects ?? []} /></CardContent></Card>
      <Card><CardContent className="divide-y p-0">{(mocks ?? []).map((m: any) => (
        <div key={m.id} className="flex flex-wrap items-center gap-3 p-4">
          <div className="min-w-0 flex-1"><div className="font-semibold">{m.title}</div>
            <div className="text-xs text-muted-foreground">{m.mock_test_questions?.[0]?.count} questions · {Number(m.total_marks)} marks · {m.duration_min} min · {m.mock_test_attempts?.[0]?.count ?? 0} attempts
              {m.available_from && ` · opens ${new Date(m.available_from).toLocaleString('en-IN')}`}{m.available_until && ` · ranked until ${new Date(m.available_until).toLocaleString('en-IN')}`}</div></div>
          {m.is_weekly && <Badge>weekly</Badge>}
          <Badge variant={m.status === 'published' ? 'success' : m.status === 'draft' ? 'warning' : 'outline'}>{m.status}</Badge>
          {m.status !== 'published' && <ActionButton size="sm" action={setMockStatus.bind(null, m.id, 'published')}>Publish</ActionButton>}
          {m.status === 'published' && <ActionButton size="sm" variant="outline" action={setMockStatus.bind(null, m.id, 'draft')}>Unpublish</ActionButton>}
          {m.status !== 'archived' && <ActionButton size="sm" variant="ghost" confirmText="Archive this test?" action={setMockStatus.bind(null, m.id, 'archived')}>Archive</ActionButton>}
        </div>))}</CardContent></Card>
    </div>
  );
}
