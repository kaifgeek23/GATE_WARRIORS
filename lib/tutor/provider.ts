import 'server-only';

export type ChatMessage = { role: 'user' | 'assistant'; content: string };
export interface LLMRequest { system: string; messages: ChatMessage[]; image?: { mediaType: string; base64: string } | null; maxTokens?: number }

export function aiConfig() {
  const provider = (process.env.AI_PROVIDER ?? 'anthropic').toLowerCase();
  if (provider === 'openai') {
    return { provider, key: process.env.OPENAI_API_KEY ?? '', model: process.env.AI_MODEL || 'gpt-4o-mini', baseUrl: (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '') };
  }
  return { provider: 'anthropic', key: process.env.ANTHROPIC_API_KEY ?? '', model: process.env.AI_MODEL || 'claude-sonnet-5-5', baseUrl: 'https://api.anthropic.com/v1' };
}

export const isAIConfigured = () => aiConfig().key.length > 10;

/** Calls the configured LLM. Keys stay on the server; throws with a readable message on failure. */
export async function complete(req: LLMRequest): Promise<string> {
  const cfg = aiConfig();
  if (!cfg.key) throw new Error('AI provider is not configured');
  const msgs = req.messages.slice(-12);
  const signal = AbortSignal.timeout(60000);

  if (cfg.provider === 'anthropic') {
    const messages = msgs.map((m, i) => {
      if (i === msgs.length - 1 && m.role === 'user' && req.image) {
        return { role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: req.image.mediaType, data: req.image.base64 } }, { type: 'text', text: m.content }] };
      }
      return { role: m.role, content: m.content };
    });
    const res = await fetch(`${cfg.baseUrl}/messages`, {
      method: 'POST', signal,
      headers: { 'content-type': 'application/json', 'x-api-key': cfg.key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: cfg.model, max_tokens: req.maxTokens ?? 1800, system: req.system, messages }),
    });
    const json: any = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json?.error?.message ?? `AI request failed (${res.status})`);
    return (json.content ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('\n').trim();
  }

  const messages: any[] = [{ role: 'system', content: req.system }, ...msgs.map((m, i) => {
    if (i === msgs.length - 1 && m.role === 'user' && req.image) {
      return { role: 'user', content: [{ type: 'text', text: m.content }, { type: 'image_url', image_url: { url: `data:${req.image.mediaType};base64,${req.image.base64}` } }] };
    }
    return m;
  })];
  const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: 'POST', signal,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${cfg.key}` },
    body: JSON.stringify({ model: cfg.model, max_tokens: req.maxTokens ?? 1800, messages }),
  });
  const json: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error?.message ?? `AI request failed (${res.status})`);
  return String(json.choices?.[0]?.message?.content ?? '').trim();
}
