import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { todayIn } from '@/lib/dates';
import { sp } from '@/lib/utils';
import { QUESTION_SELECT, type Question } from '@/lib/types';
import { Select } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { QuestionPlayer } from '@/components/question/question-player';
import { FillBlanks, FormulaChallenge, MatchGame, RapidFire, RecordedDeck } from '@/components/activities/games';
import { ACTIVITIES } from '@/lib/activities';
import { Brain } from 'lucide-react';

/** Deterministic pseudo-random pick so the daily quiz is stable for a given user and day. */
const seeded = (seed: string) => { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) / 4294967296); };

export default async function ActivityPage({ params, searchParams }: { params: Promise<{ kind: string }>; searchParams: Promise<Record<string, string>> }) {
  const [{ kind }, q] = await Promise.all([params, searchParams]);
  const meta = ACTIVITIES.find((a) => a.kind === kind);
  if (!meta) notFound();
  const { supabase, profile } = await requireUser();
  const topicId = /^[0-9a-f-]{36}$/.test(sp(q.topic)) ? sp(q.topic) : '';
  const { data: topics } = await supabase.from('topics').select('id, name').order('name');
  const topicName = new Map((topics ?? []).map((t) => [t.id, t.name]));

  let body: React.ReactNode = null;
  if (kind === 'flashcards' || kind === 'rapid-fire' || kind === 'memory') {
    let cq = supabase.from('flashcards').select('id, front, back, topic_id, flashcard_reviews(status, next_review_at)');
    if (topicId) cq = cq.eq('topic_id', topicId);
    const { data } = await cq.limit(300);
    let cards = (data ?? []).map((c: any) => ({ id: c.id, front: c.front, back: c.back, topic: topicName.get(c.topic_id) ?? null, status: c.flashcard_reviews?.[0]?.status ?? null, next: c.flashcard_reviews?.[0]?.next_review_at as string | undefined }));
    if (kind === 'memory') cards = cards.filter((c) => !c.next || c.next <= new Date().toISOString()).slice(0, 25);
    body = kind === 'rapid-fire' ? <RapidFire cards={cards} /> : cards.length === 0
      ? <EmptyState icon={Brain} title={kind === 'memory' ? 'Nothing due for recall' : 'No flashcards'}>{kind === 'memory' ? 'Cards you mark come back on a schedule — difficult tomorrow, known after a growing interval.' : 'No flashcards for this filter.'}</EmptyState>
      : <RecordedDeck cards={cards} kind={kind === 'memory' ? 'memory' : 'flashcards'} />;
  } else if (kind === 'match' || kind === 'fill-blank' || kind === 'formula') {
    const dbKind = kind === 'fill-blank' ? 'fill_blank' : kind;
    const { data: acts } = await supabase.from('learning_activities').select('*').eq('kind', dbKind).eq('status', 'published').order('title');
    const chosen = (acts ?? []).find((a) => a.id === sp(q.set)) ?? acts?.[0];
    body = !chosen ? <EmptyState icon={meta.icon} title="No sets published yet">Editors can add sets from the admin panel.</EmptyState> : (
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">{(acts ?? []).map((a) => <Button key={a.id} asChild size="sm" variant={a.id === chosen.id ? 'default' : 'outline'}><Link href={`?set=${a.id}`}>{a.title}</Link></Button>)}</div>
        {kind === 'match' && <MatchGame key={chosen.id} id={chosen.id} pairs={chosen.content.pairs} />}
        {kind === 'fill-blank' && <FillBlanks key={chosen.id} id={chosen.id} items={chosen.content.items} />}
        {kind === 'formula' && <FormulaChallenge key={chosen.id} id={chosen.id} items={chosen.content.items} />}
      </div>
    );
  } else if (kind === 'daily-quiz') {
    let qq = supabase.from('questions').select('id').eq('status', 'published');
    if (topicId) qq = qq.eq('topic_id', topicId);
    const { data: ids } = await qq.order('id').limit(2000);
    const rnd = seeded(profile.id + todayIn(profile.timezone) + topicId);
    const pool = (ids ?? []).map((x) => x.id);
    const pick: string[] = [];
    while (pick.length < Math.min(5, pool.length)) { const c = pool[Math.floor(rnd() * pool.length)]; if (!pick.includes(c)) pick.push(c); }
    const [{ data: qs }, { data: attempts }] = await Promise.all([
      supabase.from('questions').select(QUESTION_SELECT).in('id', pick.length ? pick : ['00000000-0000-0000-0000-000000000000']),
      supabase.from('question_attempts').select('question_id, is_correct, marks_awarded, response').eq('user_id', profile.id).eq('mode', 'daily_quiz').gte('created_at', new Date(Date.now() - 86400000).toISOString()),
    ]);
    const ordered = pick.map((id) => (qs ?? []).find((x: any) => x.id === id)).filter(Boolean) as unknown as Question[];
    const init = Object.fromEntries((attempts ?? []).filter((a) => pick.includes(a.question_id)).map((a) => [a.question_id, { is_correct: a.is_correct, marks_awarded: Number(a.marks_awarded), response: a.response }]));
    body = ordered.length ? <QuestionPlayer questions={ordered} initialResults={init} mode="daily_quiz" /> : <EmptyState icon={meta.icon} title="No questions available">Try another topic.</EmptyState>;
  } else if (kind === 'revision') {
    const { data: att } = await supabase.from('question_attempts').select('question_id, is_correct, created_at').eq('user_id', profile.id).order('created_at', { ascending: false }).limit(3000);
    const latest = new Map<string, boolean>();
    (att ?? []).forEach((a) => { if (!latest.has(a.question_id)) latest.set(a.question_id, a.is_correct); });
    const wrong = [...latest.entries()].filter(([, ok]) => !ok).map(([id]) => id).slice(0, 20);
    const { data: qs } = wrong.length ? await supabase.from('questions').select(QUESTION_SELECT).in('id', wrong) : { data: [] as any[] };
    body = (qs ?? []).length ? <QuestionPlayer questions={qs as Question[]} mode="revision" /> : <EmptyState icon={meta.icon} title="No incorrect questions to revisit">Questions you answer incorrectly show up here until you get them right.</EmptyState>;
  }

  const topicFilter = ['flashcards', 'rapid-fire', 'memory', 'daily-quiz'].includes(kind);
  return (
    <div className="space-y-6">
      <Link href="/activities" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="h-4 w-4" /> Activities</Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="page-title">{meta.title}</h1><p className="page-sub">{meta.body}</p></div>
        {topicFilter && <form className="flex gap-2"><Select name="topic" defaultValue={topicId} aria-label="Topic" className="w-56"><option value="">All topics</option>{(topics ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select><Button variant="secondary">Apply</Button></form>}
      </div>
      {body}
    </div>
  );
}
