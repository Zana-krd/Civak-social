// GET /api/cron-verify-reminder — once a day (Vercel Cron, 14:30 UTC, before the purge at 16:00 UTC). Needs env CRON_SECRET as a Bearer token (Vercel sends it by itself).
// Warning ladder for members who never confirmed their E-Mail (needs verify_ladder.sql):
//   created 2 days ago (5 left) -> warning 1 · 4 days (3 left) -> warning 2 · 6 days (1 left) -> FINAL warning ("deleted after 24 hours").
// One mail per member per stage, only the highest stage that is due. The FINAL warning is held back until PURGE_UNVERIFIED=1 is set
// (otherwise it would threaten a deletion that does not happen). The purge never deletes before the final warning is 24 hours old.
// ?dry=1 -> nothing is sent.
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
  const finalAllowed = process.env.PURGE_UNVERIFIED === '1';
  const admin = createClient(url, service, { auth: { persistSession: false } });
  const due = await admin.rpc('verify_ladder_due');
  if (due.error) return Response.json({ error: 'db', message: due.error.message }, { status: 500 });
  const rows = ((due.data as any[]) || []).slice(0, 100);
  const byStage = (n: number) => rows.filter((r) => Number(r.stage) === n).length;
  if (dry) return Response.json({ ok: true, dry: true, stage1: byStage(1), stage2: byStage(2), stage3: byStage(3), final_allowed: finalAllowed });
  let sent = 0, failed = 0, held = 0;
  for (const r of rows) {
    const stage = Number(r.stage);
    if (stage === 3 && !finalAllowed) { held++; continue; }
    const res = await issueAndSend(admin, { id: r.user_id, email: r.email }, true, stage === 1 ? 5 : 3, stage === 3);
    if (!res.ok) { failed++; continue; }
    sent++;
    const now = new Date().toISOString();
    await admin.from('user_consents').update({
      verify_stage: stage, verify_reminded_at: now, ...(stage === 3 ? { verify_final_at: now } : {}),
    }).eq('user_id', r.user_id);
  }
  return Response.json({ ok: true, sent, failed, held_final: held });
}
