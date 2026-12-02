// POST /api/admin-news  (Authorization: Bearer <admin access token>)
//   { action: 'load', url }                         -> recent articles of a news source (RSS / Atom / sitemap / home page)
//   { action: 'preview', url }                      -> title / image / description of one article link
//   { action: 'publish', accountId, items: [{title, link}] } -> posts them from an official account (skips links already posted)
// Only an admin may call it. Posting goes through the admin_post_as function with the caller's own token.
import { createClient } from '@supabase/supabase-js';
import { loadFeed } from '../../../lib/newsFeed';
import { getPreview } from '../../../lib/linkPreview';

export const maxDuration = 30;

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return Response.json({ error: 'not_configured' }, { status: 500 });

  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return Response.json({ error: 'unauthorized' }, { status: 401 });
  const db = createClient(url, anon, {
    auth: { persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: isAdmin, error: adminErr } = await db.rpc('is_admin');
  if (adminErr || isAdmin !== true) return Response.json({ error: 'forbidden' }, { status: 403 });

  let body: any = {};
  try { body = await req.json(); } catch {}
  const action = String(body?.action || '');

  if (action === 'load') {
    try {
      const r = await loadFeed(String(body?.url || ''));
      return Response.json({ ok: true, ...r });
    } catch (e: any) {
      return Response.json({ error: String(e?.message || 'failed'), tried: e?.tried || [] }, { status: 200 });
    }
  }

  if (action === 'preview') {
    const p = await getPreview(String(body?.url || ''));
    if (!p) return Response.json({ error: 'no_preview' }, { status: 200 });
    return Response.json({ ok: true, title: p.title, description: p.description, image: p.image, link: p.url });
  }

  if (action === 'publish') {
    const accountId = String(body?.accountId || '');
    const items: { title: string; link: string }[] = Array.isArray(body?.items) ? body.items.slice(0, 10) : [];
    if (!/^[0-9a-f-]{36}$/i.test(accountId) || !items.length) return Response.json({ error: 'bad_request' }, { status: 400 });
    let published = 0, skipped = 0;
    const failed: string[] = [];
    // oldest first, so the newest ends up on top of the feed
    for (const it of items.reverse()) {
      const link = String(it?.link || '').trim();
      const title = String(it?.title || '').replace(/\s+/g, ' ').trim().slice(0, 300);
      if (!/^https?:\/\/\S+$/i.test(link) || !title) { failed.push(link || '?'); continue; }
      const dup = await db.from('posts').select('id').ilike('content_ku', `%${link}%`).limit(1);
      if (!dup.error && dup.data && dup.data.length) { skipped++; continue; }
      const r = await db.rpc('admin_post_as', {
        p_user: accountId, p_content: `${title}\n\n${link}`, p_images: null, p_place: null, p_poll: null, p_thread: null, p_pos: null,
      });
      if (r.error) {
        failed.push(r.error.message);
        if (/not_official|not_admin/.test(r.error.message)) break;
      } else published++;
    }
    return Response.json({ ok: true, published, skipped, failed });
  }

  return Response.json({ error: 'bad_action' }, { status: 400 });
}
