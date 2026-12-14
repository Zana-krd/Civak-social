// POST /api/client-error { code, message, path, lang, ua, offline }
// Called by the error page. Stores a short, anonymous crash record (no user id, no e-mail). Needs the table from client_errors.sql.
import { createClient } from '@supabase/supabase-js';

const cut = (v: any, n: number) => String(v ?? '').slice(0, n);
let lastMin = 0;
let countMin = 0;

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !service) return Response.json({ ok: false }, { status: 200 });
  // very simple flood guard (per server instance): at most 30 records a minute
  const now = Math.floor(Date.now() / 60000);
  if (now !== lastMin) { lastMin = now; countMin = 0; }
  if (++countMin > 30) return Response.json({ ok: false }, { status: 429 });
  let b: any = {};
  try { b = await req.json(); } catch { return Response.json({ ok: false }, { status: 400 }); }
  const admin = createClient(url, service, { auth: { persistSession: false } });
  const { error } = await admin.from('client_errors').insert({
    code: cut(b.code, 12),
    message: cut(b.message, 300),
    path: cut(b.path, 120),
    lang: cut(b.lang, 4),
    ua: cut(b.ua, 160),
    offline: b.offline === true,
  });
  return Response.json({ ok: !error });
}
