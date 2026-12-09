import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const db = createAdminClient();
    const [w, s] = await Promise.all([db.rpc('award_weekly_winners'), db.rpc('generate_weekly_summaries')]);
    if (w.error || s.error) throw w.error ?? s.error;
    return NextResponse.json({ winners: w.data, summaries: s.data });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String((err as any)?.message ?? err) }, { status: 500 });
  }
}
