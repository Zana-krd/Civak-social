// POST /api/admin-reactivation (Authorization: Bearer <admin access token>)
//   { action: 'preview' } -> how many members would get the "we miss you" mail
//   { action: 'test' }    -> sends the mail ONLY to the calling admin's own address
//   { action: 'send', ids: string[] } -> MANUAL send (max 30) to those members; may be repeated; skips unconfirmed members and those who unsubscribed
import { createClient } from '@supabase/supabase-js';
import { sendReactivation } from '../../../lib/reactivation';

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
  const admin = createClient(url, service, { auth: { persistSession: false } });
  if (body?.action === 'test') {
    const me = await userClient.auth.getUser();
    const u = me.data?.user;
    if (!u?.email) return Response.json({ error: 'no_email' }, { status: 400 });
    const r = await sendReactivation({ id: u.id, email: u.email }, '', 12);
    return Response.json(r.ok ? { ok: true, to: u.email } : { error: r.error || 'send_failed' }, { status: r.ok ? 200 : 500 });
  }
  if (body?.action === 'send') {
    const ids: string[] = Array.isArray(body?.ids) ? body.ids.map(String).slice(0, 30) : [];
    if (!ids.length) return Response.json({ error: 'no_ids' }, { status: 400 });
    const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
    const bots = await admin.from('bots').select('account_id');
    const botIds = new Set(((bots.data as any[]) || []).map((b) => String(b.account_id)));
    const pr0 = await admin.from('posts').select('user_id').gte('created_at', since).limit(2000);
    const newPosts = ((pr0.data as any[]) || []).filter((p) => p.user_id && !botIds.has(String(p.user_id))).length;
    let sent = 0; const skipped: string[] = []; const failed: string[] = [];
    for (const id of ids) {
      const c = await admin.from('user_consents').select('email_verified_at, reactivation_optout').eq('user_id', id).maybeSingle();
      const cd: any = c.data;
      if (!cd || !cd.email_verified_at || cd.reactivation_optout) { skipped.push(id); continue; }
      const au = await admin.auth.admin.getUserById(id);
      const email = au.data?.user?.email;
      if (!email) { skipped.push(id); continue; }
      const pf = await admin.from('profiles').select('full_name, username').eq('id', id).maybeSingle();
      const name = String((pf.data as any)?.full_name || (pf.data as any)?.username || '');
      const r = await sendReactivation({ id, email }, name, newPosts);
      if (r.ok) { sent++; await admin.from('user_consents').update({ reactivation_sent_at: new Date().toISOString() }).eq('user_id', id); }
      else failed.push(`${id}: ${r.error || ''}`);
    }
    return Response.json({ ok: true, sent, skipped: skipped.length, failed });
  }
  const md = Number(body?.min_days);
  const due = Number.isFinite(md) && md >= 7 ? await admin.rpc('reactivation_due', { p_min_days: Math.min(md, 730), p_max_days: 3650 }) : await admin.rpc('reactivation_due');
  if (due.error) return Response.json({ error: 'db', message: due.error.message }, { status: 500 });
  const sentRes = await admin.from('user_consents').select('user_id', { count: 'exact', head: true }).not('reactivation_sent_at', 'is', null);
  const optRes = await admin.from('user_consents').select('user_id', { count: 'exact', head: true }).eq('reactivation_optout', true);
  const rows = ((due.data as any[]) || []);
  const sentList = await admin.from('user_consents').select('user_id, reactivation_sent_at').not('reactivation_sent_at', 'is', null).order('reactivation_sent_at', { ascending: false }).limit(50);
  const ids = Array.from(new Set([...rows.map((r) => String(r.user_id)), ...((sentList.data as any[]) || []).map((r) => String(r.user_id))]));
  const names = new Map<string, string>();
  if (ids.length) {
    const pr = await admin.from('profiles').select('id, username').in('id', ids);
    for (const r of ((pr.data as any[]) || [])) names.set(String(r.id), String(r.username || ''));
  }
  const due_list = rows.map((r) => ({ id: String(r.user_id), username: names.get(String(r.user_id)) || '', email: String(r.email || ''), last_active: r.last_active }));
  const sent_list = ((sentList.data as any[]) || []).map((r) => ({ id: String(r.user_id), username: names.get(String(r.user_id)) || '', sent_at: r.reactivation_sent_at }));
  return Response.json({ ok: true, due: rows.length, already_sent: sentRes.count || 0, opted_out: optRes.count || 0, due_list, sent_list });
}
