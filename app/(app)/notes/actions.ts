'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { actionUser, fail, type ActionResult } from '@/lib/auth';

const schema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1, 'Title required').max(200),
  body_md: z.string().max(50000),
  subject_id: z.string().uuid().nullable(),
  topic_id: z.string().uuid().nullable(),
  tags: z.array(z.string().trim().toLowerCase().regex(/^[a-z0-9-]{1,30}$/, 'Tags: letters, digits, dashes')).max(10),
  in_revision_list: z.boolean(),
});

export async function saveNote(input: z.input<typeof schema>): Promise<ActionResult<{ id: string }>> {
  try {
    const v = schema.parse(input);
    const { supabase, user } = await actionUser();
    if (v.topic_id && !v.subject_id) v.subject_id = (await supabase.from('topics').select('subject_id').eq('id', v.topic_id).single()).data?.subject_id ?? null;
    const row = { title: v.title, body_md: v.body_md, subject_id: v.subject_id, topic_id: v.topic_id, tags: v.tags, in_revision_list: v.in_revision_list, user_id: user.id };
    const { data, error } = v.id
      ? await supabase.from('notes').update(row).eq('id', v.id).eq('user_id', user.id).select('id').single()
      : await supabase.from('notes').insert(row).select('id').single();
    if (error) throw error;
    revalidatePath('/notes');
    return { ok: true, data: { id: data.id }, message: 'Note saved' };
  } catch (e) { return fail(e); }
}

export async function deleteNote(id: string) {
  const { supabase, user } = await actionUser();
  await supabase.from('notes').delete().eq('id', z.string().uuid().parse(id)).eq('user_id', user.id);
  revalidatePath('/notes');
  redirect('/notes');
}

export async function removeBookmark(id: string): Promise<ActionResult> {
  try {
    const { supabase, user } = await actionUser();
    const { error } = await supabase.from('bookmarks').delete().eq('id', z.string().uuid().parse(id)).eq('user_id', user.id);
    if (error) throw error;
    revalidatePath('/notes');
    return { ok: true, message: 'Removed' };
  } catch (e) { return fail(e); }
}

export async function moveBookmark(id: string, listName: string, tags: string): Promise<ActionResult> {
  try {
    const { supabase, user } = await actionUser();
    const list = z.string().trim().min(1).max(60).parse(listName);
    const t = tags.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean).slice(0, 10);
    const { error } = await supabase.from('bookmarks').update({ list_name: list, tags: t }).eq('id', z.string().uuid().parse(id)).eq('user_id', user.id);
    if (error) throw error;
    revalidatePath('/notes');
    return { ok: true, message: 'Updated' };
  } catch (e) { return fail(e); }
}
