// POST /api/waitlist-notify  { items: [{ email, lang }] }  (Authorization: Bearer <admin access token>)
// Sends the "you are accepted, you can register now" e-mail through Resend.
// Needs env RESEND_API_KEY and RESEND_FROM (e.g. "Rûpel <hello@rupel.app>", a verified sender). Without them it answers not_configured.
import { createClient } from '@supabase/supabase-js';

const TEXT = {
  ku: {
    subject: 'Tu hatî qebûlkirin li Rûpel',
    body: 'Silav! Rê li ber te vebû. Niha dikarî li Rûpel tomar bibî, bi heman e-peyama ku te di rêzê de nivîsandibû.',
    cta: 'Tomar bibe',
  },
  so: {
    subject: 'تۆ لە Rûpel قبووڵ کرایت',
    body: 'سڵاو! ڕێگا بۆ تۆ کرایەوە. ئێستا دەتوانیت لە Rûpel خۆت تۆمار بکەیت، بە هەمان ئیمەیڵەی کە لە ڕیزدا نووسیبووت.',
    cta: 'تۆمارکردن',
  },
} as const;

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM?.trim();
  const missing = [!url && 'NEXT_PUBLIC_SUPABASE_URL', !anon && 'NEXT_PUBLIC_SUPABASE_ANON_KEY', !key && 'RESEND_API_KEY', !from && 'RESEND_FROM'].filter(Boolean);
  if (missing.length || !url || !anon || !key || !from) return Response.json({ error: 'not_configured', missing }, { status: 500 });

  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return Response.json({ error: 'unauthorized' }, { status: 401 });
  const userClient = createClient(url, anon, {
    auth: { persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: isAdmin } = await userClient.rpc('is_admin');
  if (isAdmin !== true) return Response.json({ error: 'forbidden' }, { status: 403 });

  let body: any = {};
  try { body = await req.json(); } catch {}
  const items: { email: string; lang: string }[] = Array.isArray(body?.items) ? body.items.slice(0, 200) : [];
  let sent = 0;
  const failed: string[] = [];
  let reason = '';
  for (const it of items) {
    const email = String(it?.email || '').trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { failed.push(email); continue; }
    const t = TEXT[it?.lang === 'so' ? 'so' : 'ku'];
    const dir = it?.lang === 'so' ? 'rtl' : 'ltr';
    const html = `<div dir="${dir}" style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;text-align:center">
      <div style="font-size:42px;font-weight:800;color:#111827"><span style="color:#B45309">R</span>ûpel</div>
      <p style="font-size:16px;line-height:1.7;color:#374151">${t.body}</p>
      <a href="https://rupel.app/?reg=${encodeURIComponent(email.toLowerCase())}&utm_source=email&utm_medium=waitlist&utm_campaign=accepted" style="display:inline-block;margin-top:12px;background:#B45309;color:#fff;text-decoration:none;font-weight:700;padding:12px 28px;border-radius:999px">${t.cta}</a></div>`;
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [email], subject: t.subject, html }),
    });
    if (r.ok) sent++;
    else {
      failed.push(email);
      if (!reason) { try { const j = await r.json(); reason = String(j?.message || j?.name || r.status); } catch { reason = String(r.status); } }
    }
  }
  return Response.json({ ok: true, sent, failed, reason });
}
