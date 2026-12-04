// POST /api/admin-bots (Authorization: Bearer <admin access token>)
//   { action: 'list' }                                        -> bots with content-bank stats
//   { action: 'create', username, fullName, kind, lang, dailyMax } -> creates the bot account (no email, no login) and registers it
//   { action: 'update', id, dailyMax }                        -> changes the daily maximum (1..3)
//   { action: 'toggle', id } | { action: 'delete', id }       -> pause/resume a bot, or unregister it (the account and its posts stay)
//   { action: 'content_add', kind, lang, text }               -> adds items to the bank; items are separated by a line with --- (or a blank line)
//   { action: 'content_list', kind, lang } | { action: 'content_delete', id }
// Only an admin may call it. Needs the tables from bots.sql.
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';

export const maxDuration = 30;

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
  const lang = (v: any) => (v === 'so' ? 'so' : 'ku');
  const kind = (v: any) => String(v || 'other').trim().toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20) || 'other';
  const uuid = (v: any) => (/^[0-9a-f-]{36}$/i.test(String(v)) ? String(v) : '');
  const fail = (m: string) => Response.json({ error: m }, { status: 200 });

  if (action === 'list') {
    const b = await admin.from('bots').select('*').order('created_at');
    if (b.error) return fail(b.error.message);
    const bots = (b.data as any[]) || [];
    const ids = bots.map((x) => x.account_id);
    const profs = ids.length ? await admin.from('profiles').select('id, username, full_name').in('id', ids) : { data: [] as any[] };
    const pm = new Map(((profs.data as any[]) || []).map((p) => [String(p.id), p]));
    const bank = await admin.from('bot_content').select('kind, lang, used_at, active');
    const stats: Record<string, { left: number; used: number }> = {};
    ((bank.data as any[]) || []).forEach((r) => {
      if (!r.active) return;
      const k = `${r.kind}|${r.lang}`;
      stats[k] = stats[k] || { left: 0, used: 0 };
      if (r.used_at) stats[k].used++; else stats[k].left++;
    });
    return Response.json({
      ok: true,
      bots: bots.map((x) => ({
        ...x,
        username: pm.get(String(x.account_id))?.username || '?',
        full_name: pm.get(String(x.account_id))?.full_name || '',
        left: stats[`${x.kind}|${x.lang}`]?.left || 0,
        used: stats[`${x.kind}|${x.lang}`]?.used || 0,
      })),
    });
  }

  if (action === 'create') {
    const username = String(body?.username || '').trim().replace(/^@+/, '').toLowerCase();
    const fullName = String(body?.fullName || '').trim().slice(0, 60);
    if (!/^[a-z0-9_.]{3,30}$/.test(username)) return Response.json({ error: 'bad_username' }, { status: 400 });
    if (!fullName) return Response.json({ error: 'bad_name' }, { status: 400 });
    const taken = await admin.from('profiles').select('id').ilike('username', username).limit(1);
    if (taken.data && taken.data.length) return Response.json({ error: 'username_taken' }, { status: 409 });

    // When signups are closed the DB gate only lets in invite holders: give this account a one-off internal invite.
    const inviteCode = randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase();
    const inv = await admin.from('signup_invites').insert({ code: inviteCode, label: `bot @${username}`, batch: 'bot' });
    const hasGate = !inv.error;
    if (inv.error && !/does not exist|schema cache/i.test(inv.error.message)) return fail(inv.error.message);
    const created = await admin.auth.admin.createUser({
      email: `bot-${randomUUID()}@bot.invalid`,
      password: randomUUID() + randomUUID(),
      email_confirm: true,
      user_metadata: { fullname: fullName, username, ...(hasGate ? { invite: inviteCode } : {}) },
    });
    if (hasGate) await admin.from('signup_invites').delete().eq('code', inviteCode).is('used_by', null);
    if (created.error || !created.data.user) return fail(created.error?.message || 'create_failed');
    const id = created.data.user.id;
    const up = await admin.from('profiles').upsert({ id, full_name: fullName, username, official: false, verified: false, hidden: false }, { onConflict: 'id' });
    const reg = up.error
      ? up
      : await admin.from('bots').insert({ account_id: id, kind: kind(body?.kind), lang: lang(body?.lang), daily_max: Math.min(3, Math.max(1, Number(body?.dailyMax) || 2)) });
    if (reg.error) { await admin.auth.admin.deleteUser(id); return fail(reg.error.message); }
    return Response.json({ ok: true, id });
  }

  if (action === 'toggle' || action === 'delete') {
    const id = uuid(body?.id);
    if (!id) return Response.json({ error: 'bad_request' }, { status: 400 });
    if (action === 'delete') {
      const r = await admin.from('bots').delete().eq('id', id);
      return r.error ? fail(r.error.message) : Response.json({ ok: true });
    }
    const cur = await admin.from('bots').select('active').eq('id', id).maybeSingle();
    const r = await admin.from('bots').update({ active: !(cur.data as any)?.active }).eq('id', id);
    return r.error ? fail(r.error.message) : Response.json({ ok: true });
  }

  if (action === 'update') {
    const id = uuid(body?.id);
    if (!id) return Response.json({ error: 'bad_request' }, { status: 400 });
    const r = await admin.from('bots').update({ daily_max: Math.min(3, Math.max(1, Number(body?.dailyMax) || 1)) }).eq('id', id);
    return r.error ? fail(r.error.message) : Response.json({ ok: true });
  }

  if (action === 'profile_update') {
    const accountId = uuid(body?.accountId);
    if (!accountId) return Response.json({ error: 'bad_request' }, { status: 400 });
    const isBot = await admin.from('bots').select('id').eq('account_id', accountId).maybeSingle();
    if (!isBot.data) return fail('not_a_bot');
    const patch: Record<string, string | null> = {};
    if (typeof body.fullName === 'string' && body.fullName.trim()) patch.full_name = body.fullName.trim().slice(0, 60);
    if (typeof body.bio === 'string') patch.bio = body.bio.trim().slice(0, 300);
    if (typeof body.location === 'string') patch.location = body.location.trim().slice(0, 60);
    if (typeof body.avatar === 'string' && body.avatar) patch.avatar_url = body.avatar;
    if (typeof body.cover === 'string' && body.cover) patch.cover_url = body.cover;
    if (!Object.keys(patch).length) return fail('nothing_to_update');
    const r = await admin.from('profiles').update(patch).eq('id', accountId);
    return r.error ? fail(r.error.message) : Response.json({ ok: true });
  }

  if (action === 'content_add') {
    const parts = String(body?.text || '').split(/\r?\n\s*---+\s*\r?\n|\r?\n\s*\r?\n/).map((t) => t.trim()).filter((t) => t.length >= 5).slice(0, 200);
    if (!parts.length) return fail('empty');
    const rows = parts.map((t) => ({ kind: kind(body?.kind), lang: lang(body?.lang), body: t.slice(0, 2000) }));
    const r = await admin.from('bot_content').insert(rows);
    return r.error ? fail(r.error.message) : Response.json({ ok: true, added: rows.length });
  }

  if (action === 'content_list') {
    const r = await admin.from('bot_content').select('id, body, used_at').eq('kind', kind(body?.kind)).eq('lang', lang(body?.lang)).eq('active', true).order('created_at', { ascending: false }).limit(100);
    return r.error ? fail(r.error.message) : Response.json({ ok: true, items: r.data });
  }
  if (action === 'content_delete') {
    const id = uuid(body?.id);
    if (!id) return Response.json({ error: 'bad_request' }, { status: 400 });
    const r = await admin.from('bot_content').delete().eq('id', id);
    return r.error ? fail(r.error.message) : Response.json({ ok: true });
  }
  return Response.json({ error: 'unknown_action' }, { status: 400 });
}
