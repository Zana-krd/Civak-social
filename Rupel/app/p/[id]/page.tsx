import type { Metadata } from 'next';
import RedirectToApp from './RedirectToApp';
import { SITE, clip, getPublicPost } from '../../../lib/postShare';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const post = await getPublicPost(id);
  const url = `${SITE}/p/${encodeURIComponent(id)}`;
  if (!post) {
    return { title: 'Rûpel', alternates: { canonical: url }, robots: { index: false } };
  }
  const who = post.handle ? `${post.name} (${post.handle})` : post.name;
  const title = `${who} · Rûpel`;
  const description = clip(post.text, 180) || 'Rûpel · tora civakî ya kurdî';
  const image = post.image || `${SITE}/p/${encodeURIComponent(id)}/og`;
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: { index: false, follow: false },
    openGraph: {
      type: 'article',
      url,
      title,
      description,
      siteName: 'Rûpel',
      images: [{ url: image }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

export default async function PostLinkPage({ params }: Props) {
  const { id } = await params;
  const post = await getPublicPost(id);
  const to = `/?p=${encodeURIComponent(id)}`;
  return (
    <main style={{ fontFamily: 'sans-serif', padding: 24, maxWidth: 560, margin: '0 auto', color: '#111827' }}>
      <RedirectToApp to={to} />
      <h1 style={{ color: '#B45309', fontSize: 28, margin: '0 0 12px' }}>Rûpel</h1>
      {post ? (
        <>
          <p style={{ margin: 0, fontWeight: 600 }}>{post.name}</p>
          <p style={{ margin: '0 0 12px', color: '#6b7280' }}>{post.handle}</p>
          <p style={{ whiteSpace: 'pre-wrap' }} dir="auto">{clip(post.text, 400)}</p>
        </>
      ) : null}
      <p>
        <a href={to} style={{ color: '#B45309' }}>rupel.app</a>
      </p>
    </main>
  );
}
