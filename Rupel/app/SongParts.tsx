'use client';
// Songs inside Rûpel: a post carries only a Deezer track id as [[song:dz:ID]]; the 30-second preview is resolved when someone presses play.
import { useEffect, useRef, useState } from 'react';

export type SongMeta = { id: number; title: string; artist: string; cover: string; preview?: string; link?: string };
type Lang = 'ku' | 'so';

const T = {
  ku: {
    title: 'Stranek hilbijêre', search: 'Navê stran an hunermend binivîse…', none: 'Tiştek nehat dîtin',
    fail: 'Lêgerîn niha nayê kirin', hint: 'Ji bo lînka YouTube, wê tenê di nivîsa şandiyê de bixe.',
    play: 'Lêxe', pause: 'Raweste', full: 'Bi temamî guhdar bike', gone: 'Ev stran nayê lêxistin', close: 'Bigire', remove: 'Rake',
  },
  so: {
    title: 'گۆرانییەک هەڵبژێرە', search: 'ناوی گۆرانی یان هونەرمەند بنووسە…', none: 'هیچ نەدۆزرایەوە',
    fail: 'گەڕان لەم کاتەدا بەردەست نییە', hint: 'بۆ لینکی یوتیوب، تەنها لە دەقی پۆستەکەدا دایبنێ.',
    play: 'لێدان', pause: 'وەستاندن', full: 'بە تەواوی گوێی لێ بگرە', gone: 'ئەم گۆرانییە ناتوانرێت لێبدرێت', close: 'داخستن', remove: 'لابردن',
  },
} as const;

const SONG_RE = /\[\[song:dz:(\d{1,12})\]\]/;
const SONG_RE_G = /\n?\[\[song:dz:\d{1,12}\]\]/g;
export const songIdOf = (s: string): string => (String(s || '').match(SONG_RE) || [])[1] || '';
export const stripSong = (s: string): string => String(s || '').replace(SONG_RE_G, '').trimEnd();
export const songToken = (id: number | string): string => `[[song:dz:${id}]]`;

const metaCache = new Map<string, SongMeta | 'err'>();
let current: { audio: HTMLAudioElement; stop: () => void } | null = null;

const PlayIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
);
const PauseIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" /></svg>
);
export const NoteIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" />
  </svg>
);

async function loadMeta(id: string): Promise<SongMeta | 'err'> {
  try {
    const r = await fetch('/api/music?id=' + id);
    if (!r.ok) return 'err';
    return (await r.json()) as SongMeta;
  } catch {
    return 'err';
  }
}

/** A song card: cover, title, artist, a round play button and a thin progress line. Only one song plays at a time. */
export function SongCard({ id, lang = 'ku', compact = false }: { id: string; lang?: Lang; compact?: boolean }) {
  const t = T[lang];
  const [meta, setMeta] = useState<SongMeta | 'err' | null>(() => metaCache.get(id) || null);
  const [playing, setPlaying] = useState(false);
  const [pct, setPct] = useState(0);
  const [failed, setFailed] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (metaCache.has(id)) { setMeta(metaCache.get(id) as any); return; }
    let live = true;
    loadMeta(id).then((m) => { metaCache.set(id, m); if (live) setMeta(m); });
    return () => { live = false; };
  }, [id]);

  useEffect(() => () => {
    const a = audioRef.current;
    if (a) { a.pause(); if (current && current.audio === a) current = null; }
  }, []);

  const stop = () => { setPlaying(false); setPct(0); };

  const toggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (playing && audioRef.current) { audioRef.current.pause(); setPlaying(false); return; }
    let m = meta;
    if (!m || m === 'err') return;
    try {
      if (current && current.audio !== audioRef.current) current.stop();
      if (!audioRef.current) {
        const a = new Audio(m.preview);
        a.preload = 'none';
        a.addEventListener('timeupdate', () => setPct(a.duration ? (a.currentTime / a.duration) * 100 : 0));
        a.addEventListener('ended', stop);
        a.addEventListener('pause', () => setPlaying(false));
        audioRef.current = a;
      }
      const a = audioRef.current;
      current = { audio: a, stop: () => { a.pause(); stop(); } };
      await a.play();
      setPlaying(true);
      setFailed(false);
    } catch {
      // the preview link may have expired: ask for a fresh one once, then give up quietly
      try {
        metaCache.delete(id);
        const fresh = await loadMeta(id);
        if (fresh === 'err' || !fresh.preview) throw new Error('gone');
        metaCache.set(id, fresh);
        setMeta(fresh);
        const a2 = new Audio(fresh.preview);
        a2.addEventListener('timeupdate', () => setPct(a2.duration ? (a2.currentTime / a2.duration) * 100 : 0));
        a2.addEventListener('ended', stop);
        a2.addEventListener('pause', () => setPlaying(false));
        audioRef.current = a2;
        current = { audio: a2, stop: () => { a2.pause(); stop(); } };
        await a2.play();
        setPlaying(true);
        setFailed(false);
      } catch {
        setFailed(true);
        setPlaying(false);
      }
    }
  };

  if (meta === 'err') {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-gray-800 bg-gray-950 px-3 py-2 text-xs text-gray-500" onClick={(e) => e.stopPropagation()}>
        <NoteIcon className="w-4 h-4 text-gray-600" />
        <span dir="auto">{t.gone}</span>
      </div>
    );
  }
  if (!meta) {
    return <div className="h-[72px] rounded-xl border border-gray-800 bg-gray-950 animate-pulse" aria-hidden="true" />;
  }
  return (
    <div
      className={`rounded-xl border border-gray-800 bg-gray-950 overflow-hidden ${compact ? '' : ''}`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center gap-3 p-2.5">
        {meta.cover ? (
          <img src={meta.cover} alt="" loading="lazy" referrerPolicy="no-referrer" className="w-14 h-14 rounded-lg object-cover shrink-0 bg-gray-900" />
        ) : (
          <div className="w-14 h-14 rounded-lg shrink-0 bg-gray-900 flex items-center justify-center text-amber-400"><NoteIcon className="w-6 h-6" /></div>
        )}
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-gray-100 truncate" dir="auto">{meta.title}</div>
          <div className="text-xs text-gray-400 truncate" dir="auto">{meta.artist}</div>
          {failed ? (
            <div className="mt-1 text-[11px] text-red-400" dir="auto">{t.gone}</div>
          ) : meta.link ? (
            <a
              href={meta.link}
              target="_blank"
              rel="noopener noreferrer nofollow"
              onClick={(e) => e.stopPropagation()}
              className="mt-1 inline-block text-[11px] font-semibold text-amber-400 hover:underline"
            >
              {t.full}
            </a>
          ) : null}
        </div>
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? t.pause : t.play}
          title={playing ? t.pause : t.play}
          className="w-10 h-10 shrink-0 rounded-full bg-amber-500 text-gray-950 hover:bg-amber-400 transition flex items-center justify-center"
        >
          {playing ? <PauseIcon className="w-4 h-4" /> : <PlayIcon className="w-4 h-4 ms-0.5" />}
        </button>
      </div>
      <div className="h-0.5 bg-gray-800" aria-hidden="true">
        <div className="h-full bg-amber-500 transition-[width] duration-200" style={{ width: pct + '%' }} />
      </div>
    </div>
  );
}

/** Search box + results (Deezer through our own /api/music). */
export function SongPicker({ onPick, onClose, lang = 'ku' }: { onPick: (s: { id: number; title: string; artist: string; cover: string }) => void; onClose: () => void; lang?: Lang }) {
  const t = T[lang];
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<{ id: number; title: string; artist: string; cover: string }[]>([]);
  const [state, setState] = useState<'idle' | 'busy' | 'none' | 'fail'>('idle');

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setRows([]); setState('idle'); return; }
    setState('busy');
    let live = true;
    const h = setTimeout(async () => {
      try {
        const r = await fetch('/api/music?q=' + encodeURIComponent(term));
        if (!live) return;
        if (!r.ok) { setState('fail'); setRows([]); return; }
        const j = await r.json();
        const list = Array.isArray(j.results) ? j.results : [];
        setRows(list);
        setState(list.length ? 'idle' : 'none');
      } catch {
        if (live) { setState('fail'); setRows([]); }
      }
    }, 350);
    return () => { live = false; clearTimeout(h); };
  }, [q]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg max-h-[80vh] rounded-2xl border border-gray-700 bg-gray-900 p-4 shadow-2xl space-y-3 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-gray-800 pb-2">
          <span className="text-sm font-bold text-amber-400 inline-flex items-center gap-1.5"><NoteIcon className="w-4 h-4" />{t.title}</span>
          <button type="button" onClick={onClose} aria-label={t.close} className="text-xs px-2.5 py-1 rounded-lg bg-gray-800 text-gray-300 hover:bg-gray-700">✕</button>
        </div>
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          maxLength={80}
          placeholder={t.search}
          dir="auto"
          autoFocus
          className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
        />
        <div className="overflow-y-auto space-y-1 min-h-[60px]">
          {state === 'busy' && <div className="text-xs text-gray-500 px-1 py-2">…</div>}
          {state === 'none' && <div className="text-xs text-gray-500 px-1 py-2" dir="auto">{t.none}</div>}
          {state === 'fail' && <div className="text-xs text-red-400 px-1 py-2" dir="auto">{t.fail}</div>}
          {rows.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => onPick(r)}
              className="w-full flex items-center gap-3 px-2.5 py-2 rounded-xl bg-gray-950 border border-gray-800 hover:border-amber-400/40 text-start"
            >
              {r.cover ? (
                <img src={r.cover} alt="" loading="lazy" referrerPolicy="no-referrer" className="w-10 h-10 rounded-md object-cover shrink-0 bg-gray-900" />
              ) : (
                <div className="w-10 h-10 rounded-md shrink-0 bg-gray-900 flex items-center justify-center text-amber-400"><NoteIcon /></div>
              )}
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-gray-100 truncate" dir="auto">{r.title}</span>
                <span className="block text-xs text-gray-400 truncate" dir="auto">{r.artist}</span>
              </span>
            </button>
          ))}
        </div>
        <div className="text-[11px] text-gray-500 border-t border-gray-800 pt-2" dir="auto">{t.hint}</div>
      </div>
    </div>
  );
}

/** YouTube link card that plays right inside the page after one tap (privacy-friendly youtube-nocookie player). */
export function YouTubeInline({ id, url }: { id: string; url: string }) {
  const [on, setOn] = useState(false);
  if (on) {
    return (
      <div className="relative overflow-hidden rounded-xl border border-gray-800 bg-black" onClick={(e) => e.stopPropagation()}>
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`}
          title="YouTube"
          className="w-full aspect-video"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
        <a href={url} target="_blank" rel="noopener noreferrer nofollow ugc" className="absolute top-2 end-2 text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ background: 'rgba(0,0,0,0.65)', color: '#fff' }}>YouTube ↗</a>
      </div>
    );
  }
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={(e) => { e.stopPropagation(); setOn(true); }}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); setOn(true); } }}
      className="block relative overflow-hidden rounded-xl border border-gray-800 bg-gray-950 cursor-pointer"
    >
      <img
        src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}
        alt="YouTube"
        loading="lazy"
        referrerPolicy="no-referrer"
        className="w-full aspect-video object-cover"
        onError={(e) => { const a = e.currentTarget.parentElement; if (a) (a as HTMLElement).style.display = 'none'; }}
      />
      <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <span className="w-14 h-14 rounded-full flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.65)' }}>
          <svg viewBox="0 0 24 24" className="w-7 h-7" fill="#ffffff" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
        </span>
      </span>
      <span className="absolute bottom-2 start-2 text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ background: 'rgba(0,0,0,0.65)', color: '#ffffff' }}>YouTube</span>
    </div>
  );
}

export const songLabels = (lang: Lang) => ({ remove: T[lang].remove, title: T[lang].title });
