import { notFound } from 'next/navigation';
import { AlertTriangle, Info } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { sp } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SubmitButton } from '@/components/ui/submit-button';
import { FormAlert } from '@/components/auth-form-bits';
import { startMock } from '../actions';

export default async function MockInstructions({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const [{ id }, q] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, profile } = await requireUser();
  const { data: t } = await supabase.from('mock_tests').select('*, mock_test_questions(question_id, questions(qtype, marks))').eq('id', id).maybeSingle();
  if (!t) notFound();
  const { count: prior } = await supabase.from('mock_test_attempts').select('id', { count: 'exact', head: true }).eq('mock_test_id', id).eq('user_id', profile.id);
  const qs = (t.mock_test_questions ?? []).map((x: any) => x.questions);
  const closed = t.available_until && new Date(t.available_until) < new Date();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div><h1 className="page-title">{t.title}</h1><p className="page-sub">{t.description}</p></div>
      <FormAlert error={sp(q.error)} />
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Info className="h-4 w-4 text-primary" />Instructions</CardTitle></CardHeader>
        <CardContent>
          <ul className="list-disc space-y-1.5 pl-5 text-sm">
            <li>Duration: <strong>{t.duration_min} minutes</strong>. The timer runs on the server and continues even if you close the tab; the test is auto-submitted when it ends.</li>
            <li>{qs.length} questions · {Number(t.total_marks)} marks: {qs.filter((x: any) => x?.qtype === 'MCQ').length} MCQ, {qs.filter((x: any) => x?.qtype === 'MSQ').length} MSQ, {qs.filter((x: any) => x?.qtype === 'NAT').length} NAT.</li>
            <li>Negative marking: wrong MCQ answers lose 1/3 of their marks. MSQ and NAT have no negative marking and no partial credit.</li>
            <li>Every answer is saved as you move between questions. Use <em>Mark for review</em> to flag questions to revisit — marked questions that have an answer are still evaluated.</li>
            <li>Solutions for these questions are locked until you submit.</li>
          </ul>
          {(prior ?? 0) > 0 || closed ? (
            <p className="mt-4 flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 p-3 text-sm text-warning"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{closed ? 'The ranking window has closed.' : 'You have attempted this test before.'} This attempt is for practice and will not change the leaderboard.</p>
          ) : <p className="mt-4 rounded-md border bg-accent/40 p-3 text-sm">This is your <strong>ranked</strong> attempt — it counts for the leaderboard. Only your first attempt is ranked.</p>}
          <form action={startMock.bind(null, id)} className="mt-6"><SubmitButton size="lg" pendingText="Starting…">I am ready — start the test</SubmitButton></form>
        </CardContent>
      </Card>
    </div>
  );
}
