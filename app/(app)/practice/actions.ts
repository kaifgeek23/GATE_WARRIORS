'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { actionUser, fail, type ActionResult } from '@/lib/auth';
import type { SolutionPayload } from '@/lib/types';

const uuid = z.string().uuid();
const responseSchema = z.union([
  z.object({ selected: z.array(z.string().regex(/^[A-H]$/)).min(1).max(8) }),
  z.object({ value: z.string().trim().regex(/^-?\d+(\.\d+)?$/, 'Enter a number') }),
]);

export async function submitAnswer(input: { questionId: string; response: unknown; timeSpent: number; sessionId?: string | null; mode?: string }):
  Promise<ActionResult<{ is_correct: boolean; marks_awarded: number; counted_for_accuracy: boolean; new_achievements: string[] }>> {
  try {
    const qid = uuid.parse(input.questionId);
    const response = responseSchema.parse(input.response);
    const mode = z.enum(['topic', 'subject', 'paper', 'custom', 'weak', 'single', 'revision', 'daily_quiz', 'rapid_fire']).parse(input.mode ?? 'single');
    const { supabase } = await actionUser();
    const { data, error } = await supabase.rpc('submit_answer', {
      p_question_id: qid, p_response: response, p_time_spent: Math.max(0, Math.min(10800, Math.round(input.timeSpent || 0))),
      p_mode: mode, p_session_id: input.sessionId ? uuid.parse(input.sessionId) : null,
    });
    if (error) throw error;
    return { ok: true, data: data as any };
  } catch (e) { return fail(e); }
}

export async function fetchSolution(questionId: string): Promise<ActionResult<SolutionPayload>> {
  try {
    const { supabase } = await actionUser();
    const { data, error } = await supabase.rpc('get_solution', { p_question_id: uuid.parse(questionId) });
    if (error) throw error;
    return { ok: true, data: data as SolutionPayload };
  } catch (e) { return fail(e); }
}

export async function toggleBookmark(questionId: string, on: boolean): Promise<ActionResult> {
  try {
    const { supabase, user } = await actionUser();
    const qid = uuid.parse(questionId);
    const { error } = on
      ? await supabase.from('bookmarks').upsert({ user_id: user.id, question_id: qid, list_name: 'Saved' }, { onConflict: 'user_id,question_id,list_name', ignoreDuplicates: true })
      : await supabase.from('bookmarks').delete().eq('user_id', user.id).eq('question_id', qid);
    if (error && error.code !== '23505') throw error;
    revalidatePath('/notes');
    return { ok: true, message: on ? 'Saved to bookmarks' : 'Removed from bookmarks' };
  } catch (e) { return fail(e); }
}

export async function reportQuestion(questionId: string, reason: string): Promise<ActionResult> {
  try {
    const { supabase, user } = await actionUser();
    const r = z.string().trim().min(3, 'Describe the issue').max(1000).parse(reason);
    const { error } = await supabase.from('reports').insert({ reporter_id: user.id, target_type: 'question', target_id: uuid.parse(questionId), reason: r });
    if (error) throw error;
    return { ok: true, message: 'Thanks — an editor will review it' };
  } catch (e) { return fail(e); }
}

const sessionSchema = z.object({
  mode: z.enum(['topic', 'subject', 'paper', 'custom', 'weak']),
  count: z.coerce.number().int().min(1).max(50).default(10),
  subjects: z.array(uuid).max(20).default([]),
  topics: z.array(uuid).max(80).default([]),
  difficulty: z.array(z.enum(['easy', 'medium', 'hard'])).default([]),
  types: z.array(z.enum(['MCQ', 'MSQ', 'NAT'])).default([]),
  source: z.enum(['all', 'official', 'sample']).default('all'),
  paper: z.string().regex(/^\d{4}\|.+$/).optional(),
  unattemptedOnly: z.coerce.boolean().default(false),
});

const shuffle = <T,>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export async function createPracticeSession(fd: FormData) {
  const raw = {
    mode: fd.get('mode'), count: fd.get('count') || 10,
    subjects: fd.getAll('subjects').filter(Boolean), topics: fd.getAll('topics').filter(Boolean),
    difficulty: fd.getAll('difficulty'), types: fd.getAll('types'), source: fd.get('source') || 'all',
    paper: fd.get('paper') || undefined, unattemptedOnly: fd.get('unattemptedOnly') === 'on',
  };
  const p = sessionSchema.safeParse(raw);
  if (!p.success) redirect('/practice?error=' + encodeURIComponent(p.error.issues[0]?.message ?? 'Invalid options'));
  const v = p.data;
  const { supabase, user } = await actionUser();

  let topicFilter = v.topics;
  let title = 'Custom practice';
  if (v.mode === 'weak') {
    const { data: stats } = await supabase.rpc('my_topic_stats');
    const rows = ((stats as any[]) ?? []).filter((s) => s.topic_id && s.attempted >= 3);
    const overall = rows.reduce((a, s) => a + Number(s.correct), 0) / Math.max(1, rows.reduce((a, s) => a + Number(s.attempted), 0)) * 100;
    topicFilter = rows.filter((s) => Number(s.accuracy) < Math.max(50, overall - 10)).sort((a, b) => a.accuracy - b.accuracy).slice(0, 6).map((s) => s.topic_id);
    if (!topicFilter.length) redirect('/practice?error=' + encodeURIComponent('No weak topics yet — attempt at least 3 questions in a few topics first.'));
    title = 'Weak topic practice';
  }

  let q = supabase.from('questions').select('id, topic_id, question_sources!inner(kind, exam_year, paper, question_number)').eq('status', 'published');
  if (v.mode === 'paper') {
    if (!v.paper) redirect('/practice?error=' + encodeURIComponent('Choose a paper'));
    const [year, paper] = v.paper!.split('|');
    q = q.eq('question_sources.kind', 'official_pyq').eq('question_sources.exam_year', Number(year)).eq('question_sources.paper', paper);
    title = `GATE ${year} ${paper} paper`;
  } else {
    if (v.subjects.length) q = q.in('subject_id', v.subjects);
    if (topicFilter.length) q = q.in('topic_id', topicFilter);
    if (v.difficulty.length) q = q.in('difficulty', v.difficulty);
    if (v.types.length) q = q.in('qtype', v.types);
    if (v.source === 'official') q = q.eq('question_sources.kind', 'official_pyq').eq('question_sources.verification_status', 'verified');
    if (v.source === 'sample') q = q.neq('question_sources.kind', 'official_pyq');
  }
  const { data: pool, error } = await q.limit(1000);
  if (error) redirect('/practice?error=' + encodeURIComponent(error.message));
  let ids = (pool ?? []).map((r: any) => ({ id: r.id, n: r.question_sources?.question_number ?? 0 }));

  if (v.unattemptedOnly && v.mode !== 'paper') {
    const { data: done } = await supabase.from('question_attempts').select('question_id').eq('user_id', user.id);
    const seen = new Set((done ?? []).map((d) => d.question_id));
    ids = ids.filter((x) => !seen.has(x.id));
  }
  if (!ids.length) redirect('/practice?error=' + encodeURIComponent('No questions match those filters yet.'));
  const chosen = v.mode === 'paper' ? ids.sort((a, b) => a.n - b.n).map((x) => x.id).slice(0, 100) : shuffle(ids).slice(0, v.count).map((x) => x.id);

  if (v.mode === 'topic' && topicFilter.length === 1) {
    const { data: t } = await supabase.from('topics').select('name').eq('id', topicFilter[0]).single();
    title = `Topic practice: ${t?.name ?? ''}`;
  } else if (v.mode === 'subject' && v.subjects.length === 1) {
    const { data: s } = await supabase.from('subjects').select('name').eq('id', v.subjects[0]).single();
    title = `Subject practice: ${s?.name ?? ''}`;
  }
  const { data: session, error: se } = await supabase.from('practice_sessions')
    .insert({ user_id: user.id, mode: v.mode, title, config: v, question_ids: chosen }).select('id').single();
  if (se || !session) redirect('/practice?error=' + encodeURIComponent(se?.message ?? 'Could not start session'));
  redirect(`/practice/session/${session!.id}`);
}

export async function finishPracticeSession(sessionId: string) {
  const { supabase, user } = await actionUser();
  await supabase.from('practice_sessions').update({ finished_at: new Date().toISOString() }).eq('id', uuid.parse(sessionId)).eq('user_id', user.id).is('finished_at', null);
  revalidatePath('/dashboard');
  redirect(`/practice/session/${sessionId}/results`);
}
