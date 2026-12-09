'use client';
import Link from 'next/link';
import { useOptimistic, useTransition } from 'react';
import { BookOpen, Check, Clock, FileQuestion, Repeat, Timer, Zap, ArrowRight, Undo2, CalendarClock } from 'lucide-react';
import { cn, fmtMinutes } from '@/lib/utils';
import { setTaskStatus } from '@/app/(app)/plan/actions';
import { useToast } from '@/components/ui/toast';
import { Badge } from '@/components/ui/badge';
import { fmtDate } from '@/lib/dates';
import type { TaskKind, TaskStatus } from '@/lib/types';

export interface TaskView {
  id: string; kind: TaskKind; title: string; objective: string | null; est_minutes: number; target_count: number | null;
  status: TaskStatus; scheduled_date: string; rescheduled_from: string | null;
  topic_id: string | null; topic_slug?: string | null; subject_slug?: string | null; subject_name?: string | null;
}

const ICON = { learn: BookOpen, pyq: FileQuestion, revision: Repeat, mock: Timer, quiz: Zap };

export function taskHref(t: TaskView) {
  switch (t.kind) {
    case 'learn': return t.subject_slug && t.topic_slug ? `/subjects/${t.subject_slug}/${t.topic_slug}` : '/subjects';
    case 'pyq': return t.topic_id ? `/practice?mode=topic&topic=${t.topic_id}&count=${t.target_count ?? 10}` : `/practice?mode=custom&count=${t.target_count ?? 10}`;
    case 'revision': return t.subject_slug && t.topic_slug ? `/subjects/${t.subject_slug}/${t.topic_slug}?tab=revision` : '/activities/revision';
    case 'quiz': return t.topic_id ? `/activities/daily-quiz?topic=${t.topic_id}` : '/activities/daily-quiz';
    case 'mock': return '/mock-tests';
  }
}

export function TaskItem({ task, compact }: { task: TaskView; compact?: boolean }) {
  const [optimistic, setOptimistic] = useOptimistic(task.status);
  const [pending, start] = useTransition();
  const toast = useToast();
  const done = optimistic === 'done';
  const Icon = ICON[task.kind];
  const toggle = () => start(async () => {
    const next = done ? 'pending' : 'done';
    setOptimistic(next);
    const r = await setTaskStatus(task.id, next);
    if (!r.ok) toast({ title: r.error, tone: 'error' });
  });
  return (
    <div className={cn('group flex items-start gap-3 rounded-md border bg-card p-3 transition-colors', done && 'bg-muted/40', optimistic === 'missed' && 'border-danger/40')}>
      <button onClick={toggle} disabled={pending} aria-label={done ? 'Mark as not done' : 'Mark as done'} aria-pressed={done}
        className={cn('mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 transition-colors', done ? 'border-success bg-success text-white' : 'border-muted-foreground/40 hover:border-primary')}>
        {done && <Check className="h-3 w-3" strokeWidth={3} />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Icon className="h-3.5 w-3.5 text-primary" />
          <span className={cn('text-sm font-semibold', done && 'text-muted-foreground line-through')}>{task.title}</span>
          {optimistic === 'missed' && <Badge variant="danger">Missed</Badge>}
          {task.rescheduled_from && <Badge variant="outline" title="Rescheduled"><CalendarClock /> from {fmtDate(task.rescheduled_from)}</Badge>}
        </div>
        {!compact && task.objective && <p className="mt-0.5 text-xs text-muted-foreground">{task.objective}</p>}
        <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          {task.subject_name && <span>{task.subject_name}</span>}
          <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />{fmtMinutes(task.est_minutes)}</span>
          {task.target_count ? <span>{task.target_count} questions</span> : null}
        </div>
      </div>
      {!done ? (
        <Link href={taskHref(task)} className="inline-flex shrink-0 items-center gap-1 self-center rounded-md px-2 py-1 text-xs font-semibold text-primary hover:bg-accent">Start <ArrowRight className="h-3 w-3" /></Link>
      ) : (
        <button onClick={toggle} className="self-center text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" aria-label="Undo"><Undo2 className="h-4 w-4" /></button>
      )}
    </div>
  );
}
