// POST /api/admin-overview (Authorization: Bearer <admin access token>)
//   { action: 'badges' }   -> small counters for the sidebar
//   { action: 'overview' } -> richer numbers for the dashboard (today, 7-day composition, top members, health checks, latest items)
// Only an admin may call it. Read-only; uses the service role so it needs no new SQL. Tables that do not exist yet are skipped.
import { createClient } from '@supabase/supabase-js';

export const maxDuration = 30;

const NEWS = ['rupel_nuce', 'rupel_hawal'];
const MAIN = ['rupel_ku', 'rupel_so'];
const H = 3600 * 1000;

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !service) return Response.json({ error: 'not_configured' }, { status: 500 });
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return Response.json({ error: 'unauthorized' }, { status: 401 });
  const userClient = createClient(url, anon, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: isAdmin, error: adminErr } = await userClient.rpc('is_admin');
  if (adminErr || isAdmin !== true) return Response.json({ error: 'forbidden' }, { status: 403 });

  let body: any = {};
  try { body = await req.json(); } catch {}
  const action = String(body?.action || '');
  const admin = createClient(url, service, { auth: { persistSession: false } });
  const safe = async <T,>(f: () => PromiseLike<T>, fb: T): Promise<T> => { try { return await f(); } catch { return fb; } };

  const wl = await safe(async () => {
    const r = await admin.from('signup_waitlist').select('status');
    return r.error ? null : ((r.data as any[]) || []);
  }, null);
  const waitlistPending = wl ? wl.filter((x) => x.status !== 'accepted' && x.status !== 'rejected').length : 0;
  if (action === 'badges') return Response.json({ ok: true, waitlistPending });
  if (action === 'extras') {
    const cl = await safe(async () => { const r = await admin.from('user_clients').select('user_id,platform,pwa'); return r.error ? null : ((r.data as any[]) || []); }, null);
    const sub = await safe(async () => { const r = await admin.from('push_subscriptions').select('user_id,endpoint'); return r.error ? null : ((r.data as any[]) || []); }, null);
    const due = await safe(async () => { const r = await admin.rpc('verify_ladder_due'); return r.error ? null : ((r.data as any[]) || []); }, null);
    const exp = await safe(async () => { const r = await admin.rpc('unverified_expired'); return r.error ? null : ((r.data as any[]) || []); }, null);
    const st = await safe(async () => { const r = await admin.from('site_settings').select('key,value'); return r.error ? [] : ((r.data as any[]) || []); }, [] as any[]);
    const sv = (k: string, d: any) => { const x = (st as any[]).find((y) => y.key === k); return x ? x.value : d; };
    const per = (pred: (r: any) => boolean) => new Set((cl || []).filter(pred).map((r) => String(r.user_id))).size;
    const pushUsers = sub ? new Set(sub.map((r) => String(r.user_id))).size : null;
    const kinds = { apple: 0, fcm: 0, other: 0 };
    (sub || []).forEach((r) => { const e = String(r.endpoint); if (e.includes('web.push.apple.com')) kinds.apple++; else if (e.includes('fcm.googleapis.com')) kinds.fcm++; else kinds.other++; });
    const H3 = 3 * H, nowMs = Date.now(), loc = new Date(nowMs + H3);
    const d0 = Date.UTC(loc.getUTCFullYear(), loc.getUTCMonth(), loc.getUTCDate()) - H3;
    const iso = (t: number) => new Date(t).toISOString();
    const cnt = async (table: string, col: string, from: number, to: number) => safe(async () => { const r = await admin.from(table).select('id', { count: 'exact', head: true }).gte(col, iso(from)).lt(col, iso(to)); return r.error ? null : (r.count ?? 0); }, null as number | null);
    const [uT, uY, pT, pY, nT, nY] = await Promise.all([
      cnt('profiles', 'created_at', d0, d0 + 24 * H), cnt('profiles', 'created_at', d0 - 24 * H, d0),
      cnt('posts', 'created_at', d0, d0 + 24 * H), cnt('posts', 'created_at', d0 - 24 * H, d0),
      cnt('notifications', 'created_at', d0, d0 + 24 * H), cnt('notifications', 'created_at', d0 - 24 * H, d0),
    ]);
    const act = await safe(async () => { let n = 0; for (let pg = 1; pg <= 10; pg++) { const r = await admin.auth.admin.listUsers({ page: pg, perPage: 1000 }); const b = ((r.data?.users as any[]) || []); n += b.filter((u) => u.last_sign_in_at && Date.parse(u.last_sign_in_at) >= d0).length; if (b.length < 1000) break; } return n; }, null as number | null);
    const lastRem = await safe(async () => { const r = await admin.from('user_consents').select('verify_reminded_at').not('verify_reminded_at', 'is', null).order('verify_reminded_at', { ascending: false }).limit(1); return r.error ? null : ((r.data as any[])[0]?.verify_reminded_at || null); }, null as string | null);
    const lastNews = await safe(async () => { const r = await admin.from('news_sources').select('last_run').not('last_run', 'is', null).order('last_run', { ascending: false }).limit(1); return r.error ? null : ((r.data as any[])[0]?.last_run || null); }, null as string | null);
    const botRows = await safe(async () => { const r = await admin.from('bots').select('active,last_post_at'); return r.error ? null : ((r.data as any[]) || []); }, null as any[] | null);
    const daily = { users: [uT, uY], posts: [pT, pY], notifs: [nT, nY], active: act };
    const runs = { reminder: lastRem, news: lastNews, bots: botRows ? (botRows.map((b) => b.last_post_at).filter(Boolean).sort().pop() || null) : null };
    const botsStopped = botRows ? botRows.filter((b) => !b.active).length : 0;
    return Response.json({
      ok: true, daily, runs, botsStopped,
      systems: cl ? { known: per(() => true), ios: per((r) => r.platform === 'ios'), android: per((r) => r.platform === 'android'), desktop: per((r) => r.platform === 'desktop'), pwa: per((r) => !!r.pwa) } : null,
      push: sub ? { users: pushUsers, ...kinds } : null,
      ladder: due ? { stage1: due.filter((r) => Number(r.stage) === 1).length, stage2: due.filter((r) => Number(r.stage) === 2).length, stage3: due.filter((r) => Number(r.stage) === 3).length, expired: exp ? exp.length : 0 } : null,
      purgeOn: process.env.PURGE_UNVERIFIED === '1',
      settings: { signups_open: sv('signups_open', true) !== false, read_only: sv('read_only', false) === true, bots_paused: sv('bots_paused', false) === true, maintenance: !!(sv('maintenance', {}) || {}).on, maintenance_full: sv('maintenance', { on: false, ku: '', so: '' }) },
    });
  }
  if (action !== 'overview') return Response.json({ error: 'unknown_action' }, { status: 400 });

  const now = Date.now();
  const since7 = new Date(now - 7 * 24 * H).toISOString();
  const local = new Date(now + 3 * H); // Erbil day
  const dayStart = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - 3 * H).toISOString();

  const [posts, usersToday, commentsToday, latestUsers, usersTotal, officials, botsR, newsR] = await Promise.all([
    safe(async () => (await admin.from('posts').select('id,user_id,author_handle,author_name,content_ku,created_at').gte('created_at', since7).order('created_at', { ascending: false }).limit(3000)).data as any[] | null, null),
    safe(async () => (await admin.from('profiles').select('id', { count: 'exact', head: true }).gte('created_at', dayStart)).count, 0),
    safe(async () => (await admin.from('comments').select('id', { count: 'exact', head: true }).gte('created_at', dayStart)).count, 0),
    safe(async () => (await admin.from('profiles').select('username,full_name,created_at').order('created_at', { ascending: false }).limit(6)).data as any[] | null, null),
    safe(async () => (await admin.from('profiles').select('id', { count: 'exact', head: true })).count, 0),
    safe(async () => (await admin.from('profiles').select('id').eq('official', true)).data as any[] | null, null),
    safe(async () => { const r = await admin.from('bots').select('account_id,active,last_status,last_post_at'); return r.error ? null : (r.data as any[]); }, null),
    safe(async () => { const r = await admin.from('news_sources').select('active,last_run,last_status'); return r.error ? null : (r.data as any[]); }, null),
  ]);

  // landing page: visits vs new accounts (needs visit_stats.sql; skipped when the table does not exist)
  const day7 = new Date(now - 6 * 24 * H + 3 * H).toISOString().slice(0, 10);
  const visitsRows = await safe(async () => { const r = await admin.from('page_visits').select('day,views,uniques').eq('page', 'coming_soon').order('day'); return r.error ? null : ((r.data as any[]) || []); }, null);
  const signupsRows = await safe(async () => (await admin.from('profiles').select('created_at').limit(5000)).data as any[] | null, null);
  const sum = (rows: any[], k: string) => rows.reduce((a, r) => a + (Number(r[k]) || 0), 0);
  const v7 = (visitsRows || []).filter((r) => String(r.day) >= day7);
  const su7 = (signupsRows || []).filter((r) => String(r.created_at) >= since7).length;
  const visits = visitsRows ? {
    views7: sum(v7, 'views'), uniques7: sum(v7, 'uniques'), signups7: su7,
    viewsAll: sum(visitsRows, 'views'), uniquesAll: sum(visitsRows, 'uniques'),
    signupsAll: (signupsRows || []).filter((r) => !visitsRows.length || String(r.created_at).slice(0, 10) >= String(visitsRows[0].day)).length,
  } : null;

  // sources (needs utm_source.sql; null when not run yet): visits per source and new accounts per source (last 7 days + all time)
  const srcVisits = await safe(async () => { const r = await admin.from('page_visit_sources').select('day,source,views,uniques'); return r.error ? null : ((r.data as any[]) || []); }, null);
  const srcSignups = await safe(async () => { const r = await admin.from('user_consents').select('signup_source,created_at').not('signup_source', 'is', null).limit(5000); return r.error ? null : ((r.data as any[]) || []); }, null);
  const srcMap = new Map<string, { source: string; uniques7: number; uniquesAll: number; signups7: number; signupsAll: number }>();
  const srcGet = (k: string) => { let o = srcMap.get(k); if (!o) { o = { source: k, uniques7: 0, uniquesAll: 0, signups7: 0, signupsAll: 0 }; srcMap.set(k, o); } return o; };
  (srcVisits || []).forEach((r) => { const o = srcGet(String(r.source)); o.uniquesAll += Number(r.uniques) || 0; if (String(r.day) >= day7) o.uniques7 += Number(r.uniques) || 0; });
  (srcSignups || []).forEach((r) => { const o = srcGet(String(r.signup_source)); o.signupsAll += 1; if (String(r.created_at) >= since7) o.signups7 += 1; });
  const sources = srcVisits === null && srcSignups === null ? null : { list: Array.from(srcMap.values()).sort((a, b) => b.signupsAll - a.signupsAll || b.uniquesAll - a.uniquesAll), withSource: (srcSignups || []).length };

  const plist = posts || [];
  const botIds = new Set((botsR || []).map((b) => String(b.account_id)));
  const hOf = (p: any) => String(p.author_handle || '').replace(/^@+/, '').toLowerCase();
  const kindOf = (p: any) => (botIds.has(String(p.user_id)) ? 'bot' : NEWS.includes(hOf(p)) ? 'news' : MAIN.includes(hOf(p)) ? 'official' : 'users');
  const comp = { users: 0, official: 0, news: 0, bot: 0 } as Record<string, number>;
  const mine = plist.filter((p) => { const k = kindOf(p); comp[k]++; return k === 'users'; });

  const today = plist.filter((p) => p.created_at >= dayStart);
  const todayUsersPosts = today.filter((p) => kindOf(p) === 'users').length;

  const by = new Map<string, { n: number; handle: string; name: string }>();
  mine.forEach((p) => { const k = String(p.user_id); const e = by.get(k) || { n: 0, handle: hOf(p), name: String(p.author_name || '') }; e.n++; by.set(k, e); });
  const top = [...by.values()].sort((a, b) => b.n - a.n).slice(0, 5);

  const lang = { so: 0, ku: 0, none: 0 };
  mine.forEach((p) => {
    const t = String(p.content_ku || '').replace(/\[\[[^\]]*\]\]/g, ' ').replace(/https?:\/\/\S+|www\.\S+/gi, ' ');
    const ar = (t.match(/[؀-ۿݐ-ݿ]/g) || []).length;
    const lat = (t.match(/[A-Za-zÀ-ɏ]/g) || []).length;
    if (ar + lat === 0) lang.none++; else if (ar > lat) lang.so++; else lang.ku++;
  });

  const newsPosts = plist.filter((p) => kindOf(p) === 'news');
  const lastNews = newsPosts.length ? newsPosts[0].created_at : null;
  const srcErrors = (newsR || []).filter((s) => s.active && /^خطأ|لم يُعثر/.test(String(s.last_status || ''))).length;
  const botErrors = (botsR || []).filter((b) => b.active && /^error|empty/.test(String(b.last_status || ''))).length;

  return Response.json({
    ok: true,
    today: { posts: today.length, userPosts: todayUsersPosts, users: usersToday || 0, comments: commentsToday || 0 },
    week: {
      composition: comp,
      activeMembers: by.size,
      topMembers: top,
      lang,
      truncated: plist.length >= 3000,
    },
    totals: { users: usersTotal || 0, officials: (officials || []).length, bots: (botsR || []).length },
    health: {
      news: newsR ? { active: newsR.filter((s) => s.active).length, errors: srcErrors, lastPost: lastNews } : null,
      bots: botsR ? { active: botsR.filter((b) => b.active).length, errors: botErrors, lastPost: botsR.map((b) => b.last_post_at).filter(Boolean).sort().pop() || null } : null,
      waitlistPending,
    },
    visits,
    sources,
    latestMembers: latestUsers || [],
    latestPosts: mine.slice(0, 8).map((p) => ({ id: p.id, handle: hOf(p), name: p.author_name, text: String(p.content_ku || '').replace(/\[\[[^\]]*\]\]/g, '').trim().slice(0, 140), at: p.created_at })),
  });
}
