import Link from 'next/link';
import { ACTIVITIES } from '@/lib/activities';
import { requireUser } from '@/lib/auth';
import { relTime } from '@/lib/dates';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export const metadata = { title: 'Learning Activities' };


export default async function Activities() {
  const { supabase, profile } = await requireUser();
  const [{ data: recent }, { count: due }] = await Promise.all([
    supabase.from('activity_attempts').select('kind, score, max_score, best_streak, created_at').eq('user_id', profile.id).order('created_at', { ascending: false }).limit(10),
    supabase.from('flashcard_reviews').select('flashcard_id', { count: 'exact', head: true }).eq('user_id', profile.id).lte('next_review_at', new Date().toISOString()),
  ]);
  return (
    <div className="space-y-6">
      <div><h1 className="page-title">Learning Activities</h1><p className="page-sub">Short, game-like revision. Every result is saved to your analytics.</p></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {ACTIVITIES.map((a) => (
          <Link key={a.kind} href={`/activities/${a.kind}`}>
            <Card className="h-full p-5 transition-all hover:-translate-y-0.5 hover:border-primary/50">
              <div className="flex items-center justify-between"><a.icon className="h-6 w-6 text-primary" />{a.kind === 'memory' && (due ?? 0) > 0 && <Badge variant="warning">{due} due</Badge>}</div>
              <h2 className="mt-4 font-display font-semibold">{a.title}</h2><p className="mt-1 text-sm text-muted-foreground">{a.body}</p>
            </Card>
          </Link>
        ))}
      </div>
      <Card><CardHeader><CardTitle>Recent results</CardTitle></CardHeader>
        <CardContent>{(recent ?? []).length === 0 ? <p className="text-sm text-muted-foreground">No activities played yet.</p> :
          <ul className="divide-y text-sm">{(recent ?? []).map((r, i) => <li key={i} className="flex justify-between py-2"><span className="capitalize">{r.kind.replace('_', ' ')}</span><span className="font-mono">{Number(r.score)}/{Number(r.max_score)}{r.best_streak ? ` · streak ${r.best_streak}` : ''} · <span className="text-muted-foreground">{relTime(r.created_at)}</span></span></li>)}</ul>}
        </CardContent></Card>
    </div>
  );
}
