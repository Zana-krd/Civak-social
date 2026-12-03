// GET /api/music?q=name   -> { results: [{ id, title, artist, cover, preview }] }   (Deezer search)
// GET /api/music?id=12345 -> { id, title, artist, cover, preview, link }   (fresh 30-second preview URL)
// Deezer preview links expire, so posts store only the track id and the preview is resolved when someone presses play.
// Only api.deezer.com is ever contacted, and ids must be digits, so this is not an open proxy.
export const maxDuration = 15;

type Row = { id: number; title: string; artist: string; cover: string; preview?: string; link?: string };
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

function slim(t: any): Row | null {
  if (!t || typeof t.id !== 'number') return null;
  return {
    id: t.id,
    title: String(t.title_short || t.title || '').slice(0, 120),
    artist: String(t.artist?.name || '').slice(0, 80),
    cover: String(t.album?.cover_medium || t.album?.cover || ''),
    preview: typeof t.preview === 'string' ? t.preview : undefined,
    link: typeof t.link === 'string' ? t.link : undefined,
  };
}

async function dz(path: string): Promise<any | null> {
  try {
    const r = await fetch('https://api.deezer.com' + path, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const j = await r.json();
    return j && !j.error ? j : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  const id = (sp.get('id') || '').trim();
  const q = (sp.get('q') || '').trim().slice(0, 80);

  if (id) {
    if (!/^\d{1,12}$/.test(id)) return Response.json({ error: 'bad_id' }, { status: 400 });
    const k = 't:' + id;
    const hit = cache.get(k);
    if (hit && Date.now() - hit.t < TTL) return Response.json(hit.v, { headers: { 'Cache-Control': 'public, s-maxage=300' } });
    const j = await dz('/track/' + id);
    const row = slim(j);
    if (!row || !row.preview) return Response.json({ error: 'not_found' }, { status: 404, headers: { 'Cache-Control': 'public, s-maxage=60' } });
    put(k, row);
    return Response.json(row, { headers: { 'Cache-Control': 'public, s-maxage=300' } });
  }

  if (q.length >= 2) {
    const k = 's:' + q.toLowerCase();
    const hit = cache.get(k);
    if (hit && Date.now() - hit.t < TTL) return Response.json({ results: hit.v }, { headers: { 'Cache-Control': 'public, s-maxage=300' } });
    const j = await dz('/search?limit=8&q=' + encodeURIComponent(q));
    if (!j) return Response.json({ error: 'unavailable' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
    const results = (Array.isArray(j.data) ? j.data : [])
      .map(slim)
      .filter((x: Row | null): x is Row => !!x)
      .map(({ id, title, artist, cover, preview }: Row) => ({ id, title, artist, cover, preview })); // preview: listen before choosing
    put(k, results);
    return Response.json({ results }, { headers: { 'Cache-Control': 'public, s-maxage=300' } });
  }

  return Response.json({ error: 'bad_request' }, { status: 400 });
}
