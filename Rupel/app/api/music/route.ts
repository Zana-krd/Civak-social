// GET /api/music?src=dz|it&id=ID   -> { id, title, artist, cover, preview, link, src }            fresh 30-second preview
// GET /api/music?src=yt&id=VIDEOID -> { id, title, artist, cover, link, src }                      YouTube oEmbed (title + thumbnail)
// GET /api/music?src=yt&q=NAME           -> { items: Row[] }   search YouTube (Music category) by name, needs env YOUTUBE_API_KEY (503 not_configured without it)
// New songs come from YouTube links (yt); dz / it lookups stay only so older posts keep playing.
// Only api.deezer.com, itunes.apple.com and www.youtube.com/oembed are ever contacted, ids are validated, so this is not an open proxy.
export const maxDuration = 15;

type Row = { id: string; title: string; artist: string; cover: string; preview?: string; link?: string; src: string };
const cache = new Map<string, { t: number; v: any }>();
const TTL = 10 * 60 * 1000;
const MAX = 400;

function put(k: string, v: any) {
  if (cache.size >= MAX) {
    const first = cache.keys().next().value;
    if (first !== undefined) cache.delete(first);
  }
  cache.set(k, { t: Date.now(), v });
}

async function getJson(url: string): Promise<any | null> {
  try {
    const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  }
}

function dzRow(t: any): Row | null {
  if (!t || typeof t.id !== 'number') return null;
  return {
    src: 'dz',
    id: String(t.id),
    title: String(t.title_short || t.title || '').slice(0, 120),
    artist: String(t.artist?.name || '').slice(0, 80),
    cover: String(t.album?.cover_medium || t.album?.cover || ''),
    preview: typeof t.preview === 'string' ? t.preview : undefined,
    link: typeof t.link === 'string' ? t.link : undefined,
  };
}

function itRow(t: any): Row | null {
  if (!t || typeof t.trackId !== 'number' || t.kind !== 'song') return null;
  return {
    src: 'it',
    id: String(t.trackId),
    title: String(t.trackName || '').slice(0, 120),
    artist: String(t.artistName || '').slice(0, 80),
    cover: String(t.artworkUrl100 || '').replace('100x100', '200x200'),
    preview: typeof t.previewUrl === 'string' ? t.previewUrl : undefined,
    link: typeof t.trackViewUrl === 'string' ? t.trackViewUrl : undefined,
  };
}

// ---- YouTube search by name (official YouTube Data API v3, needs env YOUTUBE_API_KEY; without it search is simply off) ----
// One search costs 100 of the 10,000 free daily quota units, so results are cached and there are small safety caps.
const ytSearchCache = new Map<string, { t: number; v: Row[] }>();
const YT_TTL = 60 * 60 * 1000;
const dayCount = { d: '', n: 0 };
const ipHits = new Map<string, number[]>();
const decode = (x: string) =>
  x.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();

async function ytSearch(q: string, ip: string): Promise<{ rows?: Row[]; error?: string }> {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return { error: 'not_configured' };
  const ck = q.toLowerCase();
  const hit = ytSearchCache.get(ck);
  if (hit && Date.now() - hit.t < YT_TTL) return { rows: hit.v };
  // per-visitor cap: 12 searches a minute
  const now = Date.now();
  const arr = (ipHits.get(ip) || []).filter((t) => now - t < 60000);
  if (arr.length >= 12) return { error: 'slow_down' };
  arr.push(now); ipHits.set(ip, arr);
  if (ipHits.size > 2000) ipHits.clear();
  // daily cap (default 90 real searches = 9,000 quota units of the free 10,000)
  const today = new Date().toISOString().slice(0, 10);
  if (dayCount.d !== today) { dayCount.d = today; dayCount.n = 0; }
  const max = Math.min(95, Math.max(1, Number(process.env.YT_SEARCH_DAILY_MAX) || 90));
  if (dayCount.n >= max) return { error: 'daily_limit' };
  dayCount.n++;
  const url =
    'https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&videoEmbeddable=true&maxResults=8&safeSearch=moderate' +
    '&q=' + encodeURIComponent(q) + '&key=' + encodeURIComponent(key);
  const j = await getJson(url);
  if (!j || !Array.isArray(j.items)) return { error: 'search_failed' };
  const rows: Row[] = [];
  for (const it of j.items) {
    const vid = it?.id?.videoId;
    if (typeof vid !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(vid)) continue;
    rows.push({
      src: 'yt', id: vid,
      title: decode(String(it.snippet?.title || '')).slice(0, 120),
      artist: decode(String(it.snippet?.channelTitle || '')).replace(/ - Topic$/, '').slice(0, 80),
      cover: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
      link: 'https://www.youtube.com/watch?v=' + vid,
    });
  }
  if (ytSearchCache.size >= 300) { const f = ytSearchCache.keys().next().value; if (f !== undefined) ytSearchCache.delete(f); }
  ytSearchCache.set(ck, { t: Date.now(), v: rows });
  return { rows };
}

const NOCACHE = { 'Cache-Control': 'no-store' };
const SHORT = { 'Cache-Control': 'public, s-maxage=300' };

export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  const src = (sp.get('src') || 'dz').trim();
  const id = (sp.get('id') || '').trim();
    if (!['dz', 'it', 'yt'].includes(src)) return Response.json({ error: 'bad_src' }, { status: 400, headers: NOCACHE });

  const q = (sp.get('q') || '').trim();
  if (q && src === 'yt') {
    if (q.length < 2 || q.length > 80) return Response.json({ error: 'bad_q' }, { status: 400, headers: NOCACHE });
    const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x';
    const r = await ytSearch(q, ip);
    if (r.error) return Response.json({ error: r.error }, { status: r.error === 'not_configured' ? 503 : r.error === 'search_failed' ? 502 : 429, headers: NOCACHE });
    return Response.json({ items: r.rows || [] }, { headers: { 'Cache-Control': 'public, s-maxage=600' } });
  }

  if (id) {
    const okId = src === 'yt' ? /^[A-Za-z0-9_-]{11}$/.test(id) : /^\d{1,12}$/.test(id);
    if (!okId) return Response.json({ error: 'bad_id' }, { status: 400, headers: NOCACHE });
    const k = `${src}:t:${id}`;
    const hit = cache.get(k);
    if (hit && Date.now() - hit.t < TTL) return Response.json(hit.v, { headers: SHORT });
    let row: Row | null = null;
    if (src === 'dz') {
      const j = await getJson('https://api.deezer.com/track/' + id);
      row = j && !j.error ? dzRow(j) : null;
      if (row && !row.preview) row = null;
    } else if (src === 'it') {
      const j = await getJson('https://itunes.apple.com/lookup?id=' + id);
      row = itRow(Array.isArray(j?.results) ? j.results[0] : null);
      if (row && !row.preview) row = null;
    } else {
      const j = await getJson('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id));
      if (j && typeof j.title === 'string') {
        row = {
          src: 'yt', id,
          title: String(j.title).slice(0, 120),
          artist: String(j.author_name || '').slice(0, 80),
          cover: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
          link: 'https://www.youtube.com/watch?v=' + id,
        };
      }
    }
    if (!row) return Response.json({ error: 'not_found' }, { status: 404, headers: { 'Cache-Control': 'public, s-maxage=60' } });
    put(k, row);
    return Response.json(row, { headers: SHORT });
  }

  return Response.json({ error: 'bad_request' }, { status: 400, headers: NOCACHE });
}
