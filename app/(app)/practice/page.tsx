import Link from 'next/link';
import { ChevronLeft, ChevronRight, FileQuestion, Filter, Play, TrendingDown } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { cn, sp } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Label, Select } from '@/components/ui/input';
import { SubmitButton } from '@/components/ui/submit-button';
import { EmptyState } from '@/components/ui/empty-state';
import { SourceBadge } from '@/components/question/source-badge';
import { FormAlert } from '@/components/auth-form-bits';
import { createPracticeSession } from './actions';

export const metadata = { title: 'PYQ Practice' };
const PAGE = 20;

export default async function PracticePage({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  const q = await searchParams;
  const { supabase, profile } = await requireUser();
  const f = { subject: sp(q.subject), topic: sp(q.topic), year: sp(q.year), type: sp(q.type), difficulty: sp(q.difficulty), marks: sp(q.marks), source: sp(q.source) || 'all', search: sp(q.search) };
  const page = Math.max(1, Number(sp(q.page)) || 1);
  const mode = sp(q.mode);

  const [{ data: subjects }, { data: topics }, { data: officialSources }, { data: attempts }] = await Promise.all([
    supabase.from('subjects').select('id, name').eq('branch_code', profile.branch_code).order('sort_order'),
    supabase.from('topics').select('id, name, subject_id').order('sort_order'),
    supabase.from('question_sources').select('exam_year, paper').eq('kind', 'official_pyq').eq('verification_status', 'verified'),
    supabase.from('question_attempts').select('question_id, is_correct').eq('user_id', profile.id).order('created_at', { ascending: false }).limit(5000),
  ]);
  const years = [...new Set((officialSources ?? []).map((s) => s.exam_year))].sort((a, b) => b - a);
  const papers = [...new Set((officialSources ?? []).map((s) => `${s.exam_year}|${s.paper}`))].sort().reverse();
  const lastResult = new Map<string, boolean>();
  (attempts ?? []).forEach((a) => { if (!lastResult.has(a.question_id)) lastResult.set(a.question_id, a.is_correct); });

  let query = supabase.from('questions')
    .select('id, code, qtype, statement_md, marks, difficulty, subjects(name), topics(name), question_sources!inner(*)', { count: 'exact' })
    .eq('status', 'published');
  if (f.subject) query = query.eq('subject_id', f.subject);
  if (f.topic) query = query.eq('topic_id', f.topic);
  if (f.type) query = query.eq('qtype', f.type);
  if (f.difficulty) query = query.eq('difficulty', f.difficulty);
  if (f.marks) query = query.eq('marks', Number(f.marks));
  if (f.year) query = query.eq('question_sources.exam_year', Number(f.year)).eq('question_sources.kind', 'official_pyq');
  if (f.source === 'official') query = query.eq('question_sources.kind', 'official_pyq').eq('question_sources.verification_status', 'verified');
  if (f.source === 'sample') query = query.neq('question_sources.kind', 'official_pyq');
  if (f.search) query = query.textSearch('search', f.search, { type: 'websearch' });
  const { data: list, count, error } = await query.order('code').range((page - 1) * PAGE, page * PAGE - 1);
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const link = (extra: Record<string, string>) => '?' + new URLSearchParams(Object.fromEntries(Object.entries({ ...f, ...extra }).filter(([, v]) => v && v !== 'all'))).toString();
  const visibleTopics = (topics ?? []).filter((t) => !f.subject || t.subject_id === f.subject);
  const presetTopic = mode && f.topic ? f.topic : '';

  return (
    <div className="space-y-6">
      <div><h1 className="page-title">PYQ Practice</h1>
        <p className="page-sub">Browse the question bank or start a practice set. Solutions stay hidden until you choose to reveal them.</p></div>
      <FormAlert error={sp(q.error) || (error ? error.message : undefined)} />

      {/* Practice modes */}
      <Card id="modes" className={cn(mode && 'border-primary/50 shadow-glow')}>
        <CardHeader><CardTitle className="flex items-center gap-2"><Play className="h-4 w-4 text-primary" /> Start a practice set</CardTitle>
          <CardDescription>Topic, subject, full paper, custom mix — or let your weak topics pick the questions.</CardDescription></CardHeader>
        <CardContent>
          <form action={createPracticeSession} className="grid gap-4 lg:grid-cols-4">
            <div><Label htmlFor="m-mode">Mode</Label>
              <Select id="m-mode" name="mode" defaultValue={['topic', 'subject', 'paper', 'custom', 'weak'].includes(mode) ? mode : 'custom'} className="mt-1.5">
                <option value="topic">Topic practice</option><option value="subject">Subject practice</option><option value="paper">Previous year paper</option>
                <option value="custom">Custom practice</option><option value="weak">Weak topic practice (automatic)</option>
              </Select></div>
            <div><Label htmlFor="m-count">Number of questions</Label><Input id="m-count" name="count" type="number" min={1} max={50} defaultValue={sp(q.count) || 10} className="mt-1.5" /></div>
            <div><Label htmlFor="m-source">Source</Label>
              <Select id="m-source" name="source" defaultValue="all" className="mt-1.5"><option value="all">All questions</option><option value="official">Verified official PYQs only</option><option value="sample">Sample / practice only</option></Select></div>
            <div><Label htmlFor="m-paper">Paper (for paper mode)</Label>
              <Select id="m-paper" name="paper" className="mt-1.5" defaultValue="">{papers.length ? <><option value="">Choose…</option>{papers.map((p) => <option key={p} value={p}>GATE {p.replace('|', ' ')}</option>)}</> : <option value="">No verified papers imported yet</option>}</Select></div>
            <div className="lg:col-span-2"><Label htmlFor="m-subjects">Subjects (subject/custom)</Label>
              <Select id="m-subjects" name="subjects" multiple className="mt-1.5 h-28 py-1" defaultValue={f.subject ? [f.subject] : []}>{(subjects ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></div>
            <div className="lg:col-span-2"><Label htmlFor="m-topics">Topics (topic/custom)</Label>
              <Select id="m-topics" name="topics" multiple className="mt-1.5 h-28 py-1" defaultValue={presetTopic ? [presetTopic] : []}>{(topics ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></div>
            <fieldset className="lg:col-span-2"><legend className="text-sm font-medium">Difficulty</legend>
              <div className="mt-2 flex gap-4 text-sm">{['easy', 'medium', 'hard'].map((d) => <label key={d} className="flex items-center gap-1.5 capitalize"><input type="checkbox" name="difficulty" value={d} className="accent-[hsl(var(--primary))]" />{d}</label>)}</div></fieldset>
            <fieldset><legend className="text-sm font-medium">Question types</legend>
              <div className="mt-2 flex gap-4 text-sm">{['MCQ', 'MSQ', 'NAT'].map((d) => <label key={d} className="flex items-center gap-1.5"><input type="checkbox" name="types" value={d} className="accent-[hsl(var(--primary))]" />{d}</label>)}</div></fieldset>
            <div className="flex items-end justify-between gap-3">
              <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" name="unattemptedOnly" className="accent-[hsl(var(--primary))]" /> Unattempted only</label>
              <SubmitButton pendingText="Preparing…">Start</SubmitButton>
            </div>
          </form>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground"><TrendingDown className="h-3.5 w-3.5" /> Weak-topic mode picks the topics where your accuracy is below 50% or 10 points under your own average (min. 3 attempts).</p>
        </CardContent>
      </Card>

      {/* Question bank */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Filter className="h-4 w-4 text-primary" /> Question bank</CardTitle>
          <CardDescription>{count ?? 0} question(s){years.length ? '' : ' · no verified official PYQs imported yet — all current questions are labelled sample questions'}</CardDescription></CardHeader>
        <CardContent>
          <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" method="get">
            <Select name="subject" defaultValue={f.subject} aria-label="Subject"><option value="">All subjects</option>{(subjects ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
            <Select name="topic" defaultValue={f.topic} aria-label="Topic"><option value="">All topics</option>{visibleTopics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>
            <Select name="year" defaultValue={f.year} aria-label="Exam year"><option value="">Any year</option>{years.map((y) => <option key={y} value={y}>GATE {y}</option>)}</Select>
            <Select name="source" defaultValue={f.source} aria-label="Source"><option value="all">All sources</option><option value="official">Verified official PYQs</option><option value="sample">Sample / practice</option></Select>
            <Select name="type" defaultValue={f.type} aria-label="Question type"><option value="">All types</option><option>MCQ</option><option>MSQ</option><option>NAT</option></Select>
            <Select name="difficulty" defaultValue={f.difficulty} aria-label="Difficulty"><option value="">Any difficulty</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></Select>
            <Select name="marks" defaultValue={f.marks} aria-label="Marks"><option value="">1 or 2 marks</option><option value="1">1 mark</option><option value="2">2 marks</option></Select>
            <div className="flex gap-2"><Input name="search" defaultValue={f.search} placeholder="Search text…" aria-label="Search" /><Button variant="secondary">Apply</Button></div>
          </form>

          <div className="mt-5 divide-y rounded-lg border">
            {(list ?? []).length === 0 ? (
              <EmptyState icon={FileQuestion} title="No questions match" className="border-0">Try removing a filter.</EmptyState>
            ) : (list ?? []).map((item: any) => {
              const r = lastResult.get(item.id);
              return (
                <Link key={item.id} href={`/practice/q/${item.id}`} className="flex flex-col gap-2 p-4 transition-colors hover:bg-muted/50 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono text-muted-foreground">{item.code}</span>
                      <Badge variant="blue">{item.qtype}</Badge><Badge variant="outline">{item.marks}M</Badge>
                      <Badge variant={item.difficulty === 'hard' ? 'danger' : item.difficulty === 'medium' ? 'warning' : 'success'}>{item.difficulty}</Badge>
                      <SourceBadge source={item.question_sources} />
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-sm">{item.statement_md.replace(/\$+|\\[a-z]+|[{}]|```[a-z]*|`/g, ' ').replace(/\s+/g, ' ').slice(0, 220)}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{item.subjects?.name}{item.topics ? ` › ${item.topics.name}` : ''}</p>
                  </div>
                  {r !== undefined && <Badge variant={r ? 'success' : 'danger'} className="self-start sm:self-center">{r ? 'Solved' : 'Retry'}</Badge>}
                </Link>
              );
            })}
          </div>
          {pages > 1 && (
            <div className="mt-4 flex items-center justify-center gap-2">
              <Button asChild variant="outline" size="sm" className={cn(page <= 1 && 'pointer-events-none opacity-50')}><Link href={link({ page: String(page - 1) })}><ChevronLeft /> Prev</Link></Button>
              <span className="text-sm text-muted-foreground">Page {page} of {pages}</span>
              <Button asChild variant="outline" size="sm" className={cn(page >= pages && 'pointer-events-none opacity-50')}><Link href={link({ page: String(page + 1) })}>Next <ChevronRight /></Link></Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
