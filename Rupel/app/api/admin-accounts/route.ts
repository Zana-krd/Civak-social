// POST /api/admin-accounts (Authorization: Bearer <admin access token>)
//   { action: 'list' }                          -> unverified accounts (with deadline) + verified accounts and when they were last active
//   { action: 'send', ids?: string[], all?: boolean } -> sends the deletion-warning e-mail (with the one-click link) to those unverified accounts; 'all' = only those with 3 days or less left
// Only an admin may call it. Uses the service role, so it needs no new SQL. An account is "verified" when user_consents.email_verified_at is set.
import { createClient } from '@supabase/supabase-js';
import { issueAndSend } from '../../../lib/emailVerify';

export const maxDuration = 60;

const DAY = 24 * 3600 * 1000;
const DEADLINE_DAYS = 7;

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

  // every account (small community: a few pages at most)
  const users: any[] = [];
  for (let page = 1; page <= 20; page++) {
    const r = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (r.error) return Response.json({ error: 'db', message: r.error.message }, { status: 500 });
    const batch = (r.data?.users as any[]) || [];
    users.push(...batch);
    if (batch.length < 1000) break;
  }
  const [consents, admins, bots] = await Promise.all([
    admin.from('user_consents').select('user_id,email_verified_at,verify_reminded_at'),
    admin.from('admins').select('user_id'),
    admin.from('bots').select('account_id'),
  ]);
  if (consents.error) return Response.json({ error: 'db', message: consents.error.message }, { status: 500 });
  const verifiedSet = new Set<string>();
  const remindedSet = new Set<string>();
  for (const c of (consents.data as any[]) || []) {
    if (c.email_verified_at) verifiedSet.add(String(c.user_id));
    if (c.verify_reminded_at) remindedSet.add(String(c.user_id));
  }
  const skip = new Set<string>();
  for (const a of ((admins.data as any[]) || [])) skip.add(String(a.user_id));
  for (const b of ((bots.data as any[]) || [])) skip.add(String(b.account_id));

  const unverified = users.filter((u) => !verifiedSet.has(String(u.id)) && !skip.has(String(u.id)) && u.email);
  const ids = unverified.map((u) => String(u.id));
  const sentMap = new Map<string, string>();
  const active = new Set<string>();
  if (ids.length) {
    const ev = await admin.from('email_verifications').select('user_id,last_sent_at').in('user_id', ids);
    for (const r of ((ev.data as any[]) || [])) sentMap.set(String(r.user_id), String(r.last_sent_at || ''));
    const [pp, cc] = await Promise.all([
      admin.from('posts').select('user_id').in('user_id', ids),
      admin.from('comments').select('user_id').in('user_id', ids),
    ]);
    for (const r of ((pp.data as any[]) || [])) active.add(String(r.user_id));
    for (const r of ((cc.data as any[]) || [])) active.add(String(r.user_id));
  }

  if (action === 'send') {
    const left = (u: any) => Math.ceil((Date.parse(u.created_at) + DEADLINE_DAYS * DAY - Date.now()) / DAY);
    const want: string[] = body?.all === true
      ? unverified.filter((u) => left(u) <= 3).map((u) => String(u.id))
      : (Array.isArray(body?.ids) ? body.ids.map(String) : []);
    const targets = unverified.filter((u) => want.includes(String(u.id))).slice(0, 60);
    let sent = 0, failed = 0, skipped = 0;
    let firstError = '';
    for (const u of targets) {
      const last = Date.parse(sentMap.get(String(u.id)) || '');
      if (Number.isFinite(last) && Date.now() - last < 10 * 60 * 1000) { skipped++; continue; } // just mailed
      const res = await issueAndSend(admin, { id: String(u.id), email: String(u.email) }, true, Math.max(1, left(u)));
      if (res.ok) sent++;
      else { failed++; if (!firstError) firstError = String((res as any).error || ''); }
    }
    return Response.json({ ok: true, sent, failed, skipped, error: firstError || undefined });
  }
  if (action !== 'list') return Response.json({ error: 'unknown_action' }, { status: 400 });

  const now = Date.now();
  const unverifiedOut = unverified
    .map((u) => {
      const created = Date.parse(u.created_at);
      const deadline = created + DEADLINE_DAYS * DAY;
      return {
        id: String(u.id),
        email: String(u.email),
        created_at: u.created_at as string,
        deadline: new Date(deadline).toISOString(),
        days_left: Math.ceil((deadline - now) / DAY),
        last_sent_at: sentMap.get(String(u.id)) || null,
        reminded: remindedSet.has(String(u.id)),
        has_activity: active.has(String(u.id)),
      };
    })
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));

  // last activity of verified accounts: the newest of post, comment, like, follow, poll vote and sign-in (tables or columns that are missing are skipped)
  const lastAct = new Map<string, number>();
  const note = (uid: unknown, at: unknown) => {
    const t = Date.parse(String(at || ''));
    if (!uid || !Number.isFinite(t)) return;
    const k = String(uid);
    if ((lastAct.get(k) || 0) < t) lastAct.set(k, t);
  };
  const sources: [string, string][] = [
    ['posts', 'user_id'], ['comments', 'user_id'], ['post_likes', 'user_id'],
    ['comment_likes', 'user_id'], ['follows', 'follower_id'], ['poll_votes', 'user_id'],
  ];
  await Promise.all(sources.map(async ([table, col]) => {
    try {
      const r = await admin.from(table).select(`${col},created_at`).order('created_at', { ascending: false }).limit(20000);
      if (r.error) return;
      for (const row of ((r.data as any[]) || [])) note(row[col], row.created_at);
    } catch { /* optional */ }
  }));

  const verifiedOut = users
    .filter((u) => verifiedSet.has(String(u.id)) && !skip.has(String(u.id)))
    .map((u) => ({
      email: String(u.email || ''),
      created_at: u.created_at as string,
      last_active: new Date(Math.max(Date.parse(u.last_sign_in_at || '') || 0, Date.parse(u.created_at) || 0, lastAct.get(String(u.id)) || 0)).toISOString(),
    }))
    .sort((a, b) => Date.parse(a.last_active) - Date.parse(b.last_active))
    .slice(0, 300);

  return Response.json({ ok: true, unverified: unverifiedOut, verified: verifiedOut, total: users.length });
}
