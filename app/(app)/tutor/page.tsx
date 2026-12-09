import Link from 'next/link';
import { AlertTriangle, MessageSquare, Plus, Trash2 } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { isAIConfigured, aiConfig } from '@/lib/tutor/provider';
import { relTime } from '@/lib/dates';
import { cn, sp } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { TutorChat } from './chat';
import { deleteConversation } from './actions';

export const metadata = { title: 'AI Tutor' };

export default async function TutorPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const c = sp((await searchParams).c);
  const { supabase, profile } = await requireUser();
  const configured = isAIConfigured();
  const { data: convs } = await supabase.from('ai_conversations').select('id, title, level, updated_at').eq('user_id', profile.id).order('updated_at', { ascending: false }).limit(50);
  const current = /^[0-9a-f-]{36}$/.test(c) ? (convs ?? []).find((x) => x.id === c) : undefined;
  const { data: msgs } = current ? await supabase.from('ai_messages').select('id, role, content, sources, had_image').eq('conversation_id', current.id).order('created_at') : { data: [] as any[] };
  return (
    <div className="space-y-4">
      <div><h1 className="page-title">AI Tutor</h1><p className="page-sub">Concept explanations, step-by-step solving, practice generation and revision help — tuned to your weak topics.</p></div>
      {!configured && (
        <div className="flex items-start gap-3 rounded-lg border border-warning/40 bg-warning/10 p-4 text-sm" role="status">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
          <div><p className="font-semibold">The AI tutor is not configured on this deployment.</p>
            <p className="mt-1 text-muted-foreground">An administrator needs to set <code>AI_PROVIDER</code> ({aiConfig().provider}) and <code>{aiConfig().provider === 'openai' ? 'OPENAI_API_KEY' : 'ANTHROPIC_API_KEY'}</code> on the server. Until then, messages cannot be sent — nothing here is simulated.</p></div>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
        <aside className="space-y-1">
          <Button asChild variant="outline" className="mb-2 w-full"><Link href="/tutor"><Plus /> New conversation</Link></Button>
          {(convs ?? []).map((x) => (
            <div key={x.id} className={cn('group flex items-center rounded-md', x.id === current?.id ? 'bg-accent' : 'hover:bg-muted')}>
              <Link href={`/tutor?c=${x.id}`} className="min-w-0 flex-1 px-3 py-2"><div className="flex items-center gap-2 truncate text-sm"><MessageSquare className="h-3.5 w-3.5 shrink-0" />{x.title}</div><div className="text-[11px] text-muted-foreground">{relTime(x.updated_at)}</div></Link>
              <form action={deleteConversation.bind(null, x.id)}><button className="p-2 text-muted-foreground opacity-0 hover:text-danger group-hover:opacity-100" aria-label="Delete conversation"><Trash2 className="h-3.5 w-3.5" /></button></form>
            </div>
          ))}
        </aside>
        <TutorChat key={current?.id ?? 'new'} conversationId={current?.id ?? null} initialLevel={current?.level ?? 'gate'} configured={configured}
          initial={(msgs ?? []).map((m: any) => ({ id: m.id, role: m.role, content: m.content, sources: m.sources, hadImage: m.had_image }))} />
      </div>
    </div>
  );
}
