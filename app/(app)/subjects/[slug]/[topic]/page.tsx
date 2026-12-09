import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AlertTriangle, BookOpen, ChevronLeft, Clock, FileQuestion, NotebookPen, Play, Target } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { cn, pct, sp } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { LinkTabs } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { EmptyState } from '@/components/ui/empty-state';
import { Markdown } from '@/components/markdown';
import { StatCard } from '@/components/stat-card';
import { SourceBadge } from '@/components/question/source-badge';
import { SubmitButton } from '@/components/ui/submit-button';
import { FlashcardDeck } from '@/components/flashcard-deck';
import { AddFlashcard, BookmarkButton, CompleteTopicButton } from '@/components/topic-buttons';
import { createPracticeSession } from '../../../practice/actions';

const KIND_LABEL: Record<string, string> = { explanation: 'Explanation', definition: 'Definition', property: 'Important properties', example: 'Example', formula: 'Formula sheet', observation: 'Important observations', summary: 'Quick summary' };

export default async function TopicPage({ params, searchParams }: { params: Promise<{ slug: string; topic: string }>; searchParams: Promise<Record<string, string>> }) {
  const [{ slug, topic: topicSlug }, q] = await Promise.all([params, searchParams]);
  const tab = ['learn', 'practice', 'pyq', 'revision', 'progress'].includes(sp(q.tab)) ? sp(q.tab) : 'learn';
  const { supabase, profile } = await requireUser();
  const { data: subject } = await supabase.from('subjects').select('id, name, slug').eq('slug', slug).maybeSingle();
  if (!subject) notFound();
  const { data: topic } = await supabase.from('topics').select('*, subtopics(id, name, sort_order)').eq('subject_id', subject.id).eq('slug', topicSlug).maybeSingle();
  if (!topic) notFound();

  const [{ data: concepts }, { data: questions }, { data: progress }, { data: attempts }, { data: bms }, { data: cards }, { data: notes }] = await Promise.all([
    supabase.from('concepts').select('*').eq('topic_id', topic.id).order('sort_order'),
    supabase.from('questions').select('id, code, qtype, marks, difficulty, statement_md, question_sources!inner(*)').eq('topic_id', topic.id).eq('status', 'published'),
    supabase.from('student_topic_progress').select('*').eq('user_id', profile.id).eq('topic_id', topic.id).maybeSingle(),
    supabase.from('question_attempts').select('question_id, is_correct, time_spent_sec, questions!inner(topic_id)').eq('user_id', profile.id).eq('questions.topic_id', topic.id),
    supabase.from('bookmarks').select('topic_id, concept_id').eq('user_id', profile.id),
    supabase.from('flashcards').select('id, front, back, flashcard_reviews(status)').eq('topic_id', topic.id),
    supabase.from('notes').select('id, title, updated_at').eq('user_id', profile.id).eq('topic_id', topic.id).order('updated_at', { ascending: false }),
  ]);

  const qs = questions ?? [];
  const official = qs.filter((x: any) => x.question_sources.kind === 'official_pyq');
  const att = attempts ?? [];
  const correct = att.filter((a) => a.is_correct).length;
  const acc = pct(correct, att.length);
  const solved = new Set(att.filter((a) => a.is_correct).map((a) => a.question_id));
  const bookmarkedTopic = (bms ?? []).some((b) => b.topic_id === topic.id);
  const bookmarkedConcepts = new Set((bms ?? []).map((b) => b.concept_id).filter(Boolean));
  const base = `/subjects/${slug}/${topicSlug}`;
  const byYear = new Map<number, any[]>();
  official.forEach((x: any) => byYear.set(x.question_sources.exam_year, [...(byYear.get(x.question_sources.exam_year) ?? []), x]));

  return (
    <div className="space-y-6">
      <Link href={`/subjects/${slug}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="h-4 w-4" /> {subject.name}</Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="page-title">{topic.name}</h1>
          <p className="page-sub">~{Number(topic.est_hours)} h · {(topic.subtopics ?? []).sort((a: any, b: any) => a.sort_order - b.sort_order).map((s: any) => s.name).join(' · ')}</p>
        </div>
        <div className="flex flex-wrap gap-2"><BookmarkButton kind="topic" id={topic.id} on={bookmarkedTopic} /><CompleteTopicButton topicId={topic.id} done={!!progress?.concepts_completed} /></div>
      </div>
      <LinkTabs active={tab} tabs={[
        { key: 'learn', label: 'Concept learning', href: `${base}?tab=learn` }, { key: 'practice', label: `Practice (${qs.length})`, href: `${base}?tab=practice` },
        { key: 'pyq', label: `PYQs (${official.length})`, href: `${base}?tab=pyq` }, { key: 'revision', label: 'Revision', href: `${base}?tab=revision` }, { key: 'progress', label: 'Progress', href: `${base}?tab=progress` },
      ]} />

      {tab === 'learn' && (
        (concepts ?? []).length === 0 ? (
          <EmptyState icon={BookOpen} title="Concept notes are being written">No notes have been published for this topic yet. Practise questions, ask the AI tutor, or keep your own notes meanwhile.
          </EmptyState>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[1fr_220px]">
            <div className="space-y-4">
              {(concepts ?? []).map((c) => (
                <Card key={c.id} id={`c-${c.id}`}>
                  <CardHeader className="flex-row items-start justify-between gap-2">
                    <div><Badge variant="outline">{KIND_LABEL[c.kind] ?? c.kind}</Badge><CardTitle className="mt-2 text-lg"><Markdown className="[&_p]:my-0">{c.title}</Markdown></CardTitle></div>
                    <BookmarkButton kind="concept" id={c.id} on={bookmarkedConcepts.has(c.id)} size="icon" />
                  </CardHeader>
                  <CardContent><Markdown>{c.body_md}</Markdown></CardContent>
                </Card>
              ))}
            </div>
            <aside className="space-y-2 lg:sticky lg:top-20 lg:self-start">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">On this page</p>
              {(concepts ?? []).map((c) => <a key={c.id} href={`#c-${c.id}`} className="block truncate text-sm text-muted-foreground hover:text-primary">{c.title.replace(/\$/g, '')}</a>)}
              <Button asChild className="mt-4 w-full" variant="secondary"><Link href={`${base}?tab=practice`}>Practise this topic</Link></Button>
            </aside>
          </div>
        )
      )}

      {tab === 'practice' && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Start topic practice</CardTitle><CardDescription>Mixed MCQ, MSQ and NAT questions on {topic.name}.</CardDescription></CardHeader>
            <CardContent>
              {qs.length === 0 ? <p className="text-sm text-muted-foreground">No questions for this topic yet.</p> : (
                <div className="space-y-3">
                  {(['MCQ', 'MSQ', 'NAT'] as const).map((t) => {
                    const n = qs.filter((x) => x.qtype === t).length;
                    return n ? (
                      <form key={t} action={createPracticeSession} className="flex items-center justify-between rounded-md border p-3">
                        <input type="hidden" name="mode" value="topic" /><input type="hidden" name="topics" value={topic.id} /><input type="hidden" name="types" value={t} /><input type="hidden" name="count" value={n} />
                        <span className="text-sm"><span className="font-semibold">{t}</span> · {n} question{n > 1 ? 's' : ''}</span><SubmitButton size="sm" variant="outline">Practise</SubmitButton>
                      </form>
                    ) : null;
                  })}
                  <form action={createPracticeSession}>
                    <input type="hidden" name="mode" value="topic" /><input type="hidden" name="topics" value={topic.id} /><input type="hidden" name="count" value={Math.min(20, qs.length)} />
                    <SubmitButton className="w-full"><Play /> All types ({Math.min(20, qs.length)} questions)</SubmitButton>
                  </form>
                  <Button asChild variant="ghost" className="w-full"><Link href={`/activities/daily-quiz?topic=${topic.id}`}>Conceptual quick quiz</Link></Button>
                </div>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>All questions</CardTitle><CardDescription>{solved.size} of {qs.length} solved correctly</CardDescription></CardHeader>
            <CardContent className="divide-y">
              {qs.map((x: any) => (
                <Link key={x.id} href={`/practice/q/${x.id}`} className="flex items-center gap-2 py-2 text-sm hover:text-primary">
                  <span className="font-mono text-xs text-muted-foreground">{x.code}</span><Badge variant="blue">{x.qtype}</Badge><Badge variant="outline">{x.marks}M</Badge>
                  <span className="flex-1" />{solved.has(x.id) && <Badge variant="success">Solved</Badge>}
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'pyq' && (
        official.length === 0 ? (
          <EmptyState icon={FileQuestion} title="No verified PYQs for this topic yet">Official previous-year questions appear here once an editor imports them with year and paper and verifies them. We never label generated or sample questions as PYQs.
            <div className="mt-3"><Button asChild variant="outline" size="sm"><Link href={`${base}?tab=practice`}>Practise sample questions instead</Link></Button></div></EmptyState>
        ) : (
          <div className="space-y-4">
            {[...byYear.entries()].sort((a, b) => b[0] - a[0]).map(([year, list]) => (
              <Card key={year}><CardHeader><CardTitle>GATE {year}</CardTitle></CardHeader>
                <CardContent className="divide-y">{list.map((x: any) => (
                  <Link key={x.id} href={`/practice/q/${x.id}`} className="flex flex-wrap items-center gap-2 py-2.5 text-sm hover:text-primary">
                    <SourceBadge source={x.question_sources} /><Badge variant="blue">{x.qtype}</Badge><Badge variant="outline">{x.marks}M</Badge>
                    <Badge variant={x.difficulty === 'hard' ? 'danger' : x.difficulty === 'medium' ? 'warning' : 'success'}>{x.difficulty}</Badge>
                    <span className="flex-1" />{solved.has(x.id) && <Badge variant="success">Solved</Badge>}
                  </Link>))}</CardContent></Card>
            ))}
          </div>
        )
      )}

      {tab === 'revision' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader className="flex-row items-center justify-between"><div><CardTitle>Flashcards</CardTitle><CardDescription>Mark each card known or difficult — difficult cards return tomorrow.</CardDescription></div><AddFlashcard topicId={topic.id} /></CardHeader>
            <CardContent><FlashcardDeck cards={(cards ?? []).map((c: any) => ({ id: c.id, front: c.front, back: c.back, status: c.flashcard_reviews?.[0]?.status ?? null }))} /></CardContent>
          </Card>
          <div className="space-y-4">
            <Card><CardHeader><CardTitle>Quick revision summary</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {(concepts ?? []).filter((c) => ['formula', 'summary', 'property', 'observation'].includes(c.kind)).map((c) => (
                  <div key={c.id}><p className="mb-1 text-sm font-semibold"><Markdown className="[&_p]:my-0">{c.title}</Markdown></p><Markdown className="text-sm">{c.body_md}</Markdown></div>
                ))}
                {!(concepts ?? []).some((c) => ['formula', 'summary', 'property', 'observation'].includes(c.kind)) && <p className="text-sm text-muted-foreground">No summary notes yet for this topic.</p>}
              </CardContent></Card>
            <Card><CardHeader className="flex-row items-center justify-between"><CardTitle>My notes</CardTitle><Button asChild size="sm" variant="outline"><Link href={`/notes?new=1&topic=${topic.id}`}><NotebookPen /> New note</Link></Button></CardHeader>
              <CardContent>{(notes ?? []).length ? (notes ?? []).map((n) => <Link key={n.id} href={`/notes?open=${n.id}`} className="block py-1.5 text-sm hover:text-primary">{n.title}</Link>) : <p className="text-sm text-muted-foreground">No personal notes for this topic.</p>}</CardContent></Card>
          </div>
        </div>
      )}

      {tab === 'progress' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard icon={BookOpen} label="Topic completion" value={`${(progress?.concepts_completed ? 50 : 0) + (qs.length ? Math.round((50 * solved.size) / qs.length) : 0)}%`} hint="50% concepts + 50% questions solved" />
            <StatCard icon={FileQuestion} label="Questions attempted" value={att.length} hint={`${new Set(att.map((a) => a.question_id)).size} unique of ${qs.length}`} />
            <StatCard icon={Target} label="Accuracy" value={att.length ? `${acc}%` : '—'} />
            <StatCard icon={Clock} label="Avg. time / question" value={att.length ? `${Math.round(att.reduce((a, x) => a + x.time_spent_sec, 0) / att.length)}s` : '—'} />
          </div>
          <Card><CardContent className="p-5">
            {att.length < 3 ? <p className="text-sm text-muted-foreground">Attempt at least 3 questions to get a weakness indicator for this topic.</p>
              : <div className={cn('flex items-start gap-3', acc < 50 ? 'text-danger' : acc < 70 ? 'text-warning' : 'text-success')}>
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                <div><p className="font-semibold">{acc < 50 ? 'Weak area' : acc < 70 ? 'Needs work' : 'Strong'}</p>
                  <p className="text-sm text-muted-foreground">{acc < 70 ? 'Re-read the concept notes, review the solutions of questions you got wrong, then practise again.' : 'Keep it fresh with spaced revision and flashcards.'}</p>
                  <Progress value={acc} className="mt-2 w-64" tone={acc < 50 ? 'danger' : acc < 70 ? 'warning' : 'success'} /></div>
              </div>}
          </CardContent></Card>
        </div>
      )}
    </div>
  );
}
