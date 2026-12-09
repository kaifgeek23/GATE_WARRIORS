import Link from 'next/link';
import { CalendarDays, ChevronLeft, ChevronRight, ListChecks } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { activePlan, TASK_SELECT, toTaskView } from '@/lib/queries';
import { addDays, diffDays, fmtDate, startOfWeek, todayIn, weekday } from '@/lib/dates';
import { cn, fmtMinutes, pct, sp } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { LinkTabs } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { TaskItem } from '@/components/plan/task-item';
import { AddTaskForm, PlanSettings, RescheduleButton, TaskMenu } from '@/components/plan/plan-controls';
import { markOverdueMissed } from './actions';

export const metadata = { title: 'My Study Plan' };

export default async function PlanPage({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  const q = await searchParams;
  const { supabase, profile } = await requireUser();
  const today = todayIn(profile.timezone);
  const view = sp(q.view) === 'calendar' ? 'calendar' : 'checklist';
  let plan = await activePlan(supabase, profile.id);
  if (plan) await markOverdueMissed();
  plan = plan ? await activePlan(supabase, profile.id) : null;

  const [{ data: rawTasks }, { data: topics }] = await Promise.all([
    plan ? supabase.from('study_plan_tasks').select(TASK_SELECT).eq('plan_id', plan.id).order('scheduled_date').order('sort_order') : Promise.resolve({ data: [] as any[] }),
    supabase.from('topics').select('id, name').order('name'),
  ]);
  const tasks = (rawTasks ?? []).map(toTaskView);
  const done = tasks.filter((t) => t.status === 'done').length;
  const missed = tasks.filter((t) => t.status === 'missed').length;
  const weekStart = sp(q.week) && /^\d{4}-\d{2}-\d{2}$/.test(sp(q.week)) ? startOfWeek(sp(q.week)) : startOfWeek(today);
  const weekDates = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const weekTasks = tasks.filter((t) => weekDates.includes(t.scheduled_date));
  const holidays = new Set<string>(plan?.holidays ?? []);
  const end = plan ? addDays(plan.start_date, plan.total_days - 1) : today;
  const lastTaskDate = tasks.length ? tasks[tasks.length - 1].scheduled_date : end;
  const planEnd = lastTaskDate > end ? lastTaskDate : end;
  const qs = (extra: Record<string, string>) => '?' + new URLSearchParams({ view, week: weekStart, ...extra }).toString();
  const unscheduled: string[] = plan?.config?.unscheduled ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">My Study Plan</h1>
          <p className="page-sub">{plan ? <>{fmtDate(plan.start_date, { day: 'numeric', month: 'short', year: 'numeric' })} → {fmtDate(planEnd, { day: 'numeric', month: 'short', year: 'numeric' })} · {Number(plan.daily_hours)} h/day · {profile.prep_level}</> : 'No active plan yet'}</p>
        </div>
        {plan && <div className="flex flex-wrap gap-2"><RescheduleButton overdue={missed} /></div>}
      </div>

      <PlanSettings hours={Number(plan?.daily_hours ?? profile.daily_hours)} holidays={plan?.holidays ?? []} totalDays={plan?.total_days ?? 60} hasPlan={!!plan} />

      {plan && (<>
        {unscheduled.length > 0 && <p className="rounded-md border border-warning/40 bg-warning/10 p-3 text-sm text-warning">{unscheduled.length} topic(s) did not fit into this plan: {unscheduled.slice(0, 6).join(', ')}{unscheduled.length > 6 ? '…' : ''}. Increase daily hours or plan length to include them.</p>}
        <div className="grid gap-3 sm:grid-cols-3">
          <Card className="p-4"><div className="text-xs text-muted-foreground">Overall progress</div><div className="stat-num mt-1">{pct(done, tasks.length)}%</div><Progress value={pct(done, tasks.length)} className="mt-2" /><div className="mt-1 text-xs text-muted-foreground">{done} of {tasks.length} tasks</div></Card>
          <Card className="p-4"><div className="text-xs text-muted-foreground">This week</div><div className="stat-num mt-1">{pct(weekTasks.filter((t) => t.status === 'done').length, weekTasks.length)}%</div><Progress value={pct(weekTasks.filter((t) => t.status === 'done').length, weekTasks.length)} className="mt-2" tone="cyan" /><div className="mt-1 text-xs text-muted-foreground">{fmtMinutes(weekTasks.reduce((a, t) => a + t.est_minutes, 0))} planned</div></Card>
          <Card className="p-4"><div className="text-xs text-muted-foreground">Missed tasks</div><div className={cn('stat-num mt-1', missed && 'text-danger')}>{missed}</div><div className="mt-1 text-xs text-muted-foreground">{missed ? 'Use “Reschedule missed” to spread them over coming days' : 'You are on schedule'}</div></Card>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <LinkTabs active={view} tabs={[{ key: 'checklist', label: 'Day-wise checklist', href: `?view=checklist&week=${weekStart}` }, { key: 'calendar', label: 'Calendar', href: `?view=calendar&week=${weekStart}` }]} />
          {view === 'checklist' && (
            <div className="flex items-center gap-1">
              <Link href={qs({ week: addDays(weekStart, -7) })} className="rounded-md p-2 hover:bg-muted" aria-label="Previous week"><ChevronLeft className="h-4 w-4" /></Link>
              <span className="min-w-[150px] text-center text-sm font-medium">{fmtDate(weekStart)} – {fmtDate(addDays(weekStart, 6))}</span>
              <Link href={qs({ week: addDays(weekStart, 7) })} className="rounded-md p-2 hover:bg-muted" aria-label="Next week"><ChevronRight className="h-4 w-4" /></Link>
              {weekStart !== startOfWeek(today) && <Link href={`?view=checklist`} className="ml-1 text-xs text-primary">Today</Link>}
            </div>
          )}
        </div>

        {view === 'checklist' ? (
          <div className="space-y-4">
            {weekDates.map((d) => {
              const dayTasks = tasks.filter((t) => t.scheduled_date === d);
              const inPlan = d >= plan.start_date && d <= planEnd;
              const isHoliday = holidays.has(d);
              const dayNo = diffDays(d, plan.start_date) + 1;
              return (
                <Card key={d} className={cn(d === today && 'border-primary/60 shadow-glow')}>
                  <CardHeader className="flex-row items-center justify-between pb-2">
                    <CardTitle className="flex items-center gap-2 text-sm">
                      {inPlan && <span className="font-mono text-xs text-muted-foreground">DAY {String(dayNo).padStart(2, '0')}</span>}
                      {fmtDate(d, { weekday: 'long', day: 'numeric', month: 'short' })}
                      {d === today && <Badge>Today</Badge>}{isHoliday && <Badge variant="cyan">Holiday</Badge>}
                    </CardTitle>
                    {dayTasks.length > 0 && <span className="text-xs text-muted-foreground">{dayTasks.filter((t) => t.status === 'done').length}/{dayTasks.length} · {fmtMinutes(dayTasks.reduce((a, t) => a + t.est_minutes, 0))}</span>}
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {dayTasks.length === 0 && <p className="text-sm text-muted-foreground">{!inPlan ? 'Outside your plan.' : isHoliday ? 'Rest day.' : 'No tasks.'}</p>}
                    {dayTasks.map((t) => (
                      <div key={t.id} className="flex items-start gap-2">
                        <div className="flex-1"><TaskItem task={t} /></div>
                        {t.status !== 'done' && <div className="pt-3"><TaskMenu id={t.id} /></div>}
                      </div>
                    ))}
                    {inPlan && d >= today && <AddTaskForm date={d} topics={topics ?? []} />}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : (
          <CalendarGrid start={plan.start_date} end={planEnd} today={today} tasks={tasks} holidays={holidays} />
        )}
      </>)}
      {!plan && <Card><CardContent className="flex items-center gap-3 p-5 text-sm text-muted-foreground"><ListChecks className="h-5 w-5 text-primary" /> Set your hours and holidays above, then generate. Your plan adapts to your level, completed and weak subjects from onboarding.</CardContent></Card>}
    </div>
  );
}

function CalendarGrid({ start, end, today, tasks, holidays }: { start: string; end: string; today: string; tasks: { scheduled_date: string; status: string; kind: string }[]; holidays: Set<string> }) {
  const gridStart = startOfWeek(start);
  const total = Math.ceil((diffDays(end, gridStart) + 1) / 7) * 7;
  const cells = Array.from({ length: total }, (_, i) => addDays(gridStart, i));
  return (
    <Card className="p-4">
      <div className="mb-2 grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold uppercase text-muted-foreground">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d}>{d}</div>)}</div>
      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((d) => {
          const ts = tasks.filter((t) => t.scheduled_date === d);
          const done = ts.filter((t) => t.status === 'done').length;
          const miss = ts.some((t) => t.status === 'missed');
          const inPlan = d >= start && d <= end;
          const p = ts.length ? done / ts.length : 0;
          return (
            <Link key={d} href={`?view=checklist&week=${startOfWeek(d)}`} aria-label={`${fmtDate(d, { day: 'numeric', month: 'long' })}: ${done} of ${ts.length} tasks done`}
              className={cn('relative flex aspect-square flex-col rounded-md border p-1.5 text-left transition-colors hover:border-primary sm:aspect-auto sm:min-h-[76px]',
                !inPlan && 'opacity-30', d === today && 'ring-2 ring-primary', holidays.has(d) && 'bg-cyan/10', p === 1 && 'bg-success/10', miss && 'border-danger/50')}>
              <span className="text-xs font-semibold">{Number(d.slice(8))}{weekday(d) && d.slice(8) === '01' ? ` ${fmtDate(d, { month: 'short' })}` : ''}</span>
              {ts.length > 0 && <span className="mt-auto hidden text-[10px] text-muted-foreground sm:block">{done}/{ts.length} done</span>}
              {ts.some((t) => t.kind === 'mock') && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-primary" title="Mock test day" />}
              {ts.length > 0 && <span className="mt-auto h-1 overflow-hidden rounded-full bg-muted sm:mt-1"><span className="block h-full bg-success" style={{ width: `${p * 100}%` }} /></span>}
            </Link>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-primary" />Mock day</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded border border-danger/50" />Has missed tasks</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-success/20" />All done</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-cyan/20" />Holiday</span>
        <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3 w-3" />Click a day to open its week</span>
      </div>
    </Card>
  );
}
