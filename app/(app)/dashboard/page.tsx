import Link from 'next/link';
import { ArrowRight, BookOpen, Bot, CheckCircle2, Clock, FileQuestion, Flame, Layers, Target, Timer, TrendingDown, Trophy } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { activePlan, TASK_SELECT, toTaskView } from '@/lib/queries';
import { todayIn, fmtDate, diffDays } from '@/lib/dates';
import { fmtMinutes, pct } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress, Ring } from '@/components/ui/progress';
import { EmptyState } from '@/components/ui/empty-state';
import { StatCard } from '@/components/stat-card';
import { TaskItem } from '@/components/plan/task-item';
import { taskHref } from '@/lib/task-links';
import { BarSeriesChart, LineSeriesChart } from '@/components/charts/charts';

export const metadata = { title: 'Dashboard' };

export default async function Dashboard({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const q = await searchParams;
  const { supabase, profile } = await requireUser();
  const today = todayIn(profile.timezone);
  const plan = await activePlan(supabase, profile.id);

  const [{ data: tasks }, { data: totalsRows }, { data: daily }, { data: streak }, { data: subjects }, { data: topics }, { data: progress }, { data: topicStats }, { data: nextLearn }] = await Promise.all([
    plan ? supabase.from('study_plan_tasks').select(TASK_SELECT).eq('plan_id', plan.id).eq('scheduled_date', today).order('sort_order') : Promise.resolve({ data: [] as any[] }),
    supabase.rpc('my_totals'),
    supabase.rpc('my_daily_stats', { p_days: 30 }),
    supabase.rpc('my_streak'),
    supabase.from('subjects').select('id, name, slug').eq('branch_code', profile.branch_code).order('sort_order'),
    supabase.from('topics').select('id, subject_id'),
    supabase.from('student_topic_progress').select('topic_id, concepts_completed').eq('user_id', profile.id),
    supabase.rpc('my_topic_stats'),
    plan ? supabase.from('study_plan_tasks').select(TASK_SELECT).eq('plan_id', plan.id).eq('kind', 'learn').in('status', ['pending', 'missed']).order('scheduled_date').order('sort_order').limit(1) : Promise.resolve({ data: [] as any[] }),
  ]);

  const totals = (totalsRows as any[])?.[0] ?? { questions: 0, correct: 0, minutes: 0, mocks: 0, topics_completed: 0, subjects_completed: 0, distinct_questions: 0 };
  const todays = (tasks ?? []).map(toTaskView);
  const doneToday = todays.filter((t) => t.status === 'done').length;
  const dailyPct = pct(doneToday, todays.length);
  const days = (daily as any[]) ?? [];
  const accuracy = pct(Number(totals.correct), Number(totals.questions));
  const completedTopics = new Set((progress ?? []).filter((p) => p.concepts_completed).map((p) => p.topic_id));

  const week = days.slice(-7).map((d) => ({ day: fmtDate(d.day, { weekday: 'short' }), hours: Math.round(Number(d.minutes) / 6) / 10 }));
  const goals = days.slice(-14).map((d) => ({ day: fmtDate(d.day), completion: d.tasks_total ? pct(Number(d.tasks_done), Number(d.tasks_total)) : null }));
  const accTrend = days.map((d) => ({ day: fmtDate(d.day), accuracy: Number(d.questions) ? pct(Number(d.correct), Number(d.questions)) : null }));
  const history = days.map((d) => ({ day: fmtDate(d.day), solved: Number(d.questions) }));
  const subjectProgress = (subjects ?? []).map((s) => {
    const ts = (topics ?? []).filter((t) => t.subject_id === s.id);
    return { subject: s.name.replace('Computer Organization & Architecture', 'COA').replace('Programming & Data Structures', 'Prog. & DS'), progress: pct(ts.filter((t) => completedTopics.has(t.id)).length, ts.length) };
  });
  const weakCount = ((topicStats as any[]) ?? []).filter((t) => t.attempted >= 3 && Number(t.accuracy) < Math.max(50, accuracy - 10)).length;
  const daysLeft = profile.exam_date ? diffDays(profile.exam_date, today) : null;
  const planDay = plan ? diffDays(today, plan.start_date) + 1 : null;
  const continueTask = nextLearn?.[0] ? toTaskView(nextLearn[0]) : null;
  const hasActivity = Number(totals.questions) > 0 || days.some((d) => Number(d.minutes) > 0);
  const status = !hasActivity ? 'Getting started' : accuracy >= 70 && Number(streak) >= 3 ? 'On track' : Number(streak) === 0 ? 'Needs consistency' : 'Building momentum';

  return (
    <div className="space-y-6">
      {/* A. Welcome */}
      <section className="relative overflow-hidden rounded-lg border bg-card p-6 shadow-soft">
        <div className="grid-bg absolute inset-0 opacity-40 [mask-image:linear-gradient(to_left,black,transparent_60%)]" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            {q.welcome && <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-primary">Your plan is ready</p>}
            <h1 className="page-title">Hello, {profile.full_name.split(' ')[0] || 'Warrior'}</h1>
            <p className="page-sub">
              GATE {profile.target_year ?? '—'} · {profile.branch_code} · <span className="font-medium text-foreground">{status}</span>
              {daysLeft !== null && daysLeft >= 0 && <> · {daysLeft} days to exam</>}
              {planDay && planDay <= (plan?.total_days ?? 60) && <> · Plan day {planDay} of {plan?.total_days}</>}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right"><div className="flex items-center justify-end gap-1 text-warning"><Flame className="h-5 w-5" /><span className="stat-num">{Number(streak ?? 0)}</span></div><div className="text-xs text-muted-foreground">day streak</div></div>
            <Ring value={dailyPct} size={72} />
          </div>
        </div>
      </section>

      {/* E. Quick actions */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { href: continueTask ? taskHref(continueTask) : '/subjects', label: 'Continue learning', sub: continueTask?.title.replace(/^(Learn|Continue): /, '') ?? 'Browse subjects', icon: BookOpen },
          { href: '/practice', label: 'Practice PYQs', sub: 'Filter by topic & year', icon: FileQuestion },
          { href: '/mock-tests', label: 'Start mock test', sub: 'GATE-style, timed', icon: Timer },
          { href: '/tutor', label: 'Ask AI Tutor', sub: 'Concepts & doubts', icon: Bot },
          { href: '/practice?mode=weak', label: 'Review weak topics', sub: weakCount ? `${weakCount} topic(s) flagged` : 'From your attempts', icon: TrendingDown },
        ].map((a) => (
          <Link key={a.label} href={a.href} className="group rounded-lg border bg-card p-4 shadow-soft transition-all hover:-translate-y-0.5 hover:border-primary/50">
            <a.icon className="h-5 w-5 text-primary" />
            <div className="mt-3 text-sm font-semibold">{a.label}</div>
            <div className="truncate text-xs text-muted-foreground">{a.sub}</div>
          </Link>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* B. Daily goals */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-start justify-between">
            <div><CardTitle>Today&apos;s goals</CardTitle><CardDescription>{fmtDate(today, { weekday: 'long', day: 'numeric', month: 'long' })} · {doneToday}/{todays.length} done</CardDescription></div>
            <Button asChild variant="ghost" size="sm"><Link href="/plan">Full plan <ArrowRight /></Link></Button>
          </CardHeader>
          <CardContent className="space-y-2">
            <Progress value={dailyPct} className="mb-3" tone={dailyPct === 100 ? 'success' : 'primary'} />
            {!plan ? (
              <EmptyState icon={Layers} title="No active plan" action={<Button asChild><Link href="/plan">Create my plan</Link></Button>}>Generate a personalised 60-day plan to get daily goals here.</EmptyState>
            ) : todays.length === 0 ? (
              <EmptyState icon={CheckCircle2} title="Nothing scheduled today">It is a rest day or a holiday in your plan. A short practice set keeps the streak alive.</EmptyState>
            ) : todays.map((t) => <TaskItem key={t.id} task={t} compact />)}
          </CardContent>
        </Card>

        {/* C. Overall statistics */}
        <div className="grid grid-cols-2 gap-3 self-start">
          <StatCard icon={Clock} label="Study time" value={fmtMinutes(Number(totals.minutes))} hint="timer + practice" />
          <StatCard icon={FileQuestion} label="Attempted" value={Number(totals.questions)} hint={`${Number(totals.distinct_questions)} unique`} />
          <StatCard icon={CheckCircle2} label="Correct" value={Number(totals.correct)} />
          <StatCard icon={Target} label="Accuracy" value={`${accuracy}%`} />
          <StatCard icon={BookOpen} label="Subjects done" value={`${Number(totals.subjects_completed)}/${subjects?.length ?? 0}`} hint={`${Number(totals.topics_completed)} topics`} />
          <StatCard icon={Trophy} label="Mock tests" value={Number(totals.mocks)} />
        </div>
      </div>

      {/* D. Visual analytics */}
      {!hasActivity ? (
        <EmptyState icon={TrendingDown} title="Your charts will appear here">Every question you solve, task you complete and focus session you log is recorded and charted. Nothing here is pre-filled.</EmptyState>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card><CardHeader><CardTitle>Study hours this week</CardTitle><CardDescription>Focus-timer sessions plus time spent on questions</CardDescription></CardHeader>
            <CardContent><BarSeriesChart data={week} x="day" series={[{ key: 'hours', name: 'Hours' }]} unit="h" /></CardContent></Card>
          <Card><CardHeader><CardTitle>Daily goal completion</CardTitle><CardDescription>Share of planned tasks completed, last 14 days</CardDescription></CardHeader>
            <CardContent><BarSeriesChart data={goals} x="day" series={[{ key: 'completion', name: 'Completed' }]} unit="%" yMax={100} /></CardContent></Card>
          <Card><CardHeader><CardTitle>Accuracy trend</CardTitle><CardDescription>Daily accuracy, last 30 days (days without attempts are skipped)</CardDescription></CardHeader>
            <CardContent><LineSeriesChart data={accTrend} x="day" series={[{ key: 'accuracy', name: 'Accuracy' }]} unit="%" yMax={100} /></CardContent></Card>
          <Card><CardHeader><CardTitle>Question solving history</CardTitle><CardDescription>Questions attempted per day, last 30 days</CardDescription></CardHeader>
            <CardContent><BarSeriesChart data={history} x="day" series={[{ key: 'solved', name: 'Questions' }]} /></CardContent></Card>
          <Card className="lg:col-span-2"><CardHeader><CardTitle>Subject-wise progress</CardTitle><CardDescription>Share of topics whose concepts you have completed</CardDescription></CardHeader>
            <CardContent><BarSeriesChart data={subjectProgress} x="subject" series={[{ key: 'progress', name: 'Progress' }]} unit="%" layout="vertical" yMax={100} height={Math.max(220, subjectProgress.length * 30)} /></CardContent></Card>
        </div>
      )}
    </div>
  );
}
