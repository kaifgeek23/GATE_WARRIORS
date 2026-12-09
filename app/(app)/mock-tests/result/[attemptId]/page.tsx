import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CheckCircle2, Clock, Lightbulb, ListChecks, MinusCircle, Target, Trophy, XCircle } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { mockRecommendations } from '@/lib/analytics';
import { fmtSeconds, pct } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { StatCard } from '@/components/stat-card';
import { Markdown } from '@/components/markdown';
import { SolutionPanel, correctAnswerText } from '@/components/question/solution-panel';
import { BarSeriesChart, LineSeriesChart } from '@/components/charts/charts';
import type { SolutionPayload } from '@/lib/types';

export const metadata = { title: 'Test analysis' };

const fmtResp = (r: any) => (!r ? '—' : r.selected ? r.selected.join(', ') : r.value ?? '—');

export default async function MockResult({ params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  if (!/^[0-9a-f-]{36}$/.test(attemptId)) notFound();
  const { supabase, profile } = await requireUser();
  const { data: a } = await supabase.from('mock_test_attempts').select('*, mock_tests(id, title, duration_min)').eq('id', attemptId).eq('user_id', profile.id).maybeSingle();
  if (!a || a.status === 'in_progress') notFound();
  const [{ data: mq }, { data: resp }, { data: review }, { data: history }] = await Promise.all([
    supabase.from('mock_test_questions').select('position, section, questions(id, code, qtype, statement_md, marks, negative_marks, question_options(label, body_md, sort_order), subjects(name), topics(name))').eq('mock_test_id', a.mock_test_id).order('position'),
    supabase.from('mock_test_responses').select('*').eq('attempt_id', attemptId),
    supabase.rpc('mock_review', { p_attempt_id: attemptId }),
    supabase.from('mock_test_attempts').select('id, score, max_score, submitted_at, is_ranked, mock_tests(title)').eq('user_id', profile.id).neq('status', 'in_progress').order('submitted_at'),
  ]);
  const rmap = new Map((resp ?? []).map((r) => [r.question_id, r]));
  const sol = new Map(((review as any[]) ?? []).map((s) => [s.question_id, s]));
  const rows = (mq ?? []).map((m: any) => ({ ...m, q: m.questions, r: rmap.get(m.questions.id) }));
  const score = Number(a.score), max = Number(a.max_score);
  const attempted = (a.correct_count ?? 0) + (a.incorrect_count ?? 0);
  const negLoss = rows.reduce((s, x) => s + (x.r && Number(x.r.marks_awarded) < 0 ? -Number(x.r.marks_awarded) : 0), 0);
  const totalTime = rows.reduce((s, x) => s + (x.r?.time_spent_sec ?? 0), 0);

  const group = (key: (x: any) => string) => {
    const m = new Map<string, { subject: string; correct: number; incorrect: number; unattempted: number; marks: number; max: number }>();
    rows.forEach((x) => {
      const k = key(x) || 'Other';
      const g = m.get(k) ?? { subject: k, correct: 0, incorrect: 0, unattempted: 0, marks: 0, max: 0 };
      g.max += Number(x.q.marks);
      if (x.r?.is_correct === true) g.correct++; else if (x.r?.is_correct === false) g.incorrect++; else g.unattempted++;
      g.marks += Number(x.r?.marks_awarded ?? 0);
      m.set(k, g);
    });
    return [...m.values()];
  };
  const bySubject = group((x) => x.q.subjects?.name);
  const byTopic = group((x) => x.q.topics?.name).sort((p, q) => p.marks / p.max - q.marks / q.max);
  const recs = mockRecommendations(bySubject, negLoss);
  const timeData = rows.map((x) => ({ q: `Q${x.position}`, seconds: x.r?.time_spent_sec ?? 0 }));
  const comp = (history ?? []).map((h: any, i: number) => ({ test: `#${i + 1}`, score: pct(Number(h.score), Number(h.max_score)) }));
  const idxInHistory = (history ?? []).findIndex((h) => h.id === attemptId);
  const prev = idxInHistory > 0 ? (history ?? [])[idxInHistory - 1] : null;
  const delta = prev ? pct(score, max) - pct(Number(prev.score), Number(prev.max_score)) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-title">{(a as any).mock_tests.title} — analysis</h1>
          <p className="page-sub">{a.is_ranked ? 'Ranked attempt' : 'Practice attempt (unranked)'} · submitted {new Date(a.submitted_at!).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}{a.status === 'expired' ? ' · auto-submitted at time-out' : ''}</p>
        </div>
        <div className="flex gap-2"><Button asChild variant="outline"><Link href="/leaderboard">Leaderboard</Link></Button><Button asChild><Link href="/mock-tests">All tests</Link></Button></div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard icon={Trophy} label="Total score" value={`${score}`} hint={`of ${max} (${pct(score, max)}%)${delta !== null ? ` · ${delta >= 0 ? '+' : ''}${delta.toFixed(1)} pts vs last` : ''}`} />
        <StatCard icon={Target} label="Accuracy" value={`${pct(a.correct_count ?? 0, attempted)}%`} />
        <StatCard icon={ListChecks} label="Attempted" value={`${attempted}/${rows.length}`} />
        <StatCard icon={CheckCircle2} label="Correct" value={a.correct_count ?? 0} />
        <StatCard icon={XCircle} label="Incorrect" value={a.incorrect_count ?? 0} hint={negLoss ? `−${negLoss.toFixed(2)} negative` : undefined} />
        <StatCard icon={Clock} label="Time used" value={fmtSeconds(totalTime)} hint={`of ${(a as any).mock_tests.duration_min} min`} />
      </div>

      <Card className="border-primary/40">
        <CardHeader><CardTitle className="flex items-center gap-2"><Lightbulb className="h-4 w-4 text-primary" />Personalised improvement recommendations</CardTitle></CardHeader>
        <CardContent><ul className="list-disc space-y-1.5 pl-5 text-sm">{recs.map((r) => <li key={r}>{r}</li>)}
          {byTopic.filter((t) => t.incorrect > 0).slice(0, 3).map((t) => <li key={t.subject}>Revise <strong>{t.subject}</strong> ({t.incorrect} wrong) and attempt its topic practice set.</li>)}</ul></CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Subject-wise performance</CardTitle></CardHeader>
          <CardContent>
            <table className="w-full text-sm"><thead><tr className="text-left text-xs text-muted-foreground"><th className="pb-2">Subject</th><th>✓</th><th>✗</th><th>—</th><th className="text-right">Marks</th></tr></thead>
              <tbody>{bySubject.map((s) => <tr key={s.subject} className="border-t"><td className="py-2">{s.subject}</td><td className="text-success">{s.correct}</td><td className="text-danger">{s.incorrect}</td><td>{s.unattempted}</td><td className="text-right font-mono">{s.marks.toFixed(2)}/{s.max}</td></tr>)}</tbody></table>
          </CardContent></Card>
        <Card><CardHeader><CardTitle>Topic-wise performance</CardTitle><CardDescription>Weakest first</CardDescription></CardHeader>
          <CardContent className="max-h-80 overflow-y-auto">
            <table className="w-full text-sm"><tbody>{byTopic.map((s) => <tr key={s.subject} className="border-t first:border-0"><td className="py-2">{s.subject}</td><td className="text-right text-xs text-muted-foreground">{s.correct}✓ {s.incorrect}✗ {s.unattempted}—</td><td className="w-24 text-right font-mono">{s.marks.toFixed(2)}/{s.max}</td></tr>)}</tbody></table>
          </CardContent></Card>
        <Card><CardHeader><CardTitle>Time spent per question</CardTitle></CardHeader><CardContent><BarSeriesChart data={timeData} x="q" series={[{ key: 'seconds', name: 'Time' }]} unit="s" /></CardContent></Card>
        <Card><CardHeader><CardTitle>Comparison with previous tests</CardTitle><CardDescription>Score % across all your submitted mocks</CardDescription></CardHeader>
          <CardContent>{comp.length > 1 ? <LineSeriesChart data={comp} x="test" series={[{ key: 'score', name: 'Score' }]} unit="%" yMax={100} /> : <p className="text-sm text-muted-foreground">Take another mock to see your trend.</p>}</CardContent></Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Review every question</CardTitle><CardDescription>Expand a question for the full solution.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          {rows.map((x) => {
            const s = sol.get(x.q.id) as SolutionPayload | undefined;
            const st = x.r?.is_correct === true ? 'correct' : x.r?.is_correct === false ? 'wrong' : 'skip';
            return (
              <details key={x.q.id} className="group rounded-lg border">
                <summary className="flex cursor-pointer list-none items-center gap-3 p-3">
                  {st === 'correct' ? <CheckCircle2 className="h-5 w-5 shrink-0 text-success" /> : st === 'wrong' ? <XCircle className="h-5 w-5 shrink-0 text-danger" /> : <MinusCircle className="h-5 w-5 shrink-0 text-muted-foreground" />}
                  <span className="w-8 font-display text-sm font-semibold">Q{x.position}</span>
                  <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{x.q.topics?.name} · {x.q.qtype} · {x.q.marks}M</span>
                  <span className="hidden text-xs sm:inline">You: <strong>{fmtResp(x.r?.response)}</strong> · Correct: <strong>{s ? correctAnswerText({ ...s, qtype: x.q.qtype }) : '—'}</strong></span>
                  <Badge variant={st === 'correct' ? 'success' : st === 'wrong' ? 'danger' : 'outline'}>{Number(x.r?.marks_awarded ?? 0) > 0 ? '+' : ''}{Number(x.r?.marks_awarded ?? 0)}</Badge>
                  <span className="text-xs text-muted-foreground">{x.r?.time_spent_sec ?? 0}s</span>
                </summary>
                <div className="space-y-4 border-t p-4">
                  <Markdown>{x.q.statement_md}</Markdown>
                  {x.q.qtype !== 'NAT' && <ul className="grid gap-1.5">{[...x.q.question_options].sort((p: any, q: any) => p.sort_order - q.sort_order).map((o: any) => {
                    const mine = x.r?.response?.selected?.includes(o.label); const right = s?.correct_labels?.includes(o.label);
                    return <li key={o.label} className={`flex gap-2 rounded-md border p-2 text-sm ${right ? 'border-success/60 bg-success/10' : mine ? 'border-danger/60 bg-danger/10' : ''}`}><strong>{o.label}.</strong><Markdown className="[&_p]:my-0">{o.body_md}</Markdown></li>;
                  })}</ul>}
                  {s && <SolutionPanel s={{ ...s, qtype: x.q.qtype }} />}
                </div>
              </details>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
