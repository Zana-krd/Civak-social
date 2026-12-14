import { createHmac, timingSafeEqual } from 'node:crypto';

// One "we miss you" mail (Kurmancî + Soranî in the same mail). Signed one-click unsubscribe link, like the weekly digest.
const secret = () => process.env.DIGEST_SECRET || process.env.CRON_SECRET || '';
export const reactToken = (uid: string): string => createHmac('sha256', secret()).update('react:' + uid).digest('hex');
export const reactTokenOk = (uid: string, token: string): boolean => {
  if (!secret() || !uid || !token) return false;
  const a = Buffer.from(reactToken(uid));
  const b = Buffer.from(String(token));
  return a.length === b.length && timingSafeEqual(a, b);
};
export const reactUnsubUrl = (uid: string): string =>
  `https://rupel.app/api/reactivation-unsub?u=${encodeURIComponent(uid)}&t=${reactToken(uid)}`;

const esc = (s: string) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c]);
const toSo = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);

export async function sendReactivation(user: { id: string; email: string }, name: string, newPosts: number): Promise<{ ok: boolean; error?: string }> {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM?.trim();
  if (!key || !from) return { ok: false, error: 'not_configured' };
  const un = reactUnsubUrl(user.id);
  const link = 'https://rupel.app/?utm_source=email&utm_medium=reactivation&utm_campaign=miss_you';
  const first = String(name || '').trim().split(' ')[0];
  const showN = newPosts >= 5;
  const ku1 = `${first ? `Silav ${first}` : 'Silav'}, demek e te serdana Rûpelê nekiriye.${showN ? ` Di vê hefteyê de ${newPosts} postên nû hatin weşandin.` : ''} Çaxê dem hebe, were û binêre.`;
  const so1 = `${first ? `سڵاو ${first}` : 'سڵاو'}، ماوەیەکە سەردانی رووپەلت نەکردووە.${showN ? ` ئەم هەفتەیە ${toSo(newPosts)} بابەتی نوێ بڵاوکرایەوە.` : ''} هەر کاتێک کاتت هەبوو، وەرە و ببینە.`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px">
    <div style="font-size:42px;font-weight:800;color:#101828;text-align:center"><span style="color:#B45309">R</span>ûpel</div>
    <p style="font-size:16px;line-height:1.7;color:#374151">${esc(ku1)}</p>
    <p dir="rtl" style="font-size:16px;line-height:1.9;color:#374151">${esc(so1)}</p>
    <p style="text-align:center;margin:22px 0"><a href="${link}" style="display:inline-block;background:#B45309;color:#fff;font-weight:700;text-decoration:none;padding:12px 28px;border-radius:999px">Rûpelê veke · رووپەل بکەرەوە</a></p>
    <p style="font-size:12px;color:#6B7280;text-align:center;line-height:1.8">Ev E-Mail tenê carekê tê. · ئەم نامەیە تەنیا یەک جار دێت.<br><a href="${un}" style="color:#6B7280">Êdî neşîne · چیتر مەینێرە</a> · Rûpel · info@rupel.app</p>
  </div>`;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from, to: [user.email], subject: 'Rûpel · Em li benda te ne · ئێمە چاوەڕێتین', html,
      headers: { 'List-Unsubscribe': `<${un}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
    }),
  });
  if (!r.ok) {
    let why = String(r.status);
    try { const j: any = await r.json(); why = String(j?.message || j?.name || why); } catch {}
    return { ok: false, error: why.slice(0, 160) };
  }
  return { ok: true };
}
