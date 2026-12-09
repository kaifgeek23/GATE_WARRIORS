import { requireStaff } from '@/lib/auth';
import { sp } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ConceptForm, TopicForm } from '../forms';

export default async function AdminContent({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const topicId = sp((await searchParams).topic);
  const { supabase } = await requireStaff();
  const [{ data: subjects }, { data: topics }] = await Promise.all([supabase.from('subjects').select('id, name').order('sort_order'), supabase.from('topics').select('id, name, subject_id, subjects(name)').order('sort_order')]);
  const { data: concepts } = /^[0-9a-f-]{36}$/.test(topicId) ? await supabase.from('concepts').select('*').eq('topic_id', topicId).order('sort_order') : { data: null };
  return (
    <div className="space-y-6">
      <h1 className="page-title">Learning content</h1>
      <Card><CardHeader><CardTitle>Add a topic</CardTitle></CardHeader><CardContent><TopicForm subjects={subjects ?? []} /></CardContent></Card>
      <Card><CardHeader><CardTitle>Concept notes</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <form className="flex gap-2"><Select name="topic" defaultValue={topicId} aria-label="Topic"><option value="">Choose a topic…</option>{(topics ?? []).map((t: any) => <option key={t.id} value={t.id}>{t.subjects?.name} › {t.name}</option>)}</Select><Button variant="secondary">Open</Button></form>
          {concepts && (<>
            {concepts.map((c) => (
              <details key={c.id} className="rounded-md border"><summary className="flex cursor-pointer items-center gap-2 p-3 text-sm"><Badge variant="outline">{c.kind}</Badge>{c.title}{c.status === 'draft' && <Badge variant="warning">draft</Badge>}</summary>
                <div className="border-t p-3"><ConceptForm id={c.id} topicId={topicId} initial={c} /></div></details>))}
            <div className="rounded-md border border-dashed p-3"><p className="mb-2 text-sm font-semibold">New concept</p><ConceptForm id={null} topicId={topicId} /></div>
          </>)}
        </CardContent></Card>
    </div>
  );
}
