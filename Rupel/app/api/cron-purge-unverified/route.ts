// GET /api/cron-purge-unverified — once a day (Vercel Cron). Needs env CRON_SECRET (Bearer, sent by Vercel itself).
// Deletes accounts that never confirmed their e-mail within 7 days (never posted, not admin, not bot): see verified_only.sql.
// SAFE BY DEFAULT: it only LISTS what it would delete, until the env variable PURGE_UNVERIFIED=1 is set in Vercel.
import { createClient } from '@supabase/supabase-js';

export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret || !url || !service) return Response.json({ error: 'not_configured' }, { status: 500 });
  if ((req.headers.get('authorization') || '') !== `Bearer ${secret}`) return Response.json({ error: 'unauthorized' }, { status: 401 });
  const real = process.env.PURGE_UNVERIFIED === '1' && new URL(req.url).searchParams.get('dry') !== '1';
  const admin = createClient(url, service, { auth: { persistSession: false } });
  const list = await admin.rpc('unverified_expired');
  if (list.error) return Response.json({ error: 'db', message: list.error.message }, { status: 500 });
  const rows = (list.data as any[]) || [];
  const res = await admin.rpc('purge_unverified', { p_dry: !real });
  if (res.error) return Response.json({ error: 'db', message: res.error.message }, { status: 500 });
  return Response.json({
    ok: true,
    dry: !real,
    count: res.data,
    // first 50 accounts, e-mail partly hidden
    accounts: rows.slice(0, 50).map((r) => ({ id: r.user_id, email: String(r.email || '').replace(/^(.{2}).*(@.*)$/, '$1***$2'), created_at: r.created_at })),
  });
}
