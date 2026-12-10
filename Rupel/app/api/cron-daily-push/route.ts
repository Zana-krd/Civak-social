// GET /api/cron-daily-push — call ONCE a day (Vercel Cron, 15:00 UTC = 18:00 Erbil). Needs env CRON_SECRET as a Bearer token.
// Sends a device push ("question of the day") to everyone who turned on notifications and has not posted today.
// ?dry=1 shows what would be sent, without sending and without logging the day.
// Needs: NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, SUPABASE_SERVICE_ROLE_KEY and the table from push_daily.sql.
import { createClient } from '@supabase/supabase-js';
import { sendPush } from '../../../lib/webpush';

export const maxDuration = 60;

const TZ_OFFSET_H = 3;            // Erbil (UTC+3)
const START_H = 16, END_H = 21;   // only send between 16:00 and 21:00 Erbil time

const TITLE: Record<'ku' | 'so', string> = { ku: 'Pirsa Rojê', so: 'پرسیاری ڕۆژ' };

const clean = (t: string) =>
  String(t || '')
    .replace(/\[\[(img|song|voice|stk):[^\]]*\]\]/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const prv = process.env.VAPID_PRIVATE_KEY;
  if (!secret || !url || !service) return Response.json({ error: 'not_configured' }, { status: 500 });
  if ((req.headers.get('authorization') || '') !== `Bearer ${secret}`) return Response.json({ error: 'unauthorized' }, { status: 401 });
  if (!pub || !prv) return Response.json({ skipped: 'vapid keys missing' });
  const dry = new URL(req.url).searchParams.get('dry') === '1';
  const admin = createClient(url, service, { auth: { persistSession: false } });

  const now = new Date();
  const local = new Date(now.getTime() + TZ_OFFSET_H * 3600 * 1000);
  const hour = local.getUTCHours();
  const day = local.toISOString().slice(0, 10);
  const dayStartUtc = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - TZ_OFFSET_H * 3600 * 1000).toISOString();
  if (!dry && (hour < START_H || hour >= END_H)) return Response.json({ ok: true, note: 'outside send hours' });

  // today's question per dialect: the latest post of the active "question" bot of that dialect (last 30 hours)
  const bots = await admin.from('bots').select('account_id, lang').eq('kind', 'question').eq('active', true);
  const q: Record<'ku' | 'so', { id: string; text: string } | null> = { ku: null, so: null };
  for (const b of ((bots.data as any[]) || [])) {
    const lang: 'ku' | 'so' = b.lang === 'so' ? 'so' : 'ku';
    if (q[lang]) continue;
    const since = new Date(now.getTime() - 30 * 3600 * 1000).toISOString();
    const p = await admin.from('posts').select('id, content_ku').eq('user_id', b.account_id).gte('created_at', since).order('created_at', { ascending: false }).limit(1);
    const row = (p.data as any[])?.[0];
    const text = row ? clean(row.content_ku) : '';
    if (row && text) q[lang] = { id: String(row.id), text: text.length > 110 ? text.slice(0, 107).trimEnd() + '…' : text };
  }

  // no fresh question post (e.g. question bots paused) -> send nothing and do NOT log the day, so it retries once they are back
  if (!dry && !q.ku && !q.so) return Response.json({ ok: true, note: 'no question post in the last 30h - nothing sent' });

  // one send per day
  if (!dry) {
    const lg = await admin.from('push_daily_log').insert({ day });
    if (lg.error) {
      if ((lg.error as any).code === '23505') return Response.json({ ok: true, note: 'already sent today' });
      return Response.json({ error: `log: ${lg.error.message} (run push_daily.sql)` }, { status: 500 });
    }
  }

  // people who already posted today do not need the reminder
  const posted = await admin.from('posts').select('user_id').gte('created_at', dayStartUtc).not('user_id', 'is', null);
  const skip = new Set<string>(((posted.data as any[]) || []).map((r) => String(r.user_id)));

  const subsRes = await admin.from('push_subscriptions').select('id, endpoint, p256dh, auth, lang, user_id');
  const subs = (((subsRes.data as any[]) || []).filter((s) => !skip.has(String(s.user_id)) && q[s.lang === 'so' ? 'so' : 'ku']));
  if (dry) return Response.json({ dry: true, subscribers: (subsRes.data as any[])?.length || 0, wouldSend: subs.length, question: q });

  let sent = 0;
  const dead: string[] = [];
  await Promise.all(
    subs.map(async (s: any) => {
      const lang: 'ku' | 'so' = s.lang === 'so' ? 'so' : 'ku';
      const item = q[lang];
      if (!item) return;
      const payload = { title: TITLE[lang], body: item!.text, url: `/?p=${item!.id}&reply=1`, tag: 'daily-question' };
      try {
        const status = await sendPush(s, payload, { publicKey: pub, privateKey: prv, subject: 'mailto:info@rupel.app' });
        if (status === 404 || status === 410) dead.push(s.id);
        else if (status >= 200 && status < 300) sent++;
      } catch {}
    })
  );
  if (dead.length) await admin.from('push_subscriptions').delete().in('id', dead);
  await admin.from('push_daily_log').update({ sent }).eq('day', day);
  return Response.json({ ok: true, sent, removed: dead.length, question: q });
}
