// GET /api/cron-news  — called every 2 hours by a GitHub Actions schedule (.github/workflows/news.yml). Needs env CRON_SECRET, sent as a Bearer token.
import { createClient } from '@supabase/supabase-js';
import { runSources } from '../../../lib/newsIngest';

export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret || !url || !service) return Response.json({ error: 'not_configured' }, { status: 500 });
  if ((req.headers.get('authorization') || '') !== `Bearer ${secret}`) return Response.json({ error: 'unauthorized' }, { status: 401 });
  const admin = createClient(url, service, { auth: { persistSession: false } });
  try {
    return Response.json({ ok: true, reports: await runSources(admin) });
  } catch (e: any) {
    return Response.json({ error: String(e?.message || e) }, { status: 500 });
  }
}
