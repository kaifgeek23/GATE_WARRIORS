'use client';
import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { Bookmark, BookmarkCheck, CheckCircle2, ChevronLeft, ChevronRight, Eye, EyeOff, Flag, Loader2, RotateCcw, Send, XCircle, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Markdown } from '@/components/markdown';
import { useToast } from '@/components/ui/toast';
import { cn, fmtSeconds } from '@/lib/utils';
import type { Question, SolutionPayload } from '@/lib/types';
import { fetchSolution, finishPracticeSession, reportQuestion, submitAnswer, toggleBookmark } from '@/app/(app)/practice/actions';
import { SourceBadge } from './source-badge';
import { SolutionPanel } from './solution-panel';

type Result = { is_correct: boolean; marks_awarded: number; counted?: boolean; response: any };

export function QuestionPlayer({ questions, initialResults = {}, bookmarks = [], sessionId, mode = 'single', finishable = false }: {
  questions: Question[]; initialResults?: Record<string, Result>; bookmarks?: string[]; sessionId?: string; mode?: string; finishable?: boolean;
}) {
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, { selected?: string[]; value?: string }>>(() =>
    Object.fromEntries(Object.entries(initialResults).map(([k, r]) => [k, r.response ?? {}])));
  const [results, setResults] = useState<Record<string, Result>>(initialResults);
  const [review, setReview] = useState<Set<string>>(new Set());
  const [visited, setVisited] = useState<Set<string>>(new Set([questions[0]?.id]));
  const [solutions, setSolutions] = useState<Record<string, SolutionPayload>>({});
  const [shown, setShown] = useState<Set<string>>(new Set());
  const [saved, setSaved] = useState<Set<string>>(new Set(bookmarks));
  const [elapsed, setElapsed] = useState(0);
  const [pending, start] = useTransition();
  const [solLoading, setSolLoading] = useState(false);
  const shownAt = useRef(Date.now());
  const toast = useToast();

  const q = questions[idx];
  const res = results[q.id];
  const ans = answers[q.id] ?? {};
  const options = useMemo(() => [...(q.question_options ?? [])].sort((a, b) => a.sort_order - b.sort_order), [q]);

  useEffect(() => { shownAt.current = Date.now(); setElapsed(0); setVisited((v) => new Set(v).add(q.id)); }, [q.id]);
  useEffect(() => { const t = setInterval(() => setElapsed((Date.now() - shownAt.current) / 1000), 1000); return () => clearInterval(t); }, []);

  const go = (i: number) => setIdx(Math.max(0, Math.min(questions.length - 1, i)));
  const choose = (label: string) => {
    if (res) return;
    setAnswers((a) => {
      const cur = a[q.id]?.selected ?? [];
      const next = q.qtype === 'MCQ' ? [label] : cur.includes(label) ? cur.filter((x) => x !== label) : [...cur, label].sort();
      return { ...a, [q.id]: { selected: next } };
    });
  };
  const canSubmit = q.qtype === 'NAT' ? /^-?\d+(\.\d+)?$/.test((ans.value ?? '').trim()) : (ans.selected?.length ?? 0) > 0;

  const submit = () => start(async () => {
    const response = q.qtype === 'NAT' ? { value: (ans.value ?? '').trim() } : { selected: ans.selected };
    const r = await submitAnswer({ questionId: q.id, response, timeSpent: (Date.now() - shownAt.current) / 1000, sessionId, mode });
    if (!r.ok) { toast({ title: r.error, tone: 'error' }); return; }
    setResults((x) => ({ ...x, [q.id]: { is_correct: r.data!.is_correct, marks_awarded: Number(r.data!.marks_awarded), counted: r.data!.counted_for_accuracy, response } }));
    setReview((s) => { const n = new Set(s); n.delete(q.id); return n; });
    r.data!.new_achievements?.forEach((a) => toast({ title: `Achievement unlocked: ${a.replace(/_/g, ' ')}`, tone: 'success' }));
  });

  const toggleSolution = async () => {
    if (shown.has(q.id)) { setShown((s) => { const n = new Set(s); n.delete(q.id); return n; }); return; }
    if (!res && !confirm('View the solution before answering? Your next answer to this question will not count towards accuracy or leaderboards.')) return;
    if (!solutions[q.id]) {
      setSolLoading(true);
      const r = await fetchSolution(q.id);
      setSolLoading(false);
      if (!r.ok) { toast({ title: r.error, tone: 'error' }); return; }
      setSolutions((s) => ({ ...s, [q.id]: r.data! }));
    }
    setShown((s) => new Set(s).add(q.id));
  };

  const bookmark = () => start(async () => {
    const on = !saved.has(q.id);
    const r = await toggleBookmark(q.id, on);
    if (r.ok) setSaved((s) => { const n = new Set(s); if (on) n.add(q.id); else n.delete(q.id); return n; });
    toast(r.ok ? { title: r.message!, tone: 'success' } : { title: r.error, tone: 'error' });
  });

  const report = () => {
    const reason = prompt('What is wrong with this question? (wrong answer, typo, unclear wording…)');
    if (!reason) return;
    start(async () => { const r = await reportQuestion(q.id, reason); toast(r.ok ? { title: r.message!, tone: 'success' } : { title: r.error, tone: 'error' }); });
  };

  const retry = () => {
    setResults((x) => { const n = { ...x }; delete n[q.id]; return n; });
    setAnswers((a) => ({ ...a, [q.id]: {} }));
    shownAt.current = Date.now();
  };

  const status = (id: string) => results[id] ? (results[id].is_correct ? 'correct' : 'wrong') : review.has(id) ? 'review' : answers[id]?.selected?.length || answers[id]?.value ? 'answered' : visited.has(id) ? 'visited' : 'new';
  const answeredCount = Object.keys(results).length;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
      <div className="min-w-0 space-y-4">
        <div className="rounded-lg border bg-card p-5 shadow-soft sm:p-6">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="font-display text-sm font-semibold">Question {idx + 1}<span className="text-muted-foreground"> / {questions.length}</span></span>
            <Badge variant="blue">{q.qtype}</Badge>
            <Badge variant="outline">{q.marks} mark{q.marks > 1 ? 's' : ''}{q.negative_marks > 0 ? ` · −${Number(q.negative_marks).toFixed(2)}` : ' · no negative'}</Badge>
            <Badge variant={q.difficulty === 'hard' ? 'danger' : q.difficulty === 'medium' ? 'warning' : 'success'}>{q.difficulty}</Badge>
            <SourceBadge source={q.question_sources} />
            <span className="ml-auto inline-flex items-center gap-1 font-mono text-xs text-muted-foreground"><Clock className="h-3 w-3" />{fmtSeconds(elapsed)}</span>
          </div>
          {(q.subjects || q.topics) && <p className="mb-3 text-xs text-muted-foreground">{q.subjects?.name}{q.topics ? ` › ${q.topics.name}` : ''}{q.code ? ` · ${q.code}` : ''}</p>}
          <Markdown className="text-base">{q.statement_md}</Markdown>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {q.image_url && <img src={q.image_url} alt="Question diagram" className="mt-3 max-h-80 rounded-md border" />}

          <div className="mt-5">
            {q.qtype === 'NAT' ? (
              <div className="max-w-xs">
                <label htmlFor={`nat-${q.id}`} className="text-sm font-medium">Your answer (numerical)</label>
                <Input id={`nat-${q.id}`} inputMode="decimal" value={ans.value ?? ''} disabled={!!res} placeholder="e.g. 12.5" className="mt-1.5 font-mono"
                  onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: { value: e.target.value } }))} onKeyDown={(e) => e.key === 'Enter' && canSubmit && !res && submit()} />
              </div>
            ) : (
              <div className="grid gap-2" role={q.qtype === 'MCQ' ? 'radiogroup' : 'group'} aria-label="Options">
                {q.qtype === 'MSQ' && <p className="text-xs text-muted-foreground">One or more options may be correct.</p>}
                {options.map((o) => {
                  const sel = ans.selected?.includes(o.label);
                  return (
                    <button key={o.id} type="button" onClick={() => choose(o.label)} disabled={!!res} role={q.qtype === 'MCQ' ? 'radio' : 'checkbox'} aria-checked={!!sel}
                      className={cn('flex items-start gap-3 rounded-md border p-3 text-left transition-colors', sel ? 'border-primary bg-accent' : 'hover:bg-muted', res && 'cursor-default')}>
                      <span className={cn('grid h-6 w-6 shrink-0 place-items-center border text-xs font-bold', q.qtype === 'MCQ' ? 'rounded-full' : 'rounded', sel && 'border-primary bg-primary text-primary-foreground')}>{o.label}</span>
                      <Markdown className="min-w-0 flex-1 [&_p]:my-0">{o.body_md}</Markdown>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {res && (
            <div className={cn('mt-4 flex flex-wrap items-center gap-3 rounded-md border p-3 text-sm', res.is_correct ? 'border-success/40 bg-success/10' : 'border-danger/40 bg-danger/10')} role="status">
              {res.is_correct ? <CheckCircle2 className="h-5 w-5 text-success" /> : <XCircle className="h-5 w-5 text-danger" />}
              <span className="font-semibold">{res.is_correct ? 'Correct' : 'Incorrect'}</span>
              <span className="text-muted-foreground">Marks: {res.marks_awarded > 0 ? '+' : ''}{res.marks_awarded}</span>
              {res.counted === false && <span className="text-xs text-muted-foreground">(practice re-attempt — not counted for accuracy)</span>}
              <Button variant="ghost" size="sm" className="ml-auto" onClick={retry}><RotateCcw /> Try again</Button>
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-2 border-t pt-4">
            {!res && <Button onClick={submit} disabled={!canSubmit || pending}>{pending ? <Loader2 className="animate-spin" /> : <Send />} Submit answer</Button>}
            <Button variant={shown.has(q.id) ? 'secondary' : 'outline'} onClick={toggleSolution} disabled={solLoading}>
              {solLoading ? <Loader2 className="animate-spin" /> : shown.has(q.id) ? <EyeOff /> : <Eye />}{shown.has(q.id) ? 'HIDE SOLUTION' : 'VIEW DETAILED SOLUTION'}
            </Button>
            <Button variant="ghost" onClick={() => setReview((s) => { const n = new Set(s); if (n.has(q.id)) n.delete(q.id); else n.add(q.id); return n; })} aria-pressed={review.has(q.id)}>
              <Flag className={cn(review.has(q.id) && 'fill-warning text-warning')} /> {review.has(q.id) ? 'Marked' : 'Mark for review'}
            </Button>
            <Button variant="ghost" onClick={bookmark} disabled={pending} aria-pressed={saved.has(q.id)}>{saved.has(q.id) ? <BookmarkCheck className="text-primary" /> : <Bookmark />} {saved.has(q.id) ? 'Saved' : 'Save'}</Button>
            <Button variant="ghost" size="sm" className="ml-auto text-muted-foreground" onClick={report}>Report issue</Button>
          </div>
        </div>

        {shown.has(q.id) && solutions[q.id] && <SolutionPanel s={solutions[q.id]} />}

        <div className="flex justify-between">
          <Button variant="outline" onClick={() => go(idx - 1)} disabled={idx === 0}><ChevronLeft /> Previous</Button>
          <Button variant="outline" onClick={() => go(idx + 1)} disabled={idx === questions.length - 1}>Next question <ChevronRight /></Button>
        </div>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        <div className="rounded-lg border bg-card p-4 shadow-soft">
          <div className="mb-3 flex items-center justify-between text-sm"><span className="font-semibold">Question navigation</span><span className="text-xs text-muted-foreground">{answeredCount}/{questions.length} submitted</span></div>
          <div className="grid grid-cols-6 gap-1.5">
            {questions.map((x, i) => {
              const st = status(x.id);
              return (
                <button key={x.id} onClick={() => go(i)} aria-label={`Question ${i + 1}: ${st}`} aria-current={i === idx}
                  className={cn('grid h-9 place-items-center rounded-md border text-xs font-semibold transition-colors',
                    st === 'correct' && 'border-success bg-success/15 text-success', st === 'wrong' && 'border-danger bg-danger/15 text-danger',
                    st === 'review' && 'border-warning bg-warning/15 text-warning', st === 'answered' && 'border-primary/60 bg-accent',
                    st === 'visited' && 'bg-muted', i === idx && 'ring-2 ring-primary ring-offset-1 ring-offset-card')}>{i + 1}</button>
              );
            })}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-1 text-[11px] text-muted-foreground">
            <span><span className="mr-1 inline-block h-2 w-2 rounded-sm bg-success" />Correct</span><span><span className="mr-1 inline-block h-2 w-2 rounded-sm bg-danger" />Incorrect</span>
            <span><span className="mr-1 inline-block h-2 w-2 rounded-sm bg-warning" />Review</span><span><span className="mr-1 inline-block h-2 w-2 rounded-sm bg-muted-foreground/40" />Visited</span>
          </div>
        </div>
        {finishable && sessionId && (
          <form action={finishPracticeSession.bind(null, sessionId)}>
            <Button className="w-full" variant={answeredCount === questions.length ? 'default' : 'secondary'}>Finish &amp; see results</Button>
            {answeredCount < questions.length && <p className="mt-1.5 text-center text-xs text-muted-foreground">{questions.length - answeredCount} unanswered will count as unattempted</p>}
          </form>
        )}
        {!finishable && <Button asChild variant="outline" className="w-full"><Link href="/practice">Back to question bank</Link></Button>}
      </aside>
    </div>
  );
}
