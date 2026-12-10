// GET /api/cron-digest — call ONCE a week (Vercel Cron, see vercel.json). Needs env CRON_SECRET as a Bearer token (Vercel sends it by itself).
// Sends the optional weekly e-mail digest through Resend to members who ticked the box (user_consents.digest_optin = true).
// Needs env: RESEND_API_KEY, RESEND_FROM, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and the SQL in user_consents.sql + digest.sql.
// ?dry=1        -> nothing is sent, the answer lists what would be sent
// ?only=<mail>  -> only that address (for a test), ignores the "not twice in 6 days" safety net
import { createClient } from '@supabase/supabase-js';
import { unsubUrl } from '../../../lib/digest';

export const maxDuration = 60;

type Lang = 'ku' | 'so';
const DAY = 24 * 3600 * 1000;

const T = {
  ku: {
    subject: 'Kurteya hefteyê li Rûpelê',
    hello: (n: string) => `Silav ${n},`,
    intro: 'Ev kurteya te ya hefteyê ye li Rûpelê.',
    activity: 'Hefteya te',
    likes: 'hezkirin', comments: 'bersiv', follows: 'şopîner', mentions: 'behs',
    top: 'Postên herî baş ên vê hefteyê',
    people: 'Endamên nû yên ku dibe tu nas bikî',
    open: 'Rûpelê veke',
    why: 'Tu vê E-Mailê distînî ji ber ku te kurteya hefteyî xwestiye.',
    unsub: 'Betal bike',
  },
  so: {
    subject: 'پوختەی هەفتە لە ڕووپەڵ',
    hello: (n: string) => `سڵاو ${n}،`,
    intro: 'ئەمە پوختەی هەفتەی تۆیە لە ڕووپەڵ.',
    activity: 'هەفتەی تۆ',
    likes: 'لایک', comments: 'وەڵام', follows: 'شوێنکەوتوو', mentions: 'ئاماژە',
    top: 'باشترین پۆستەکانی ئەم هەفتەیە',
    people: 'ئەندامە نوێیەکان کە ڕەنگە بیانناسیت',
    open: 'ڕووپەڵ بکەرەوە',
    why: 'ئەم E-Mailەت بۆ دێت چونکە پوختەی هەفتانەت داوا کردووە.',
    unsub: 'هەڵیبوەشێنەوە',
  },
} as const;

const esc = (s: string) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c]);
const clean = (t: string) =>
  String(t || '').replace(/\[\[(img|song|voice|stk)[^\]]*\]\]/g, ' ').replace(/https?:\/\/\S+/g, ' ').replace(/\s+/g, ' ').trim();
const cut = (t: string, n: number) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t);
const langOfText = (s: string): Lang | null => {
  const ar = (String(s).match(/[؀-ۿݐ-ݿ]/g) || []).length;
  const lat = (String(s).match(/[A-Za-zÀ-ɏ]/g) || []).length;
  return ar + lat === 0 ? null : ar > lat ? 'so' : 'ku';
};

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM?.trim();
  if (!secret || !url || !service) return Response.json({ error: 'not_configured' }, { status: 500 });
  if ((req.headers.get('authorization') || '') !== `Bearer ${secret}`) return Response.json({ error: 'unauthorized' }, { status: 401 });
  const q = new URL(req.url).searchParams;
  const dry = q.get('dry') === '1';
  const only = (q.get('only') || '').trim().toLowerCase();
  if (!dry && (!key || !from)) return Response.json({ error: 'not_configured', missing: [!key && 'RESEND_API_KEY', !from && 'RESEND_FROM'].filter(Boolean) }, { status: 500 });

  const admin = createClient(url, service, { auth: { persistSession: false } });
  const since = new Date(Date.now() - 7 * DAY).toISOString();
  const out: { considered: number; sent: number; skipped: Record<string, number>; failed: string[]; preview: any[] } = { considered: 0, sent: 0, skipped: {}, failed: [], preview: [] };
  const skip = (why: string) => { out.skipped[why] = (out.skipped[why] || 0) + 1; };

  // 1) who wants it
  const cons = await admin.from('user_consents').select('user_id, last_digest_at').eq('digest_optin', true).limit(2000);
  if (cons.error) return Response.json({ error: 'consents', detail: cons.error.message }, { status: 500 });
  const wanted = ((cons.data as any[]) || []);
  if (!wanted.length) return Response.json({ ok: true, note: 'nobody opted in yet', ...out });

  // 2) shared data of the week
  const hid = await admin.from('profiles').select('id').eq('hidden', true);
  const hidden = new Set(((hid.data as any[]) || []).map((r) => String(r.id)));
  const pr = await admin.from('posts').select('id, user_id, content_ku, author_name, author_handle, created_at').gte('created_at', since).order('created_at', { ascending: false }).limit(300);
  const posts = (((pr.data as any[]) || []).filter((p) => !hidden.has(String(p.user_id)) && clean(p.content_ku).length >= 8));
  const ids = posts.map((p) => p.id);
  const score = new Map<string, number>();
  if (ids.length) {
    const lk = await admin.from('post_likes').select('post_id').in('post_id', ids);
    for (const r of ((lk.data as any[]) || [])) score.set(String(r.post_id), (score.get(String(r.post_id)) || 0) + 1);
    const cm = await admin.from('comments').select('post_id').in('post_id', ids);
    for (const r of ((cm.data as any[]) || [])) score.set(String(r.post_id), (score.get(String(r.post_id)) || 0) + 2);
  }
  const ranked = posts.filter((p) => (score.get(String(p.id)) || 0) >= 1).sort((a, b) => (score.get(String(b.id)) || 0) - (score.get(String(a.id)) || 0));
  const np = await admin.from('profiles').select('id, username, full_name').gte('created_at', since).order('created_at', { ascending: false }).limit(40);
  const newcomers = (((np.data as any[]) || []).filter((p) => !hidden.has(String(p.id)) && p.username));

  // 3) one mail per member
  for (const w of wanted) {
    const uid = String(w.user_id);
    const au = await admin.auth.admin.getUserById(uid);
    const u = au.data?.user;
    const email = String(u?.email || '').toLowerCase();
    if (!email || !u?.email_confirmed_at) { skip('no confirmed e-mail'); continue; }
    if (only && email !== only) continue;
    out.considered++;
    if (!only && w.last_digest_at && Date.now() - Date.parse(w.last_digest_at) < 6 * DAY) { skip('sent within 6 days'); continue; }

    const prof = await admin.from('profiles').select('full_name, username').eq('id', uid).maybeSingle();
    const name = String((prof.data as any)?.full_name || (prof.data as any)?.username || '').split(' ')[0] || '';
    // language: push-notification language, else the script of the member's name / latest post
    let lang: Lang = 'ku';
    const ps = await admin.from('push_subscriptions').select('lang').eq('user_id', uid).limit(1);
    const pl = (ps.data as any[])?.[0]?.lang;
    if (pl === 'so' || pl === 'ku') lang = pl;
    else {
      const mine = posts.find((p) => String(p.user_id) === uid);
      lang = langOfText(mine?.content_ku || '') || langOfText(name) || 'ku';
    }
    const t = T[lang];

    // activity of this member
    const nt = await admin.from('notifications').select('type').eq('recipient_id', uid).gte('created_at', since).limit(500);
    const cnt: Record<string, number> = {};
    for (const r of ((nt.data as any[]) || [])) cnt[String(r.type)] = (cnt[String(r.type)] || 0) + 1;
    const act = [['like', t.likes], ['comment', t.comments], ['follow', t.follows], ['mention', t.mentions]].filter(([k]) => cnt[k]) as [string, string][];

    const fl = await admin.from('follows').select('following_id').eq('follower_id', uid).limit(1000);
    const followed = new Set(((fl.data as any[]) || []).map((r) => String(r.following_id)));
    const top = ranked.filter((p) => String(p.user_id) !== uid).slice(0, 4);
    const people = newcomers.filter((p) => String(p.id) !== uid && !followed.has(String(p.id))).slice(0, 3);

    if (!act.length && !top.length && !people.length) { skip('nothing to say'); continue; }

    const dir = lang === 'so' ? 'rtl' : 'ltr';
    const link = (path: string) => `https://rupel.app/${path}${path.includes('?') ? '&' : '?'}utm_source=email&utm_medium=digest&utm_campaign=weekly`;
    const h = (s: string) => `<h3 style="font-size:16px;color:#B45309;margin:22px 0 8px">${esc(s)}</h3>`;
    let body = `<p style="font-size:16px;color:#111827;margin:0 0 4px">${esc(t.hello(name))}</p><p style="font-size:14px;color:#4B5563;margin:0">${esc(t.intro)}</p>`;
    if (act.length) body += h(t.activity) + `<p style="font-size:15px;color:#374151;margin:0">${act.map(([k, l]) => `<b>${cnt[k]}</b> ${esc(l)}`).join(' · ')}</p>`;
    if (top.length) body += h(t.top) + top.map((p) => `<a href="${link('?p=' + encodeURIComponent(String(p.id)))}" style="display:block;text-decoration:none;color:#111827;background:#F9FAFB;border:1px solid #E5E7EB;border-radius:12px;padding:10px 12px;margin-bottom:8px"><span style="font-size:12px;color:#6B7280">${esc(String(p.author_name || p.author_handle || ''))}</span><br><span style="font-size:14px;line-height:1.6">${esc(cut(clean(p.content_ku), 160))}</span></a>`).join('');
    if (people.length) body += h(t.people) + people.map((p) => `<a href="${link('?u=' + encodeURIComponent(String(p.username)))}" style="display:inline-block;text-decoration:none;color:#111827;background:#FEF3C7;border-radius:999px;padding:6px 12px;margin:0 6px 6px 0;font-size:14px">${esc(String(p.full_name || p.username))} <span style="color:#92400E">@${esc(String(p.username))}</span></a>`).join('');
    const un = unsubUrl(uid);
    const html = `<div dir="${dir}" style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;text-align:${lang === 'so' ? 'right' : 'left'}">
      <div style="text-align:center;font-size:36px;font-weight:800;color:#111827;margin-bottom:14px"><span style="color:#B45309">R</span>ûpel</div>${body}
      <div style="text-align:center"><a href="${link('')}" style="display:inline-block;margin-top:22px;background:#B45309;color:#fff;text-decoration:none;font-weight:700;padding:12px 28px;border-radius:999px">${esc(t.open)}</a></div>
      <p style="font-size:12px;color:#9CA3AF;text-align:center;margin-top:28px;line-height:1.7">${esc(t.why)}<br><a href="${un}" style="color:#9CA3AF">${esc(t.unsub)}</a> · Rûpel · info@rupel.app</p></div>`;

    out.preview.push({ to: email, lang, activity: cnt, top: top.length, people: people.length });
    if (dry) continue;
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from, to: [email], subject: t.subject, html,
        headers: { 'List-Unsubscribe': `<${un}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
      }),
    });
    if (r.ok) {
      out.sent++;
      await admin.from('user_consents').update({ last_digest_at: new Date().toISOString() }).eq('user_id', uid);
    } else {
      let why = String(r.status);
      try { const j = await r.json(); why = String(j?.message || j?.name || why); } catch {}
      out.failed.push(`${email}: ${why}`.slice(0, 160));
    }
  }
  return Response.json({ ok: true, dry, ...out });
}
