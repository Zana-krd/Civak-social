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
    trim: 'Beşekê hilbijêre', trimHint: 'Çarçoveyê bikişîne û 15 çirkeyên ku dixwazî hilbijêre', back: 'Paşve', done: 'Temam',
    edit: 'Beşê biguherîne', listen: 'Guhdarî bike', previewOnly: 'Deezer tenê 30 çirkeyên stranê dide', choose: 'Hilbijêre',
  },
  so: {
    title: 'گۆرانییەک هەڵبژێرە', search: 'ناوی گۆرانی یان هونەرمەند بنووسە…', none: 'هیچ نەدۆزرایەوە',
    fail: 'گەڕان لەم کاتەدا بەردەست نییە', hint: 'بۆ لینکی یوتیوب، تەنها لە دەقی پۆستەکەدا دایبنێ.',
    play: 'لێدان', pause: 'وەستاندن', full: 'بە تەواوی گوێی لێ بگرە', gone: 'ئەم گۆرانییە ناتوانرێت لێبدرێت', close: 'داخستن', remove: 'لابردن',
    trim: 'بەشێک هەڵبژێرە', trimHint: 'چوارچێوەکە ڕابکێشە و ئەو ١٥ چرکەیەی دەتەوێت هەڵیبژێرە', back: 'گەڕانەوە', done: 'تەواو',
    edit: 'گۆڕینی بەش', listen: 'گوێگرتن', previewOnly: 'دیزەر تەنها ٣٠ چرکەی گۆرانییەکە دەدات', choose: 'هەڵبژاردن',
  },
} as const;

// A song token may carry the chosen start second: [[song:dz:ID]] (whole preview) or [[song:dz:ID@S]] (a 15-second clip from S).
const SONG_RE = /\[\[song:dz:(\d{1,12})(?:@(\d{1,2}))?\]\]/;
const SONG_RE_G = /\n?\[\[song:dz:\d{1,12}(?:@\d{1,2})?\]\]/g;
const REF_RE = /^(\d{1,12})(?:@(\d{1,2}))?$/;
export const CLIP = 15;
export const songIdOf = (s: string): string => (String(s || '').match(SONG_RE) || [])[1] || '';
export const songStartOf = (s: string): number | null => {
  const m = String(s || '').match(SONG_RE);
  return m && m[2] !== undefined ? Number(m[2]) : null;
};
export const stripSong = (s: string): string => String(s || '').replace(SONG_RE_G, '').trimEnd();
export const songToken = (id: number | string, start?: number | null): string =>
  start === null || start === undefined ? `[[song:dz:${id}]]` : `[[song:dz:${id}@${Math.max(0, Math.min(99, Math.round(start)))}]]`;
/** Profile songs are stored as "ID" or "ID@S". */
export const parseSongRef = (ref: string): { id: string; start: number | null } | null => {
  const m = String(ref || '').match(REF_RE);
  return m ? { id: m[1], start: m[2] !== undefined ? Number(m[2]) : null } : null;
};
export const makeSongRef = (id: number | string, start?: number | null): string =>
  start === null || start === undefined ? String(id) : `${id}@${Math.max(0, Math.min(99, Math.round(start)))}`;
const mmss = (sec: number) => { const v = Math.max(0, Math.round(sec)); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; };

export type PickedSong = { id: number; title: string; artist: string; cover: string; start: number };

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

const ScissorsIcon = ({ className = 'w-3.5 h-3.5' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><path d="M20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12" />
  </svg>
);
const XIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
);

/** Stop whatever song is playing anywhere on the page. */
export function stopAllSongs() { if (current) { current.stop(); current = null; } }

async function loadMeta(id: string): Promise<SongMeta | 'err'> {
  try {
    const r = await fetch('/api/music?id=' + id);
    if (!r.ok) return 'err';
    return (await r.json()) as SongMeta;
  } catch {
    return 'err';
  }
}

/** A song card: cover, title, artist, a round play button and a thin progress line. Only one song plays at a time.
 *  With `start` set it plays the chosen 15-second clip; without it, the whole 30-second preview (older posts). */
export function SongCard({
  id, start = null, lang = 'ku', compact = false, onEdit, onRemove,
}: { id: string; start?: number | null; lang?: Lang; compact?: boolean; onEdit?: () => void; onRemove?: () => void }) {
  const t = T[lang];
  const [meta, setMeta] = useState<SongMeta | 'err' | null>(() => metaCache.get(id) || null);
  const [playing, setPlaying] = useState(false);
  const [pct, setPct] = useState(0);
  const [failed, setFailed] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const startRef = useRef<number | null>(start);
  useEffect(() => { startRef.current = start; }, [start]);

  useEffect(() => {
    if (metaCache.has(id)) { setMeta(metaCache.get(id) as any); return; }
    let live = true;
    loadMeta(id).then((m) => { metaCache.set(id, m); if (live) setMeta(m); });
    return () => { live = false; };
  }, [id]);

  // a new clip start (after editing) resets the player
  useEffect(() => {
    const a = audioRef.current;
    if (a) { a.pause(); a.currentTime = start ?? 0; }
    setPlaying(false); setPct(0);
  }, [start]);

  useEffect(() => () => {
    const a = audioRef.current;
    if (a) { a.pause(); if (current && current.audio === a) current = null; }
  }, [id]);

  const stop = () => { setPlaying(false); setPct(0); };

  const wire = (a: HTMLAudioElement) => {
    a.addEventListener('timeupdate', () => {
      const s0 = startRef.current;
      if (s0 === null) { setPct(a.duration ? (a.currentTime / a.duration) * 100 : 0); return; }
      const into = a.currentTime - s0;
      if (into >= CLIP) { a.pause(); a.currentTime = s0; stop(); return; }
      setPct(Math.max(0, Math.min(100, (into / CLIP) * 100)));
    });
    a.addEventListener('ended', stop);
    a.addEventListener('pause', () => setPlaying(false));
  };

  const begin = async (a: HTMLAudioElement) => {
    const s0 = startRef.current;
    // before metadata loads, currentTime becomes the start position the browser seeks to (keeps play() inside the tap)
    if (s0 !== null && (a.currentTime < s0 || a.currentTime >= s0 + CLIP)) a.currentTime = s0;
    current = { audio: a, stop: () => { a.pause(); stop(); } };
    await a.play();
    setPlaying(true);
    setFailed(false);
  };

  const toggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (playing && audioRef.current) { audioRef.current.pause(); setPlaying(false); return; }
    const m = meta;
    if (!m || m === 'err') return;
    try {
      if (current && current.audio !== audioRef.current) current.stop();
      if (!audioRef.current) {
        const a = new Audio(m.preview);
        a.preload = 'metadata';
        wire(a);
        audioRef.current = a;
      }
      await begin(audioRef.current);
    } catch {
      // the preview link may have expired: ask for a fresh one once, then give up quietly
      try {
        metaCache.delete(id);
        const fresh = await loadMeta(id);
        if (fresh === 'err' || !fresh.preview) throw new Error('gone');
        metaCache.set(id, fresh);
        setMeta(fresh);
        const a2 = new Audio(fresh.preview);
        a2.preload = 'metadata';
        wire(a2);
        audioRef.current = a2;
        await begin(a2);
      } catch {
        setFailed(true);
        setPlaying(false);
      }
    }
  };

  const removeBtn = onRemove ? (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); audioRef.current?.pause(); onRemove(); }}
      aria-label={t.remove}
      title={t.remove}
      className="absolute top-1.5 end-1.5 w-6 h-6 rounded-full flex items-center justify-center text-gray-400 hover:text-white hover:bg-gray-800"
    >
      <XIcon className="w-3.5 h-3.5" />
    </button>
  ) : null;

  if (meta === 'err') {
    return (
      <div className="relative flex items-center gap-2 rounded-xl border border-gray-800 bg-gray-950 px-3 py-2 pe-9 text-xs text-gray-500" onClick={(e) => e.stopPropagation()}>
        <NoteIcon className="w-4 h-4 text-gray-600" />
        <span dir="auto">{t.gone}</span>
        {removeBtn}
      </div>
    );
  }
  if (!meta) {
    return <div className="h-[72px] rounded-xl border border-gray-800 bg-gray-950 animate-pulse" aria-hidden="true" />;
  }
  const range = start !== null ? `${mmss(start)} – ${mmss(start + CLIP)}` : '';
  return (
    <div
      className={`relative rounded-xl border bg-gray-950 overflow-hidden ${onRemove || onEdit ? 'border-amber-500/40' : 'border-gray-800'} ${compact ? '' : ''}`}
      onClick={(e) => e.stopPropagation()}
    >
      {removeBtn}
      <div className={`flex items-center gap-3 p-2.5 ${onRemove ? 'pe-8' : ''}`}>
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
          ) : onEdit ? (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); audioRef.current?.pause(); onEdit(); }}
              className="mt-1 inline-flex items-center gap-1 h-6 px-2 rounded-full bg-amber-500/15 border border-amber-500/40 text-[11px] font-semibold text-amber-400 hover:bg-amber-500/25"
            >
              <ScissorsIcon className="w-3 h-3" />
              <span dir="ltr">{range || t.edit}</span>
            </button>
          ) : (
            <div className="mt-1 flex items-center gap-2 min-w-0">
              {range && <span className="text-[11px] text-gray-500 tabular-nums shrink-0" dir="ltr">{range}</span>}
              {meta.link && (
                <a
                  href={meta.link}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  onClick={(e) => e.stopPropagation()}
                  className="text-[11px] font-semibold text-amber-400 hover:underline truncate"
                >
                  {t.full}
                </a>
              )}
            </div>
          )}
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

type Row = { id: number; title: string; artist: string; cover: string; preview?: string };

/** Pseudo-waveform bars, stable for a given track, so the timeline has something to grab onto. */
function barsFor(id: number, n = 56): number[] {
  let x = (id % 2147483647) || 1;
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    x = (x * 16807) % 2147483647;
    const r = x / 2147483647;
    const wave = 0.55 + 0.35 * Math.sin(i / 3.1) * Math.sin(i / 7.7);
    out.push(Math.max(0.18, Math.min(1, wave * 0.7 + r * 0.45)));
  }
  return out;
}

/** Step two of the picker: listen to the song and drag a 15-second window over the preview. */
function SongTrimmer({ song, initialStart, lang, onBack, onDone }: {
  song: Row; initialStart: number; lang: Lang; onBack: (() => void) | null; onDone: (start: number) => void;
}) {
  const t = T[lang];
  const [preview, setPreview] = useState<string>(song.preview || '');
  const [dur, setDur] = useState(30);
  const [start, setStart] = useState(initialStart);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0); // current playback second
  const [failed, setFailed] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const drag = useRef<{ off: number } | null>(null);
  const startRef = useRef(start);
  useEffect(() => { startRef.current = start; }, [start]);
  const bars = barsFor(song.id);
  const maxStart = Math.max(0, Math.floor(dur - CLIP));

  const retried = useRef(false);
  // search results already carry a preview link; ask for one only when it is missing or has expired
  const refresh = () => {
    loadMeta(String(song.id)).then((m) => {
      if (m !== 'err' && m.preview) { metaCache.set(String(song.id), m); setPreview(m.preview); }
      else setFailed(true);
    });
  };
  useEffect(() => {
    if (!song.preview) refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song.id]);

  useEffect(() => {
    if (!preview) return;
    stopAllSongs();
    const a = new Audio(preview);
    a.preload = 'auto';
    a.addEventListener('loadedmetadata', () => {
      if (a.duration && isFinite(a.duration)) {
        setDur(a.duration);
        const cap = Math.max(0, Math.floor(a.duration - CLIP));
        if (startRef.current > cap) { startRef.current = cap; setStart(cap); }
      }
    });
    a.addEventListener('timeupdate', () => {
      const s0 = startRef.current;
      if (a.currentTime >= s0 + CLIP || a.currentTime < s0 - 0.5) a.currentTime = s0; // loop the chosen window
      setPos(a.currentTime);
    });
    a.addEventListener('ended', () => { a.currentTime = startRef.current; a.play().catch(() => setPlaying(false)); });
    a.addEventListener('pause', () => setPlaying(false));
    a.addEventListener('play', () => setPlaying(true));
    a.addEventListener('error', () => {
      if (retried.current) { setFailed(true); return; }
      retried.current = true;
      refresh();
    });
    audioRef.current = a;
    // start playing right away: the tap that opened this step counts as the user gesture
    a.currentTime = startRef.current;
    a.play().catch(() => {});
    return () => { a.pause(); audioRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preview]);

  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (playing) { a.pause(); return; }
    if (a.currentTime < start || a.currentTime >= start + CLIP) a.currentTime = start;
    a.play().catch(() => setFailed(true));
  };

  const secAt = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return 0;
    const r = el.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - r.left) / r.width)) * dur;
  };
  const moveTo = (s: number) => {
    const v = Math.max(0, Math.min(maxStart, Math.round(s)));
    startRef.current = v;
    setStart((old) => (old === v ? old : v));
    return v;
  };
  const onDown = (e: React.PointerEvent) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    const at = secAt(e.clientX);
    const inside = at >= start && at <= start + CLIP;
    drag.current = { off: inside ? at - start : CLIP / 2 };
    if (!inside) moveTo(at - CLIP / 2);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    moveTo(secAt(e.clientX) - drag.current.off);
  };
  const onUp = () => {
    if (!drag.current) return;
    drag.current = null;
    const a = audioRef.current;
    if (a) { a.currentTime = startRef.current; if (a.paused) a.play().catch(() => {}); }
  };
  const onKey = (e: React.KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const v = moveTo(start + step);
    if (audioRef.current) audioRef.current.currentTime = v;
  };

  const winL = (start / dur) * 100;
  const winW = (Math.min(CLIP, dur) / dur) * 100;
  const playL = (pos / dur) * 100;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        {song.cover ? (
          <img src={song.cover} alt="" referrerPolicy="no-referrer" className="w-16 h-16 rounded-xl object-cover shrink-0 bg-gray-950" />
        ) : (
          <div className="w-16 h-16 rounded-xl shrink-0 bg-gray-950 flex items-center justify-center text-amber-400"><NoteIcon className="w-7 h-7" /></div>
        )}
        <div className="min-w-0 flex-1">
          <div className="text-base font-bold text-gray-100 truncate" dir="auto">{song.title}</div>
          <div className="text-sm text-gray-400 truncate" dir="auto">{song.artist}</div>
        </div>
        <button
          type="button"
          onClick={toggle}
          disabled={!preview || failed}
          aria-label={playing ? t.pause : t.play}
          className="w-12 h-12 shrink-0 rounded-full bg-amber-500 text-gray-950 hover:bg-amber-400 disabled:opacity-40 transition flex items-center justify-center"
        >
          {playing ? <PauseIcon className="w-5 h-5" /> : <PlayIcon className="w-5 h-5 ms-0.5" />}
        </button>
      </div>

      {failed ? (
        <div className="text-xs text-red-400" dir="auto">{t.gone}</div>
      ) : (
        <div dir="ltr" className="space-y-2">
          <div
            ref={trackRef}
            role="slider"
            tabIndex={0}
            aria-label={t.trim}
            aria-valuemin={0}
            aria-valuemax={maxStart}
            aria-valuenow={start}
            aria-valuetext={`${mmss(start)} – ${mmss(start + CLIP)}`}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onKeyDown={onKey}
            className="relative h-16 rounded-xl bg-gray-950 border border-gray-800 select-none touch-none cursor-grab active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60"
          >
            <div className="absolute inset-x-2 inset-y-2 flex items-center gap-[2px]" aria-hidden="true">
              {bars.map((h, i) => {
                const sec = ((i + 0.5) / bars.length) * dur;
                const inWin = sec >= start && sec <= start + CLIP;
                const played = inWin && sec <= pos;
                return (
                  <span
                    key={i}
                    className={`flex-1 rounded-full transition-colors ${played ? 'bg-amber-400' : inWin ? 'bg-amber-500/55' : 'bg-gray-700/70'}`}
                    style={{ height: `${Math.round(h * 100)}%` }}
                  />
                );
              })}
            </div>
            <div
              className="absolute inset-y-0 rounded-xl border-2 border-amber-400 bg-amber-400/5 pointer-events-none shadow-[0_0_0_9999px_rgba(0,0,0,0.25)]"
              style={{ left: `${winL}%`, width: `${winW}%` }}
              aria-hidden="true"
            >
              <span className="absolute top-1/2 -translate-y-1/2 -left-[5px] w-2 h-6 rounded-full bg-amber-400" />
              <span className="absolute top-1/2 -translate-y-1/2 -right-[5px] w-2 h-6 rounded-full bg-amber-400" />
            </div>
            {playing && (
              <div className="absolute inset-y-1 w-0.5 bg-white/90 rounded-full pointer-events-none" style={{ left: `${playL}%` }} aria-hidden="true" />
            )}
          </div>
          <div className="flex items-center justify-between text-[11px] text-gray-500 tabular-nums">
            <span>0:00</span>
            <span className="font-semibold text-amber-400 text-xs">{mmss(start)} – {mmss(Math.min(dur, start + CLIP))}</span>
            <span>{mmss(dur)}</span>
          </div>
        </div>
      )}
      <div className="text-[11px] text-gray-500 leading-relaxed" dir="auto">{t.trimHint} · {t.previewOnly}</div>

      <div className="flex items-center gap-2">
        {onBack && (
          <button type="button" onClick={onBack} className="flex-1 h-10 rounded-full bg-gray-800 text-gray-200 text-sm font-semibold hover:bg-gray-700">
            {t.back}
          </button>
        )}
        <button
          type="button"
          onClick={() => { audioRef.current?.pause(); onDone(start); }}
          disabled={failed}
          className="flex-1 h-10 rounded-full bg-amber-500 text-gray-950 text-sm font-bold hover:bg-amber-400 disabled:opacity-40"
        >
          {t.done}
        </button>
      </div>
    </div>
  );
}

/** Search box + results (Deezer through our own /api/music), then the clip step.
 *  Pass `initial` to open straight on the clip step for a song that is already chosen. */
export function SongPicker({ onPick, onClose, lang = 'ku', initial }: {
  onPick: (s: PickedSong) => void; onClose: () => void; lang?: Lang; initial?: { id: string | number; start: number | null } | null;
}) {
  const t = T[lang];
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [state, setState] = useState<'idle' | 'busy' | 'none' | 'fail'>('idle');
  const [chosen, setChosen] = useState<Row | null>(null);
  const [initStart, setInitStart] = useState(0);
  const [peek, setPeek] = useState<number | null>(null); // row being previewed in the list
  const peekAudio = useRef<HTMLAudioElement | null>(null);

  // editing an existing song: load its details and go straight to the clip step
  useEffect(() => {
    if (!initial) return;
    let live = true;
    const key = String(initial.id);
    const cached = metaCache.get(key);
    const go = (m: SongMeta) => { setInitStart(initial.start ?? 0); setChosen({ id: m.id, title: m.title, artist: m.artist, cover: m.cover, preview: m.preview }); };
    if (cached && cached !== 'err') go(cached);
    else loadMeta(key).then((m) => { if (!live) return; if (m !== 'err') { metaCache.set(key, m); go(m); } });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  const stopPeek = () => { peekAudio.current?.pause(); peekAudio.current = null; setPeek(null); };
  useEffect(() => () => { peekAudio.current?.pause(); }, []);

  const togglePeek = (r: Row) => {
    if (peek === r.id) { stopPeek(); return; }
    stopPeek();
    stopAllSongs();
    if (!r.preview) { setChosen(r); return; }
    const a = new Audio(r.preview);
    a.addEventListener('ended', () => setPeek(null));
    a.addEventListener('error', () => setPeek(null));
    peekAudio.current = a;
    setPeek(r.id);
    a.play().catch(() => setPeek(null));
  };

  const close = () => { stopPeek(); onClose(); };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4" onClick={close}>
      <div
        className="w-full max-w-lg max-h-[88vh] sm:max-h-[80vh] rounded-t-3xl sm:rounded-2xl border border-gray-700 bg-gray-900 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl space-y-3 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-gray-800 pb-2">
          <span className="text-sm font-bold text-amber-400 inline-flex items-center gap-1.5">
            {chosen ? <ScissorsIcon className="w-4 h-4" /> : <NoteIcon className="w-4 h-4" />}
            {chosen ? t.trim : t.title}
          </span>
          <button type="button" onClick={close} aria-label={t.close} className="text-xs px-2.5 py-1 rounded-lg bg-gray-800 text-gray-300 hover:bg-gray-700">✕</button>
        </div>

        {chosen ? (
          <SongTrimmer
            key={chosen.id}
            song={chosen}
            initialStart={initStart}
            lang={lang}
            onBack={initial ? null : () => { setChosen(null); setInitStart(0); }}
            onDone={(start) => onPick({ id: chosen.id, title: chosen.title, artist: chosen.artist, cover: chosen.cover, start })}
          />
        ) : initial ? (
          <div className="h-40 rounded-xl bg-gray-950 animate-pulse" aria-hidden="true" />
        ) : (
          <>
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
                <div
                  key={r.id}
                  className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-xl bg-gray-950 border transition ${peek === r.id ? 'border-amber-400/60' : 'border-gray-800 hover:border-amber-400/40'}`}
                >
                  <button
                    type="button"
                    onClick={() => togglePeek(r)}
                    aria-label={peek === r.id ? t.pause : t.listen}
                    title={peek === r.id ? t.pause : t.listen}
                    className="relative w-11 h-11 rounded-md shrink-0 overflow-hidden bg-gray-900"
                  >
                    {r.cover ? (
                      <img src={r.cover} alt="" loading="lazy" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    ) : (
                      <span className="w-full h-full flex items-center justify-center text-amber-400"><NoteIcon /></span>
                    )}
                    <span className={`absolute inset-0 flex items-center justify-center transition ${peek === r.id ? 'bg-black/55' : 'bg-black/30'}`}>
                      {peek === r.id ? <PauseIcon className="w-4 h-4 text-white" /> : <PlayIcon className="w-4 h-4 text-white ms-0.5" />}
                    </span>
                  </button>
                  <button type="button" onClick={() => { stopPeek(); setInitStart(0); setChosen(r); }} className="min-w-0 flex-1 text-start">
                    <span className="block text-sm font-semibold text-gray-100 truncate" dir="auto">{r.title}</span>
                    <span className="block text-xs text-gray-400 truncate" dir="auto">{r.artist}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { stopPeek(); setInitStart(0); setChosen(r); }}
                    aria-label={t.trim}
                    className="shrink-0 h-8 px-3 rounded-full bg-amber-500 text-gray-950 text-xs font-bold hover:bg-amber-400"
                  >
                    {t.choose}
                  </button>
                </div>
              ))}
            </div>
            <div className="text-[11px] text-gray-500 border-t border-gray-800 pt-2" dir="auto">{t.hint}</div>
          </>
        )}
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
