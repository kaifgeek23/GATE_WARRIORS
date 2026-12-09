import { isSupabaseConfigured } from '@/lib/env';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default function SetupPage() {
  if (isSupabaseConfigured()) redirect('/');
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="page-title">Configuration needed</h1>
      <p className="page-sub">GATE Warriors needs a Supabase project before anything can work. Nothing is faked: until it is configured, every page redirects here.</p>
      <ol className="mt-8 list-decimal space-y-3 pl-5 text-sm leading-relaxed">
        <li>Create a project at supabase.com.</li>
        <li>Run the SQL files in <code className="rounded bg-muted px-1">supabase/migrations/</code> in order, then <code className="rounded bg-muted px-1">supabase/seed.sql</code> (SQL editor or <code className="rounded bg-muted px-1">supabase db push</code>).</li>
        <li>Copy <code className="rounded bg-muted px-1">.env.example</code> to <code className="rounded bg-muted px-1">.env.local</code> and fill in <code className="rounded bg-muted px-1">NEXT_PUBLIC_SUPABASE_URL</code> and <code className="rounded bg-muted px-1">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>.</li>
        <li>Restart <code className="rounded bg-muted px-1">npm run dev</code>.</li>
      </ol>
      <p className="mt-8 text-sm text-muted-foreground">See README.md for Google sign-in, the AI tutor and scheduled reminders.</p>
    </main>
  );
}
