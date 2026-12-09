'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ChevronLeft, ChevronRight, Eraser, Flag, Loader2, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Markdown } from '@/components/markdown';
import { useToast } from '@/components/ui/toast';
import { cn, fmtSeconds } from '@/lib/utils';
import { saveMockResponse, submitMock } from '@/app/(app)/mock-tests/actions';
import type { Question } from '@/lib/types';

type Resp = { selected?: string[]; value?: string } | null;
type State = { response: Resp; marked: boolean; visited: boolean };

const isAnswered = (r: Resp) => !!r && ((r.selected?.length ?? 0) > 0 || /^-?\d+(\.\d+)?$/.test((r.value ?? '').trim()));

export function ExamRunner({ attemptId, title, deadline, serverNow, questions, initial }: {
  attemptId: string; title: string; deadline: string; serverNow: string;
  questions: (Question & { section: string })[]; initial: Record<string, { response: Resp; marked: boolean }>;
}) {
  const router = useRouter();
  const toast = useToast();
  const skew = useRef(Date.parse(serverNow) - Date.now()); // server clock is authoritative
  const end = Date.parse(deadline);
  const [left, setLeft] = useState(() => Math.max(0, (end - (Date.now() + skew.current)) / 1000));
  const [idx, setIdx] = useState(0);
  const [st, setSt] = useState<Record<string, State>>(() => Object.fromEntries(questions.map((q) => [q.id, { response: initial[q.id]?.response ?? null, marked: initial[q.id]?.marked ?? false, visited: !!initial[q.id] }])));
  const [submitting, setSubmitting] = useState(false);
  const [saving, setSaving] = useState(false);
  const enteredAt = useRef(Date.now());
  const submitted = useRef(false);
  const q = questions[idx];
  const cur = st[q.id];
  const options = useMemo(() => [...(q.question_options ?? [])].sort((a, b) => a.sort_order - b.sort_order), [q]);

  const persist = useCallback(async (qid: string, s: State) => {
    const delta = (Date.now() - enteredAt.current) / 1000;
    enteredAt.current = Date.now();
    const qq = questions.find((x) => x.id === qid)!;
    const response = !isAnswered(s.response) ? null : qq.qtype === 'NAT' ? { value: s.response!.value!.trim() } : { selected: s.response!.selected };
    setSaving(true);
    const r = await saveMockResponse({ attemptId, questionId: qid, response, marked: s.marked, timeDelta: delta });
    setSaving(false);
    if (!r.ok && !submitted.current) toast({ title: `Not saved: ${r.error}`, tone: 'error' });
    return r.ok;
  }, [attemptId, questions, toast]);

  const doSubmit = useCallback(async (auto = false) => {
    if (submitted.current) return;
    submitted.current = true;
    setSubmitting(true);
    if (!auto) await persist(q.id, st[q.id]);
    const r = await submitMock(attemptId);
    if (r.ok) router.replace(r.data!.url);
    else { submitted.current = false; setSubmitting(false); toast({ title: r.error, tone: 'error' }); }
  }, [attemptId, persist, q.id, router, st, toast]);

  useEffect(() => {
    const t = setInterval(() => {
      const l = Math.max(0, (end - (Date.now() + skew.current)) / 1000);
      setLeft(l);
      if (l <= 0) { clearInterval(t); toast({ title: 'Time is up — submitting your test', tone: 'info' }); doSubmit(true); }
    }, 500);
    return () => clearInterval(t);
  }, [end, doSubmit, toast]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (!submitted.current) { e.preventDefault(); } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  useEffect(() => { setSt((s) => ({ ...s, [q.id]: { ...s[q.id], visited: true } })); }, [q.id]);

  const update = (patch: Partial<State>) => setSt((s) => ({ ...s, [q.id]: { ...s[q.id], ...patch } }));
  const choose = (label: string) => {
    const sel = cur.response?.selected ?? [];
    update({ response: { selected: q.qtype === 'MCQ' ? [label] : sel.includes(label) ? sel.filter((x) => x !== label) : [...sel, label].sort() } });
  };
  const goto = async (i: number, patch?: Partial<State>) => {
    const next = { ...cur, ...patch };
    if (patch) setSt((s) => ({ ...s, [q.id]: next }));
    await persist(q.id, next);
    setIdx(Math.max(0, Math.min(questions.length - 1, i)));
  };

  const status = (id: string) => {
    const s = st[id]; const a = isAnswered(s.response);
    return s.marked && a ? 'answered-marked' : s.marked ? 'marked' : a ? 'answered' : s.visited ? 'not-answered' : 'not-visited';
  };
  const counts = questions.reduce((acc, x) => { const k = status(x.id); acc[k] = (acc[k] ?? 0) + 1; return acc; }, {} as Record<string, number>);
  const sections = [...new Set(questions.map((x) => x.section))];
  const low = left < 300;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background">
      <header className="flex items-center gap-3 border-b bg-card px-4 py-2.5">
        <h1 className="min-w-0 flex-1 truncate font-display font-semibold">{title}</h1>
        {saving && <span className="hidden items-center gap-1 text-xs text-muted-foreground sm:inline-flex"><Loader2 className="h-3 w-3 animate-spin" />Saving</span>}
        <div className={cn('rounded-md border px-3 py-1.5 font-mono text-lg font-semibold tabular-nums', low ? 'border-danger bg-danger/10 text-danger' : 'bg-muted')} role="timer" aria-live={low ? 'assertive' : 'off'}>{fmtSeconds(left)}</div>
        <Button variant="danger" size="sm" disabled={submitting} onClick={() => confirm(`Submit the test now?\n\nAnswered: ${(counts['answered'] ?? 0) + (counts['answered-marked'] ?? 0)} · Not answered: ${questions.length - (counts['answered'] ?? 0) - (counts['answered-marked'] ?? 0)}`) && doSubmit()}>
          {submitting ? <Loader2 className="animate-spin" /> : <Send />} Submit
        </Button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <main className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-3xl">
            <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
              <span className="font-display font-semibold">Question {idx + 1}</span>
              <Badge variant="outline">{q.section}</Badge><Badge variant="blue">{q.qtype}</Badge>
              <Badge variant="outline">+{q.marks}{q.negative_marks > 0 ? ` / −${Number(q.negative_marks).toFixed(2)}` : ''}</Badge>
            </div>
            <Markdown className="text-base">{q.statement_md}</Markdown>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {q.image_url && <img src={q.image_url} alt="Question diagram" className="mt-3 max-h-80 rounded-md border" />}
            <div className="mt-5">
              {q.qtype === 'NAT' ? (
                <div className="max-w-xs"><label htmlFor="nat" className="text-sm font-medium">Numerical answer</label>
                  <Input id="nat" inputMode="decimal" className="mt-1.5 font-mono" value={cur.response?.value ?? ''} onChange={(e) => update({ response: { value: e.target.value } })} /></div>
              ) : (
                <div className="grid gap-2">
                  {q.qtype === 'MSQ' && <p className="text-xs text-muted-foreground">Select all correct options.</p>}
                  {options.map((o) => {
                    const sel = cur.response?.selected?.includes(o.label);
                    return (
                      <button key={o.id} type="button" onClick={() => choose(o.label)} aria-pressed={!!sel}
                        className={cn('flex items-start gap-3 rounded-md border p-3 text-left', sel ? 'border-primary bg-accent' : 'hover:bg-muted')}>
                        <span className={cn('grid h-6 w-6 shrink-0 place-items-center border text-xs font-bold', q.qtype === 'MCQ' ? 'rounded-full' : 'rounded', sel && 'border-primary bg-primary text-primary-foreground')}>{o.label}</span>
                        <Markdown className="min-w-0 flex-1 [&_p]:my-0">{o.body_md}</Markdown>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </main>
        <aside className="max-h-[40vh] shrink-0 overflow-y-auto border-t bg-card p-4 lg:max-h-none lg:w-80 lg:border-l lg:border-t-0">
          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            {[['answered', 'Answered', 'bg-success text-white'], ['not-answered', 'Not answered', 'bg-danger text-white'], ['not-visited', 'Not visited', 'bg-muted'], ['marked', 'Marked', 'bg-primary text-primary-foreground'], ['answered-marked', 'Answered & marked', 'bg-primary text-primary-foreground ring-2 ring-success']].map(([k, l, c]) => (
              <span key={k} className="flex items-center gap-1.5"><span className={cn('grid h-5 w-5 place-items-center rounded text-[10px] font-bold', c)}>{counts[k] ?? 0}</span>{l}</span>
            ))}
          </div>
          {sections.map((sec) => (
            <div key={sec} className="mt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{sec}</p>
              <div className="grid grid-cols-6 gap-1.5">
                {questions.map((x, i) => x.section !== sec ? null : (
                  <button key={x.id} onClick={() => goto(i)} aria-label={`Question ${i + 1}, ${status(x.id).replace('-', ' ')}`} aria-current={i === idx}
                    className={cn('grid h-9 place-items-center rounded-md text-xs font-semibold',
                      { answered: 'bg-success text-white', 'not-answered': 'bg-danger text-white', 'not-visited': 'border bg-muted', marked: 'bg-primary text-primary-foreground', 'answered-marked': 'bg-primary text-primary-foreground ring-2 ring-success' }[status(x.id)],
                      i === idx && 'outline outline-2 outline-offset-2 outline-foreground')}>{i + 1}</button>
                ))}
              </div>
            </div>
          ))}
          {left < 60 && <p className="mt-4 flex items-center gap-1.5 text-xs text-danger"><AlertTriangle className="h-3.5 w-3.5" />Less than a minute left</p>}
        </aside>
      </div>
      <footer className="flex flex-wrap items-center gap-2 border-t bg-card px-4 py-3">
        <Button variant="outline" size="sm" onClick={() => goto(idx + 1, { marked: true })}><Flag /> Mark for review &amp; next</Button>
        <Button variant="ghost" size="sm" onClick={() => update({ response: null })}><Eraser /> Clear response</Button>
        <div className="flex-1" />
        <Button variant="outline" size="sm" onClick={() => goto(idx - 1)} disabled={idx === 0}><ChevronLeft /> Back</Button>
        <Button size="sm" onClick={() => idx === questions.length - 1 ? goto(idx, { marked: false }) : goto(idx + 1, { marked: false })}>Save &amp; next <ChevronRight /></Button>
      </footer>
    </div>
  );
}
