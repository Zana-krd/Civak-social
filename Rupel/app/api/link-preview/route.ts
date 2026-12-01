// GET /api/link-preview?url=...  ->  { url, title, description, image, siteName, domain }
// Only URLs that appear in an existing post are fetched (posts can only be created by signed-in users),
// so this endpoint cannot be used as an open proxy.
import { getPreview, parseTarget, type Preview } from '../../../lib/linkPreview';

const CACHE_TTL_MS = 60 * 60 * 1000;
const CACHE_MAX = 300;
const cache = new Map<string, { t: number; v: Preview | null }>();

const CDN_OK = 'public, s-maxage=86400, stale-while-revalidate=604800';
const CDN_MISS = 'public, s-maxage=600';

async function urlIsInSomePost(url: string): Promise<boolean> {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!base || !anon) return false;
  try {
    const q = `${base}/rest/v1/posts?select=id&limit=1&content_ku=ilike.${encodeURIComponent('*' + url + '*')}`;
    const r = await fetch(q, { headers: { apikey: anon, Authorization: `Bearer ${anon}` }, cache: 'no-store' });
    if (!r.ok) return false;
    const rows = await r.json();
    return Array.isArray(rows) && rows.length > 0;
  } catch {
    return false;
  }
}

export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get('url') || '';
  const target = parseTarget(raw);
  if (!target) {
    return Response.json({ error: 'bad url' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }
  const key = target.toString();

  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < CACHE_TTL_MS) {
    return hit.v
      ? Response.json(hit.v, { headers: { 'Cache-Control': CDN_OK } })
      : Response.json({ error: 'no preview' }, { status: 404, headers: { 'Cache-Control': CDN_MISS } });
  }

  if (!(await urlIsInSomePost(raw))) {
    return Response.json({ error: 'unknown url' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }

  const preview = await getPreview(key);
  if (cache.size >= CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, { t: Date.now(), v: preview });

  return preview
    ? Response.json(preview, { headers: { 'Cache-Control': CDN_OK } })
    : Response.json({ error: 'no preview' }, { status: 404, headers: { 'Cache-Control': CDN_MISS } });
}
