'use client';
import { useState, useTransition } from 'react';
import { Bookmark, BookmarkCheck, CheckCircle2, Circle, Loader2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { addFlashcard, bookmarkItem, setTopicComplete } from '@/app/(app)/subjects/actions';

export function CompleteTopicButton({ topicId, done }: { topicId: string; done: boolean }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <Button variant={done ? 'success' : 'default'} disabled={pending} onClick={() => start(async () => {
      const r = await setTopicComplete(topicId, !done); toast(r.ok ? { title: r.message!, tone: 'success' } : { title: r.error, tone: 'error' });
    })}>{pending ? <Loader2 className="animate-spin" /> : done ? <CheckCircle2 /> : <Circle />}{done ? 'Concepts completed' : 'Mark concepts complete'}</Button>
  );
}

export function BookmarkButton({ kind, id, on: initial, size = 'sm' }: { kind: 'topic' | 'concept'; id: string; on: boolean; size?: 'sm' | 'icon' }) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <Button variant="ghost" size={size} disabled={pending} aria-pressed={on} aria-label={on ? 'Remove bookmark' : 'Bookmark'}
      onClick={() => start(async () => { const r = await bookmarkItem(kind, id, !on); if (r.ok) setOn(!on); toast(r.ok ? { title: r.message!, tone: 'success' } : { title: r.error, tone: 'error' }); })}>
      {on ? <BookmarkCheck className="text-primary" /> : <Bookmark />}{size === 'sm' && (on ? 'Bookmarked' : 'Bookmark')}
    </Button>
  );
}

export function AddFlashcard({ topicId }: { topicId: string }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const toast = useToast();
  if (!open) return <Button variant="outline" size="sm" onClick={() => setOpen(true)}><Plus /> My flashcard</Button>;
  return (
    <form className="w-full space-y-2 rounded-md border p-3" onSubmit={(e) => {
      e.preventDefault(); const fd = new FormData(e.currentTarget);
      start(async () => { const r = await addFlashcard(topicId, String(fd.get('front')), String(fd.get('back'))); toast(r.ok ? { title: r.message!, tone: 'success' } : { title: r.error, tone: 'error' }); if (r.ok) setOpen(false); });
    }}>
      <Input name="front" placeholder="Question / prompt" required maxLength={1000} aria-label="Front" />
      <Textarea name="back" placeholder="Answer" required maxLength={3000} aria-label="Back" />
      <div className="flex gap-2"><Button size="sm" disabled={pending}>Save card</Button><Button size="sm" type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button></div>
    </form>
  );
}
