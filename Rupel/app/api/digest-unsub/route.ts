// GET  /api/digest-unsub?u=<user id>&t=<token>  -> small confirmation page (a mail scanner opening the link cannot unsubscribe anyone by accident)
// POST /api/digest-unsub?u=...&t=...            -> switches the weekly digest off (also used by the mail client's one-click unsubscribe)
import { createClient } from '@supabase/supabase-js';
import { digestTokenOk } from '../../../lib/digest';

const page = (body: string) =>
  new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Rûpel</title>
<body style="font-family:system-ui,sans-serif;background:#F3F4F6;margin:0;display:flex;min-height:100vh;align-items:center;justify-content:center">
<div style="background:#fff;border-radius:18px;padding:28px;max-width:420px;margin:16px;text-align:center;box-shadow:0 2px 14px rgba(0,0,0,.08)">
<div style="font-size:34px;font-weight:800;color:#111827"><span style="color:#B45309">R</span>ûpel</div>${body}</div></body>`,
    { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } },
  );

const params = (req: Request) => {
  const u = new URL(req.url);
  return { uid: u.searchParams.get('u') || '', t: u.searchParams.get('t') || '' };
};

export async function GET(req: Request) {
  const { uid, t } = params(req);
  if (!digestTokenOk(uid, t)) return page('<p style="color:#B91C1C">Lînk derbasdar nîne · بەستەرەکە دروست نییە.</p>');
  return page(`<p style="color:#374151;line-height:1.7">Kurteya hefteyî betal bikim?<br>پوختەی هەفتانە هەڵبوەشێنمەوە؟</p>
<form method="post" action="/api/digest-unsub?u=${encodeURIComponent(uid)}&t=${encodeURIComponent(t)}">
<button style="margin-top:8px;background:#B45309;color:#fff;border:0;border-radius:999px;padding:12px 28px;font-weight:700;font-size:15px;cursor:pointer">Betal bike · هەڵیبوەشێنەوە</button></form>`);
}

export async function POST(req: Request) {
  const { uid, t } = params(req);
  if (!digestTokenOk(uid, t)) return page('<p style="color:#B91C1C">Lînk derbasdar nîne · بەستەرەکە دروست نییە.</p>');
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !service) return page('<p style="color:#B91C1C">Error</p>');
  const admin = createClient(url, service, { auth: { persistSession: false } });
  const r = await admin.from('user_consents').update({ digest_optin: false, digest_changed_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('user_id', uid);
  if (r.error) return page('<p style="color:#B91C1C">Error</p>');
  return page('<p style="color:#047857;font-weight:700;line-height:1.7">✓ Kurteya hefteyî hat betalkirin.<br>پوختەی هەفتانە هەڵوەشێندرایەوە.</p>');
}
