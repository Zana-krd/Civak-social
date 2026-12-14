// GET /api/cron-bots — called every 2 hours (.github/workflows/bots.yml). Needs env CRON_SECRET as a Bearer token.
// Each run lets ONE bot post (round robin, alternating dialects), only inside the activity hours; each bot posts 1..daily_max items per day.
import { createClient } from '@supabase/supabase-js';

export const maxDuration = 60;

const TZ_OFFSET_H = 3;          // Erbil (UTC+3)
const START_H = 9, END_H = 22;  // activity hours, Erbil local time

// Language of a post = the script of its own text (same rule as the feed): Arabic script = Soranî, Latin = Kurmancî.
function langOf(body: string): 'ku' | 'so' | null {
  const text = String(body || '').replace(/https?:\/\/\S+|www\.\S+/gi, ' ').replace(/\[\[img:[^\]]*\]\]/g, ' ').replace(/\[\[song:[^\]]*\]\]/g, ' ');
  const ar = (text.match(/[\u0600-\u06FF\u0750-\u077F]/g) || []).length;
  const lat = (text.match(/[A-Za-z\u00C0-\u024F]/g) || []).length;
  return ar + lat > 0 ? (ar > lat ? 'so' : 'ku') : null;
}

// Welcome texts (one is picked at random). Review with a native speaker.
const WELCOME: Record<'ku' | 'so', string[]> = {
  ku: ['Bi xêr hatî Rûpelê! 🌿 Em kêfxweş in ku tu bi me re yî.', 'Silav û bi xêr hatî! ✨ Em li benda postên te yên din in.', 'Rûpel bi te xweştir bû! 🌸 Bi xêr hatî.'],
  so: ['بەخێربێیت بۆ ڕووپەل! 🌿 دڵخۆشین کە لەگەڵمانیت.', 'سڵاو و بەخێربێیت! ✨ چاوەڕێی نووسینەکانی دیکەتین.', 'ڕووپەل بە تۆ جوانتر بوو! 🌸 بەخێربێیت.'],
};

const MAX_LIKES_PER_RUN = 2;
const LIKE_CHANCE = 0.75;           // not every post gets a like, so it looks natural
const MIN_AGE_MIN = 15;             // react only to posts at least 15 minutes old
const MAX_AGE_H = 24;               // likes only on posts from the last 24 hours
const WELCOME_WINDOW_H = 72;        // welcome a member whose very first post is at most 72 hours old

// Reactions of the declared bot accounts: likes on human posts (matching dialect, at most ONE bot like per post, never on reported posts)
// and one welcome comment per new member under their first post. Never reacts to bots, official accounts or other bots' content.
async function react(admin: any, bots: any[], now: Date) {
  const out: any = { likes: 0, welcomed: 0, notes: [] as string[] };
  try {
    if (!bots.length) return out;
    const allBots = await admin.from('bots').select('account_id');
    const botIds = new Set<string>(((allBots.data as any[]) || []).map((b) => String(b.account_id)));
    for (const b of bots) botIds.add(String(b.account_id));
    const off = await admin.from('profiles').select('id').eq('official', true);
    const skipAuthors = new Set<string>([...botIds, ...((off.data as any[]) || []).map((r) => String(r.id))]);
    const byLang = (l: 'ku' | 'so') => bots.filter((b) => b.lang === l);
    const sinceIso = new Date(now.getTime() - Math.max(MAX_AGE_H, WELCOME_WINDOW_H) * 3600 * 1000).toISOString();
    const maxIso = new Date(now.getTime() - MIN_AGE_MIN * 60 * 1000).toISOString();

    const pr = await admin.from('posts').select('id, user_id, content_ku, author_name, author_handle, created_at')
      .gte('created_at', sinceIso).lte('created_at', maxIso).not('user_id', 'is', null).order('created_at', { ascending: true }).limit(300);
    const posts = (((pr.data as any[]) || []).filter((p) => !skipAuthors.has(String(p.user_id))));
    if (!posts.length) return out;

    // safety: skip anything that has been reported, and accounts that are deactivated or reported
    const ids = posts.map((p) => String(p.id));
    const rep = await admin.from('reports').select('target_type, target_id, target_user_id').eq('target_type', 'post').in('target_id', ids);
    const badPosts = new Set<string>(((rep.data as any[]) || []).map((r) => String(r.target_id)));
    const repAcc = await admin.from('reports').select('target_id').eq('target_type', 'account');
    const badUsers = new Set<string>(((repAcc.data as any[]) || []).map((r) => String(r.target_id)));
    const deact = await admin.from('account_state').select('user_id').gt('deactivated_until', now.toISOString());
    for (const r of ((deact.data as any[]) || [])) badUsers.add(String(r.user_id));
    const ok = (p: any) => !badPosts.has(String(p.id)) && !badUsers.has(String(p.user_id));

    // ---- likes ----
    const recent = posts.filter((p) => ok(p) && Date.parse(p.created_at) >= now.getTime() - MAX_AGE_H * 3600 * 1000);
    if (recent.length) {
      const lk = await admin.from('post_likes').select('post_id, user_id').in('post_id', recent.map((p) => p.id));
      const hasBotLike = new Set<string>();
      for (const r of ((lk.data as any[]) || [])) if (botIds.has(String(r.user_id))) hasBotLike.add(String(r.post_id));
      const cands = recent.filter((p) => !hasBotLike.has(String(p.id)) && langOf(p.content_ku) && byLang(langOf(p.content_ku)!).length);
      for (const p of cands.sort(() => Math.random() - 0.5)) {
        if (out.likes >= MAX_LIKES_PER_RUN) break;
        if (Math.random() > LIKE_CHANCE) continue;
        const pool = byLang(langOf(p.content_ku)!);
        const bot = pool[Math.floor(Math.random() * pool.length)];
        const r = await admin.rpc('bot_like', { p_bot_account: bot.account_id, p_post: p.id });
        if (r.error) { out.notes.push(`like: ${r.error.message}`.slice(0, 120)); break; }
        if (r.data) out.likes++;
      }
    }

    // ---- welcome: one per run, under the member's FIRST post ever ----
    const firstByUser = new Map<string, any>();
    for (const p of posts) if (!firstByUser.has(String(p.user_id))) firstByUser.set(String(p.user_id), p);
    const users = [...firstByUser.keys()].filter((u) => !badUsers.has(u));
    if (users.length) {
      const wl = await admin.from('bot_welcomes').select('user_id').in('user_id', users);
      const welcomed = new Set<string>(((wl.data as any[]) || []).map((r) => String(r.user_id)));
      const older = await admin.from('posts').select('user_id').in('user_id', users).lt('created_at', new Date(now.getTime() - WELCOME_WINDOW_H * 3600 * 1000).toISOString());
      const notNew = new Set<string>(((older.data as any[]) || []).map((r) => String(r.user_id)));
      for (const u of users) {
        if (welcomed.has(u) || notNew.has(u)) continue;
        const p = firstByUser.get(u);
        if (!ok(p)) continue;
        const lang = langOf(p.content_ku);
        if (!lang) continue;
        const pool = byLang(lang);
        if (!pool.length) continue;
        const bot = pool[Math.floor(Math.random() * pool.length)];
        const bp = await admin.from('profiles').select('username, full_name').eq('id', bot.account_id).maybeSingle();
        if (!bp.data) continue;
        const text = WELCOME[lang][Math.floor(Math.random() * WELCOME[lang].length)];
        // log first: the primary key guarantees one welcome per member even if two runs overlap
        const lg = await admin.from('bot_welcomes').insert({ user_id: u, bot_account_id: bot.account_id, post_id: p.id });
        if (lg.error) continue;
        const handle = '@' + String((bp.data as any).username).replace(/^@+/, '');
        const name = (bp.data as any).full_name || (bp.data as any).username;
        const cm = await admin.from('comments').insert({ post_id: p.id, user_id: bot.account_id, author_name: name, author_handle: handle, content: text });
        if (cm.error) { await admin.from('bot_welcomes').delete().eq('user_id', u); out.notes.push(`welcome: ${cm.error.message}`.slice(0, 120)); break; }
        await admin.from('notifications').insert({ recipient_id: u, actor_id: bot.account_id, type: 'comment', post_id: p.id, message: text.slice(0, 60), is_read: false });
        out.welcomed++;
        break; // one welcome per run
      }
    }
  } catch (e: any) {
    out.notes.push(`error: ${String(e?.message || e)}`.slice(0, 160));
  }
  return out;
}

function hash(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret || !url || !service) return Response.json({ error: 'not_configured' }, { status: 500 });
  if ((req.headers.get('authorization') || '') !== `Bearer ${secret}`) return Response.json({ error: 'unauthorized' }, { status: 401 });
  const admin = createClient(url, service, { auth: { persistSession: false } });
  try { const ps = await admin.from('site_settings').select('value').eq('key', 'bots_paused').maybeSingle(); if (ps.data && (ps.data as any).value === true) return Response.json({ ok: true, paused: true }); } catch {}

  const now = new Date();
  const local = new Date(now.getTime() + TZ_OFFSET_H * 3600 * 1000); // shifted clock: read with getUTC*
  const hour = local.getUTCHours();
  const dayKey = local.toISOString().slice(0, 10);
  const dayStartUtc = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - TZ_OFFSET_H * 3600 * 1000).toISOString();
  if (hour < START_H || hour >= END_H) return Response.json({ ok: true, note: 'outside activity hours', reports: [] });

  const { data: bots, error } = await admin.from('bots').select('*').eq('active', true).neq('kind', 'photo'); // photo bots post through /api/cron-photo-bot
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const list = (bots as any[]) || [];

  // Round robin: each run lets exactly ONE bot post, so bots never post together.
  // Who is next: a bot that has not reached today's target; prefer the other dialect than the last post overall, then the one that waited longest.
  const todayCount = new Map<string, number>();
  for (const b of list) {
    const c = await admin.from('posts').select('id', { count: 'exact', head: true }).eq('user_id', b.account_id).gte('created_at', dayStartUtc);
    todayCount.set(b.id, c.count || 0);
  }
  const targetOf = (b: any) => 1 + (hash(`${b.id}|${dayKey}`) % Number(b.daily_max || 1)); // 1..daily_max, fixed for the day
  const t = (b: any) => (b.last_post_at ? Date.parse(b.last_post_at) : 0);
  const lastLang = [...list].sort((a, b) => t(b) - t(a))[0]?.lang;
  const due = list
    .filter((b) => (todayCount.get(b.id) || 0) < targetOf(b))
    .sort((a, b) => (Number(a.lang === lastLang) - Number(b.lang === lastLang)) || (t(a) - t(b)) || String(a.created_at).localeCompare(String(b.created_at)));

  const reports: any[] = [];
  if (!due.length) return Response.json({ ok: true, note: 'all bots are done for today', reports, reactions: await react(admin, list, now) });

  // try the first due bot; if its bank is empty, move to the next one so the run is not wasted
  for (const b of due) {
    const rep: any = { bot: b.id, kind: b.kind, lang: b.lang, posted: 0, status: 'ok' };
    try {
      const prof = await admin.from('profiles').select('username, full_name').eq('id', b.account_id).maybeSingle();
      if (!prof.data) throw new Error('account missing');
      const pick = await admin.from('bot_content').select('id, body').eq('kind', b.kind).eq('lang', b.lang).eq('active', true).is('used_at', null).limit(50);
      const items = (pick.data as any[]) || [];
      if (!items.length) {
        rep.status = 'content bank empty — add items';
        await admin.from('bots').update({ last_status: rep.status }).eq('id', b.id);
        reports.push(rep);
        continue;
      }
      const it = items[Math.floor(Math.random() * items.length)];
      const handle = '@' + String((prof.data as any).username).replace(/^@+/, '');
      const name = (prof.data as any).full_name || (prof.data as any).username;
      const ins = await admin.from('posts').insert({ user_id: b.account_id, author_name: name, author_handle: handle, content_ku: it.body, category: 'Giştî', likes: 0 });
      if (ins.error) throw new Error(ins.error.message);
      await admin.from('bot_content').update({ used_at: now.toISOString() }).eq('id', it.id);
      await admin.from('bots').update({ last_post_at: now.toISOString(), last_status: 'ok' }).eq('id', b.id);
      rep.posted = 1;
      reports.push(rep);
      break; // one post per run
    } catch (e: any) {
      rep.status = `error: ${String(e?.message || e)}`.slice(0, 200);
      await admin.from('bots').update({ last_status: rep.status }).eq('id', b.id);
      reports.push(rep);
    }
  }
  return Response.json({ ok: true, reports, reactions: await react(admin, list, now) });
}
