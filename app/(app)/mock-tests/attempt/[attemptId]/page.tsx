import { notFound, redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { QUESTION_SELECT, type Question } from '@/lib/types';
import { ExamRunner } from '@/components/mock/exam-runner';

export const metadata = { title: 'Mock test in progress' };
export const dynamic = 'force-dynamic';

export default async function AttemptPage({ params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  if (!/^[0-9a-f-]{36}$/.test(attemptId)) notFound();
  const { supabase, profile } = await requireUser();
  const { data: a } = await supabase.from('mock_test_attempts').select('*, mock_tests(title)').eq('id', attemptId).eq('user_id', profile.id).maybeSingle();
  if (!a) notFound();
  if (a.status !== 'in_progress') redirect(`/mock-tests/result/${attemptId}`);
  if (new Date(a.deadline_at).getTime() + 30000 < Date.now()) {
    await supabase.rpc('submit_mock', { p_attempt_id: attemptId });
    redirect(`/mock-tests/result/${attemptId}`);
  }
  const [{ data: mq }, { data: responses }] = await Promise.all([
    supabase.from('mock_test_questions').select(`position, section, questions(${QUESTION_SELECT})`).eq('mock_test_id', a.mock_test_id).order('position'),
    supabase.from('mock_test_responses').select('question_id, response, marked_review').eq('attempt_id', attemptId),
  ]);
  const questions = (mq ?? []).map((r: any) => ({ ...(r.questions as Question), section: r.section }));
  const initial = Object.fromEntries((responses ?? []).map((r) => [r.question_id, { response: r.response, marked: r.marked_review }]));
  return <ExamRunner attemptId={attemptId} title={(a as any).mock_tests.title} deadline={a.deadline_at} serverNow={new Date().toISOString()} questions={questions} initial={initial} />;
}
