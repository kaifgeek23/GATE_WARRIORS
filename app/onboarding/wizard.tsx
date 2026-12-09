'use client';
import { useState, useTransition } from 'react';
import { ArrowLeft, ArrowRight, Check, Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { FormAlert } from '@/components/auth-form-bits';
import { cn } from '@/lib/utils';
import { completeOnboarding } from './actions';

type Level = 'beginner' | 'intermediate' | 'advanced';
type Time = 'early_morning' | 'morning' | 'afternoon' | 'evening' | 'night';

const LEVELS: { v: Level; t: string; d: string }[] = [
  { v: 'beginner', t: 'Beginner', d: 'Starting most subjects from scratch' },
  { v: 'intermediate', t: 'Intermediate', d: 'Covered some subjects, need practice' },
  { v: 'advanced', t: 'Advanced', d: 'Syllabus mostly done — revision and mocks' },
];
const TIMES: { v: Time; t: string }[] = [
  { v: 'early_morning', t: 'Early morning (4–7 am)' }, { v: 'morning', t: 'Morning (7–12)' },
  { v: 'afternoon', t: 'Afternoon (12–5)' }, { v: 'evening', t: 'Evening (5–9)' }, { v: 'night', t: 'Night (9 pm+)' },
];
const STEPS = ['Level', 'Completed', 'Weak areas', 'Schedule', 'Profile'];

export function Wizard({ subjects, defaults }: { subjects: { id: string; name: string }[]; defaults: { prep_level: Level; daily_hours: number; username: string; name: string; target_year: number | null } }) {
  const [step, setStep] = useState(0);
  const [level, setLevel] = useState<Level>(defaults.prep_level);
  const [completed, setCompleted] = useState<string[]>([]);
  const [weak, setWeak] = useState<string[]>([]);
  const [hours, setHours] = useState(defaults.daily_hours);
  const [time, setTime] = useState<Time>('morning');
  const [examDate, setExamDate] = useState(defaults.target_year ? `${defaults.target_year}-02-01` : '');
  const [username, setUsername] = useState(defaults.username);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const toggle = (list: string[], set: (v: string[]) => void, id: string) => set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const finish = () => {
    setError(undefined);
    start(async () => {
      const r = await completeOnboarding({ prep_level: level, completed_subject_ids: completed, weak_subject_ids: weak, daily_hours: hours, preferred_time: time, exam_date: examDate || null, username: username.trim().toLowerCase() });
      if (r?.error) setError(r.error);
    });
  };

  const chip = (active: boolean, disabled = false) => cn('flex items-center justify-between gap-2 rounded-md border px-3 py-2.5 text-left text-sm transition-colors',
    active ? 'border-primary bg-accent text-accent-foreground' : 'hover:bg-muted', disabled && 'cursor-not-allowed opacity-40');

  return (
    <div className="mt-8">
      <p className="text-sm text-muted-foreground">Hi {defaults.name.split(' ')[0] || 'there'} — a few questions so your plan fits you.</p>
      <div className="mt-4 flex gap-1.5" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
        {STEPS.map((s, i) => <div key={s} className={cn('h-1.5 flex-1 rounded-full', i <= step ? 'bg-primary' : 'bg-muted')} />)}
      </div>
      <div className="mt-8 min-h-[340px] animate-fade-up" key={step}>
        {step === 0 && (<>
          <h1 className="page-title">Where are you in your preparation?</h1>
          <div className="mt-6 grid gap-3">{LEVELS.map((l) => (
            <button key={l.v} type="button" onClick={() => setLevel(l.v)} className={chip(level === l.v)}>
              <span><span className="font-semibold">{l.t}</span><span className="block text-xs text-muted-foreground">{l.d}</span></span>{level === l.v && <Check className="h-4 w-4 text-primary" />}
            </button>))}
          </div>
        </>)}
        {step === 1 && (<>
          <h1 className="page-title">Which subjects have you already completed?</h1>
          <p className="page-sub">These become revision-only in your plan. Skip if none.</p>
          <div className="mt-6 grid gap-2 sm:grid-cols-2">{subjects.map((s) => (
            <button key={s.id} type="button" onClick={() => { toggle(completed, setCompleted, s.id); setWeak((w) => w.filter((x) => x !== s.id)); }} className={chip(completed.includes(s.id))}>
              {s.name}{completed.includes(s.id) && <Check className="h-4 w-4 text-primary" />}
            </button>))}
          </div>
        </>)}
        {step === 2 && (<>
          <h1 className="page-title">Which subjects feel weak?</h1>
          <p className="page-sub">They get scheduled earlier and with about a third more time.</p>
          <div className="mt-6 grid gap-2 sm:grid-cols-2">{subjects.map((s) => {
            const dis = completed.includes(s.id);
            return (
              <button key={s.id} type="button" disabled={dis} onClick={() => toggle(weak, setWeak, s.id)} className={chip(weak.includes(s.id), dis)}>
                {s.name}{weak.includes(s.id) && <Check className="h-4 w-4 text-primary" />}
              </button>);
          })}</div>
        </>)}
        {step === 3 && (<>
          <h1 className="page-title">Your study schedule</h1>
          <div className="mt-6 space-y-6">
            <div>
              <Label htmlFor="hours">Hours you can study per day: <span className="font-display text-lg text-primary">{hours}</span></Label>
              <input id="hours" type="range" min={0.5} max={12} step={0.5} value={hours} onChange={(e) => setHours(Number(e.target.value))} className="mt-3 w-full accent-[hsl(var(--primary))]" />
            </div>
            <div>
              <Label>Preferred study time</Label>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">{TIMES.map((t) => <button key={t.v} type="button" onClick={() => setTime(t.v)} className={chip(time === t.v)}>{t.t}{time === t.v && <Check className="h-4 w-4 text-primary" />}</button>)}</div>
            </div>
            <div><Label htmlFor="exam">Target examination date</Label><Input id="exam" type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} className="mt-1.5 max-w-xs" />
              <p className="mt-1 text-xs text-muted-foreground">Use the official date once announced; an estimate is fine for now.</p></div>
          </div>
        </>)}
        {step === 4 && (<>
          <h1 className="page-title">Pick a username</h1>
          <p className="page-sub">Friends find you by it on leaderboards. Your email is never shown to other students.</p>
          <div className="mt-6 max-w-sm"><Label htmlFor="un">Username</Label><Input id="un" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} className="mt-1.5" maxLength={24} /></div>
          <div className="mt-8 rounded-lg border bg-card p-4 text-sm">
            <p className="flex items-center gap-2 font-semibold"><Sparkles className="h-4 w-4 text-primary" /> Your plan will include</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
              <li>60 days at about {hours} h/day, starting today</li>
              <li>{subjects.length - completed.length} subjects to learn{weak.length ? `, ${weak.length} prioritised as weak` : ''}{completed.length ? `, ${completed.length} on revision` : ''}</li>
              <li>A mock test every 7th study day and spaced revision quizzes</li>
            </ul>
          </div>
        </>)}
      </div>
      <div className="mt-6"><FormAlert error={error} /></div>
      <div className="mt-6 flex justify-between">
        <Button variant="ghost" onClick={() => setStep((s) => s - 1)} disabled={step === 0 || pending}><ArrowLeft /> Back</Button>
        {step < STEPS.length - 1
          ? <Button onClick={() => setStep((s) => s + 1)}>Continue <ArrowRight /></Button>
          : <Button onClick={finish} disabled={pending}>{pending ? <><Loader2 className="animate-spin" /> Building your plan…</> : <>Generate my plan <Sparkles /></>}</Button>}
      </div>
    </div>
  );
}
