// Server-side helper for the public post link (rupel.app/p/<id>) and its link preview.
// Reads one post with the public anon key (posts are readable by everyone, like /api/link-preview does).

export const SITE = 'https://rupel.app';

export type PublicPost = {
  id: string;
  text: string;
  handle: string;
  name: string;
  image: string;
  arabic: boolean;
};

const ARABIC_RE = /[؀-ۿݐ-ݿ]/;

export function cleanShareText(s: string): string {
  return String(s || '')
    .replace(/\[\[[^\]]*\]\]/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function clip(s: string, n: number): string {
  const t = String(s || '');
  if (t.length <= n) return t;
  return t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…';
}

export async function getPublicPost(id: string): Promise<PublicPost | null> {
  if (!/^\d{1,12}$/.test(id)) return null;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!base || !anon) return null;
  try {
    const r = await fetch(`${base}/rest/v1/posts?id=eq.${id}&select=*&limit=1`, {
      headers: { apikey: anon, Authorization: `Bearer ${anon}` },
      next: { revalidate: 300 },
    });
    if (!r.ok) return null;
    const rows: any[] = await r.json();
    const p = rows && rows[0];
    if (!p) return null;
    const text = cleanShareText(p.content_ku || p.content || '');
    const author = String(p.author_handle || p.author || '').replace(/^@+/, '');
    const image = typeof p.image_url === 'string' && /^https:\/\//.test(p.image_url) ? p.image_url : '';
    return {
      id: String(p.id),
      text,
      handle: author ? '@' + author : '',
      name: String(p.author_name || author || 'Rûpel'),
      image,
      arabic: ARABIC_RE.test(text),
    };
  } catch {
    return null;
  }
}
