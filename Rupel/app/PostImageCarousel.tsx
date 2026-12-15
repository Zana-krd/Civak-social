'use client';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { VideoIcon } from './SocialVideo';

// The media of one post: several pictures and/or a video, swiped sideways. The edge of the next slide peeks in, a counter
// (with a video icon when a video is among them) and dots show the position. Pictures share the frame of the first one and are
// shown whole; the video slide keeps the video's own proportions (never cropped), so the height follows the slide in view.
// Tap on a picture opens the large viewer. When the video slide is left, its player is closed (the sound stops).
export default function PostImageCarousel({
  urls,
  onOpen,
  video,
}: {
  urls: string[];
  onOpen: (i: number) => void;
  video?: { ratio: string; render: () => ReactNode };
}) {
  const tr = useRef<HTMLDivElement>(null);
  const [cur, setCur] = useState(0);
  const [ratio, setRatio] = useState(1); // width / height of the picture frame, from the first picture (kept between 4:5 and 16:10)
  const [h, setH] = useState<number | undefined>(undefined);
  const [cw, setCw] = useState(0); // width of the slider, to keep the counter inside a narrower (tall) video
  const raf = useRef(0);
  const count = urls.length + (video ? 1 : 0);
  const videoIdx = video ? urls.length : -1;

  useEffect(() => () => { if (raf.current) cancelAnimationFrame(raf.current); }, []);

  const measure = () => {
    const el = tr.current;
    const c = el && (el.children[cur] as HTMLElement | undefined);
    if (c) setH(c.offsetHeight);
    if (el) setCw(el.clientWidth);
  };
  useLayoutEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur, ratio, count]);

  const onScroll = () => {
    if (raf.current) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = 0;
      const el = tr.current;
      if (!el) return;
      let best = 0;
      let bv = Infinity;
      for (let i = 0; i < el.children.length; i++) {
        const c = el.children[i] as HTMLElement;
        const d = Math.abs(c.offsetLeft - el.scrollLeft - (el.clientWidth - c.clientWidth) / 2);
        if (d < bv) { bv = d; best = i; }
      }
      setCur(best);
    });
  };

  const go = (i: number) => {
    const el = tr.current;
    const c = el && (el.children[i] as HTMLElement | undefined);
    if (!el || !c) return;
    el.scrollTo({ left: c.offsetLeft - (el.clientWidth - c.clientWidth) / 2, behavior: 'smooth' });
  };

  // the video keeps its own proportions; a tall video is limited to 620px height and centred
  const vr = video ? video.ratio.split('/').map((x) => parseFloat(x)) : [16, 9];
  const vRatio = vr[0] && vr[1] ? vr[0] / vr[1] : 16 / 9;

  return (
    <div dir="ltr" className="relative" onClick={(e) => e.stopPropagation()}>
      <div
        ref={tr}
        onScroll={onScroll}
        className="flex gap-1.5 overflow-x-auto overflow-y-hidden rounded-xl items-start"
        style={{ scrollSnapType: 'x mandatory', scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch', height: h, transition: 'height .25s ease' }}
      >
        {urls.map((u, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onOpen(i)}
            className="shrink-0 overflow-hidden rounded-xl border border-gray-800 bg-gray-950 cursor-zoom-in flex items-center justify-center"
            style={{ flexBasis: i === count - 1 ? '100%' : '92%', scrollSnapAlign: 'center', aspectRatio: String(ratio) }}
          >
            <img
              src={u}
              alt=""
              loading={i === 0 ? 'eager' : 'lazy'}
              draggable={false}
              className="w-full h-full object-contain"
              onLoad={i === 0 ? (e) => {
                const im = e.currentTarget;
                if (im.naturalWidth && im.naturalHeight) setRatio(Math.min(1.6, Math.max(0.8, im.naturalWidth / im.naturalHeight)));
              } : undefined}
            />
          </button>
        ))}
        {video && (
          <div className="shrink-0 flex justify-center" style={{ flexBasis: '100%', scrollSnapAlign: 'center' }}>
            <div
              style={{
                width: vRatio < 1 ? `min(100%, ${Math.round(620 * vRatio)}px)` : '100%',
                aspectRatio: video.ratio,
                maxHeight: 620,
              }}
            >
              {cur === videoIdx ? video.render() : <div className="w-full h-full rounded-xl" style={{ background: 'linear-gradient(135deg,#1f2937,#111827)' }} />}
            </div>
          </div>
        )}
      </div>
      <span
        style={{ right: cur === videoIdx && vRatio < 1 && cw ? Math.max(8, (cw - Math.min(cw, 620 * vRatio)) / 2 + 8) : 8, background: 'rgba(17,24,39,.7)' }}
        className="absolute top-2 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold text-white pointer-events-none"
      >
        {video && <VideoIcon className="w-3 h-3" />}
        {cur + 1}/{count}
      </span>
      {cur > 0 && (
        <button type="button" aria-label="‹" onClick={() => go(cur - 1)} className="absolute top-1/2 -mt-4 left-2 w-8 h-8 rounded-full flex items-center justify-center text-lg font-bold" style={{ background: 'rgba(255,255,255,.85)', color: '#111827', boxShadow: '0 1px 4px rgba(0,0,0,.25)' }}>‹</button>
      )}
      {cur < count - 1 && (
        <button type="button" aria-label="›" onClick={() => go(cur + 1)} className="absolute top-1/2 -mt-4 right-2 w-8 h-8 rounded-full flex items-center justify-center text-lg font-bold" style={{ background: 'rgba(255,255,255,.85)', color: '#111827', boxShadow: '0 1px 4px rgba(0,0,0,.25)' }}>›</button>
      )}
      <div className="flex justify-center gap-1.5 mt-2" aria-hidden="true">
        {Array.from({ length: count }).map((_, i) => (
          <i key={i} style={{ width: i === cur ? 18 : 7, height: 7, borderRadius: 4, background: i === cur ? '#f59e0b' : 'rgba(156,163,175,.55)', transition: 'all .2s' }} />
        ))}
      </div>
    </div>
  );
}
