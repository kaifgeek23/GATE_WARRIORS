import Link from 'next/link';
import { Crown, Flame, Info, Medal, Trophy, UserPlus } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { cn, sp } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LinkTabs } from '@/components/ui/tabs';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';

export const metadata = { title: 'Leaderboard' };
const TABS = [
  { key: 'weekly', label: 'Weekly' }, { key: 'monthly', label: 'Monthly' }, { key: 'overall', label: 'Overall' },
  { key: 'friends', label: 'Friends' }, { key: 'consistency', label: 'Consistency' },
];

export default async function Leaderboard({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const requested = sp((await searchParams).tab);
  const tab = TABS.some((t) => t.key === requested) ? requested : 'weekly';
  const { supabase } = await requireUser();
  const period = tab === 'friends' ? 'weekly' : tab;
  const { data, error } = await supabase.rpc('leaderboard', { p_period: period, p_scope: tab === 'friends' ? 'friends' : 'global', p_limit: 100 });
  const rows = (data as any[]) ?? [];
  const me = rows.find((r) => r.is_me);
  const consistency = tab === 'consistency';
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="page-title">Leaderboard</h1><p className="page-sub">Compete on consistency and mock performance — and on beating last week&apos;s you.</p></div>
        <Button asChild variant="outline"><Link href="/friends"><UserPlus /> Friends</Link></Button>
      </div>
      <LinkTabs active={tab} tabs={TABS.map((t) => ({ ...t, href: `?tab=${t.key}` }))} />
      {me && (
        <Card className="border-primary/40 bg-accent/30 p-4">
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <span className="font-display text-2xl font-semibold">#{me.rank}</span><span>Your position</span>
            {consistency ? <span>{me.active_days} active days · {me.streak}-day streak</span> : <>
              <span>Mock: <strong>{me.mock_score ?? '—'}{me.mock_score !== null ? '%' : ''}</strong></span><span>Accuracy: <strong>{me.accuracy ?? '—'}{me.accuracy !== null ? '%' : ''}</strong></span>
              {me.improvement !== null && <span className={me.improvement >= 0 ? 'text-success' : 'text-warning'}>{me.improvement >= 0 ? '▲' : '▼'} {Math.abs(me.improvement)} pts vs previous {period === 'monthly' ? 'month' : 'week'}</span>}</>}
          </div>
          {!consistency && me.mock_score === null && <p className="mt-2 text-xs text-muted-foreground">Take this {period === 'monthly' ? "month's" : "week's"} mock test to get a mock score — that is the main ranking factor.</p>}
        </Card>
      )}
      <Card>
        <CardContent className="p-0">
          {error ? <p className="p-5 text-sm text-danger">{error.message}</p> : rows.length === 0 ? (
            <EmptyState icon={Trophy} title="No one on the board yet" className="m-5">{tab === 'friends' ? 'Add friends to compare scores.' : 'Solve questions or take the weekly mock to appear here.'}</EmptyState>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="p-3 pl-5">Rank</th><th className="p-3">Student</th>
                  {consistency ? <><th className="p-3 text-right">Active days (30d)</th><th className="p-3 pr-5 text-right">Streak</th></> : <><th className="p-3 text-right">Mock score</th><th className="p-3 text-right">Accuracy</th><th className="p-3 text-right">Solved</th><th className="p-3 pr-5 text-right">vs previous</th></>}</tr></thead>
                <tbody>{rows.map((r) => (
                  <tr key={r.user_id} className={cn('border-b last:border-0', r.is_me && 'bg-accent/40')}>
                    <td className="p-3 pl-5 font-display font-semibold">{r.rank === 1 ? <Crown className="h-5 w-5 text-warning" /> : r.rank <= 3 ? <Medal className={cn('h-5 w-5', r.rank === 2 ? 'text-muted-foreground' : 'text-warning/70')} /> : `#${r.rank}`}</td>
                    <td className="p-3"><div className="flex items-center gap-2.5"><Avatar name={r.full_name} url={r.avatar_url} size={30} /><div><div className="font-semibold">{r.full_name}{r.is_me && ' (you)'}</div><div className="text-xs text-muted-foreground">@{r.username ?? '—'}</div></div></div></td>
                    {consistency ? <><td className="p-3 text-right font-mono">{r.active_days}</td><td className="p-3 pr-5 text-right"><span className="inline-flex items-center gap-1 font-mono"><Flame className="h-3.5 w-3.5 text-warning" />{r.streak}</span></td></> : <>
                      <td className="p-3 text-right font-mono">{r.mock_score !== null ? `${r.mock_score}%` : '—'}</td>
                      <td className="p-3 text-right font-mono">{r.accuracy !== null ? `${r.accuracy}%` : '—'}</td>
                      <td className="p-3 text-right font-mono">{r.questions_solved}</td>
                      <td className={cn('p-3 pr-5 text-right font-mono', r.improvement > 0 && 'text-success', r.improvement < 0 && 'text-warning')}>{r.improvement !== null ? `${r.improvement > 0 ? '+' : ''}${r.improvement}` : '—'}</td></>}
                  </tr>))}</tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
      <Card><CardHeader><CardTitle className="flex items-center gap-2 text-sm"><Info className="h-4 w-4" />Fair ranking rules</CardTitle></CardHeader>
        <CardContent><ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          <li>Ranked by average mock score, then first-attempt accuracy, then questions solved.</li>
          <li>Only your <strong>first</strong> attempt of each mock, taken inside its window, is ranked. Re-attempts are practice.</li>
          <li>Accuracy counts only first attempts — re-solving a question, or answering after viewing its solution, never counts.</li>
          <li>Accuracy is scaled down until you have 10 first attempts in the period, so one lucky answer cannot top the board.</li>
          <li>All scoring happens on the server; scores cannot be submitted from the browser.</li>
          <li>Consistency board: days with any study activity in the last 30 days, then current streak.</li>
        </ul></CardContent></Card>
    </div>
  );
}
