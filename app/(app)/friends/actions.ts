'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { actionUser, fail, type ActionResult } from '@/lib/auth';

const uuid = z.string().uuid();

export async function sendFriendRequest(userId: string): Promise<ActionResult> {
  try {
    const { supabase, user } = await actionUser();
    const to = uuid.parse(userId);
    if (to === user.id) throw new Error('You cannot add yourself');
    const { error } = await supabase.from('friendships').insert({ requester_id: user.id, addressee_id: to });
    if (error) throw new Error(error.code === '23505' ? 'A request already exists between you two' : error.message);
    revalidatePath('/friends');
    return { ok: true, message: 'Friend request sent' };
  } catch (e) { return fail(e); }
}

export async function respondFriendRequest(id: string, accept: boolean): Promise<ActionResult> {
  try {
    const { supabase, user } = await actionUser();
    const { error } = await supabase.from('friendships').update({ status: accept ? 'accepted' : 'declined', responded_at: new Date().toISOString() }).eq('id', uuid.parse(id)).eq('addressee_id', user.id);
    if (error) throw error;
    revalidatePath('/friends'); revalidatePath('/leaderboard');
    return { ok: true, message: accept ? 'You are now study friends' : 'Request declined' };
  } catch (e) { return fail(e); }
}

export async function removeFriend(id: string): Promise<ActionResult> {
  try {
    const { supabase } = await actionUser();
    const { error } = await supabase.from('friendships').delete().eq('id', uuid.parse(id));
    if (error) throw error;
    revalidatePath('/friends'); revalidatePath('/leaderboard');
    return { ok: true, message: 'Removed' };
  } catch (e) { return fail(e); }
}
