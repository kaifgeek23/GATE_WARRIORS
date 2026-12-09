import * as Icons from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { AvatarUpload, NotificationForm, PasswordForm, ProfileForm } from './forms';

export const metadata = { title: 'Profile & Settings' };
const icon = (n: string) => ((Icons as any)[n.split('-').map((s) => s[0].toUpperCase() + s.slice(1)).join('')] ?? Icons.Trophy) as Icons.LucideIcon;

export default async function Settings() {
  const { supabase, profile, user } = await requireUser();
  const [{ data: subjects }, { data: achievements }, { data: mine }] = await Promise.all([
    supabase.from('subjects').select('id, name').eq('branch_code', profile.branch_code).order('sort_order'),
    supabase.from('achievements').select('*').order('sort_order'),
    supabase.from('user_achievements').select('achievement_id, earned_at').eq('user_id', profile.id),
  ]);
  const earned = new Map((mine ?? []).map((m) => [m.achievement_id, m.earned_at]));
  return (
    <div className="space-y-6">
      <div><h1 className="page-title">Profile &amp; Settings</h1><p className="page-sub">{user.email} · {profile.role}</p></div>
      <Card id="achievements"><CardHeader><CardTitle>Achievements</CardTitle><CardDescription>{earned.size} of {(achievements ?? []).length} unlocked</CardDescription></CardHeader>
        <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {(achievements ?? []).map((a) => { const I = icon(a.icon); const got = earned.get(a.id); return (
            <div key={a.id} className={cn('rounded-lg border p-3 text-center', got ? 'border-warning/50 bg-warning/10' : 'opacity-50 grayscale')} title={a.description}>
              <I className={cn('mx-auto h-7 w-7', got ? 'text-warning' : 'text-muted-foreground')} />
              <div className="mt-2 text-sm font-semibold">{a.name}</div><div className="text-[11px] text-muted-foreground">{got ? `Earned ${new Date(got).toLocaleDateString('en-IN')}` : a.description}</div>
            </div>); })}
        </CardContent></Card>
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <Card><CardHeader><CardTitle>Profile</CardTitle></CardHeader><CardContent className="space-y-6"><AvatarUpload userId={profile.id} name={profile.full_name} url={profile.avatar_url} /><ProfileForm profile={profile} subjects={subjects ?? []} /></CardContent></Card>
        <div className="space-y-6">
          <Card><CardHeader><CardTitle>Notifications</CardTitle><CardDescription>In-app reminders generated daily.</CardDescription></CardHeader><CardContent><NotificationForm prefs={profile.notification_prefs} /></CardContent></Card>
          <Card><CardHeader><CardTitle>Password</CardTitle></CardHeader><CardContent><PasswordForm /></CardContent></Card>
        </div>
      </div>
    </div>
  );
}
