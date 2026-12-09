'use client';
import { useState, useTransition } from 'react';
import { CalendarPlus, Loader2, Plus, RefreshCw, Settings2, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Label, Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { addCustomTask, deleteTask, moveTask, regeneratePlan, rescheduleMissed } from '@/app/(app)/plan/actions';

export function RescheduleButton({ overdue }: { overdue: number }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <Button variant={overdue ? 'default' : 'outline'} size="sm" disabled={pending}
      onClick={() => start(async () => { const r = await rescheduleMissed(); toast(r.ok ? { title: r.message!, tone: 'success' } : { title: r.error, tone: 'error' }); })}>
      {pending ? <Loader2 className="animate-spin" /> : <RefreshCw />} Reschedule missed{overdue ? ` (${overdue})` : ''}
    </Button>
  );
}

export function PlanSettings({ hours, holidays, totalDays, hasPlan }: { hours: number; holidays: string[]; totalDays: number; hasPlan: boolean }) {
  const [open, setOpen] = useState(!hasPlan);
  const [h, setH] = useState(hours);
  const [days, setDays] = useState(totalDays);
  const [hol, setHol] = useState<string[]>(holidays);
  const [newHol, setNewHol] = useState('');
  const [unscheduled, setUnscheduled] = useState<string[]>([]);
  const [pending, start] = useTransition();
  const toast = useToast();
  if (!open) return <Button variant="outline" size="sm" onClick={() => setOpen(true)}><Settings2 /> Customise &amp; regenerate</Button>;
  return (
    <div className="w-full rounded-lg border bg-card p-4 shadow-soft">
      <div className="flex items-center justify-between"><h3 className="font-display font-semibold">{hasPlan ? 'Customise your plan' : 'Create your study plan'}</h3>
        {hasPlan && <button onClick={() => setOpen(false)} aria-label="Close"><X className="h-4 w-4" /></button>}</div>
      <p className="mt-1 text-xs text-muted-foreground">Regenerating starts a fresh plan from today. Completed topics are skipped; tasks you already finished stay in your history.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <div><Label htmlFor="ph">Hours per day</Label><Input id="ph" type="number" min={0.5} max={16} step={0.5} value={h} onChange={(e) => setH(Number(e.target.value))} className="mt-1.5" /></div>
        <div><Label htmlFor="pd">Plan length (days)</Label><Select id="pd" value={days} onChange={(e) => setDays(Number(e.target.value))} className="mt-1.5">{[30, 45, 60, 90, 120].map((d) => <option key={d} value={d}>{d} days</option>)}</Select></div>
        <div><Label htmlFor="hol">Add a holiday</Label>
          <div className="mt-1.5 flex gap-2"><Input id="hol" type="date" value={newHol} onChange={(e) => setNewHol(e.target.value)} />
            <Button type="button" variant="secondary" size="icon" aria-label="Add holiday" onClick={() => { if (newHol && !hol.includes(newHol)) setHol([...hol, newHol].sort()); setNewHol(''); }}><CalendarPlus /></Button></div></div>
      </div>
      {hol.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{hol.map((d) => (
        <span key={d} className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs">{d}<button onClick={() => setHol(hol.filter((x) => x !== d))} aria-label={`Remove ${d}`}><X className="h-3 w-3" /></button></span>))}</div>}
      {unscheduled.length > 0 && <p className="mt-3 rounded-md border border-warning/40 bg-warning/10 p-2 text-xs text-warning">These topics did not fit at {h} h/day: {unscheduled.join(', ')}. Increase hours or plan length.</p>}
      <div className="mt-4 flex justify-end">
        <Button disabled={pending || !(h >= 0.5 && h <= 16)} onClick={() => start(async () => {
          if (hasPlan && !confirm('Replace your current plan with a new one starting today?')) return;
          const r = await regeneratePlan({ dailyHours: h, holidays: hol, totalDays: days });
          if (r.ok) { toast({ title: r.message!, tone: 'success' }); setUnscheduled(r.data?.unscheduled ?? []); if (!r.data?.unscheduled?.length) setOpen(false); }
          else toast({ title: r.error, tone: 'error' });
        })}>{pending ? <Loader2 className="animate-spin" /> : <RefreshCw />} {hasPlan ? 'Regenerate plan' : 'Generate plan'}</Button>
      </div>
    </div>
  );
}

export function AddTaskForm({ date, topics }: { date: string; topics: { id: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const toast = useToast();
  if (!open) return <button onClick={() => setOpen(true)} className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-primary"><Plus className="h-3 w-3" /> Add task</button>;
  return (
    <form className="grid gap-2 rounded-md border bg-muted/30 p-3 sm:grid-cols-[1fr_120px_110px_auto]" onSubmit={(e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      start(async () => {
        const r = await addCustomTask({ date, title: String(fd.get('title')), minutes: Number(fd.get('minutes')), kind: fd.get('kind') as any, topicId: (fd.get('topic') as string) || null });
        toast(r.ok ? { title: r.message!, tone: 'success' } : { title: r.error, tone: 'error' });
        if (r.ok) setOpen(false);
      });
    }}>
      <Input name="title" placeholder="e.g. Revise Banker's algorithm" required minLength={2} maxLength={200} aria-label="Task title" />
      <Select name="kind" aria-label="Type" defaultValue="revision"><option value="learn">Learn</option><option value="pyq">PYQs</option><option value="revision">Revision</option><option value="quiz">Quiz</option></Select>
      <Input name="minutes" type="number" min={5} max={600} defaultValue={30} aria-label="Minutes" />
      <div className="flex gap-1"><Button size="sm" disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : 'Add'}</Button><Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)} aria-label="Cancel"><X /></Button></div>
      <Select name="topic" aria-label="Topic (optional)" className="sm:col-span-4" defaultValue=""><option value="">No specific topic</option>{topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>
    </form>
  );
}

export function TaskMenu({ id }: { id: string }) {
  const onMove = moveTask, onDelete = deleteTask;
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <div className="flex items-center gap-1">
      <input type="date" aria-label="Move to date" className="h-7 rounded border bg-background px-1 text-xs" disabled={pending}
        onChange={(e) => { const d = e.target.value; if (d) start(async () => { const r = await onMove(id, d); toast(r.ok ? { title: r.message ?? 'Done', tone: 'success' } : { title: r.error, tone: 'error' }); }); }} />
      <button aria-label="Delete task" disabled={pending} className="p-1 text-muted-foreground hover:text-danger"
        onClick={() => confirm('Delete this task?') && start(async () => { const r = await onDelete(id); toast(r.ok ? { title: r.message ?? 'Done', tone: 'success' } : { title: r.error, tone: 'error' }); })}><Trash2 className="h-3.5 w-3.5" /></button>
    </div>
  );
}
