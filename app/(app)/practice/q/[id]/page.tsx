import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { QUESTION_SELECT, type Question } from '@/lib/types';
import { QuestionPlayer } from '@/components/question/question-player';

export const metadata = { title: 'Question' };

export default async function SingleQuestion({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, profile } = await requireUser();
  const [{ data: q }, { data: bm }] = await Promise.all([
    supabase.from('questions').select(QUESTION_SELECT).eq('id', id).maybeSingle<Question>(),
    supabase.from('bookmarks').select('question_id').eq('user_id', profile.id).eq('question_id', id),
  ]);
  if (!q) notFound();
  return (
    <div className="space-y-4">
      <Link href="/practice" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="h-4 w-4" /> Question bank</Link>
      <QuestionPlayer questions={[q]} bookmarks={(bm ?? []).map((b) => b.question_id!)} mode="single" />
    </div>
  );
}
