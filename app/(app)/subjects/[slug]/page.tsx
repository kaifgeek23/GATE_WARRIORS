import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CheckCircle2, ChevronLeft, ChevronRight, Circle } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { pct } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';

export default async function SubjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { supabase, profile } = await requireUser();
  const { data: subject } = await supabase.from('subjects').select('*').eq('slug', slug).eq('branch_code', profile.branch_code).maybeSingle();
  if (!subject) notFound();
  const [{ data: modules }, { data: topics }, { data: progress }, { data: stats }] = await Promise.all([
    supabase.from('modules').select('*').eq('subject_id', subject.id).order('sort_order'),
    supabase.from('topics').select('*, subtopics(name, sort_order)').eq('subject_id', subject.id).order('sort_order'),
    supabase.from('student_topic_progress').select('topic_id, concepts_completed').eq('user_id', profile.id),
    supabase.rpc('my_topic_stats'),
  ]);
  const done = new Set((progress ?? []).filter((p) => p.concepts_completed).map((p) => p.topic_id));
  const statBy = new Map(((stats as any[]) ?? []).map((s) => [s.topic_id, s]));
  const all = topics ?? [];
  return (
    <div className="space-y-6">
      <Link href="/subjects" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="h-4 w-4" /> Subjects</Link>
      <div><h1 className="page-title">{subject.name}</h1><p className="page-sub">{subject.description}</p>
        <div className="mt-3 max-w-sm"><Progress value={pct(all.filter((t) => done.has(t.id)).length, all.length)} /></div></div>
      {(modules ?? []).map((m) => (
        <Card key={m.id}>
          <CardHeader><CardTitle>{m.name}</CardTitle></CardHeader>
          <CardContent className="divide-y">
            {all.filter((t) => t.module_id === m.id).map((t) => {
              const s = statBy.get(t.id);
              return (
                <Link key={t.id} href={`/subjects/${slug}/${t.slug}`} className="flex items-center gap-3 py-3 transition-colors hover:text-primary">
                  {done.has(t.id) ? <CheckCircle2 className="h-5 w-5 shrink-0 text-success" /> : <Circle className="h-5 w-5 shrink-0 text-muted-foreground/50" />}
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{t.name}</div>
                    <div className="truncate text-xs text-muted-foreground">{(t.subtopics ?? []).sort((a: any, b: any) => a.sort_order - b.sort_order).map((x: any) => x.name).join(' · ')}</div>
                  </div>
                  <div className="hidden text-right text-xs text-muted-foreground sm:block">~{Number(t.est_hours)}h{s ? <> · <span className={Number(s.accuracy) < 50 ? 'text-danger' : 'text-success'}>{s.accuracy}%</span> of {s.attempted}</> : ''}</div>
                  {s && Number(s.accuracy) < 50 && Number(s.attempted) >= 3 && <Badge variant="danger">Weak</Badge>}
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </Link>
              );
            })}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
