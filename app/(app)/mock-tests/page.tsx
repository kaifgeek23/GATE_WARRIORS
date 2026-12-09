import Link from 'next/link';
import { CalendarClock, Clock, Lock, Timer, Trophy } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { pct } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { LineSeriesChart } from '@/components/charts/charts';

export const metadata = { title: 'Mock Tests' };

export default async function MockTests() {
  const { supabase, profile } = await requireUser();
  const [{ data: tests }, { data: attempts }] = await Promise.all([
    supabase.from('mock_tests').select('*, mock_test_questions(count)').eq('status', 'published').eq('branch_code', profile.branch_code).order('available_from', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }),
    supabase.from('mock_test_attempts').select('*, mock_tests(title)').eq('user_id', profile.id).order('started_at', { ascending: false }),
  ]);
  const now = new Date();
  const finished = (attempts ?? []).filter((a) => a.status !== 'in_progress').reverse();
  const trend = finished.map((a, i) => ({ test: `#${i + 1}`, score: Math.round((1000 * Number(a.score)) / Number(a.max_score || 1)) / 10 }));
  return (
    <div className="space-y-6">
      <div><h1 className="page-title">Mock Tests</h1><p className="page-sub">GATE-style simulator: question palette, mark for review, countdown, auto-submit, and negative marking — scored on the server.</p></div>
      {trend.length > 1 && <Card><CardHeader><CardTitle>Your mock scores</CardTitle><CardDescription>Percentage of total marks, in order taken</CardDescription></CardHeader><CardContent><LineSeriesChart data={trend} x="test" series={[{ key: 'score', name: 'Score' }]} unit="%" yMax={100} /></CardContent></Card>}
      {(tests ?? []).length === 0 ? <EmptyState icon={Timer} title="No mock tests published yet">Editors schedule weekly tests from the admin panel. You will get a notification when one opens.</EmptyState> : (
        <div className="grid gap-4 md:grid-cols-2">
          {(tests ?? []).map((t: any) => {
            const mine = (attempts ?? []).filter((a) => a.mock_test_id === t.id);
            const open = mine.find((a) => a.status === 'in_progress' && new Date(a.deadline_at) > now);
            const done = mine.filter((a) => a.status !== 'in_progress');
            const ranked = done.find((a) => a.is_ranked);
            const notYet = t.available_from && new Date(t.available_from) > now;
            const closed = t.available_until && new Date(t.available_until) < now;
            return (
              <Card key={t.id} className={t.is_weekly && !closed ? 'border-primary/40' : ''}>
                <CardHeader>
                  <div className="flex flex-wrap gap-2">{t.is_weekly && <Badge>Weekly</Badge>}{notYet && <Badge variant="outline"><Lock /> Opens {new Date(t.available_from).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</Badge>}{closed && <Badge variant="outline">Ranking closed</Badge>}</div>
                  <CardTitle className="mt-2">{t.title}</CardTitle>{t.description && <CardDescription>{t.description}</CardDescription>}
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                    <span className="inline-flex items-center gap-1"><Clock className="h-4 w-4" />{t.duration_min} min</span>
                    <span>{t.mock_test_questions?.[0]?.count ?? 0} questions</span><span>{Number(t.total_marks)} marks</span>
                    {t.available_until && <span className="inline-flex items-center gap-1"><CalendarClock className="h-4 w-4" />Ranked until {new Date(t.available_until).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>}
                  </div>
                  {ranked && <p className="mt-3 inline-flex items-center gap-1.5 text-sm"><Trophy className="h-4 w-4 text-warning" /> Ranked score: <strong>{Number(ranked.score)}</strong>/{Number(ranked.max_score)} ({pct(Number(ranked.score), Number(ranked.max_score))}%)</p>}
                  <div className="mt-4 flex flex-wrap gap-2">
                    {open ? <Button asChild><Link href={`/mock-tests/attempt/${open.id}`}>Resume test</Link></Button>
                      : !notYet && <Button asChild variant={done.length ? 'outline' : 'default'}><Link href={`/mock-tests/${t.id}`}>{done.length ? 'Re-attempt (practice)' : 'Start test'}</Link></Button>}
                    {done.slice(0, 3).map((a, i) => <Button key={a.id} asChild variant="ghost" size="sm"><Link href={`/mock-tests/result/${a.id}`}>Analysis {done.length > 1 ? `#${done.length - i}` : ''}</Link></Button>)}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
