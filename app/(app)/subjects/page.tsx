import Link from 'next/link';
import * as Icons from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { pct } from '@/lib/utils';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';

export const metadata = { title: 'Subjects' };
const iconFor = (name: string | null) => {
  const key = (name ?? 'book-open').split('-').map((s) => s[0].toUpperCase() + s.slice(1)).join('');
  return ((Icons as any)[key] ?? Icons.BookOpen) as Icons.LucideIcon;
};

export default async function SubjectsPage() {
  const { supabase, profile } = await requireUser();
  const [{ data: subjects }, { data: topics }, { data: progress }, { data: stats }, { data: qcounts }] = await Promise.all([
    supabase.from('subjects').select('*').eq('branch_code', profile.branch_code).order('sort_order'),
    supabase.from('topics').select('id, subject_id'),
    supabase.from('student_topic_progress').select('topic_id, concepts_completed').eq('user_id', profile.id),
    supabase.rpc('my_topic_stats'),
    supabase.from('questions').select('subject_id').eq('status', 'published'),
  ]);
  const done = new Set((progress ?? []).filter((p) => p.concepts_completed).map((p) => p.topic_id));
  const weak = new Set(profile.weak_subject_ids);
  return (
    <div className="space-y-6">
      <div><h1 className="page-title">Subjects</h1><p className="page-sub">GATE {profile.branch_code} syllabus, organised as subject → module → topic → subtopic.</p></div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {(subjects ?? []).map((s) => {
          const ts = (topics ?? []).filter((t) => t.subject_id === s.id);
          const st = ((stats as any[]) ?? []).filter((x) => x.subject_id === s.id);
          const att = st.reduce((a, x) => a + Number(x.attempted), 0);
          const cor = st.reduce((a, x) => a + Number(x.correct), 0);
          const Icon = iconFor(s.icon);
          const progressPct = pct(ts.filter((t) => done.has(t.id)).length, ts.length);
          return (
            <Link key={s.id} href={`/subjects/${s.slug}`}>
              <Card className="h-full p-5 transition-all hover:-translate-y-0.5 hover:border-primary/50">
                <div className="flex items-start justify-between">
                  <span className="grid h-10 w-10 place-items-center rounded-lg bg-accent text-accent-foreground"><Icon className="h-5 w-5" /></span>
                  <div className="flex gap-1">{weak.has(s.id) && <Badge variant="warning">Weak</Badge>}{profile.completed_subject_ids.includes(s.id) && <Badge variant="success">Done before</Badge>}</div>
                </div>
                <h2 className="mt-4 font-display font-semibold">{s.name}</h2>
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{s.description}</p>
                <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground"><span>{ts.filter((t) => done.has(t.id)).length}/{ts.length} topics</span><span>{progressPct}%</span></div>
                <Progress value={progressPct} className="mt-1.5" />
                <div className="mt-3 flex gap-4 text-xs text-muted-foreground">
                  <span>{(qcounts ?? []).filter((q) => q.subject_id === s.id).length} questions</span>
                  <span>{att ? `${pct(cor, att)}% accuracy (${att})` : 'Not attempted'}</span>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
