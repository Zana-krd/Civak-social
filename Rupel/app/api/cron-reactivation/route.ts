// GET /api/cron-reactivation — once a day (Vercel Cron). Needs env CRON_SECRET as a Bearer token. Needs reactivation.sql.
// Sends ONE "we miss you" mail (max 20 a day) to confirmed members who have been quiet for 10-60 days. Never twice to the same member.
// ?dry=1 -> nothing is sent, the answer only counts.
import { createClient } from '@supabase/supabase-js';
import { sendReactivation } from '../../../lib/reactivation';

export const maxDuration = 60;
const DAILY_MAX = 20;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret || !url || !service) return Response.json({ error: 'not_configured' }, { status: 500 });
  if ((req.headers.get('authorization') || '') !== `Bearer ${secret}`) return Response.json({ error: 'unauthorized' }, { status: 401 });
  const dry = new URL(req.url).searchParams.get('dry') === '1';
  const admin = createClient(url, service, { auth: { persistSession: false } });
  const due = await admin.rpc('reactivation_due');
  if (due.error) return Response.json({ error: 'db', message: due.error.message + ' (run reactivation.sql)' }, { status: 500 });
  const rows = ((due.data as any[]) || []);
  if (dry) return Response.json({ ok: true, dry: true, due: rows.length, today: Math.min(rows.length, DAILY_MAX) });

  const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const bots = await admin.from('bots').select('account_id');
  const botIds = new Set(((bots.data as any[]) || []).map((b) => String(b.account_id)));
  const pr = await admin.from('posts').select('user_id').gte('created_at', since).limit(2000);
  const newPosts = ((pr.data as any[]) || []).filter((p) => p.user_id && !botIds.has(String(p.user_id))).length;

  let sent = 0, failed = 0;
  for (const r of rows.slice(0, DAILY_MAX)) {
    const prof = await admin.from('profiles').select('full_name, username').eq('id', r.user_id).maybeSingle();
    const name = String((prof.data as any)?.full_name || (prof.data as any)?.username || '');
    // mark first: one try per member, never retried forever
    await admin.from('user_consents').update({ reactivation_sent_at: new Date().toISOString() }).eq('user_id', r.user_id);
    const res = await sendReactivation({ id: r.user_id, email: r.email }, name, newPosts);
    if (res.ok) sent++; else failed++;
  }
  return Response.json({ ok: true, due: rows.length, sent, failed });
}
