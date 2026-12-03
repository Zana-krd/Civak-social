// GET /api/cron-bots — called every 2 hours (.github/workflows/bots.yml). Needs env CRON_SECRET as a Bearer token.
// Each active bot posts 1..daily_max ready-made items per day, only inside the activity hours, at random runs.
import { createClient } from '@supabase/supabase-js';

export const maxDuration = 60;

const TZ_OFFSET_H = 3;          // Erbil (UTC+3)
const START_H = 9, END_H = 22;  // activity hours, Erbil local time

function hash(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret || !url || !service) return Response.json({ error: 'not_configured' }, { status: 500 });
  if ((req.headers.get('authorization') || '') !== `Bearer ${secret}`) return Response.json({ error: 'unauthorized' }, { status: 401 });
  const admin = createClient(url, service, { auth: { persistSession: false } });

  const now = new Date();
  const local = new Date(now.getTime() + TZ_OFFSET_H * 3600 * 1000); // shifted clock: read with getUTC*
  const hour = local.getUTCHours();
  const dayKey = local.toISOString().slice(0, 10);
  const dayStartUtc = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - TZ_OFFSET_H * 3600 * 1000).toISOString();
  if (hour < START_H || hour >= END_H) return Response.json({ ok: true, note: 'outside activity hours', reports: [] });
  const runsLeft = Math.max(1, Math.ceil((END_H - hour) / 2)); // runs happen every 2 hours

  const { data: bots, error } = await admin.from('bots').select('*').eq('active', true);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const reports: any[] = [];

  for (const b of (bots as any[]) || []) {
    const rep: any = { bot: b.id, kind: b.kind, lang: b.lang, posted: 0, status: 'ok' };
    try {
      const target = 1 + (hash(`${b.id}|${dayKey}`) % Number(b.daily_max || 1)); // 1..daily_max, fixed for the day
      const c = await admin.from('posts').select('id', { count: 'exact', head: true }).eq('user_id', b.account_id).gte('created_at', dayStartUtc);
      const done = c.count || 0;
      if (done >= target) { rep.status = `ok — done for today (${done}/${target})`; reports.push(rep); continue; }
      if (Math.random() > Math.min(1, (target - done) / runsLeft)) { rep.status = 'ok — skipped this run (random timing)'; reports.push(rep); continue; }

      const prof = await admin.from('profiles').select('username, full_name').eq('id', b.account_id).maybeSingle();
      if (!prof.data) throw new Error('account missing');
      const pick = await admin.from('bot_content').select('id, body').eq('kind', b.kind).eq('lang', b.lang).eq('active', true).is('used_at', null).limit(50);
      const items = (pick.data as any[]) || [];
      if (!items.length) { rep.status = 'content bank empty — add items'; await admin.from('bots').update({ last_status: rep.status }).eq('id', b.id); reports.push(rep); continue; }
      const it = items[Math.floor(Math.random() * items.length)];
      const handle = '@' + String((prof.data as any).username).replace(/^@+/, '');
      const name = (prof.data as any).full_name || (prof.data as any).username;
      const ins = await admin.from('posts').insert({ user_id: b.account_id, author_name: name, author_handle: handle, content_ku: it.body, category: 'Giştî', likes: 0 });
      if (ins.error) throw new Error(ins.error.message);
      await admin.from('bot_content').update({ used_at: now.toISOString() }).eq('id', it.id);
      await admin.from('bots').update({ last_post_at: now.toISOString(), last_status: 'ok' }).eq('id', b.id);
      rep.posted = 1;
    } catch (e: any) {
      rep.status = `error: ${String(e?.message || e)}`.slice(0, 200);
      await admin.from('bots').update({ last_status: rep.status }).eq('id', b.id);
    }
    reports.push(rep);
  }
  return Response.json({ ok: true, reports });
}
