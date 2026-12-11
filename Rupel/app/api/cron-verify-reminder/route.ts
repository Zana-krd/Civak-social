// GET /api/cron-verify-reminder — once a day (Vercel Cron). Needs env CRON_SECRET as a Bearer token (Vercel sends it by itself).
// Mails ONE reminder (with a fresh code + link) to members who are still unverified after 2 days. Never twice (user_consents.verify_reminded_at).
// ?dry=1 -> nothing is sent. Needs the SQL in email_grace.sql and the same env as /api/email-verify.
import { createClient } from '@supabase/supabase-js';
import { issueAndSend } from '../../../lib/emailVerify';

export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret || !url || !service) return Response.json({ error: 'not_configured' }, { status: 500 });
  if ((req.headers.get('authorization') || '') !== `Bearer ${secret}`) return Response.json({ error: 'unauthorized' }, { status: 401 });
  const dry = new URL(req.url).searchParams.get('dry') === '1';
  const admin = createClient(url, service, { auth: { persistSession: false } });
  const due = await admin.rpc('email_verify_due');
  if (due.error) return Response.json({ error: 'db', message: due.error.message }, { status: 500 });
  const rows = ((due.data as any[]) || []).slice(0, 100);
  if (dry) return Response.json({ ok: true, dry: true, would_send: rows.length });
  let sent = 0, failed = 0;
  for (const r of rows) {
    const res = await issueAndSend(admin, { id: r.user_id, email: r.email }, true);
    if (res.ok) {
      sent++;
      await admin.from('user_consents').update({ verify_reminded_at: new Date().toISOString() }).eq('user_id', r.user_id);
    } else failed++;
  }
  return Response.json({ ok: true, sent, failed });
}
