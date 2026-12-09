import { notFound } from 'next/navigation';
import { requireStaff } from '@/lib/auth';
import { QuestionForm } from './question-form';

export default async function EditQuestion({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireStaff();
  const [{ data: subjects }, { data: topics }] = await Promise.all([
    supabase.from('subjects').select('id, name').order('sort_order'), supabase.from('topics').select('id, name, subject_id').order('sort_order'),
  ]);
  let initial: any = null;
  if (id !== 'new') {
    if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
    const [{ data: q }, { data: ans }, { data: sol }] = await Promise.all([
      supabase.from('questions').select('*, question_options(label, body_md, sort_order), question_sources(*)').eq('id', id).maybeSingle(),
      supabase.from('question_answers').select('*').eq('question_id', id).maybeSingle(),
      supabase.from('solutions').select('*').eq('question_id', id).maybeSingle(),
    ]);
    if (!q) notFound();
    initial = { ...q, options: (q.question_options ?? []).sort((a: any, b: any) => a.sort_order - b.sort_order), answer: ans, solution: sol, source: q.question_sources };
  }
  return (
    <div className="space-y-4">
      <h1 className="page-title">{initial ? `Edit ${initial.code ?? 'question'}` : 'New question'}</h1>
      <QuestionForm id={id === 'new' ? null : id} initial={initial} subjects={subjects ?? []} topics={topics ?? []} />
    </div>
  );
}
