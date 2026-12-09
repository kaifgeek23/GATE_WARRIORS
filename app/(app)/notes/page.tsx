import Link from 'next/link';
import { Bookmark, FileQuestion, NotebookPen, Plus, Search } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { relTime } from '@/lib/dates';
import { cn, sp } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { LinkTabs } from '@/components/ui/tabs';
import { EmptyState } from '@/components/ui/empty-state';
import { ActionButton } from '@/components/action-button';
import { NoteEditor } from './note-editor';
import { removeBookmark } from './actions';

export const metadata = { title: 'Notes & Bookmarks' };

export default async function Notes({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const q = await searchParams;
  const tab = ['notes', 'bookmarks', 'revision'].includes(sp(q.tab)) ? sp(q.tab) : 'notes';
  const search = sp(q.q).slice(0, 100), subject = sp(q.subject), tag = sp(q.tag).toLowerCase();
  const { supabase, profile } = await requireUser();
  let nq = supabase.from('notes').select('id, title, tags, subject_id, topic_id, in_revision_list, updated_at, subjects(name)').eq('user_id', profile.id).order('updated_at', { ascending: false }).limit(200);
  if (search) nq = nq.textSearch('search', search, { type: 'websearch' });
  if (subject) nq = nq.eq('subject_id', subject);
  if (tag) nq = nq.contains('tags', [tag]);
  if (tab === 'revision') nq = nq.eq('in_revision_list', true);
  const [{ data: notes }, { data: subjects }, { data: topics }, { data: bookmarks }, { data: open }] = await Promise.all([
    nq,
    supabase.from('subjects').select('id, name').eq('branch_code', profile.branch_code).order('sort_order'),
    supabase.from('topics').select('id, name, subject_id, slug, subjects(slug)').order('sort_order'),
    supabase.from('bookmarks').select('id, list_name, tags, created_at, questions(id, code, statement_md, subjects(name)), topics(id, name, slug, subjects(slug)), concepts(id, title, topics(slug, subjects(slug)))').eq('user_id', profile.id).order('created_at', { ascending: false }),
    sp(q.open) && /^[0-9a-f-]{36}$/.test(sp(q.open)) ? supabase.from('notes').select('*').eq('id', sp(q.open)).eq('user_id', profile.id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const editing = open ?? (q.new ? { title: '', body_md: '', subject_id: null, topic_id: sp(q.topic) || null, tags: [], in_revision_list: false } : null);
  const bms = (bookmarks ?? []).filter((b: any) => !search || JSON.stringify(b).toLowerCase().includes(search.toLowerCase())).filter((b: any) => !tag || b.tags?.includes(tag));
  const lists = [...new Set(bms.map((b: any) => b.list_name))];
  const allTags = [...new Set((notes ?? []).flatMap((n) => n.tags))].sort();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="page-title">Notes &amp; Bookmarks</h1><p className="page-sub">Your notes, saved questions and concepts, and revision lists — searchable in one place.</p></div>
        <Button asChild><Link href="/notes?new=1"><Plus /> New note</Link></Button>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <LinkTabs active={tab} tabs={[{ key: 'notes', label: 'Notes', href: '?tab=notes' }, { key: 'bookmarks', label: `Bookmarks (${(bookmarks ?? []).length})`, href: '?tab=bookmarks' }, { key: 'revision', label: 'Revision list', href: '?tab=revision' }]} />
        <form className="flex flex-1 flex-wrap gap-2" method="get">
          <input type="hidden" name="tab" value={tab} />
          <Input name="q" defaultValue={search} placeholder="Search…" className="max-w-xs" aria-label="Search" />
          <Select name="subject" defaultValue={subject} className="w-auto" aria-label="Subject"><option value="">All subjects</option>{(subjects ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
          <Input name="tag" defaultValue={tag} placeholder="tag" className="w-28" aria-label="Tag" />
          <Button variant="secondary" size="icon" aria-label="Search"><Search /></Button>
        </form>
      </div>

      {(tab === 'notes' || tab === 'revision') && (
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <div className="space-y-2">
            {(notes ?? []).length === 0 ? <EmptyState icon={NotebookPen} title={tab === 'revision' ? 'Revision list is empty' : 'No notes found'}>{tab === 'revision' ? 'Tick “In my revision list” on a note to add it here.' : 'Write a note from any topic page or with the New note button.'}</EmptyState> :
              (notes ?? []).map((n: any) => (
                <Link key={n.id} href={`?tab=${tab}&open=${n.id}`} className={cn('block rounded-md border bg-card p-3 hover:border-primary/50', sp(q.open) === n.id && 'border-primary')}>
                  <div className="truncate text-sm font-semibold">{n.title}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">{n.subjects?.name && <span>{n.subjects.name}</span>}<span>{relTime(n.updated_at)}</span>{n.tags.map((t: string) => <Badge key={t} variant="outline">#{t}</Badge>)}</div>
                </Link>))}
            {allTags.length > 0 && <div className="flex flex-wrap gap-1 pt-2">{allTags.map((t) => <Link key={t} href={`?tab=${tab}&tag=${t}`}><Badge variant="outline">#{t}</Badge></Link>)}</div>}
          </div>
          <Card><CardContent className="p-5">
            {editing ? <NoteEditor key={(editing as any).id ?? 'new'} note={editing as any} subjects={subjects ?? []} topics={(topics ?? []) as any} /> :
              <EmptyState icon={NotebookPen} title="Select a note" className="border-0">Or create a new one. Notes support markdown and maths.</EmptyState>}
          </CardContent></Card>
        </div>
      )}

      {tab === 'bookmarks' && (bms.length === 0 ? <EmptyState icon={Bookmark} title="No bookmarks yet">Save questions while practising, or bookmark topics and concepts while learning.</EmptyState> : (
        <div className="space-y-4">{lists.map((list) => (
          <Card key={list}><CardHeader><CardTitle>{list}</CardTitle></CardHeader>
            <CardContent className="divide-y">{bms.filter((b: any) => b.list_name === list).map((b: any) => {
              const href = b.questions ? `/practice/q/${b.questions.id}` : b.topics ? `/subjects/${b.topics.subjects.slug}/${b.topics.slug}` : b.concepts ? `/subjects/${b.concepts.topics.subjects.slug}/${b.concepts.topics.slug}#c-${b.concepts.id}` : '#';
              const label = b.questions ? `${b.questions.code} · ${b.questions.statement_md.replace(/[$\\{}`]/g, '').slice(0, 90)}…` : b.topics ? b.topics.name : b.concepts?.title.replace(/\$/g, '');
              return (
                <div key={b.id} className="flex items-center gap-3 py-2.5">
                  {b.questions ? <FileQuestion className="h-4 w-4 shrink-0 text-primary" /> : <Bookmark className="h-4 w-4 shrink-0 text-primary" />}
                  <Link href={href} className="min-w-0 flex-1 truncate text-sm hover:text-primary">{label}</Link>
                  <Badge variant="outline">{b.questions ? 'question' : b.topics ? 'topic' : 'concept'}</Badge>
                  <ActionButton size="sm" variant="ghost" action={removeBookmark.bind(null, b.id)}>Remove</ActionButton>
                </div>);
            })}</CardContent></Card>))}
        </div>
      ))}
    </div>
  );
}
