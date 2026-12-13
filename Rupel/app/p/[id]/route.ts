// GET /p/<post id>  ->  a small HTML page with Open Graph / Twitter tags for link previews (WhatsApp, Telegram, Facebook, X ...).
// People who open it are sent on to the app (/?p=<id>) by a script; preview bots read the tags and stop here.
// Written as a route handler (plain HTML) so it needs no layout or Suspense under cacheComponents.
import { SITE, clip, getPublicPost } from '../../../lib/postShare';

const esc = (s: string) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const post = await getPublicPost(id);
  const safeId = /^\d{1,12}$/.test(id) ? id : '';
  const url = `${SITE}/p/${safeId}`;
  const to = safeId ? `/?p=${safeId}` : '/';

  let tags = '<title>Rûpel</title><meta name="robots" content="noindex, nofollow">';
  let body = '';
  if (post) {
    const who = post.handle ? `${post.name} (${post.handle})` : post.name;
    const title = `${who} · Rûpel`;
    const description = clip(post.text, 180) || 'Rûpel · tora civakî ya kurdî';
    const image = post.image || `${SITE}/p/${safeId}/og`;
    tags = [
      `<title>${esc(title)}</title>`,
      '<meta name="robots" content="noindex, nofollow">',
      `<meta name="description" content="${esc(description)}">`,
      `<link rel="canonical" href="${esc(url)}">`,
      '<meta property="og:type" content="article">',
      '<meta property="og:site_name" content="Rûpel">',
      `<meta property="og:url" content="${esc(url)}">`,
      `<meta property="og:title" content="${esc(title)}">`,
      `<meta property="og:description" content="${esc(description)}">`,
      `<meta property="og:image" content="${esc(image)}">`,
      '<meta name="twitter:card" content="summary_large_image">',
      `<meta name="twitter:title" content="${esc(title)}">`,
      `<meta name="twitter:description" content="${esc(description)}">`,
      `<meta name="twitter:image" content="${esc(image)}">`,
    ].join('\n');
    body = `<p><strong>${esc(post.name)}</strong> <span style="color:#6b7280">${esc(post.handle)}</span></p><p dir="auto" style="white-space:pre-wrap">${esc(clip(post.text, 400))}</p>`;
  }

  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${tags}
</head><body style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#111827">
<h1 style="color:#B45309;margin:0 0 12px">Rûpel</h1>${body}<p><a href="${esc(to)}" style="color:#B45309">rupel.app</a></p>
<script>try{location.replace(${JSON.stringify(to)})}catch(e){}</script>
</body></html>`;

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600',
    },
  });
}
