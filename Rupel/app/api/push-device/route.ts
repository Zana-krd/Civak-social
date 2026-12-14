// POST /api/push-device  { endpoint }  (Authorization: Bearer <user access token>)
// A browser/device has one push endpoint. If somebody else enabled notifications on this device earlier
// (and then signed out or switched accounts), their subscription must not keep ringing here.
// Deletes every subscription row for this endpoint that belongs to ANOTHER user than the caller.
import { createClient } from '@supabase/supabase-js';

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !service) return Response.json({ released: 0 });
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  let endpoint = '';
  try { endpoint = String((await req.json())?.endpoint || ''); } catch {}
  if (!token || !endpoint) return Response.json({ error: 'bad request' }, { status: 400 });
  const userClient = createClient(url, anon, { auth: { persistSession: false } });
  const { data: u } = await userClient.auth.getUser(token);
  const me = u?.user?.id;
  if (!me) return Response.json({ error: 'unauthorized' }, { status: 401 });
  const admin = createClient(url, service, { auth: { persistSession: false } });
  const { data } = await admin.from('push_subscriptions').delete().eq('endpoint', endpoint).neq('user_id', me).select('id');
  return Response.json({ released: data?.length || 0 });
}
