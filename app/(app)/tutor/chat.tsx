'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Bot, ImagePlus, Loader2, Send, User, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, Textarea } from '@/components/ui/input';
import { Markdown } from '@/components/markdown';
import { cn } from '@/lib/utils';

type Msg = { id?: string; role: 'user' | 'assistant'; content: string; sources?: { label: string; title: string; href: string; kind: string }[]; hadImage?: boolean };

const SUGGESTIONS = [
  'Explain deadlock in simple language.',
  'Help me solve this GATE question step by step: ',
  'Give me 10 questions on DBMS normalization.',
  'Make a quick revision summary and 5 flashcards on TCP congestion control.',
  'Why is my accuracy low in my weak topics? What should I revise first?',
];

export function TutorChat({ conversationId, initial, initialLevel, configured }: { conversationId: string | null; initial: Msg[]; initialLevel: string; configured: boolean }) {
  const [messages, setMessages] = useState<Msg[]>(initial);
  const [text, setText] = useState('');
  const [level, setLevel] = useState(initialLevel);
  const [image, setImage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const convId = useRef(conversationId);
  const endRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, busy]);

  const pickImage = (f: File | undefined) => {
    setError(null);
    if (!f) return;
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(f.type)) { setError('Use a PNG, JPEG, WebP or GIF image'); return; }
    if (f.size > 4 * 1024 * 1024) { setError('Image must be under 4 MB'); return; }
    const r = new FileReader(); r.onload = () => setImage(String(r.result)); r.readAsDataURL(f);
  };

  const send = async () => {
    const msg = text.trim();
    if (!msg || busy) return;
    setBusy(true); setError(null);
    setMessages((m) => [...m, { role: 'user', content: msg, hadImage: !!image }]);
    setText('');
    const img = image; setImage(null);
    try {
      const res = await fetch('/api/tutor', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ conversationId: convId.current, message: msg, level, image: img }) });
      const json = await res.json();
      if (json.conversationId && !convId.current) { convId.current = json.conversationId; router.replace(`/tutor?c=${json.conversationId}`, { scroll: false }); }
      if (!res.ok) throw new Error(json.error ?? 'Request failed');
      setMessages((m) => [...m, json.message]);
      router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong'); }
    finally { setBusy(false); }
  };

  return (
    <div className="flex h-[calc(100vh-13rem)] min-h-[480px] flex-col rounded-lg border bg-card shadow-soft lg:h-[calc(100vh-10rem)]">
      <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
        {messages.length === 0 && (
          <div className="mx-auto max-w-lg py-8 text-center">
            <Bot className="mx-auto h-10 w-10 text-primary" />
            <h2 className="mt-3 font-display text-lg font-semibold">Ask anything about GATE CS</h2>
            <p className="mt-1 text-sm text-muted-foreground">Answers are grounded in this platform&apos;s notes and questions where possible, with source links. AI-generated questions are always labelled as such.</p>
            <div className="mt-5 grid gap-2">{SUGGESTIONS.map((s) => <button key={s} onClick={() => setText(s)} disabled={!configured} className="rounded-md border px-3 py-2 text-left text-sm hover:border-primary disabled:opacity-50">{s}</button>)}</div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={m.id ?? i} className={cn('flex gap-3', m.role === 'user' && 'flex-row-reverse')}>
            <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full', m.role === 'user' ? 'bg-secondary' : 'bg-primary text-primary-foreground')}>{m.role === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}</span>
            <div className={cn('max-w-[85%] rounded-lg px-4 py-3', m.role === 'user' ? 'bg-accent' : 'border bg-background')}>
              {m.role === 'user' ? <p className="whitespace-pre-wrap text-sm">{m.content}{m.hadImage && <span className="ml-2 text-xs text-muted-foreground">[image attached]</span>}</p> : <Markdown className="text-sm">{m.content}</Markdown>}
              {!!m.sources?.length && <div className="mt-3 border-t pt-2"><p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Sources</p>
                <ul className="mt-1 space-y-0.5">{m.sources.map((s) => <li key={s.label} className="text-xs"><span className="font-mono">[{s.label}]</span> <Link href={s.href} className="text-primary hover:underline">{s.title}</Link></li>)}</ul></div>}
            </div>
          </div>
        ))}
        {busy && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Thinking…</div>}
        <div ref={endRef} />
      </div>
      {error && <p className="mx-4 mb-2 rounded-md border border-danger/40 bg-danger/10 p-2 text-sm text-danger" role="alert">{error}</p>}
      <div className="border-t p-3">
        {image && <div className="mb-2 inline-flex items-center gap-2 rounded-md border p-1 pr-2 text-xs">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={image} alt="Attachment preview" className="h-10 w-10 rounded object-cover" />Image attached<button onClick={() => setImage(null)} aria-label="Remove image"><X className="h-3.5 w-3.5" /></button></div>}
        <div className="flex items-end gap-2">
          <Textarea value={text} onChange={(e) => setText(e.target.value)} disabled={!configured} placeholder={configured ? 'Ask a doubt, paste a question, or request practice…' : 'AI tutor is not configured'} className="max-h-40 min-h-[44px] flex-1 resize-none" rows={1} maxLength={6000}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} aria-label="Message" />
          <label className={cn('grid h-10 w-10 cursor-pointer place-items-center rounded-md border hover:bg-muted', !configured && 'pointer-events-none opacity-50')} aria-label="Attach image">
            <ImagePlus className="h-4 w-4" /><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" onChange={(e) => { pickImage(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
          <Button onClick={send} disabled={!configured || busy || !text.trim()} size="icon" className="h-10 w-10" aria-label="Send"><Send /></Button>
        </div>
        <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
          <span>Level</span>
          <Select value={level} onChange={(e) => setLevel(e.target.value)} className="h-7 w-auto py-0 text-xs" aria-label="Explanation level">
            <option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option><option value="gate">GATE exam level</option>
          </Select>
          <span className="ml-auto hidden sm:inline">AI can make mistakes — verify important results.</span>
        </div>
      </div>
    </div>
  );
}
