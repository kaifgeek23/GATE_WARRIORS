'use client';
import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { CheckCircle2, Flame, Play, RotateCcw, Timer, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Markdown } from '@/components/markdown';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/utils';
import { recordActivity } from '@/app/(app)/activities/actions';
import { FlashcardDeck, type Card } from '@/components/flashcard-deck';

const shuffle = <T,>(a: T[]) => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };

function useRecorder() {
  const toast = useToast();
  const [, start] = useTransition();
  return (input: Parameters<typeof recordActivity>[0]) => start(async () => {
    const r = await recordActivity(input);
    toast(r.ok ? { title: `Result saved — ${input.score}/${input.maxScore}`, tone: 'success' } : { title: r.error, tone: 'error' });
  });
}

function ResultBox({ score, max, streak, onAgain, children }: { score: number; max: number; streak?: number; onAgain: () => void; children?: React.ReactNode }) {
  return (
    <div className="rounded-lg border bg-card p-8 text-center animate-fade-up">
      <p className="text-sm text-muted-foreground">Your score</p>
      <p className="font-display text-5xl font-bold text-primary">{score}<span className="text-2xl text-muted-foreground">/{max}</span></p>
      {streak !== undefined && <p className="mt-2 inline-flex items-center gap-1 text-sm"><Flame className="h-4 w-4 text-warning" /> Best streak {streak}</p>}
      {children}
      <Button className="mt-6" onClick={onAgain}><RotateCcw /> Play again</Button>
    </div>
  );
}

export function RecordedDeck({ cards, kind }: { cards: Card[]; kind: 'flashcards' | 'memory' }) {
  const record = useRecorder();
  const [key, setKey] = useState(0);
  const [done, setDone] = useState<{ known: number; difficult: number } | null>(null);
  if (done) return <ResultBox score={done.known} max={cards.length} onAgain={() => { setDone(null); setKey(key + 1); }}><p className="mt-2 text-sm text-muted-foreground">{done.difficult} card(s) marked difficult will come back tomorrow.</p></ResultBox>;
  return <FlashcardDeck key={key} cards={cards} onDone={(s) => { setDone(s); record({ kind, score: s.known, maxScore: Math.max(1, cards.length), details: s }); }} />;
}

/** 60-second rapid fire: pick the right answer for each flashcard prompt. */
export function RapidFire({ cards, seconds = 60 }: { cards: Card[]; seconds?: number }) {
  const record = useRecorder();
  const [phase, setPhase] = useState<'ready' | 'play' | 'done'>('ready');
  const [deck, setDeck] = useState<Card[]>([]);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [left, setLeft] = useState(seconds);
  const [flash, setFlash] = useState<'ok' | 'bad' | null>(null);
  const answered = useRef(0);
  const options = useMemo(() => {
    const c = deck[i]; if (!c) return [];
    return shuffle([c.back, ...shuffle(cards.filter((x) => x.id !== c.id)).slice(0, 3).map((x) => x.back)]);
  }, [deck, i, cards]);

  useEffect(() => {
    if (phase !== 'play') return;
    const t = setInterval(() => setLeft((l) => { if (l <= 1) { clearInterval(t); setPhase('done'); return 0; } return l - 1; }), 1000);
    return () => clearInterval(t);
  }, [phase]);
  useEffect(() => { if (phase === 'done') record({ kind: 'rapid_fire', score, maxScore: Math.max(1, answered.current), bestStreak: best, details: { seconds } }); }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  if (cards.length < 4) return <p className="text-sm text-muted-foreground">Rapid fire needs at least 4 flashcards.</p>;
  if (phase === 'ready') return <div className="rounded-lg border bg-card p-8 text-center"><Timer className="mx-auto h-8 w-8 text-primary" /><p className="mt-3 text-sm text-muted-foreground">Answer as many as you can in {seconds} seconds. Streaks are tracked.</p>
    <Button className="mt-5" onClick={() => { setDeck(shuffle(cards)); setI(0); setScore(0); setStreak(0); setBest(0); setLeft(seconds); answered.current = 0; setPhase('play'); }}><Play /> Start</Button></div>;
  if (phase === 'done') return <ResultBox score={score} max={answered.current} streak={best} onAgain={() => setPhase('ready')} />;
  const pick = (o: string) => {
    const ok = o === deck[i].back;
    answered.current++;
    setFlash(ok ? 'ok' : 'bad'); setTimeout(() => setFlash(null), 250);
    if (ok) { setScore(score + 1); setStreak(streak + 1); setBest(Math.max(best, streak + 1)); } else setStreak(0);
    setI((i + 1) % deck.length);
  };
  return (
    <div className={cn('mx-auto max-w-2xl rounded-lg border bg-card p-6 transition-colors', flash === 'ok' && 'border-success', flash === 'bad' && 'border-danger')}>
      <div className="mb-4 flex items-center justify-between text-sm"><span className="font-mono text-lg font-semibold">{left}s</span><span>Score {score} · <Flame className="inline h-4 w-4 text-warning" />{streak}</span></div>
      <Markdown className="text-center text-lg font-medium">{deck[i].front}</Markdown>
      <div className="mt-5 grid gap-2 sm:grid-cols-2">{options.map((o, k) => <button key={k} onClick={() => pick(o)} className="rounded-md border p-3 text-left text-sm hover:border-primary hover:bg-accent"><Markdown className="[&_p]:my-0">{o}</Markdown></button>)}</div>
    </div>
  );
}

export function MatchGame({ id, pairs }: { id: string; pairs: [string, string][] }) {
  const record = useRecorder();
  const [round, setRound] = useState(0);
  const right = useMemo(() => shuffle(pairs.map((p, i) => ({ text: p[1], i }))), [pairs, round]); // eslint-disable-line react-hooks/exhaustive-deps
  const [sel, setSel] = useState<number | null>(null);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [mistakes, setMistakes] = useState(0);
  const [wrong, setWrong] = useState<number | null>(null);
  const finished = matched.size === pairs.length;
  useEffect(() => { if (finished) record({ kind: 'match', activityId: id, score: Math.max(0, pairs.length - mistakes), maxScore: pairs.length, details: { mistakes } }); }, [finished]); // eslint-disable-line react-hooks/exhaustive-deps
  if (finished) return <ResultBox score={Math.max(0, pairs.length - mistakes)} max={pairs.length} onAgain={() => { setMatched(new Set()); setMistakes(0); setSel(null); setRound(round + 1); }}><p className="mt-2 text-sm text-muted-foreground">{mistakes} mistake(s)</p></ResultBox>;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2"><p className="text-xs font-semibold uppercase text-muted-foreground">Terms</p>
        {pairs.map((p, i) => <button key={i} disabled={matched.has(i)} onClick={() => setSel(i)} className={cn('w-full rounded-md border p-3 text-left text-sm', sel === i && 'border-primary bg-accent', matched.has(i) && 'border-success/50 bg-success/10 opacity-60')}><Markdown className="[&_p]:my-0">{p[0]}</Markdown></button>)}</div>
      <div className="space-y-2"><p className="text-xs font-semibold uppercase text-muted-foreground">Definitions</p>
        {right.map((r) => <button key={r.i} disabled={matched.has(r.i) || sel === null} onClick={() => {
          if (sel === null) return;
          if (r.i === sel) { setMatched(new Set(matched).add(sel)); setSel(null); } else { setMistakes(mistakes + 1); setWrong(r.i); setTimeout(() => setWrong(null), 400); }
        }} className={cn('w-full rounded-md border p-3 text-left text-sm', matched.has(r.i) && 'border-success/50 bg-success/10 opacity-60', wrong === r.i && 'border-danger bg-danger/10')}><Markdown className="[&_p]:my-0">{r.text}</Markdown></button>)}</div>
      <p className="text-xs text-muted-foreground sm:col-span-2">Pick a term, then its definition. Mistakes: {mistakes}</p>
    </div>
  );
}

const norm = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9.]+/g, '');

export function FillBlanks({ id, items }: { id: string; items: { text: string; answer: string }[] }) {
  const record = useRecorder();
  const [vals, setVals] = useState<string[]>(items.map(() => ''));
  const [checked, setChecked] = useState(false);
  const score = items.filter((it, i) => norm(vals[i]) === norm(it.answer)).length;
  return (
    <div className="space-y-3">
      {items.map((it, i) => {
        const [a, b] = it.text.split('____');
        const ok = norm(vals[i]) === norm(it.answer);
        return (
          <div key={i} className="flex flex-wrap items-center gap-2 rounded-md border bg-card p-3 text-sm">
            <span>{a}</span>
            <Input value={vals[i]} disabled={checked} onChange={(e) => setVals(vals.map((v, k) => (k === i ? e.target.value : v)))} className={cn('h-8 w-40', checked && (ok ? 'border-success' : 'border-danger'))} aria-label={`Blank ${i + 1}`} />
            <span>{b}</span>
            {checked && (ok ? <CheckCircle2 className="h-4 w-4 text-success" /> : <span className="inline-flex items-center gap-1 text-danger"><XCircle className="h-4 w-4" />{it.answer}</span>)}
          </div>
        );
      })}
      {checked ? <ResultBox score={score} max={items.length} onAgain={() => { setVals(items.map(() => '')); setChecked(false); }} />
        : <Button onClick={() => { setChecked(true); record({ kind: 'fill_blank', activityId: id, score, maxScore: items.length }); }} disabled={vals.every((v) => !v.trim())}>Check answers</Button>}
    </div>
  );
}

export function FormulaChallenge({ id, items }: { id: string; items: { prompt: string; options: string[]; answer: number }[] }) {
  const record = useRecorder();
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  if (done) return <ResultBox score={score} max={items.length} onAgain={() => { setI(0); setScore(0); setPicked(null); setDone(false); }} />;
  const it = items[i];
  return (
    <div className="mx-auto max-w-2xl rounded-lg border bg-card p-6">
      <p className="text-xs text-muted-foreground">Formula {i + 1} of {items.length}</p>
      <Markdown className="mt-2 text-lg font-medium">{it.prompt}</Markdown>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">{it.options.map((o, k) => (
        <button key={k} disabled={picked !== null} onClick={() => { setPicked(k); if (k === it.answer) setScore(score + 1); }}
          className={cn('rounded-md border p-3 text-center', picked !== null && k === it.answer && 'border-success bg-success/10', picked === k && k !== it.answer && 'border-danger bg-danger/10')}><Markdown className="[&_p]:my-0">{o}</Markdown></button>))}</div>
      {picked !== null && <Button className="mt-4" onClick={() => {
        if (i === items.length - 1) { setDone(true); record({ kind: 'formula', activityId: id, score, maxScore: items.length }); } else { setI(i + 1); setPicked(null); }
      }}>{i === items.length - 1 ? 'Finish' : 'Next'}</Button>}
    </div>
  );
}
