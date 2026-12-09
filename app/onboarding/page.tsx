import { requireUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { Wizard } from './wizard';
import { Logo } from '@/components/layout/logo';

export const metadata = { title: 'Set up your preparation' };

export default async function OnboardingPage() {
  const { supabase, profile } = await requireUser({ allowNotOnboarded: true });
  if (profile.onboarded) redirect('/dashboard');
  const { data: subjects } = await supabase.from('subjects').select('id, name').eq('branch_code', profile.branch_code).order('sort_order');
  const suggested = (profile.full_name || 'warrior').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 18) + '_' + profile.id.slice(0, 4);
  return (
    <main className="mx-auto max-w-2xl px-5 py-10">
      <Logo />
      <Wizard subjects={subjects ?? []} defaults={{ prep_level: profile.prep_level, daily_hours: Number(profile.daily_hours), username: profile.username ?? suggested, name: profile.full_name, target_year: profile.target_year }} />
    </main>
  );
}
