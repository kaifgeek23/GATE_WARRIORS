import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CheckCircle2, Clock, MinusCircle, Target, Trophy, XCircle } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { fmtSeconds, pct } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatCard } from '@/components/stat-card';
import { Markdown } from '@/components/markdown';

export const metadata = { title: 'Practice results' };

export default async function Results({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, profile } = await requireUser();
  const { data: s } = await supabase.from('practice_sessions').select('*').eq('id', id).eq('user_id', profile.id).maybeSingle();
  if (!s) notFound();
  const [{ data: qs }, { data: attempts }] = await Promise.all([
    supabase.from('questions').select('id, code, qtype, statement_md, marks, topics(name)').in('id', s.question_ids),
    supabase.from('question_attempts').select('question_id, is_correct, marks_awarded, time_spent_sec, created_at').eq('session_id', id).order('created_at'),
  ]);
  // first submission per question in this session is the one that counts for the result
  const first = new Map<string, any>();
  (attempts ?? []).forEach((a) => { if (!first.has(a.question_id)) first.set(a.question_id, a); });
  const correct = [...first.values()].filter((a) => a.is_correct).length;
  const attempted = first.size;
  const unattempted = s.question_ids.length - attempted;
  const marks = [...first.values()].reduce((a, x) => a + Number(x.marks_awarded), 0);
  const maxMarks = (qs ?? []).reduce((a, q) => a + Number(q.marks), 0);
  const time = (attempts ?? []).reduce((a, x) => a + x.time_spent_sec, 0);
  const byId = new Map((qs ?? []).map((q: any) => [q.id, q]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="page-title">Results · {s.title}</h1><p className="page-sub">Scored on your first submission to each question.</p></div>
        <div className="flex gap-2"><Button asChild variant="outline"><Link href={`/practice?mode=${s.mode}`}>New set</Link></Button><Button asChild><Link href="/analytics">View analytics</Link></Button></div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard icon={Trophy} label="Marks" value={`${marks.toFixed(2)}`} hint={`of ${maxMarks}`} />
        <StatCard icon={Target} label="Accuracy" value={`${pct(correct, attempted)}%`} />
        <StatCard icon={CheckCircle2} label="Correct" value={correct} />
        <StatCard icon={XCircle} label="Incorrect" value={attempted - correct} />
        <StatCard icon={MinusCircle} label="Unattempted" value={unattempted} />
        <StatCard icon={Clock} label="Time taken" value={fmtSeconds(time)} />
      </div>
      <Card>
        <CardHeader><CardTitle>Question by question</CardTitle></CardHeader>
        <CardContent className="divide-y">
          {(s.question_ids as string[]).map((qid, i) => {
            const q: any = byId.get(qid); const a = first.get(qid);
            if (!q) return null;
            return (
              <div key={qid} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center">
                <span className="w-8 font-display text-sm font-semibold text-muted-foreground">{i + 1}</span>
                <div className="min-w-0 flex-1"><Markdown className="line-clamp-2 text-sm [&_p]:my-0">{q.statement_md.split('\n')[0]}</Markdown><p className="text-xs text-muted-foreground">{q.topics?.name} · {q.qtype} · {q.marks}M</p></div>
                {a ? <Badge variant={a.is_correct ? 'success' : 'danger'}>{a.is_correct ? 'Correct' : 'Incorrect'} · {Number(a.marks_awarded) > 0 ? '+' : ''}{Number(a.marks_awarded)}</Badge> : <Badge variant="outline">Unattempted</Badge>}
                <Button asChild size="sm" variant="ghost"><Link href={`/practice/q/${qid}`}>Explanation</Link></Button>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
