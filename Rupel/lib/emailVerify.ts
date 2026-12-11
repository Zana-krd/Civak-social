// Shared by /api/email-verify and /api/cron-verify-reminder: creates a code + link for a member and mails them (ku + so in one mail).
import { randomBytes, randomInt } from 'crypto';

const esc = (s: string) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c]);

export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || 'https://rupel.app').replace(/\/+$/, '');

export async function issueAndSend(admin: any, user: { id: string; email: string }, reminder = false) {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM?.trim();
  if (!key || !from) return { ok: false as const, error: 'not_configured' };
  const code = String(randomInt(100000, 1000000));
  const token = randomBytes(24).toString('hex');
  const now = new Date();
  const up = await admin.from('email_verifications').upsert(
    { user_id: user.id, code, token, attempts: 0, last_sent_at: now.toISOString(), expires_at: new Date(now.getTime() + 24 * 3600 * 1000).toISOString() },
    { onConflict: 'user_id' }
  );
  if (up.error) return { ok: false as const, error: 'db' };
  const link = `${siteUrl()}/api/email-verify?t=${token}`;
  const subject = reminder ? 'Rûpel · E-Maila xwe piştrast bike · ئیمەیڵەکەت پشتڕاست بکەرەوە' : 'Rûpel · Koda piştrastkirinê · کۆدی پشتڕاستکردنەوە';
  const intro = reminder
    ? ['Hesabê te li Rûpelê ye, lê E-Mail hê nehatiye piştrastkirin. Heta tu piştrast nekî, nikarî tiştekî bi nivîsî biweşînî.', 'هەژمارەکەت لە ڕووپەڵ هەیە، بەڵام ئیمەیڵەکەت هێشتا پشتڕاست نەکراوەتەوە. تا پشتڕاستی نەکەیتەوە ناتوانیت شتێک بنووسیت.']
    : ['Ji bo piştrastkirina E-Maila xwe, kodê li Rûpelê binivîse an jî bişkojkê bitikîne.', 'بۆ پشتڕاستکردنەوەی ئیمەیڵەکەت، کۆدەکە لە ڕووپەڵ بنووسە یان دوگمەکە دابگرە.'];
  const html = `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px">
    <div style="font-size:42px;font-weight:800;color:#101828;text-align:center"><span style="color:#B45309">R</span>ûpel</div>
    <p style="font-size:16px;line-height:1.7;color:#374151">${esc(intro[0])}</p>
    <p dir="rtl" style="font-size:16px;line-height:1.9;color:#374151">${esc(intro[1])}</p>
    <p style="text-align:center;font-size:34px;letter-spacing:8px;font-weight:800;color:#101828;margin:18px 0" dir="ltr">${code}</p>
    <p style="text-align:center;margin:22px 0"><a href="${link}" style="display:inline-block;background:#B45309;color:#fff;font-weight:700;text-decoration:none;padding:12px 28px;border-radius:999px">Piştrast bike · پشتڕاستی بکەرەوە</a></p>
    <p style="font-size:12px;color:#6B7280;text-align:center">Heke te ev nexwestibe, guh nede. · ئەگەر تۆ داوات نەکردووە، گوێی پێ مەدە.</p>
  </div>`;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [user.email], subject, html }),
  });
  if (!r.ok) return { ok: false as const, error: 'send_failed' };
  return { ok: true as const };
}
