'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { actionUser, fail, type ActionResult } from '@/lib/auth';

const uuid = z.string().uuid();
const response = z.union([z.object({ selected: z.array(z.string().regex(/^[A-H]$/)).max(8) }), z.object({ value: z.string().trim().max(30) }), z.null()]);

export async function startMock(mockId: string) {
  const { supabase } = await actionUser();
  const { data, error } = await supabase.rpc('start_mock', { p_mock_id: uuid.parse(mockId) });
  if (error) redirect(`/mock-tests/${mockId}?error=${encodeURIComponent(error.message)}`);
  redirect(`/mock-tests/attempt/${data}`);
}

export async function saveMockResponse(input: { attemptId: string; questionId: string; response: unknown; marked: boolean; timeDelta: number }): Promise<ActionResult> {
  try {
    const { supabase } = await actionUser();
    let r = response.parse(input.response ?? null);
    // empty selections / blank NAT are stored as "not answered"
    if (r && 'selected' in r && r.selected.length === 0) r = null;
    if (r && 'value' in r && !/^-?\d+(\.\d+)?$/.test(r.value)) r = null;
    const { error } = await supabase.rpc('save_mock_response', {
      p_attempt_id: uuid.parse(input.attemptId), p_question_id: uuid.parse(input.questionId), p_response: r,
      p_marked: !!input.marked, p_time_delta: Math.max(0, Math.min(3600, Math.round(input.timeDelta || 0))),
    });
    if (error) throw error;
    return { ok: true };
  } catch (e) { return fail(e); }
}

export async function submitMock(attemptId: string): Promise<ActionResult<{ url: string }>> {
  try {
    const { supabase } = await actionUser();
    const { error } = await supabase.rpc('submit_mock', { p_attempt_id: uuid.parse(attemptId) });
    if (error) throw error;
    revalidatePath('/mock-tests'); revalidatePath('/dashboard'); revalidatePath('/leaderboard');
    return { ok: true, data: { url: `/mock-tests/result/${attemptId}` } };
  } catch (e) { return fail(e); }
}
