// GET /api/music?src=dz|it&q=name  -> { results: [{ id, title, artist, cover, preview, src }] }   search
// GET /api/music?src=dz|it&id=ID   -> { id, title, artist, cover, preview, link, src }            fresh 30-second preview
// GET /api/music?src=yt&id=VIDEOID -> { id, title, artist, cover, link, src }                      YouTube oEmbed (title + thumbnail)
// Libraries: Deezer (dz), Apple/iTunes (it), YouTube link (yt, no search: the person pastes a link).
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

const NOCACHE = { 'Cache-Control': 'no-store' };
const SHORT = { 'Cache-Control': 'public, s-maxage=300' };

export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  const src = (sp.get('src') || 'dz').trim();
  const id = (sp.get('id') || '').trim();
  const q = (sp.get('q') || '').trim().slice(0, 80);
  if (!['dz', 'it', 'yt'].includes(src)) return Response.json({ error: 'bad_src' }, { status: 400, headers: NOCACHE });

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

  if (q.length >= 2 && src !== 'yt') {
    const k = `${src}:s:${q.toLowerCase()}`;
    const hit = cache.get(k);
    if (hit && Date.now() - hit.t < TTL) return Response.json({ results: hit.v }, { headers: SHORT });
    let results: Row[] = [];
    if (src === 'dz') {
      const j = await getJson('https://api.deezer.com/search?limit=8&q=' + encodeURIComponent(q));
      if (!j || j.error) return Response.json({ error: 'unavailable' }, { status: 502, headers: NOCACHE });
      results = (Array.isArray(j.data) ? j.data : []).map(dzRow).filter((x: Row | null): x is Row => !!x);
    } else {
      const j = await getJson('https://itunes.apple.com/search?media=music&entity=song&limit=10&term=' + encodeURIComponent(q));
      if (!j) return Response.json({ error: 'unavailable' }, { status: 502, headers: NOCACHE });
      results = (Array.isArray(j.results) ? j.results : []).map(itRow).filter((x: Row | null): x is Row => !!x && !!x.preview);
    }
    results = results.map(({ src, id, title, artist, cover, preview }) => ({ src, id, title, artist, cover, preview }));
    put(k, results);
    return Response.json({ results }, { headers: SHORT });
  }

  return Response.json({ error: 'bad_request' }, { status: 400, headers: NOCACHE });
}
