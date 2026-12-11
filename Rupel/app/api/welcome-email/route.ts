// POST /api/welcome-email  { lang, name }  (Authorization: Bearer <the member's own access token>)
// Sends ONE short welcome e-mail (3 first steps) to a brand-new member, through Resend. Never twice (user_consents.welcome_sent_at).
// Only for confirmed accounts created in the last 3 days, so existing members never get it.
// Needs env: RESEND_API_KEY, RESEND_FROM, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY and the SQL in welcome.sql.
import { createClient } from '@supabase/supabase-js';

const T = {
  ku: {
    subject: 'Bi xêr hatî Rûpelê!',
    hello: (n: string) => `Silav ${n},`,
    intro: 'Hesabê te li Rûpelê amade ye. Sê gavên piçûk ji bo destpêkirinê:',
    steps: [
      'Wêneyekî profîlê û çend peyvan li ser xwe zêde bike.',
      'Yekem peyama xwe binivîse. Dikarî stîkerekî jî bişînî.',
      'Di beşa Keşf de kesên nû bibîne û wan bişopîne.',
    ],
    cta: 'Rûpelê veke',
    foot: 'Ev E-Maila yekcarî ye ji bo hesabê te. E-Mailên din tenê dema tu bixwazî tên.',
  },
  so: {
    subject: 'بەخێربێیت بۆ ڕووپەڵ!',
    hello: (n: string) => `سڵاو ${n}،`,
    intro: 'هەژمارەکەت لە ڕووپەڵ ئامادەیە. سێ هەنگاوی بچووک بۆ دەستپێکردن:',
    steps: [
      'وێنەیەکی پرۆفایل و چەند وشەیەک دەربارەی خۆت زیاد بکە.',
      'یەکەم پەیامەکەت بنووسە. دەتوانیت ستیکەرێکیش بنێریت.',
      'لە بەشی Keşf کەسانی نوێ بدۆزەرەوە و شوێنیان بکەوە.',
    ],
    cta: 'ڕووپەڵ بکەرەوە',
    foot: 'ئەمە یەک E-Mailە تەنها بۆ هەژمارەکەت. E-Mailی تر تەنها کاتێک دێت کە خۆت بیانەوێت.',
  },
} as const;

const esc = (s: string) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c]);

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM?.trim();
  if (!url || !anon || !service || !key || !from) return Response.json({ error: 'not_configured' }, { status: 500 });

  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return Response.json({ error: 'unauthorized' }, { status: 401 });
  const userClient = createClient(url, anon, { auth: { persistSession: false } });
  const { data: u, error: ue } = await userClient.auth.getUser(token);
  const user = u?.user;
  if (ue || !user?.email) return Response.json({ error: 'unauthorized' }, { status: 401 });
  if (!user.email_confirmed_at) return Response.json({ ok: true, sent: false, why: 'not_confirmed' });
  if (Date.now() - new Date(user.created_at).getTime() > 3 * 24 * 3600 * 1000) return Response.json({ ok: true, sent: false, why: 'not_new' });

  let body: any = {};
  try { body = await req.json(); } catch {}
  const lang: 'ku' | 'so' = body?.lang === 'so' ? 'so' : 'ku';
  const name = String(body?.name || '').replace(/[<>&"]/g, '').trim().slice(0, 40) || (lang === 'so' ? 'هاوڕێ' : 'hevalê delal');

  const admin = createClient(url, service, { auth: { persistSession: false } });
  await admin.from('user_consents').upsert({ user_id: user.id }, { onConflict: 'user_id', ignoreDuplicates: true });
  // claim the send: only the request that flips welcome_sent_at from null wins (a double call cannot send twice)
  const claim = await admin
    .from('user_consents')
    .update({ welcome_sent_at: new Date().toISOString() })
    .eq('user_id', user.id)
    .is('welcome_sent_at', null)
    .select('user_id');
  if (claim.error) return Response.json({ error: 'db', message: claim.error.message }, { status: 500 });
  if (!claim.data?.length) return Response.json({ ok: true, sent: false, why: 'already' });

  const t = T[lang];
  const dir = lang === 'so' ? 'rtl' : 'ltr';
  const html = `<div dir="${dir}" style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px">
    <div style="font-size:42px;font-weight:800;color:#111827;text-align:center"><span style="color:#B45309">R</span>ûpel</div>
    <p style="font-size:16px;line-height:1.7;color:#374151">${esc(t.hello(name))}<br>${esc(t.intro)}</p>
    <ol style="font-size:16px;line-height:1.8;color:#374151;padding-inline-start:22px">${t.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
    <p style="text-align:center;margin:24px 0"><a href="https://rupel.app/?utm_source=email&utm_medium=welcome&utm_campaign=first_steps" style="display:inline-block;background:#F59E0B;color:#111827;font-weight:700;text-decoration:none;padding:12px 28px;border-radius:999px">${esc(t.cta)}</a></p>
    <p style="font-size:12px;line-height:1.6;color:#6B7280;text-align:center">${esc(t.foot)}</p>
  </div>`;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [user.email], subject: t.subject, html }),
  });
  if (!r.ok) {
    await admin.from('user_consents').update({ welcome_sent_at: null }).eq('user_id', user.id); // let a later visit try again
    return Response.json({ error: 'send_failed', status: r.status }, { status: 502 });
  }
  return Response.json({ ok: true, sent: true });
}
