'use client';
import { useState, useTransition } from 'react';
import { ChevronLeft, ChevronRight, RotateCw, ThumbsDown, ThumbsUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Markdown } from '@/components/markdown';
import { cn } from '@/lib/utils';
import { reviewFlashcard } from '@/app/(app)/activities/actions';
import { useToast } from '@/components/ui/toast';

export interface Card { id: string; front: string; back: string; status?: 'known' | 'difficult' | null; topic?: string | null }

export function FlashcardDeck({ cards, onDone }: { cards: Card[]; onDone?: (stats: { known: number; difficult: number }) => void }) {
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [marks, setMarks] = useState<Record<string, 'known' | 'difficult'>>(() => Object.fromEntries(cards.filter((c) => c.status).map((c) => [c.id, c.status!])));
  const [pending, start] = useTransition();
  const toast = useToast();
  if (!cards.length) return <p className="text-sm text-muted-foreground">No flashcards here yet.</p>;
  const c = cards[i];
  const mark = (s: 'known' | 'difficult') => start(async () => {
    const r = await reviewFlashcard(c.id, s);
    if (!r.ok) { toast({ title: r.error, tone: 'error' }); return; }
    const next = { ...marks, [c.id]: s };
    setMarks(next);
    if (i < cards.length - 1) { setI(i + 1); setFlipped(false); }
    else onDone?.({ known: Object.values(next).filter((v) => v === 'known').length, difficult: Object.values(next).filter((v) => v === 'difficult').length });
  });
  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-2 flex justify-between text-xs text-muted-foreground"><span>Card {i + 1} of {cards.length}{c.topic ? ` · ${c.topic}` : ''}</span><span>{Object.values(marks).filter((v) => v === 'known').length} known · {Object.values(marks).filter((v) => v === 'difficult').length} difficult</span></div>
      <button onClick={() => setFlipped(!flipped)} className="group block w-full [perspective:1200px]" aria-label={flipped ? 'Show question' : 'Show answer'}>
        <div className={cn('relative min-h-[220px] w-full transition-transform duration-500 [transform-style:preserve-3d]', flipped && '[transform:rotateY(180deg)]')}>
          <div className="absolute inset-0 flex flex-col items-center justify-center rounded-lg border bg-card p-6 shadow-soft [backface-visibility:hidden]">
            <span className="mb-3 text-[10px] font-bold uppercase tracking-widest text-primary">Question</span><Markdown className="text-center text-lg">{c.front}</Markdown>
            <span className="mt-4 inline-flex items-center gap-1 text-xs text-muted-foreground"><RotateCw className="h-3 w-3" /> tap to flip</span>
          </div>
          <div className="absolute inset-0 flex flex-col items-center justify-center rounded-lg border border-primary/40 bg-accent/40 p-6 shadow-soft [backface-visibility:hidden] [transform:rotateY(180deg)]">
            <span className="mb-3 text-[10px] font-bold uppercase tracking-widest text-success">Answer</span><Markdown className="text-center">{c.back}</Markdown>
          </div>
        </div>
      </button>
      <div className="mt-4 flex items-center justify-between gap-2">
        <Button variant="ghost" size="icon" onClick={() => { setI(Math.max(0, i - 1)); setFlipped(false); }} disabled={i === 0} aria-label="Previous card"><ChevronLeft /></Button>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => mark('difficult')} disabled={pending} className={cn(marks[c.id] === 'difficult' && 'border-warning text-warning')}><ThumbsDown /> Difficult</Button>
          <Button variant="outline" onClick={() => mark('known')} disabled={pending} className={cn(marks[c.id] === 'known' && 'border-success text-success')}><ThumbsUp /> Known</Button>
        </div>
        <Button variant="ghost" size="icon" onClick={() => { setI(Math.min(cards.length - 1, i + 1)); setFlipped(false); }} disabled={i === cards.length - 1} aria-label="Next card"><ChevronRight /></Button>
      </div>
    </div>
  );
}
