'use client';
// Video links of TikTok, Instagram and Facebook inside a post. Nothing is loaded from those sites before the person taps:
// a card with a video icon is shown first; one tap opens the platform's own player inside the post (YouTube has its own card, see SongParts.tsx).
import { useState } from 'react';

export type SocialVideo = { kind: 'tiktok' | 'instagram' | 'facebook'; embed: string; ratio: string; name: string };

// true: the player is shown right away (it loads when the post comes near the screen); false: a card first, the player loads after one tap.
export const SOCIAL_AUTOLOAD = true;

export const pcSocialVideo = (url: string): SocialVideo | null => {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '').replace(/^web\./, '');
    const parts = u.pathname.split('/').filter(Boolean);
    if (host === 'tiktok.com') {
      // https://www.tiktok.com/@user/video/1234567890123456789 (short links such as vm.tiktok.com cannot be resolved here)
      const i = parts.indexOf('video');
      const id = i >= 0 ? parts[i + 1] || '' : '';
      if (/^\d{8,25}$/.test(id)) return { kind: 'tiktok', embed: `https://www.tiktok.com/embed/v2/${id}`, ratio: '9 / 16', name: 'TikTok' };
      return null;
    }
    if (host === 'instagram.com') {
      // https://www.instagram.com/reel/CODE/ , /p/CODE/ , /tv/CODE/ (also /user/reel/CODE/)
      const i = parts.findIndex((p) => p === 'reel' || p === 'reels' || p === 'p' || p === 'tv');
      const code = i >= 0 ? parts[i + 1] || '' : '';
      if (/^[A-Za-z0-9_-]{5,20}$/.test(code)) {
        const t = parts[i] === 'reels' ? 'reel' : parts[i];
        return { kind: 'instagram', embed: `https://www.instagram.com/${t}/${code}/embed`, ratio: '3 / 4', name: 'Instagram' };
      }
      return null;
    }
    if (host === 'facebook.com' || host === 'fb.watch') {
      const isVideo = host === 'fb.watch' || parts.includes('videos') || parts[0] === 'reel' || parts[0] === 'watch' || parts[0] === 'share';
      if (!isVideo) return null;
      const reel = parts[0] === 'reel';
      return {
        kind: 'facebook',
        embed: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(u.toString())}&show_text=false&width=500`,
        ratio: reel ? '9 / 16' : '16 / 9',
        name: 'Facebook',
      };
    }
    return null;
  } catch {
    return null;
  }
};

export const VideoIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="2.5" y="4.5" width="19" height="15" rx="3.5" />
    <path d="m10.2 9 4.8 3-4.8 3z" fill="#f59e0b" stroke="#f59e0b" />
  </svg>
);

export function SocialVideoCard({ v, url, fill = false }: { v: SocialVideo; url: string; fill?: boolean }) {
  const [on, setOn] = useState(SOCIAL_AUTOLOAD);
  const box = v.kind === 'facebook' ? { aspectRatio: v.ratio } : { aspectRatio: v.ratio, maxHeight: 620 };
  if (on) {
    return (
      <div className={`mx-auto w-full ${fill ? 'h-full flex flex-col' : ''}`} style={fill ? undefined : { maxWidth: v.ratio === '16 / 9' ? '100%' : v.kind === 'instagram' ? 480 : 360 }} onClick={(e) => e.stopPropagation()}>
        <div className={`relative overflow-hidden rounded-xl border border-gray-800 bg-black w-full ${fill ? 'flex-1 min-h-0' : ''}`} style={fill ? undefined : box}>
          <iframe
            src={v.embed}
            title={v.name}
            className="w-full h-full"
            style={{ border: 0 }}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            sandbox="allow-scripts allow-same-origin allow-presentation"
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      </div>
    );
  }
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={(e) => { e.stopPropagation(); setOn(true); }}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); setOn(true); } }}
      className="relative overflow-hidden rounded-xl border border-gray-800 cursor-pointer w-full flex items-center justify-center"
      style={{ ...(fill ? { height: '100%' } : { aspectRatio: '16 / 9' }), background: 'linear-gradient(135deg,#1f2937,#111827)' }}
      aria-label={v.name}
    >
      <span className="absolute top-2.5 start-2.5 inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full" style={{ background: 'rgba(0,0,0,0.55)', color: '#fff' }}>
        <VideoIcon className="w-3.5 h-3.5" /> {v.name}
      </span>
      <span className="w-14 h-14 rounded-full flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.65)' }}>
        <svg viewBox="0 0 24 24" className="w-7 h-7" fill="#ffffff" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
      </span>
    </div>
  );
}
