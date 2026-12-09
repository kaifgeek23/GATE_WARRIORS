'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { actionUser, fail, type ActionResult } from '@/lib/auth';

const uuid = z.string().uuid();

/** Spaced repetition: known → interval doubles (max 60d); difficult → review tomorrow. */
export async function reviewFlashcard(cardId: string, status: 'known' | 'difficult'): Promise<ActionResult> {
  try {
    const { supabase, user } = await actionUser();
    const id = uuid.parse(cardId); z.enum(['known', 'difficult']).parse(status);
    const { data: prev } = await supabase.from('flashcard_reviews').select('interval_days, review_count').eq('user_id', user.id).eq('flashcard_id', id).maybeSingle();
    const interval = status === 'known' ? Math.min(60, Math.max(2, (prev?.interval_days ?? 1) * 2)) : 1;
    const { error } = await supabase.from('flashcard_reviews').upsert({
      user_id: user.id, flashcard_id: id, status, interval_days: interval,
      next_review_at: new Date(Date.now() + interval * 86400000).toISOString(), review_count: (prev?.review_count ?? 0) + 1, updated_at: new Date().toISOString(),
    });
    if (error) throw error;
    return { ok: true };
  } catch (e) { return fail(e); }
}

const activitySchema = z.object({
  kind: z.enum(['flashcards', 'rapid_fire', 'match', 'fill_blank', 'formula', 'daily_quiz', 'memory', 'revision']),
  activityId: uuid.nullable().optional(),
  score: z.number().min(0),
  maxScore: z.number().positive(),
  bestStreak: z.number().int().min(0).default(0),
  details: z.record(z.string(), z.any()).default({}),
}).refine((v) => v.score <= v.maxScore, 'Score cannot exceed the maximum');

export async function recordActivity(input: z.input<typeof activitySchema>): Promise<ActionResult> {
  try {
    const v = activitySchema.parse(input);
    const { supabase, user } = await actionUser();
    const { error } = await supabase.from('activity_attempts').insert({ user_id: user.id, kind: v.kind, activity_id: v.activityId ?? null, score: v.score, max_score: v.maxScore, best_streak: v.bestStreak, details: v.details });
    if (error) throw error;
    revalidatePath('/activities'); revalidatePath('/analytics');
    return { ok: true, message: `Saved: ${v.score}/${v.maxScore}` };
  } catch (e) { return fail(e); }
}
