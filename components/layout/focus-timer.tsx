'use client';
import { useEffect, useState, useTransition } from 'react';
import { Play, Square, Timer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { logStudySession } from '@/app/actions/session';
import { fmtSeconds } from '@/lib/utils';

const KEY = 'gw-focus-start';
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const write = (v: string | null) => { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch { /* storage unavailable */ } };

/** Focus timer: logs real study minutes to study_sessions when stopped. */
export function FocusTimer() {
  const [start, setStart] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [pending, startT] = useTransition();
  const toast = useToast();

  useEffect(() => { const s = read(); if (s) setStart(Number(s)); }, []);
  useEffect(() => {
    if (!start) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [start]);

  const stop = () => {
    if (!start) return;
    const minutes = Math.min(600, Math.floor((Date.now() - start) / 60000));
    const startedAt = new Date(start).toISOString();
    setStart(null); write(null);
    if (minutes < 1) { toast({ title: 'Session under a minute — not logged', tone: 'info' }); return; }
    startT(async () => {
      const r = await logStudySession({ minutes, startedAt });
      toast(r.ok ? { title: r.message ?? 'Logged', tone: 'success' } : { title: r.error, tone: 'error' });
    });
  };

  return start ? (
    <Button size="sm" variant="secondary" onClick={stop} disabled={pending} className="font-mono tabular-nums" aria-label="Stop focus timer and log study time">
      <Square className="text-danger" /> {fmtSeconds((now - start) / 1000)}
    </Button>
  ) : (
    <Button size="sm" variant="ghost" onClick={() => { const s = Date.now(); setStart(s); write(String(s)); }} aria-label="Start focus timer">
      <Timer /> <span className="hidden sm:inline">Focus</span> <Play className="h-3 w-3 sm:hidden" />
    </Button>
  );
}
