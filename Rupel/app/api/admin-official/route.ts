// POST /api/admin-official  { username, fullName }  (Authorization: Bearer <admin access token>)
// Creates an official Rûpel account (no one can log in to it: random password, placeholder address).
// Only an admin may call it. Needs env NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY.
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !service) return Response.json({ error: 'not_configured' }, { status: 500 });

  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return Response.json({ error: 'unauthorized' }, { status: 401 });

  // the caller must be an admin (checked with the caller's own token)
  const userClient = createClient(url, anon, {
    auth: { persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: isAdmin, error: adminErr } = await userClient.rpc('is_admin');
  if (adminErr || isAdmin !== true) return Response.json({ error: 'forbidden' }, { status: 403 });

  let body: any = {};
  try { body = await req.json(); } catch {}
  const username = String(body?.username || '').trim().replace(/^@+/, '').toLowerCase();
  const fullName = String(body?.fullName || '').trim().slice(0, 60);
  if (!/^[a-z0-9_.]{3,30}$/.test(username)) return Response.json({ error: 'bad_username' }, { status: 400 });
  if (!fullName) return Response.json({ error: 'bad_name' }, { status: 400 });

  const admin = createClient(url, service, { auth: { persistSession: false } });
  const { data: taken } = await admin.from('profiles').select('id').ilike('username', username).limit(1);
  if (taken && taken.length) return Response.json({ error: 'username_taken' }, { status: 409 });

  // When signups are closed the DB gate only lets in invite holders: give this account a one-off internal invite.
  const inviteCode = randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase();
  const inv = await admin.from('signup_invites').insert({ code: inviteCode, label: `official @${username}`, batch: 'official' });
  const hasGate = !inv.error;
  if (inv.error && !/does not exist|schema cache/i.test(inv.error.message)) {
    return Response.json({ error: inv.error.message }, { status: 500 });
  }
  const created = await admin.auth.admin.createUser({
    email: `official-${randomUUID()}@official.invalid`,
    password: randomUUID() + randomUUID(),
    email_confirm: true,
    user_metadata: { fullname: fullName, username, official: true, ...(hasGate ? { invite: inviteCode } : {}) },
  });
  if (hasGate) await admin.from('signup_invites').delete().eq('code', inviteCode).is('used_by', null);
  if (created.error || !created.data.user) return Response.json({ error: created.error?.message || 'create_failed' }, { status: 500 });

  const id = created.data.user.id;
  const up = await admin
    .from('profiles')
    .upsert({ id, full_name: fullName, username, official: true, verified: true, hidden: false }, { onConflict: 'id' });
  if (up.error) {
    await admin.auth.admin.deleteUser(id);
    return Response.json({ error: up.error.message }, { status: 500 });
  }
  return Response.json({ ok: true, id });
}
