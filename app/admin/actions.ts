'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { fail, type ActionResult } from '@/lib/auth';
import { questionInputSchema, type QuestionInput } from '@/lib/question-schema';

async function staff(adminOnly = false) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Signed out');
  const { data: p } = await supabase.from('profiles').select('role, is_suspended').eq('id', user.id).single();
  if (!p || p.is_suspended || (adminOnly ? p.role !== 'admin' : !['editor', 'admin'].includes(p.role))) throw new Error('Forbidden');
  return { supabase, user, role: p.role as string };
}
const uuid = z.string().uuid();

/** Finds or creates a provenance row so identical sources are shared. */
async function resolveSource(supabase: any, q: QuestionInput, userId: string) {
  const s = q.source;
  let query = supabase.from('question_sources').select('id').eq('kind', s.kind).eq('source_name', s.source_name);
  query = s.exam_year ? query.eq('exam_year', s.exam_year) : query.is('exam_year', null);
  query = s.paper ? query.eq('paper', s.paper) : query.is('paper', null);
  query = s.question_number ? query.eq('question_number', s.question_number) : query.is('question_number', null);
  const { data: existing } = await query.limit(1);
  const row = { ...s, verified_by: s.verification_status === 'verified' ? userId : null, verified_at: s.verification_status === 'verified' ? new Date().toISOString() : null };
  if (existing?.[0]) {
    await supabase.from('question_sources').update(row).eq('id', existing[0].id);
    return existing[0].id as string;
  }
  const { data, error } = await supabase.from('question_sources').insert(row).select('id').single();
  if (error) throw error;
  return data.id as string;
}

async function writeQuestion(supabase: any, userId: string, q: QuestionInput, id?: string) {
  const source_id = await resolveSource(supabase, q, userId);
  const base = {
    code: q.code || null, source_id, subject_id: q.subject_id, topic_id: q.topic_id, subtopic_id: null, qtype: q.qtype,
    statement_md: q.statement_md, image_url: q.image_url || null, marks: q.marks, negative_marks: q.qtype === 'MCQ' ? q.negative_marks : 0,
    difficulty: q.difficulty, status: q.status,
  };
  let qid = id;
  if (qid) {
    const { error } = await supabase.from('questions').update(base).eq('id', qid);
    if (error) throw error;
    await supabase.from('question_options').delete().eq('question_id', qid);
  } else {
    const { data, error } = await supabase.from('questions').insert({ ...base, created_by: userId }).select('id').single();
    if (error) throw new Error(error.code === '23505' ? `Code ${q.code} already exists` : error.message);
    qid = data.id;
  }
  if (q.qtype !== 'NAT') {
    const { error } = await supabase.from('question_options').insert(q.options.map((o, i) => ({ question_id: qid, label: o.label, body_md: o.body_md, sort_order: i + 1 })));
    if (error) throw error;
  }
  const { error: ae } = await supabase.from('question_answers').upsert({ question_id: qid, correct_labels: q.qtype === 'NAT' ? [] : q.correct_labels, nat_min: q.qtype === 'NAT' ? q.nat_min : null, nat_max: q.qtype === 'NAT' ? q.nat_max : null });
  if (ae) throw ae;
  const { error: se } = await supabase.from('solutions').upsert({ question_id: qid, ...q.solution, updated_by: userId, updated_at: new Date().toISOString() });
  if (se) throw se;
  return qid as string;
}

export async function saveQuestion(id: string | null, input: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const { supabase, user } = await staff();
    const q = questionInputSchema.parse(input);
    const qid = await writeQuestion(supabase, user.id, q, id ? uuid.parse(id) : undefined);
    revalidatePath('/admin/questions'); revalidatePath('/practice');
    return { ok: true, data: { id: qid }, message: 'Question saved' };
  } catch (e) {
    if (e instanceof z.ZodError) return { ok: false, error: e.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') };
    return fail(e);
  }
}

export async function deleteQuestion(id: string) {
  const { supabase } = await staff();
  const { error } = await supabase.from('questions').update({ status: 'archived' }).eq('id', uuid.parse(id));
  if (error) throw error;
  revalidatePath('/admin/questions');
  redirect('/admin/questions');
}

/** Bulk import: each row validated independently; valid rows are written, invalid rows are reported back. */
export async function importQuestions(rows: unknown[]): Promise<ActionResult<{ imported: number; errors: { row: number; error: string }[] }>> {
  try {
    const { supabase, user } = await staff();
    if (!Array.isArray(rows) || rows.length === 0) throw new Error('No rows');
    if (rows.length > 500) throw new Error('Import at most 500 questions at a time');
    const [{ data: subjects }, { data: topics }] = await Promise.all([supabase.from('subjects').select('id, slug'), supabase.from('topics').select('id, slug, subject_id')]);
    const sMap = new Map((subjects ?? []).map((s) => [s.slug, s.id]));
    const errors: { row: number; error: string }[] = [];
    let imported = 0;
    for (let i = 0; i < rows.length; i++) {
      const r: any = rows[i];
      try {
        const subject_id = sMap.get(String(r.subject ?? r.subject_slug ?? '').trim());
        if (!subject_id) throw new Error(`Unknown subject slug "${r.subject ?? ''}"`);
        const topic = (topics ?? []).find((t) => t.slug === String(r.topic ?? r.topic_slug ?? '').trim() && t.subject_id === subject_id);
        if ((r.topic ?? r.topic_slug) && !topic) throw new Error(`Unknown topic slug "${r.topic ?? r.topic_slug}" for that subject`);
        const options = Array.isArray(r.options) ? r.options : ['A', 'B', 'C', 'D', 'E', 'F'].map((l) => r[`option_${l.toLowerCase()}`] ?? r[`option${l}`]).filter((x) => x !== undefined && x !== '').map((body: string, k: number) => ({ label: 'ABCDEF'[k], body_md: String(body) }));
        const correct = Array.isArray(r.correct) ? r.correct : String(r.correct ?? r.answer ?? '').split(/[,;|\s]+/).filter(Boolean);
        const q = questionInputSchema.parse({
          code: r.code || null, subject_id, topic_id: topic?.id ?? null, qtype: String(r.qtype ?? r.type ?? '').toUpperCase(),
          statement_md: r.statement ?? r.statement_md, image_url: r.image_url || null, marks: Number(r.marks), negative_marks: r.negative_marks !== undefined && r.negative_marks !== '' ? Number(r.negative_marks) : undefined,
          difficulty: r.difficulty || 'medium', status: r.status || 'draft',
          options: options.map((o: any, k: number) => (typeof o === 'string' ? { label: 'ABCDEF'[k], body_md: o } : o)),
          correct_labels: correct.map((c: string) => c.toUpperCase()),
          nat_min: r.nat_min !== undefined && r.nat_min !== '' ? Number(r.nat_min) : null, nat_max: r.nat_max !== undefined && r.nat_max !== '' ? Number(r.nat_max) : null,
          source: {
            kind: r.source_kind || 'editor_original', exam_year: r.exam_year ? Number(r.exam_year) : null, paper: r.paper || null, session_label: r.session || r.session_label || null,
            question_number: r.question_number ? Number(r.question_number) : null, source_name: r.source_name || 'Bulk import', source_url: r.source_url || null,
            verification_status: r.verification_status || 'unverified', notes: r.source_notes || null,
          },
          solution: { answer_summary: r.answer_summary || String(correct.join(', ') || `${r.nat_min}–${r.nat_max}`), steps_md: r.solution ?? r.steps_md ?? '', concept_md: r.concept || null, formulas_md: r.formulas || null, common_mistakes_md: r.common_mistakes || null, alternative_md: r.alternative || null },
        });
        await writeQuestion(supabase, user.id, q);
        imported++;
      } catch (e) {
        errors.push({ row: i + 1, error: e instanceof z.ZodError ? e.issues.map((x) => `${x.path.join('.')}: ${x.message}`).join('; ') : e instanceof Error ? e.message : String((e as any)?.message ?? e) });
      }
    }
    revalidatePath('/admin/questions');
    return { ok: true, data: { imported, errors }, message: `Imported ${imported} of ${rows.length}` };
  } catch (e) { return fail(e); }
}

const mockSchema = z.object({
  title: z.string().trim().min(3).max(120), description: z.string().trim().max(500).optional(),
  duration_min: z.coerce.number().int().min(5).max(300), is_weekly: z.boolean(),
  available_from: z.string().optional(), available_until: z.string().optional(),
  question_codes: z.string().optional(), auto_count: z.coerce.number().int().min(0).max(100).default(0),
  subject_ids: z.array(z.string().uuid()).default([]), status: z.enum(['draft', 'published']),
});

export async function createMockTest(_: unknown, fd: FormData): Promise<{ error?: string; message?: string } | undefined> {
  try {
    const { supabase, user } = await staff();
    const v = mockSchema.parse({ ...Object.fromEntries(fd), is_weekly: fd.get('is_weekly') === 'on', subject_ids: fd.getAll('subject_ids') });
    const from = v.available_from ? new Date(v.available_from) : null;
    const until = v.available_until ? new Date(v.available_until) : null;
    if (from && until && until <= from) return { error: 'The window must end after it starts' };
    let ids: string[] = [];
    const codes = (v.question_codes ?? '').split(/[\s,]+/).filter(Boolean);
    if (codes.length) {
      const { data } = await supabase.from('questions').select('id, code').in('code', codes).eq('status', 'published');
      const found = new Map((data ?? []).map((q) => [q.code, q.id]));
      const missing = codes.filter((c) => !found.has(c));
      if (missing.length) return { error: `Unknown or unpublished codes: ${missing.join(', ')}` };
      ids = codes.map((c) => found.get(c)!);
    }
    if (v.auto_count) {
      let q = supabase.from('questions').select('id').eq('status', 'published');
      if (v.subject_ids.length) q = q.in('subject_id', v.subject_ids);
      const { data } = await q.limit(2000);
      const pool = (data ?? []).map((x) => x.id).filter((x) => !ids.includes(x)).sort(() => Math.random() - 0.5);
      ids = ids.concat(pool.slice(0, v.auto_count));
    }
    if (!ids.length) return { error: 'Add question codes or an automatic question count' };
    const { data: qs } = await supabase.from('questions').select('id, marks, subject_id, subjects(slug)').in('id', ids);
    const total = (qs ?? []).reduce((a, q) => a + Number(q.marks), 0);
    const { data: mock, error } = await supabase.from('mock_tests').insert({
      title: v.title, description: v.description || null, duration_min: v.duration_min, total_marks: total, is_weekly: v.is_weekly,
      available_from: from?.toISOString() ?? null, available_until: until?.toISOString() ?? null, status: v.status, created_by: user.id,
    }).select('id').single();
    if (error) throw error;
    const byId = new Map((qs ?? []).map((q: any) => [q.id, q]));
    const { error: qe } = await supabase.from('mock_test_questions').insert(ids.map((id, i) => ({ mock_test_id: mock.id, question_id: id, position: i + 1, section: byId.get(id)?.subjects?.slug === 'general-aptitude' ? 'General Aptitude' : 'Technical' })));
    if (qe) throw qe;
    if (v.status === 'published') await supabase.rpc('announce_mock', { p_mock_id: mock.id });
    revalidatePath('/admin/mock-tests'); revalidatePath('/mock-tests');
    return { message: `Created "${v.title}" with ${ids.length} questions (${total} marks)` };
  } catch (e) {
    return { error: e instanceof z.ZodError ? e.issues[0].message : e instanceof Error ? e.message : 'Failed' };
  }
}

export async function setMockStatus(id: string, status: 'draft' | 'published' | 'archived'): Promise<ActionResult> {
  try {
    const { supabase } = await staff();
    const { error } = await supabase.from('mock_tests').update({ status }).eq('id', uuid.parse(id));
    if (error) throw error;
    if (status === 'published') await supabase.rpc('announce_mock', { p_mock_id: id });
    revalidatePath('/admin/mock-tests'); revalidatePath('/mock-tests');
    return { ok: true, message: `Test ${status}` };
  } catch (e) { return fail(e); }
}

export async function resolveReport(id: string, status: 'resolved' | 'dismissed', note: string): Promise<ActionResult> {
  try {
    const { supabase, user } = await staff();
    const { error } = await supabase.from('reports').update({ status, resolution_note: note.slice(0, 500) || null, resolved_by: user.id, resolved_at: new Date().toISOString() }).eq('id', uuid.parse(id));
    if (error) throw error;
    revalidatePath('/admin/reports');
    return { ok: true, message: `Report ${status}` };
  } catch (e) { return fail(e); }
}

export async function hidePost(id: string): Promise<ActionResult> {
  try {
    const { supabase } = await staff();
    const { error } = await supabase.from('group_posts').update({ is_hidden: true }).eq('id', uuid.parse(id));
    if (error) throw error;
    return { ok: true, message: 'Post hidden' };
  } catch (e) { return fail(e); }
}

export async function setUserRole(userId: string, role: 'student' | 'editor' | 'admin'): Promise<ActionResult> {
  try {
    const { supabase, user } = await staff(true);
    if (userId === user.id) throw new Error('You cannot change your own role');
    const { error } = await supabase.from('profiles').update({ role: z.enum(['student', 'editor', 'admin']).parse(role) }).eq('id', uuid.parse(userId));
    if (error) throw error;
    revalidatePath('/admin/users');
    return { ok: true, message: `Role set to ${role}` };
  } catch (e) { return fail(e); }
}

export async function setSuspended(userId: string, suspended: boolean): Promise<ActionResult> {
  try {
    const { supabase, user } = await staff(true);
    if (userId === user.id) throw new Error('You cannot suspend yourself');
    const { error } = await supabase.from('profiles').update({ is_suspended: suspended }).eq('id', uuid.parse(userId));
    if (error) throw error;
    revalidatePath('/admin/users');
    return { ok: true, message: suspended ? 'User suspended' : 'User reinstated' };
  } catch (e) { return fail(e); }
}

const conceptSchema = z.object({ topic_id: z.string().uuid(), kind: z.enum(['explanation', 'definition', 'property', 'example', 'formula', 'observation', 'summary']), title: z.string().trim().min(2).max(200), body_md: z.string().trim().min(5).max(30000), sort_order: z.coerce.number().int().min(0).max(999), status: z.enum(['draft', 'published']) });

export async function saveConcept(id: string | null, _: unknown, fd: FormData): Promise<{ error?: string; message?: string } | undefined> {
  try {
    const { supabase } = await staff();
    const v = conceptSchema.parse(Object.fromEntries(fd));
    const { error } = id ? await supabase.from('concepts').update(v).eq('id', uuid.parse(id)) : await supabase.from('concepts').insert(v);
    if (error) throw error;
    revalidatePath('/admin/content'); revalidatePath('/subjects', 'layout');
    return { message: 'Concept saved' };
  } catch (e) { return { error: e instanceof z.ZodError ? e.issues[0].message : e instanceof Error ? e.message : 'Failed' }; }
}

const topicSchema = z.object({ subject_id: z.string().uuid(), name: z.string().trim().min(2).max(120), slug: z.string().regex(/^[a-z0-9-]+$/), est_hours: z.coerce.number().min(0.5).max(50) });
export async function addTopic(_: unknown, fd: FormData): Promise<{ error?: string; message?: string } | undefined> {
  try {
    const { supabase } = await staff();
    const v = topicSchema.parse(Object.fromEntries(fd));
    const { count } = await supabase.from('topics').select('id', { count: 'exact', head: true }).eq('subject_id', v.subject_id);
    const { error } = await supabase.from('topics').insert({ ...v, sort_order: (count ?? 0) + 1 });
    if (error) throw new Error(error.code === '23505' ? 'Slug already used in that subject' : error.message);
    revalidatePath('/admin/content');
    return { message: 'Topic added' };
  } catch (e) { return { error: e instanceof z.ZodError ? e.issues[0].message : e instanceof Error ? e.message : 'Failed' }; }
}
