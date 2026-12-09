import Link from 'next/link';
import { ArrowRight, BarChart3, Bot, CalendarCheck, FileQuestion, Timer, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/layout/logo';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { createClient } from '@/lib/supabase/server';

const FEATURES = [
  { icon: CalendarCheck, title: '60-day personalised plan', body: 'Built from your hours, level, weak subjects and holidays. Missed a day? Reschedule in one click.' },
  { icon: FileQuestion, title: 'Questions with provenance', body: 'Every question shows where it came from. Official PYQs carry year and paper; sample questions are labelled as such.' },
  { icon: Timer, title: 'GATE-style mock engine', body: 'Palette, mark-for-review, countdown, auto-submit and negative marking — graded on the server.' },
  { icon: BarChart3, title: 'Weakness detection', body: 'Topic-level accuracy against your own average, with concrete next steps.' },
  { icon: Trophy, title: 'Fair leaderboards', body: 'First ranked attempt only. Peeking at a solution first never counts towards accuracy.' },
  { icon: Bot, title: 'AI tutor', body: 'Grounded in the platform syllabus and questions, with sources — and it says when it is unsure.' },
];

export default async function Landing() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return (
    <div className="min-h-screen">
      <header className="container flex h-16 items-center justify-between">
        <Logo />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {user ? <Button asChild><Link href="/dashboard">Open dashboard</Link></Button> : <>
            <Button asChild variant="ghost"><Link href="/login">Log in</Link></Button>
            <Button asChild><Link href="/signup">Get started</Link></Button>
          </>}
        </div>
      </header>
      <section className="relative overflow-hidden">
        <div className="grid-bg absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
        <div className="container relative max-w-4xl py-20 text-center sm:py-28">
          <p className="mb-4 inline-flex rounded-full border bg-card px-3 py-1 text-xs font-semibold text-muted-foreground">GATE Computer Science &amp; IT</p>
          <h1 className="font-display text-4xl font-bold tracking-tight sm:text-6xl">Know exactly what to study <span className="bg-gradient-to-r from-primary via-blue to-cyan bg-clip-text text-transparent">today</span>.</h1>
          <p className="mx-auto mt-5 max-w-2xl text-base text-muted-foreground sm:text-lg">A daily plan that adapts to you, practice with solutions you reveal on your terms, weekly mocks, and analytics that point at your weak spots.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg"><Link href={user ? '/dashboard' : '/signup'}>Start preparing <ArrowRight /></Link></Button>
            {!user && <Button asChild size="lg" variant="outline"><Link href="/login">I have an account</Link></Button>}
          </div>
        </div>
      </section>
      <section className="container grid max-w-6xl gap-4 pb-24 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f) => (
          <div key={f.title} className="rounded-lg border bg-card p-6 shadow-soft">
            <f.icon className="h-5 w-5 text-primary" />
            <h3 className="mt-4 font-display font-semibold">{f.title}</h3>
            <p className="mt-1.5 text-sm text-muted-foreground">{f.body}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
