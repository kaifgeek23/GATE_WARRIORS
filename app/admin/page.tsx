import { Activity, AlertTriangle, BadgeCheck, FileQuestion, Timer, Users } from 'lucide-react';
import { requireStaff } from '@/lib/auth';
import { fmtDate } from '@/lib/dates';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatCard } from '@/components/stat-card';
import { BarSeriesChart } from '@/components/charts/charts';

export default async function AdminOverview() {
  const { supabase } = await requireStaff();
  const { data, error } = await supabase.rpc('admin_overview');
  if (error) return <p className="text-danger">{error.message}</p>;
  const o: any = data;
  return (
    <div className="space-y-6">
      <h1 className="page-title">Platform overview</h1>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <StatCard icon={Users} label="Students" value={o.students} />
        <StatCard icon={Activity} label="Active (7d)" value={o.active_7d} />
        <StatCard icon={FileQuestion} label="Questions" value={o.questions} />
        <StatCard icon={BadgeCheck} label="Verified PYQs" value={o.official_verified} />
        <StatCard icon={Timer} label="Mock attempts" value={o.mock_attempts} />
        <StatCard icon={AlertTriangle} label="Open reports" value={o.open_reports} />
      </div>
      <Card><CardHeader><CardTitle>Answers submitted per day (14 days)</CardTitle></CardHeader>
        <CardContent>{o.daily.length ? <BarSeriesChart data={o.daily.map((d: any) => ({ day: fmtDate(d.day), attempts: d.attempts, students: d.users }))} x="day" series={[{ key: 'attempts', name: 'Answers' }, { key: 'students', name: 'Active students' }]} /> : <p className="text-sm text-muted-foreground">No activity yet.</p>}</CardContent></Card>
    </div>
  );
}
