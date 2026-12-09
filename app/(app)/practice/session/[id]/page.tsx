import { notFound, redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { QUESTION_SELECT, type Question } from '@/lib/types';
import { QuestionPlayer } from '@/components/question/question-player';

export const metadata = { title: 'Practice session' };

export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, profile } = await requireUser();
  const { data: s } = await supabase.from('practice_sessions').select('*').eq('id', id).eq('user_id', profile.id).maybeSingle();
  if (!s) notFound();
  if (s.finished_at) redirect(`/practice/session/${id}/results`);
  const [{ data: qs }, { data: attempts }, { data: bm }] = await Promise.all([
    supabase.from('questions').select(QUESTION_SELECT).in('id', s.question_ids),
    supabase.from('question_attempts').select('question_id, is_correct, marks_awarded, response, is_first_attempt, created_at').eq('session_id', id).order('created_at'),
    supabase.from('bookmarks').select('question_id').eq('user_id', profile.id).in('question_id', s.question_ids),
  ]);
  const byId = new Map((qs ?? []).map((q: any) => [q.id, q as Question]));
  const ordered = (s.question_ids as string[]).map((qid) => byId.get(qid)).filter(Boolean) as Question[];
  const initial = Object.fromEntries((attempts ?? []).map((a) => [a.question_id, { is_correct: a.is_correct, marks_awarded: Number(a.marks_awarded), counted: a.is_first_attempt, response: a.response }]));
  return (
    <div className="space-y-4">
      <div><h1 className="page-title">{s.title}</h1><p className="page-sub">{ordered.length} questions · submit each answer, reveal solutions when you choose, then finish to see your results.</p></div>
      <QuestionPlayer questions={ordered} initialResults={initial} bookmarks={(bm ?? []).map((b) => b.question_id!)} sessionId={id} mode={s.mode} finishable />
    </div>
  );
}
