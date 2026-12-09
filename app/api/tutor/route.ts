import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { complete, isAIConfigured } from '@/lib/tutor/provider';
import { retrieve } from '@/lib/tutor/retrieval';
import { systemPrompt } from '@/lib/tutor/prompt';

export const runtime = 'nodejs';
export const maxDuration = 60;

const body = z.object({
  conversationId: z.string().uuid().nullable().optional(),
  message: z.string().trim().min(1, 'Message is empty').max(6000, 'Message is too long (6000 characters max)'),
  level: z.enum(['beginner', 'intermediate', 'advanced', 'gate']).default('gate'),
  image: z.string().regex(/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/, 'Unsupported image').max(5_600_000, 'Image must be under 4 MB').nullable().optional(),
});

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  let input: z.infer<typeof body>;
  try { input = body.parse(await req.json()); } catch (e) {
    return NextResponse.json({ error: e instanceof z.ZodError ? e.issues[0].message : 'Invalid request' }, { status: 400 });
  }
  if (!isAIConfigured()) return NextResponse.json({ error: 'The AI tutor is not configured on this server. Set AI_PROVIDER and an API key (see README).', code: 'not_configured' }, { status: 503 });

  // rate limit: messages per user per rolling hour
  const limit = Math.max(1, Number(process.env.AI_RATE_LIMIT_PER_HOUR) || 30);
  const { count } = await supabase.from('ai_messages').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('role', 'user').gte('created_at', new Date(Date.now() - 3600_000).toISOString());
  if ((count ?? 0) >= limit) return NextResponse.json({ error: `Hourly limit of ${limit} questions reached. Please try again later.` }, { status: 429 });

  const { data: profile } = await supabase.from('profiles').select('full_name, prep_level').eq('id', user.id).single();
  let conversationId = input.conversationId ?? null;
  if (conversationId) {
    const { data: conv } = await supabase.from('ai_conversations').select('id').eq('id', conversationId).maybeSingle();
    if (!conv) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    await supabase.from('ai_conversations').update({ level: input.level, updated_at: new Date().toISOString() }).eq('id', conversationId);
  } else {
    const { data: conv, error } = await supabase.from('ai_conversations').insert({ user_id: user.id, title: input.message.slice(0, 60), level: input.level }).select('id').single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    conversationId = conv.id;
  }

  const [{ data: history }, { data: stats }, { data: topics }, sources] = await Promise.all([
    supabase.from('ai_messages').select('role, content').eq('conversation_id', conversationId).order('created_at', { ascending: false }).limit(10),
    supabase.rpc('my_topic_stats'),
    supabase.from('topics').select('id, name'),
    retrieve(supabase, input.message),
  ]);
  const tname = new Map((topics ?? []).map((t) => [t.id, t.name]));
  const weakTopics = ((stats as any[]) ?? []).filter((s) => s.topic_id && s.attempted >= 3 && Number(s.accuracy) < 60).map((s) => tname.get(s.topic_id)).filter(Boolean) as string[];

  await supabase.from('ai_messages').insert({ conversation_id: conversationId, user_id: user.id, role: 'user', content: input.message, had_image: !!input.image });

  let image: { mediaType: string; base64: string } | null = null;
  if (input.image) {
    const [, mediaType, base64] = input.image.match(/^data:(image\/[a-z]+);base64,(.*)$/)!;
    image = { mediaType, base64 };
  }
  try {
    const answer = await complete({
      system: systemPrompt({ level: input.level, name: profile?.full_name ?? '', prepLevel: profile?.prep_level ?? 'beginner', weakTopics, sources }),
      messages: [...(history ?? []).reverse().map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content })), { role: 'user', content: input.message }],
      image,
    });
    const used = sources.filter((s) => answer.includes(`[${s.label}]`)).map(({ label, title, href, kind }) => ({ label, title, href, kind }));
    const { data: saved } = await supabase.from('ai_messages').insert({ conversation_id: conversationId, user_id: user.id, role: 'assistant', content: answer.slice(0, 40000), sources: used }).select('id, created_at').single();
    return NextResponse.json({ conversationId, message: { id: saved?.id, role: 'assistant', content: answer, sources: used } });
  } catch (e) {
    return NextResponse.json({ conversationId, error: `The AI tutor could not answer right now: ${e instanceof Error ? e.message : 'unknown error'}` }, { status: 502 });
  }
}
