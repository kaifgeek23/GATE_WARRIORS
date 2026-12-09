import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

/** Called by Vercel Cron (see vercel.json). Protected by CRON_SECRET. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const db = createAdminClient();
    const [n, e] = await Promise.all([db.rpc('generate_daily_notifications'), db.rpc('expire_stale_mock_attempts')]);
    if (n.error || e.error) throw n.error ?? e.error;
    return NextResponse.json({ notifications: n.data, expiredAttempts: e.data });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String((err as any)?.message ?? err) }, { status: 500 });
  }
}
