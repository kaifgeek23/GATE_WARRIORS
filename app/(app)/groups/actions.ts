'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { actionUser, fail, type ActionResult } from '@/lib/auth';

const uuid = z.string().uuid();

export async function createGroup(_: unknown, fd: FormData): Promise<{ error?: string } | void> {
  const p = z.object({ name: z.string().trim().min(3, 'Name: 3–60 characters').max(60), description: z.string().trim().max(500).optional(), target: z.coerce.number().int().min(0).max(5000) })
    .safeParse({ name: fd.get('name'), description: fd.get('description') || undefined, target: fd.get('target') || 50 });
  if (!p.success) return { error: p.error.issues[0].message };
  const { supabase, user } = await actionUser();
  const { count } = await supabase.from('study_groups').select('id', { count: 'exact', head: true }).eq('owner_id', user.id);
  if ((count ?? 0) >= 10) return { error: 'You can own at most 10 groups' };
  const { data, error } = await supabase.from('study_groups').insert({ name: p.data.name, description: p.data.description, weekly_target_questions: p.data.target, owner_id: user.id }).select('id').single();
  if (error) return { error: error.message };
  redirect(`/groups/${data.id}`);
}

export async function joinGroup(_: unknown, fd: FormData): Promise<{ error?: string } | void> {
  const code = String(fd.get('code') ?? '').trim();
  if (!/^[0-9a-f]{12}$/i.test(code)) return { error: 'Invite codes are 12 characters (0–9, a–f)' };
  const { supabase } = await actionUser();
  const { data, error } = await supabase.rpc('join_group', { p_invite_code: code });
  if (error) return { error: error.message };
  redirect(`/groups/${data}`);
}

export async function postToGroup(groupId: string, input: { body: string; kind: 'discussion' | 'note' | 'achievement' | 'question'; noteId?: string | null; questionId?: string | null }): Promise<ActionResult> {
  try {
    const { supabase, user } = await actionUser();
    const v = z.object({ body: z.string().trim().min(1).max(5000), kind: z.enum(['discussion', 'note', 'achievement', 'question']), noteId: uuid.nullable().optional(), questionId: uuid.nullable().optional() }).parse(input);
    const { count } = await supabase.from('group_posts').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', new Date(Date.now() - 60000).toISOString());
    if ((count ?? 0) >= 5) throw new Error('Slow down — max 5 posts per minute');
    const { error } = await supabase.from('group_posts').insert({ group_id: uuid.parse(groupId), user_id: user.id, body: v.body, kind: v.kind, note_id: v.noteId ?? null, question_id: v.questionId ?? null });
    if (error) throw error;
    revalidatePath(`/groups/${groupId}`);
    return { ok: true, message: 'Posted' };
  } catch (e) { return fail(e); }
}

export async function moderatePost(groupId: string, postId: string, hide: boolean): Promise<ActionResult> {
  try {
    const { supabase } = await actionUser();
    const { error } = await supabase.from('group_posts').update({ is_hidden: hide }).eq('id', uuid.parse(postId));
    if (error) throw error;
    revalidatePath(`/groups/${groupId}`);
    return { ok: true, message: hide ? 'Post hidden' : 'Post restored' };
  } catch (e) { return fail(e); }
}

export async function deletePost(groupId: string, postId: string): Promise<ActionResult> {
  try {
    const { supabase } = await actionUser();
    const { error } = await supabase.from('group_posts').delete().eq('id', uuid.parse(postId));
    if (error) throw error;
    revalidatePath(`/groups/${groupId}`);
    return { ok: true, message: 'Deleted' };
  } catch (e) { return fail(e); }
}

export async function reportPost(postId: string): Promise<ActionResult> {
  try {
    const { supabase, user } = await actionUser();
    const { error } = await supabase.from('reports').insert({ reporter_id: user.id, target_type: 'post', target_id: uuid.parse(postId), reason: 'Reported from study group' });
    if (error) throw error;
    return { ok: true, message: 'Reported to moderators' };
  } catch (e) { return fail(e); }
}

export async function addFriendToGroup(groupId: string, friendId: string): Promise<ActionResult> {
  try {
    const { supabase } = await actionUser();
    const { error } = await supabase.rpc('add_friend_to_group', { p_group: uuid.parse(groupId), p_friend: uuid.parse(friendId) });
    if (error) throw error;
    revalidatePath(`/groups/${groupId}`);
    return { ok: true, message: 'Friend added to group' };
  } catch (e) { return fail(e); }
}

export async function updateTarget(groupId: string, target: number): Promise<ActionResult> {
  try {
    const { supabase } = await actionUser();
    const { error } = await supabase.from('study_groups').update({ weekly_target_questions: z.number().int().min(0).max(5000).parse(target) }).eq('id', uuid.parse(groupId));
    if (error) throw error;
    revalidatePath(`/groups/${groupId}`);
    return { ok: true, message: 'Weekly target updated' };
  } catch (e) { return fail(e); }
}

export async function leaveGroup(groupId: string, isOwner: boolean) {
  const { supabase, user } = await actionUser();
  const gid = uuid.parse(groupId);
  if (isOwner) await supabase.from('study_groups').delete().eq('id', gid).eq('owner_id', user.id);
  else await supabase.from('group_members').delete().eq('group_id', gid).eq('user_id', user.id);
  redirect('/groups');
}

export async function removeMember(groupId: string, userId: string): Promise<ActionResult> {
  try {
    const { supabase } = await actionUser();
    const { error } = await supabase.from('group_members').delete().eq('group_id', uuid.parse(groupId)).eq('user_id', uuid.parse(userId));
    if (error) throw error;
    revalidatePath(`/groups/${groupId}`);
    return { ok: true, message: 'Member removed' };
  } catch (e) { return fail(e); }
}
