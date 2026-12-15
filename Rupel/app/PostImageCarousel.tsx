'use client';
import { useEffect, useRef, useState } from 'react';

// Several pictures of one post: swipe sideways, the edge of the next picture peeks in, counter + dots.
// Pictures are shown whole (never cropped). Tap opens the large viewer at that picture.
export default function PostImageCarousel({ urls, onOpen }: { urls: string[]; onOpen: (i: number) => void }) {
  const tr = useRef<HTMLDivElement>(null);
  const [cur, setCur] = useState(0);
  const [ratio, setRatio] = useState(1); // width / height of the frame, taken from the first picture (kept between 4:5 and 16:10)
  const raf = useRef(0);

  useEffect(() => () => { if (raf.current) cancelAnimationFrame(raf.current); }, []);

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

  return (
    <div dir="ltr" className="relative" onClick={(e) => e.stopPropagation()}>
      <div ref={tr} onScroll={onScroll} className="flex gap-1.5 overflow-x-auto rounded-xl" style={{ scrollSnapType: 'x mandatory', scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch' }}>
        {urls.map((u, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onOpen(i)}
            className="shrink-0 overflow-hidden rounded-xl border border-gray-800 bg-gray-950 cursor-zoom-in flex items-center justify-center"
            style={{ flexBasis: i === urls.length - 1 ? '100%' : '92%', scrollSnapAlign: 'center', aspectRatio: String(ratio) }}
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
      </div>
      <span className="absolute top-2 right-2 rounded-full px-2.5 py-0.5 text-xs font-semibold text-white pointer-events-none" style={{ background: 'rgba(17,24,39,.65)' }}>
        {cur + 1}/{urls.length}
      </span>
      <div className="flex justify-center gap-1.5 mt-2" aria-hidden="true">
        {urls.map((_, i) => (
          <i key={i} style={{ width: i === cur ? 18 : 7, height: 7, borderRadius: 4, background: i === cur ? '#f59e0b' : 'rgba(156,163,175,.55)', transition: 'all .2s' }} />
        ))}
      </div>
    </div>
  );
}
