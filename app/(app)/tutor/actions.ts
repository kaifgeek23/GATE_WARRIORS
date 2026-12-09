'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { actionUser } from '@/lib/auth';

export async function deleteConversation(id: string) {
  const { supabase, user } = await actionUser();
  await supabase.from('ai_conversations').delete().eq('id', z.string().uuid().parse(id)).eq('user_id', user.id);
  redirect('/tutor');
}
