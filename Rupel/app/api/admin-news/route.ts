// POST /api/admin-news  (Authorization: Bearer <admin access token>)
//   { action: 'load', url }                         -> recent articles of a news source (RSS / Atom / sitemap / home page)
//   { action: 'preview', url }                      -> title / image / description of one article link
//   { action: 'publish', accountId, items: [{title, link}] } -> posts them from an official account (skips links already posted)
//   { action: 'sources' | 'source_save' | 'source_update' | 'source_toggle' | 'source_delete' | 'source_run' } -> automatic daily sources (needs the service role key)
// Only an admin may call it. Posting goes through the admin_post_as function with the caller's own token.
import { createClient } from '@supabase/supabase-js';
import { loadFeed } from '../../../lib/newsFeed';
import { getPreview, parseTarget } from '../../../lib/linkPreview';
import { runSources } from '../../../lib/newsIngest';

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

  if (action.startsWith('source')) {
    const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!service) return Response.json({ error: 'not_configured' }, { status: 500 });
    const admin = createClient(url, service, { auth: { persistSession: false } });
    const id = String(body?.id || '');
    const uuid = /^[0-9a-f-]{36}$/i;
    if (action === 'sources') {
      const r = await admin.from('news_sources').select('*').order('created_at', { ascending: false });
      if (r.error) return Response.json({ error: r.error.message }, { status: 200 });
      return Response.json({ ok: true, sources: r.data });
    }
    if (action === 'source_save') {
      const target = parseTarget(String(body?.url || '').trim());
      const accountId = String(body?.accountId || '');
      if (!target || !uuid.test(accountId)) return Response.json({ error: 'bad_request' }, { status: 400 });
      const max = Math.min(10, Math.max(1, Number(body?.max) || 5));
      const r = await admin.from('news_sources').insert({
        url: target.toString(), label: String(body?.label || '').trim().slice(0, 60) || target.hostname.replace(/^www\./, ''),
        account_id: accountId, max_per_run: max,
      });
      if (r.error) return Response.json({ error: r.error.message }, { status: 200 });
      return Response.json({ ok: true });
    }
    if (!uuid.test(id)) return Response.json({ error: 'bad_request' }, { status: 400 });
    if (action === 'source_update') {
      const patch: Record<string, any> = {};
      if (body?.url !== undefined) {
        const t = parseTarget(String(body.url).trim());
        if (!t) return Response.json({ error: 'bad_url' }, { status: 400 });
        patch.url = t.toString();
      }
      if (body?.accountId !== undefined) {
        if (!uuid.test(String(body.accountId))) return Response.json({ error: 'bad_request' }, { status: 400 });
        patch.account_id = String(body.accountId);
      }
      if (body?.label !== undefined) patch.label = String(body.label).trim().slice(0, 60) || null;
      if (body?.max !== undefined) patch.max_per_run = Math.min(10, Math.max(1, Number(body.max) || 1));
      if (!Object.keys(patch).length) return Response.json({ error: 'bad_request' }, { status: 400 });
      const r = await admin.from('news_sources').update(patch).eq('id', id);
      return Response.json(r.error ? { error: r.error.message } : { ok: true });
    }
    if (action === 'source_toggle') {
      const r = await admin.from('news_sources').update({ active: body?.active === true }).eq('id', id);
      return Response.json(r.error ? { error: r.error.message } : { ok: true });
    }
    if (action === 'source_delete') {
      const r = await admin.from('news_sources').delete().eq('id', id);
      return Response.json(r.error ? { error: r.error.message } : { ok: true });
    }
    if (action === 'source_run') {
      try {
        const reports = await runSources(admin, id);
        return Response.json({ ok: true, reports });
      } catch (e: any) {
        return Response.json({ error: String(e?.message || e) }, { status: 200 });
      }
    }
  }

  return Response.json({ error: 'bad_action' }, { status: 400 });
}
