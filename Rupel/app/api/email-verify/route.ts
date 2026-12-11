// POST /api/email-verify { action: 'send' | 'check', code? }  (Authorization: Bearer <the member's own access token>)
// GET  /api/email-verify?t=<token>  -> the link from the e-mail; works in any browser, then redirects to /?verified=1|0
// Needs env: RESEND_API_KEY, RESEND_FROM, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY and the SQL in email_grace.sql.
import { createClient } from '@supabase/supabase-js';
import { issueAndSend, siteUrl } from '../../../lib/emailVerify';

const env = () => ({
  url: process.env.NEXT_PUBLIC_SUPABASE_URL,
  anon: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  service: process.env.SUPABASE_SERVICE_ROLE_KEY,
});

const markVerified = async (admin: any, userId: string) => {
  await admin.from('user_consents').upsert({ user_id: userId }, { onConflict: 'user_id', ignoreDuplicates: true });
  await admin.from('user_consents').update({ email_verified_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('user_id', userId);
  await admin.from('email_verifications').delete().eq('user_id', userId);
};

export async function GET(req: Request) {
  const { url, service } = env();
  const back = (ok: boolean) => Response.redirect(`${siteUrl()}/?verified=${ok ? 1 : 0}`, 302);
  if (!url || !service) return back(false);
  const t = (new URL(req.url).searchParams.get('t') || '').trim();
  if (!/^[a-f0-9]{48}$/.test(t)) return back(false);
  const admin = createClient(url, service, { auth: { persistSession: false } });
  const { data } = await admin.from('email_verifications').select('user_id,expires_at').eq('token', t).maybeSingle();
  if (!data || new Date(data.expires_at).getTime() < Date.now()) return back(false);
  await markVerified(admin, data.user_id);
  return back(true);
}

export async function POST(req: Request) {
  const { url, anon, service } = env();
  if (!url || !anon || !service) return Response.json({ error: 'not_configured' }, { status: 500 });
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return Response.json({ error: 'unauthorized' }, { status: 401 });
  const userClient = createClient(url, anon, { auth: { persistSession: false } });
  const { data: u, error: ue } = await userClient.auth.getUser(token);
  const user = u?.user;
  if (ue || !user?.email) return Response.json({ error: 'unauthorized' }, { status: 401 });

  let body: any = {};
  try { body = await req.json(); } catch {}
  const admin = createClient(url, service, { auth: { persistSession: false } });

  const c = await admin.from('user_consents').select('email_verified_at').eq('user_id', user.id).maybeSingle();
  if (c.data?.email_verified_at) return Response.json({ ok: true, verified: true });

  if (body?.action === 'send') {
    const cur = await admin.from('email_verifications').select('last_sent_at').eq('user_id', user.id).maybeSingle();
    if (cur.data && Date.now() - new Date(cur.data.last_sent_at).getTime() < 60 * 1000) return Response.json({ error: 'wait' }, { status: 429 });
    const r = await issueAndSend(admin, { id: user.id, email: user.email });
    if (!r.ok) return Response.json({ error: r.error }, { status: 502 });
    return Response.json({ ok: true, sent: true });
  }

  if (body?.action === 'check') {
    const code = String(body?.code || '').replace(/\D/g, '');
    if (code.length !== 6) return Response.json({ error: 'bad_code' }, { status: 400 });
    const { data } = await admin.from('email_verifications').select('code,attempts,expires_at').eq('user_id', user.id).maybeSingle();
    if (!data) return Response.json({ error: 'no_code' }, { status: 400 });
    if (new Date(data.expires_at).getTime() < Date.now()) return Response.json({ error: 'expired' }, { status: 400 });
    if (data.attempts >= 5) return Response.json({ error: 'locked' }, { status: 429 });
    if (data.code !== code) {
      await admin.from('email_verifications').update({ attempts: data.attempts + 1 }).eq('user_id', user.id);
      return Response.json({ error: 'bad_code' }, { status: 400 });
    }
    await markVerified(admin, user.id);
    return Response.json({ ok: true, verified: true });
  }
  return Response.json({ error: 'bad_request' }, { status: 400 });
}
