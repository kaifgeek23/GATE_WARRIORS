import Link from 'next/link';
import { AlertTriangle, BarChart3, Clock, Flame, Repeat, Target, Timer, TrendingUp } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { detectWeakTopics, overallAccuracy, strongestSubjects, type TopicStat } from '@/lib/analytics';
import { fmtDate } from '@/lib/dates';
import { fmtMinutes, pct } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { EmptyState } from '@/components/ui/empty-state';
import { StatCard } from '@/components/stat-card';
import { BarSeriesChart, LineSeriesChart } from '@/components/charts/charts';

export const metadata = { title: 'Performance Analytics' };

export default async function Analytics() {
  const { supabase, profile } = await requireUser();
  const [{ data: stats }, { data: daily }, { data: streak }, { data: subjects }, { data: topics }, { data: concepts }, { data: mocks }, { data: plan }, { data: acts }] = await Promise.all([
    supabase.rpc('my_topic_stats'),
    supabase.rpc('my_daily_stats', { p_days: 56 }),
    supabase.rpc('my_streak'),
    supabase.from('subjects').select('id, name').eq('branch_code', profile.branch_code).order('sort_order'),
    supabase.from('topics').select('id, name, subject_id'),
    supabase.from('concepts').select('topic_id, title, sort_order').in('kind', ['explanation', 'definition', 'example']).order('sort_order'),
    supabase.from('mock_test_attempts').select('score, max_score, submitted_at, mock_tests(title)').eq('user_id', profile.id).neq('status', 'in_progress').order('submitted_at'),
    supabase.from('study_plans').select('id').eq('user_id', profile.id).eq('is_active', true).maybeSingle(),
    supabase.from('activity_attempts').select('kind, score, max_score').eq('user_id', profile.id),
  ]);
  const { data: revTasks } = plan ? await supabase.from('study_plan_tasks').select('status, scheduled_date').eq('plan_id', plan.id).in('kind', ['revision', 'quiz']) : { data: [] as any[] };

  const ts: TopicStat[] = ((stats as any[]) ?? []).map((s) => ({ ...s, attempted: Number(s.attempted), correct: Number(s.correct), accuracy: Number(s.accuracy), avg_time: Number(s.avg_time) }));
  const names = { topics: new Map((topics ?? []).map((t) => [t.id, t.name])), subjects: new Map((subjects ?? []).map((s) => [s.id, s.name])) };
  const focus = new Map<string, string>();
  (concepts ?? []).forEach((c) => { if (!focus.has(c.topic_id)) focus.set(c.topic_id, c.title.replace(/\$/g, '')); });
  const weak = detectWeakTopics(ts, names, focus);
  const strong = strongestSubjects(ts, 3);
  const overall = overallAccuracy(ts);
  const total = ts.reduce((a, s) => a + s.attempted, 0);
  const days = (daily as any[]) ?? [];
  const weeks: { week: string; hours: number }[] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push({ week: fmtDate(days[i].day), hours: Math.round(days.slice(i, i + 7).reduce((a, d) => a + Number(d.minutes), 0) / 6) / 10 });
  const last14 = days.slice(-14).map((d) => ({ day: fmtDate(d.day), minutes: Math.round(Number(d.minutes)) }));
  const subjAcc = (subjects ?? []).map((s) => {
    const x = ts.filter((t) => t.subject_id === s.id);
    const a = x.reduce((p, t) => p + t.attempted, 0);
    return { subject: s.name.replace('Computer Organization & Architecture', 'COA').replace('Programming & Data Structures', 'Prog. & DS'), accuracy: a ? pct(x.reduce((p, t) => p + t.correct, 0), a) : 0, attempted: a };
  }).filter((s) => s.attempted > 0);
  const mockTrend = (mocks ?? []).map((m: any, i) => ({ test: `#${i + 1}`, score: pct(Number(m.score), Number(m.max_score)) }));
  const avgTime = total ? Math.round(ts.reduce((a, s) => a + s.avg_time * s.attempted, 0) / total) : 0;
  const revDone = (revTasks ?? []).filter((t) => t.status === 'done').length;
  const revDue = (revTasks ?? []).filter((t) => t.scheduled_date <= new Date().toISOString().slice(0, 10)).length;
  const weekMinutes = days.slice(-7).reduce((a, d) => a + Number(d.minutes), 0);
  const todayMinutes = Number(days[days.length - 1]?.minutes ?? 0);

  // per-subject topic breakdown (like "Operating Systems: Deadlocks 42%")
  const subjectsWithData = (subjects ?? []).filter((s) => ts.some((t) => t.subject_id === s.id && t.topic_id));

  return (
    <div className="space-y-6">
      <div><h1 className="page-title">Performance Analytics</h1><p className="page-sub">Everything here is computed from your recorded answers, sessions and tests.</p></div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard icon={Clock} label="Today" value={fmtMinutes(todayMinutes)} />
        <StatCard icon={Clock} label="This week" value={fmtMinutes(weekMinutes)} />
        <StatCard icon={Target} label="Overall accuracy" value={`${overall}%`} hint={`${total} answers`} />
        <StatCard icon={Timer} label="Avg. time / question" value={`${avgTime}s`} />
        <StatCard icon={Repeat} label="Revision done" value={`${revDone}/${revDue}`} hint="due so far in plan" />
        <StatCard icon={Flame} label="Current streak" value={`${Number(streak ?? 0)}d`} />
      </div>

      {total === 0 ? (
        <EmptyState icon={BarChart3} title="No answers recorded yet" action={<Button asChild><Link href="/practice">Start practising</Link></Button>}>Solve a few questions and your subject-wise and topic-wise accuracy, weak topics and recommendations will appear here.</EmptyState>
      ) : (<>
        <Card className={weak.length ? 'border-danger/40' : ''}>
          <CardHeader><CardTitle className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-danger" />Weakness detection</CardTitle>
            <CardDescription>Topics with at least 3 attempts whose accuracy is under 50% or more than 10 points below your own average ({overall}%).</CardDescription></CardHeader>
          <CardContent>
            {weak.length === 0 ? <p className="text-sm text-muted-foreground">No weak topics detected right now. Keep attempting a variety of topics so the signal stays reliable.</p> : (
              <div className="space-y-3">
                {weak.map((w) => (
                  <div key={w.topic_id} className="rounded-md border p-3">
                    <div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{w.topicName}</span><span className="text-xs text-muted-foreground">{w.subjectName}</span>
                      <Badge variant={w.severity === 'critical' ? 'danger' : w.severity === 'weak' ? 'warning' : 'outline'}>{w.severity}</Badge>
                      <span className="ml-auto font-mono text-sm">{w.accuracy}% · {w.attempted} att.</span></div>
                    <p className="mt-1.5 text-sm text-muted-foreground">{w.recommendation}</p>
                    <div className="mt-2 flex gap-2"><Button asChild size="sm"><Link href={`/practice?mode=topic&topic=${w.topic_id}&count=${w.suggestedQuestions}#modes`}>Practise {w.suggestedQuestions}</Link></Button></div>
                  </div>
                ))}
                <Button asChild variant="secondary"><Link href="/practice?mode=weak#modes">Generate a weak-topic practice set</Link></Button>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card><CardHeader><CardTitle>Subject-wise accuracy</CardTitle></CardHeader><CardContent><BarSeriesChart data={subjAcc} x="subject" series={[{ key: 'accuracy', name: 'Accuracy' }]} unit="%" layout="vertical" yMax={100} height={Math.max(200, subjAcc.length * 32)} /></CardContent></Card>
          <Card><CardHeader><CardTitle>Strongest & weakest subjects</CardTitle><CardDescription>Subjects with 3+ attempts</CardDescription></CardHeader>
            <CardContent className="space-y-3">{strong.length === 0 ? <p className="text-sm text-muted-foreground">Not enough data yet.</p> : strong.map((s, i) => (
              <div key={s.subject_id}><div className="flex justify-between text-sm"><span>{i === 0 && <TrendingUp className="mr-1 inline h-3.5 w-3.5 text-success" />}{names.subjects.get(s.subject_id)}</span><span className="font-mono">{s.accuracy}%</span></div>
                <Progress value={s.accuracy} className="mt-1" tone={s.accuracy >= 70 ? 'success' : s.accuracy >= 50 ? 'warning' : 'danger'} /></div>))}</CardContent></Card>
          <Card><CardHeader><CardTitle>Daily study time</CardTitle><CardDescription>Minutes per day, last 14 days</CardDescription></CardHeader><CardContent><BarSeriesChart data={last14} x="day" series={[{ key: 'minutes', name: 'Minutes' }]} unit="m" /></CardContent></Card>
          <Card><CardHeader><CardTitle>Weekly study time</CardTitle><CardDescription>Hours per week, last 8 weeks</CardDescription></CardHeader><CardContent><BarSeriesChart data={weeks} x="week" series={[{ key: 'hours', name: 'Hours' }]} unit="h" /></CardContent></Card>
          <Card className="lg:col-span-2"><CardHeader><CardTitle>Mock test scores</CardTitle></CardHeader><CardContent>{mockTrend.length ? <LineSeriesChart data={mockTrend} x="test" series={[{ key: 'score', name: 'Score' }]} unit="%" yMax={100} /> : <p className="text-sm text-muted-foreground">No mock tests taken yet.</p>}</CardContent></Card>
        </div>

        <Card>
          <CardHeader><CardTitle>Topic-wise accuracy</CardTitle><CardDescription>Accuracy and average time per question, by subject</CardDescription></CardHeader>
          <CardContent className="grid gap-6 md:grid-cols-2">
            {subjectsWithData.map((s) => (
              <div key={s.id}>
                <p className="mb-2 font-display text-sm font-semibold">{s.name}</p>
                <ul className="space-y-2">{ts.filter((t) => t.subject_id === s.id && t.topic_id).sort((a, b) => a.accuracy - b.accuracy).map((t) => (
                  <li key={t.topic_id!}><div className="flex justify-between gap-2 text-sm"><span className="truncate">{names.topics.get(t.topic_id!)}</span><span className="shrink-0 font-mono text-xs">{t.accuracy}% · {t.attempted} · {Math.round(t.avg_time)}s</span></div>
                    <Progress value={t.accuracy} className="mt-1 h-1.5" tone={t.accuracy >= 70 ? 'success' : t.accuracy >= 50 ? 'warning' : 'danger'} /></li>))}</ul>
              </div>
            ))}
          </CardContent>
        </Card>
      </>)}
      {(acts ?? []).length > 0 && <p className="text-xs text-muted-foreground">Learning activities completed: {(acts ?? []).length} (average score {pct((acts ?? []).reduce((a, x) => a + Number(x.score), 0), (acts ?? []).reduce((a, x) => a + Number(x.max_score), 0))}%).</p>}
    </div>
  );
}
