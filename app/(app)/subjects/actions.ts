'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { actionUser, fail, type ActionResult } from '@/lib/auth';

const uuid = z.string().uuid();

export async function setTopicComplete(topicId: string, done: boolean): Promise<ActionResult> {
  try {
    const { supabase, user } = await actionUser();
    const { error } = await supabase.from('student_topic_progress').upsert({ user_id: user.id, topic_id: uuid.parse(topicId), concepts_completed: done, last_studied_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    if (error) throw error;
    revalidatePath('/subjects', 'layout'); revalidatePath('/dashboard');
    return { ok: true, message: done ? 'Topic marked complete' : 'Topic marked in progress' };
  } catch (e) { return fail(e); }
}

export async function bookmarkItem(kind: 'topic' | 'concept', id: string, on: boolean): Promise<ActionResult> {
  try {
    const { supabase, user } = await actionUser();
    const col = kind === 'topic' ? 'topic_id' : 'concept_id';
    const v = uuid.parse(id);
    const { error } = on
      ? await supabase.from('bookmarks').insert({ user_id: user.id, [col]: v, list_name: 'Saved' })
      : await supabase.from('bookmarks').delete().eq('user_id', user.id).eq(col, v);
    if (error && error.code !== '23505') throw error;
    revalidatePath('/notes');
    return { ok: true, message: on ? 'Bookmarked' : 'Bookmark removed' };
  } catch (e) { return fail(e); }
}

export async function addFlashcard(topicId: string, front: string, back: string): Promise<ActionResult> {
  try {
    const { supabase, user } = await actionUser();
    const f = z.string().trim().min(1).max(1000).parse(front);
    const b = z.string().trim().min(1).max(3000).parse(back);
    const { error } = await supabase.from('flashcards').insert({ owner_id: user.id, topic_id: uuid.parse(topicId), front: f, back: b });
    if (error) throw error;
    revalidatePath('/subjects', 'layout');
    return { ok: true, message: 'Flashcard added' };
  } catch (e) { return fail(e); }
}
