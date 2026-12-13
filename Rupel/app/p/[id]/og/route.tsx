// GET /p/<post id>/og  ->  1200x630 link-preview picture for a post without its own image.
// Latin text only: the default font here has no Arabic-script glyphs, so a post written in Arabic script
// shows only the author and the Rûpel name (the text itself still goes into the page's description).
import { ImageResponse } from 'next/og';
import { clip, getPublicPost } from '../../../../lib/postShare';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const post = await getPublicPost(id);
  const text = post && !post.arabic ? clip(post.text, 220) : '';
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          background: '#f3f4f6',
          padding: 64,
          color: '#111827',
        }}
      >
        <div style={{ display: 'flex', fontSize: 64, fontWeight: 700, color: '#B45309' }}>Rûpel</div>
        {post ? (
          <div style={{ display: 'flex', flexDirection: 'column', marginTop: 36 }}>
            <div style={{ display: 'flex', fontSize: 40, fontWeight: 700 }}>{clip(post.name, 40)}</div>
            <div style={{ display: 'flex', fontSize: 30, color: '#6b7280' }}>{post.handle}</div>
          </div>
        ) : null}
        {text ? (
          <div style={{ display: 'flex', fontSize: 44, lineHeight: 1.35, marginTop: 28 }}>{text}</div>
        ) : null}
        <div style={{ display: 'flex', marginTop: 'auto', fontSize: 34, fontWeight: 700, color: '#B45309' }}>rupel.app</div>
      </div>
    ),
    { width: 1200, height: 630, headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } }
  );
}
