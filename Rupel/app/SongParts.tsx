'use client';
// Songs inside Rûpel: a post carries only a track reference such as [[song:dz:ID]] (Deezer), [[song:it:ID]] (Apple) or [[song:yt:VIDEOID]] (YouTube link);
// the 30-second preview is resolved when someone presses play.
import { useEffect, useRef, useState } from 'react';

export type SongMeta = { id: string | number; title: string; artist: string; cover: string; preview?: string; link?: string; src?: string };
type Lang = 'ku' | 'so';

const T = {
  ku: {
    title: 'Stranek hilbijêre', search: 'Navê stran an hunermend binivîse…', none: 'Tiştek nehat dîtin',
    fail: 'Lêgerîn niha nayê kirin', hint: 'Stranên Kurdî zêde li YouTube hene: tabê YouTube bikar bîne.',
    play: 'Lêxe', pause: 'Raweste', full: 'Bi temamî guhdar bike', gone: 'Ev stran nayê lêxistin', close: 'Bigire', remove: 'Rake',
    tabDz: 'Deezer', tabIt: 'Apple', tabYt: 'YouTube', ytPaste: 'Lînka YouTube an YouTube Music li vir bixe…', ytBad: 'Ev ne lînkeke YouTube ya derbasdar e', ytOpen: 'Vekirî', ytHint: 'Stran li YouTube bibîne, lînkê kopî bike û li vir bixe.',
    orLink: 'an lînkekê bixe', from: 'Destpêk', to: 'Dawî', use: 'Vê bikar bîne', back: 'Vegere', pick: 'Beşa ku tu dixwazî hilbijêre', edit: 'Biguherîne',
  },
  so: {
    title: 'گۆرانییەک هەڵبژێرە', search: 'ناوی گۆرانی یان هونەرمەند بنووسە…', none: 'هیچ نەدۆزرایەوە',
    fail: 'گەڕان لەم کاتەدا بەردەست نییە', hint: 'گۆرانی کوردی زۆر لە یوتیوبە: تابی یوتیوب بەکاربهێنە.',
    play: 'لێدان', pause: 'وەستاندن', full: 'بە تەواوی گوێی لێ بگرە', gone: 'ئەم گۆرانییە ناتوانرێت لێبدرێت', close: 'داخستن', remove: 'لابردن',
    tabDz: 'Deezer', tabIt: 'Apple', tabYt: 'YouTube', ytPaste: 'لینکی یوتیوب یان یوتیوب میوزیک لێرە دابنێ…', ytBad: 'ئەمە لینکێکی دروستی یوتیوب نییە', ytOpen: 'کراوەتەوە', ytHint: 'گۆرانییەکە لە یوتیوب بدۆزەرەوە، لینکەکەی کۆپی بکە و لێرە دایبنێ.',
    orLink: 'یان لینکێک دابنێ', from: 'دەستپێک', to: 'کۆتایی', use: 'ئەمە بەکاربهێنە', back: 'گەڕانەوە', pick: 'ئەو بەشە هەڵبژێرە کە دەتەوێت', edit: 'دەستکاری',
  },
} as const;

// A song reference is "SRC:ID" or "SRC:ID:START-END" (a chosen part of the 30-second preview, in seconds); SRC is dz, it or yt.
// A bare "ID" / "ID:S-E" (older posts and profiles) means Deezer.
export type SongSrc = 'dz' | 'it' | 'yt';
const REF_BODY = '(?:(?:dz|it):\\d{1,12}(?::\\d{1,2}-\\d{1,2})?|yt:[A-Za-z0-9_-]{11})';
const SONG_RE = new RegExp('\\[\\[song:(' + REF_BODY + '|\\d{1,12}(?::\\d{1,2}-\\d{1,2})?)\\]\\]');
const SONG_RE_G = new RegExp('\\n?\\[\\[song:(?:' + REF_BODY + '|\\d{1,12}(?::\\d{1,2}-\\d{1,2})?)\\]\\]', 'g');
export const SONG_REF_RE = new RegExp('^(?:' + REF_BODY + '|\\d{1,12}(?::\\d{1,2}-\\d{1,2})?)$');
export const songIdOf = (s: string): string => (String(s || '').match(SONG_RE) || [])[1] || '';
const VOICE_RE_G = /\n?\[\[voice:[A-Za-z0-9_\-/.]{5,120}:\d{1,3}\]\]/g;
export const stripSong = (s: string): string => String(s || '').replace(SONG_RE_G, '').replace(VOICE_RE_G, '').trimEnd();
// song + voice tokens found in a post's raw content (kept when the post is reposted or quoted)
export const mediaTokensOf = (s: string): string[] => {
  const t = String(s || '');
  const out: string[] = [];
  for (const m of t.matchAll(new RegExp(SONG_RE_G.source, 'g'))) out.push(m[0].trim());
  for (const m of t.matchAll(new RegExp(VOICE_RE_G.source, 'g'))) out.push(m[0].trim());
  return out.slice(0, 2);
};
export const songToken = (ref: number | string): string => `[[song:${ref}]]`;
export const parseRef = (ref: string): { src: SongSrc; id: string; s: number; e: number } => {
  const m = String(ref).match(/^(?:(dz|it|yt):)?([A-Za-z0-9_-]{1,12})(?::(\d{1,2})-(\d{1,2}))?$/);
  if (!m) return { src: 'dz', id: '', s: 0, e: 30 };
  const src = (m[1] || 'dz') as SongSrc;
  if (src === 'yt') return { src, id: m[2], s: 0, e: 30 };
  let s = m[3] ? Math.min(29, Number(m[3])) : 0;
  let e = m[4] ? Math.min(30, Number(m[4])) : 30;
  if (e - s < 2) { s = 0; e = 30; }
  return { src, id: m[2], s, e };
};
export const makeRef = (src: SongSrc | string, id: number | string, s: number, e: number): string =>
  src === 'yt' || (s <= 0 && e >= 30) ? `${src}:${id}` : `${src}:${id}:${Math.round(s)}-${Math.round(e)}`;
const mmss = (n: number) => `0:${String(Math.max(0, Math.round(n))).padStart(2, '0')}`;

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

async function loadMeta(id: string, src: SongSrc = 'dz'): Promise<SongMeta | 'err'> {
  try {
    const r = await fetch('/api/music?src=' + src + '&id=' + encodeURIComponent(id));
    if (!r.ok) return 'err';
    return (await r.json()) as SongMeta;
  } catch {
    return 'err';
  }
}

/** A song card: cover, title, artist, a round play button and a thin progress line. Only one song plays at a time. */
export function SongCard({ id: refStr, lang = 'ku', compact = false }: { id: string; lang?: Lang; compact?: boolean }) {
  const t = T[lang];
  const { src, id, s: segS, e: segE } = parseRef(refStr);
  const ck = src + ':' + id;
  const [ytOpen, setYtOpen] = useState(false);
  const [meta, setMeta] = useState<SongMeta | 'err' | null>(() => metaCache.get(ck) || null);
  const [playing, setPlaying] = useState(false);
  const [pct, setPct] = useState(0);
  const [failed, setFailed] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (metaCache.has(ck)) { setMeta(metaCache.get(ck) as any); return; }
    let live = true;
    loadMeta(id, src).then((m) => { metaCache.set(ck, m); if (live) setMeta(m); });
    return () => { live = false; };
  }, [ck, id, src]);

  useEffect(() => () => {
    const a = audioRef.current;
    if (a) { a.pause(); if (current && current.audio === a) current = null; }
  }, []);

  const stop = () => { setPlaying(false); setPct(0); };

  const toggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (src === 'yt') { setYtOpen((v) => !v); return; }
    if (playing && audioRef.current) { audioRef.current.pause(); setPlaying(false); return; }
    let m = meta;
    if (!m || m === 'err') return;
    try {
      if (current && current.audio !== audioRef.current) current.stop();
      if (!audioRef.current) {
        const a = new Audio(m.preview);
        a.preload = 'none';
        a.addEventListener('timeupdate', () => {
          if (a.currentTime >= segE) { a.pause(); a.currentTime = segS; stop(); return; }
          setPct(Math.max(0, Math.min(100, ((a.currentTime - segS) / (segE - segS)) * 100)));
        });
        a.addEventListener('ended', stop);
        a.addEventListener('pause', () => setPlaying(false));
        audioRef.current = a;
      }
      const a = audioRef.current;
      current = { audio: a, stop: () => { a.pause(); stop(); } };
      if (a.currentTime < segS || a.currentTime >= segE) {
        if (a.readyState < 1) await new Promise<void>((res) => { a.addEventListener('loadedmetadata', () => res(), { once: true }); a.load(); });
        a.currentTime = segS;
      }
      await a.play();
      setPlaying(true);
      setFailed(false);
    } catch {
      // the preview link may have expired: ask for a fresh one once, then give up quietly
      try {
        metaCache.delete(ck);
        const fresh = await loadMeta(id, src);
        if (fresh === 'err' || !fresh.preview) throw new Error('gone');
        metaCache.set(ck, fresh);
        setMeta(fresh);
        const a2 = new Audio(fresh.preview);
        a2.addEventListener('timeupdate', () => {
          if (a2.currentTime >= segE) { a2.pause(); a2.currentTime = segS; stop(); return; }
          setPct(Math.max(0, Math.min(100, ((a2.currentTime - segS) / (segE - segS)) * 100)));
        });
        a2.addEventListener('ended', stop);
        a2.addEventListener('pause', () => setPlaying(false));
        audioRef.current = a2;
        current = { audio: a2, stop: () => { a2.pause(); stop(); } };
        await new Promise<void>((res) => { a2.addEventListener('loadedmetadata', () => res(), { once: true }); a2.load(); });
        a2.currentTime = segS;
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
      className={`rounded-xl border border-gray-800 bg-gray-950 overflow-hidden select-none ${compact ? '' : ''}`}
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
              {src === 'yt' ? 'YouTube ↗' : t.full}
            </a>
          ) : null}
        </div>
        <button
          type="button"
          onClick={toggle}
          aria-label={playing || ytOpen ? t.pause : t.play}
          title={playing || ytOpen ? t.pause : t.play}
          className="w-10 h-10 shrink-0 rounded-full bg-amber-500 text-gray-950 hover:bg-amber-400 transition flex items-center justify-center"
        >
          {playing || ytOpen ? <PauseIcon className="w-4 h-4" /> : <PlayIcon className="w-4 h-4 ms-0.5" />}
        </button>
      </div>
      {src === 'yt' && ytOpen ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`}
          title="YouTube"
          className="w-full aspect-video border-t border-gray-800"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      ) : (
        <div className="h-0.5 bg-gray-800" aria-hidden="true">
          <div className="h-full bg-amber-500 transition-[width] duration-200" style={{ width: pct + '%' }} />
        </div>
      )}
    </div>
  );
}

export type PickedSong = { src: SongSrc; id: string | number; title: string; artist: string; cover: string; preview?: string; s: number; e: number };

const ytIdOf = (input: string): string => {
  try {
    const u = new URL(input.trim());
    const host = u.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    let id = '';
    if (host === 'youtu.be') id = u.pathname.split('/').filter(Boolean)[0] || '';
    else if (host === 'youtube.com' || host === 'music.youtube.com' || host === 'youtube-nocookie.com') {
      const parts = u.pathname.split('/').filter(Boolean);
      if (parts[0] === 'watch') id = u.searchParams.get('v') || '';
      else if (['shorts', 'embed', 'live', 'v'].includes(parts[0])) id = parts[1] || '';
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : '';
  } catch {
    return '';
  }
};

type Row = { src: SongSrc; id: string | number; title: string; artist: string; cover: string };

/** Search-by-name results (used inside the video dialog). Renders nothing when the server has no YouTube key. */
export function SongResults({ q, onPick, lang = 'ku' }: { q: string; onPick: (s: PickedSong) => void; lang?: Lang }) {
  const t = T[lang];
  const [rows, setRows] = useState<Row[]>([]);
  const [st, setSt] = useState<'idle' | 'busy' | 'none' | 'fail' | 'off'>('idle');
  useEffect(() => {
    const v = q.trim();
    setRows([]);
    if (v.length < 2) { setSt('idle'); return; }
    setSt('busy');
    let live = true;
    const tm = setTimeout(async () => {
      try {
        const r = await fetch('/api/music?src=yt&q=' + encodeURIComponent(v));
        if (!live) return;
        if (r.status === 503) { setSt('off'); return; }
        if (!r.ok) { setSt('fail'); return; }
        const j = await r.json();
        const items: Row[] = Array.isArray(j?.items) ? j.items : [];
        setRows(items);
        setSt(items.length ? 'idle' : 'none');
      } catch {
        if (live) setSt('fail');
      }
    }, 600);
    return () => { live = false; clearTimeout(tm); };
  }, [q]);
  if (st === 'off') return null;
  return (
    <div className="space-y-1.5 max-h-[50vh] overflow-y-auto">
      {st === 'busy' && <div className="text-xs text-gray-500 px-1">…</div>}
      {st === 'none' && <div className="text-xs text-gray-400 px-1" dir="auto">{t.none}</div>}
      {st === 'fail' && <div className="text-xs text-red-400 px-1" dir="auto">{t.fail}</div>}
      {rows.map((r) => (
        <button
          key={String(r.id)}
          type="button"
          onClick={() => onPick({ src: 'yt', id: String(r.id), title: r.title, artist: r.artist, cover: r.cover, s: 0, e: 30 })}
          className="w-full flex items-center gap-3 px-2.5 py-2 rounded-xl bg-gray-950 border border-gray-800 hover:border-amber-400 text-start select-none"
        >
          <img src={r.cover} alt="" referrerPolicy="no-referrer" className="w-14 h-10 rounded-md object-cover shrink-0 bg-gray-900" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-gray-100 truncate" dir="auto">{r.title}</span>
            <span className="block text-xs text-gray-400 truncate" dir="auto">{r.artist}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

/** Pick a song from YouTube / YouTube Music: paste a link, check the title and thumbnail, use it. */
export function SongPicker({ onPick, onClose, lang = 'ku' }: { onPick: (s: PickedSong) => void; onClose: () => void; lang?: Lang }) {
  const t = T[lang];
  const [yt, setYt] = useState('');
  const [ytRow, setYtRow] = useState<Row | null>(null);
  const [ytState, setYtState] = useState<'idle' | 'busy' | 'bad'>('idle');
  // search by name (hidden automatically when the server has no YouTube key or today's limit is used up)
  const [q, setQ] = useState('');
  const [qRows, setQRows] = useState<Row[]>([]);
  const [qState, setQState] = useState<'idle' | 'busy' | 'none' | 'fail'>('idle');
  const [searchOff, setSearchOff] = useState(false);
  useEffect(() => {
    const v = q.trim();
    setQRows([]);
    if (v.length < 2) { setQState('idle'); return; }
    setQState('busy');
    let live = true;
    const tm = setTimeout(async () => {
      try {
        const r = await fetch('/api/music?src=yt&q=' + encodeURIComponent(v));
        if (!live) return;
        if (r.status === 503) { setSearchOff(true); return; }
        if (!r.ok) { setQState('fail'); return; }
        const j = await r.json();
        const items: Row[] = Array.isArray(j?.items) ? j.items : [];
        setQRows(items);
        setQState(items.length ? 'idle' : 'none');
      } catch {
        if (live) setQState('fail');
      }
    }, 600);
    return () => { live = false; clearTimeout(tm); };
  }, [q]);

  useEffect(() => {
    const v = yt.trim();
    setYtRow(null);
    if (!v) { setYtState('idle'); return; }
    const id = ytIdOf(v);
    if (!id) { setYtState('bad'); return; }
    setYtState('busy');
    let live = true;
    loadMeta(id, 'yt').then((m) => {
      if (!live) return;
      if (m === 'err') { setYtState('bad'); return; }
      setYtRow({ src: 'yt', id, title: m.title, artist: m.artist, cover: m.cover });
      setYtState('idle');
    });
    return () => { live = false; };
  }, [yt]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg max-h-[85vh] rounded-2xl border border-gray-700 bg-gray-900 p-4 shadow-2xl space-y-3 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-gray-800 pb-2">
          <span className="text-sm font-bold text-amber-400 inline-flex items-center gap-1.5"><NoteIcon className="w-4 h-4" />{t.title}</span>
          <button type="button" onClick={onClose} aria-label={t.close} className="text-xs px-2.5 py-1 rounded-lg bg-gray-800 text-gray-300 hover:bg-gray-700">✕</button>
        </div>
        <div className="space-y-3 overflow-y-auto">
          {!searchOff && (
            <>
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t.search}
                dir="auto"
                autoFocus
                className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
              />
              {qState === 'busy' && <div className="text-xs text-gray-500 px-1">…</div>}
              {qState === 'none' && <div className="text-xs text-gray-400 px-1" dir="auto">{t.none}</div>}
              {qState === 'fail' && <div className="text-xs text-red-400 px-1" dir="auto">{t.fail}</div>}
              {qRows.length > 0 && (
                <div className="space-y-1.5">
                  {qRows.map((r) => (
                    <button
                      key={String(r.id)}
                      type="button"
                      onClick={() => onPick({ src: 'yt', id: String(r.id), title: r.title, artist: r.artist, cover: r.cover, s: 0, e: 30 })}
                      className="w-full flex items-center gap-3 px-2.5 py-2 rounded-xl bg-gray-950 border border-gray-800 hover:border-amber-400 text-start select-none"
                    >
                      <img src={r.cover} alt="" referrerPolicy="no-referrer" className="w-14 h-10 rounded-md object-cover shrink-0 bg-gray-900" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-gray-100 truncate" dir="auto">{r.title}</span>
                        <span className="block text-xs text-gray-400 truncate" dir="auto">{r.artist}</span>
                      </span>
                      <span className="shrink-0 text-xs font-bold text-amber-400">{t.use}</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="text-[11px] text-gray-500 text-center">— {t.orLink} —</div>
            </>
          )}
          <input
            type="url"
            value={yt}
            onChange={(e) => setYt(e.target.value)}
            placeholder={t.ytPaste}
            dir="ltr"
            autoFocus={searchOff}
            className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
          />
          {ytState === 'busy' && <div className="text-xs text-gray-500 px-1">…</div>}
          {ytState === 'bad' && <div className="text-xs text-red-400 px-1" dir="auto">{t.ytBad}</div>}
          {ytRow && (
            <button
              type="button"
              onClick={() => onPick({ src: 'yt', id: ytRow.id, title: ytRow.title, artist: ytRow.artist, cover: ytRow.cover, s: 0, e: 30 })}
              className="w-full flex items-center gap-3 px-2.5 py-2 rounded-xl bg-gray-950 border border-amber-500/40 hover:border-amber-400 text-start select-none"
            >
              <img src={ytRow.cover} alt="" referrerPolicy="no-referrer" className="w-14 h-10 rounded-md object-cover shrink-0 bg-gray-900" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-gray-100 truncate" dir="auto">{ytRow.title}</span>
                <span className="block text-xs text-gray-400 truncate" dir="auto">{ytRow.artist}</span>
              </span>
              <span className="shrink-0 text-xs font-bold text-amber-400">{t.use}</span>
            </button>
          )}
          <div className="text-[11px] text-gray-500" dir="auto">{t.ytHint}</div>
        </div>
      </div>
    </div>
  );
}

/** YouTube link card that plays right inside the page after one tap (privacy-friendly youtube-nocookie player). */
export function YouTubeInline({ id, url, fill = false, portrait = false }: { id: string; url: string; fill?: boolean; portrait?: boolean }) {
  const [on, setOn] = useState(false);
  if (on) {
    return (
      <div className={`relative overflow-hidden rounded-xl border border-gray-800 bg-black ${fill ? 'h-full' : ''}`} onClick={(e) => e.stopPropagation()}>
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`}
          title="YouTube"
          className={`w-full ${fill ? 'h-full' : 'aspect-video'}`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
              </div>
    );
  }
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={(e) => { e.stopPropagation(); setOn(true); }}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); setOn(true); } }}
      className={`block relative overflow-hidden rounded-xl border border-gray-800 bg-gray-950 cursor-pointer ${fill ? 'h-full' : ''}`}
    >
      <img
        src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}
        alt="YouTube"
        loading="lazy"
        referrerPolicy="no-referrer"
        className={`w-full ${fill ? 'h-full' : 'aspect-video'} ${portrait ? 'object-contain bg-black' : 'object-cover'}`}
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
