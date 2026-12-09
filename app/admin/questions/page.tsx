import Link from 'next/link';
import { Plus } from 'lucide-react';
import { requireStaff } from '@/lib/auth';
import { sp } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { SourceBadge } from '@/components/question/source-badge';

export default async function AdminQuestions({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const q = await searchParams;
  const { supabase } = await requireStaff();
  const { data: subjects } = await supabase.from('subjects').select('id, name').order('sort_order');
  let query = supabase.from('questions').select('id, code, qtype, status, marks, statement_md, updated_at, subjects(name), topics(name), question_sources!inner(*)', { count: 'exact' }).order('updated_at', { ascending: false }).limit(100);
  if (sp(q.subject)) query = query.eq('subject_id', sp(q.subject));
  if (sp(q.status)) query = query.eq('status', sp(q.status));
  if (sp(q.kind)) query = query.eq('question_sources.kind', sp(q.kind));
  if (sp(q.verification)) query = query.eq('question_sources.verification_status', sp(q.verification));
  if (sp(q.q)) query = query.or(`code.ilike.%${sp(q.q).replace(/[%,()]/g, '')}%,statement_md.ilike.%${sp(q.q).replace(/[%,()]/g, '')}%`);
  const { data, count } = await query;
  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between"><div><h1 className="page-title">Questions</h1><p className="page-sub">{count ?? 0} match · showing up to 100</p></div><Button asChild><Link href="/admin/questions/new"><Plus /> New question</Link></Button></div>
      <form className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <Input name="q" defaultValue={sp(q.q)} placeholder="Code or text" />
        <Select name="subject" defaultValue={sp(q.subject)}><option value="">All subjects</option>{(subjects ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
        <Select name="status" defaultValue={sp(q.status)}><option value="">Any status</option><option>draft</option><option>published</option><option>archived</option></Select>
        <Select name="kind" defaultValue={sp(q.kind)}><option value="">Any source</option><option value="official_pyq">Official PYQ</option><option value="sample">Sample</option><option value="editor_original">Editor original</option><option value="ai_generated">AI-generated</option></Select>
        <Select name="verification" defaultValue={sp(q.verification)}><option value="">Any verification</option><option>verified</option><option>unverified</option><option>rejected</option></Select>
        <Button variant="secondary">Filter</Button>
      </form>
      <Card><CardContent className="divide-y p-0">{(data ?? []).map((x: any) => (
        <Link key={x.id} href={`/admin/questions/${x.id}`} className="flex flex-wrap items-center gap-2 p-3 hover:bg-muted/50">
          <span className="w-28 font-mono text-xs">{x.code ?? '—'}</span><Badge variant="blue">{x.qtype}</Badge>
          <Badge variant={x.status === 'published' ? 'success' : x.status === 'draft' ? 'warning' : 'outline'}>{x.status}</Badge><SourceBadge source={x.question_sources} />
          <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{x.subjects?.name} › {x.topics?.name ?? '—'} · {x.statement_md.slice(0, 80)}</span>
        </Link>))}</CardContent></Card>
    </div>
  );
}
