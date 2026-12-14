// POST /api/admin-reactivation (Authorization: Bearer <admin access token>)
//   { action: 'preview' } -> how many members would get the "we miss you" mail
//   { action: 'test' }    -> sends the mail ONLY to the calling admin's own address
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
  const due = await admin.rpc('reactivation_due');
  if (due.error) return Response.json({ error: 'db', message: due.error.message }, { status: 500 });
  const sentRes = await admin.from('user_consents').select('user_id', { count: 'exact', head: true }).not('reactivation_sent_at', 'is', null);
  const optRes = await admin.from('user_consents').select('user_id', { count: 'exact', head: true }).eq('reactivation_optout', true);
  return Response.json({ ok: true, due: ((due.data as any[]) || []).length, already_sent: sentRes.count || 0, opted_out: optRes.count || 0 });
}
