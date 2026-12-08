'use client';
// Voice posts: a post carries a reference like [[voice:USERID/1733660000-ab12cd.webm:17]] (file path in the "voice" bucket, seconds).
// Only a path is accepted (never a URL), so a post cannot point to audio on another site. See voice_posts.sql.
import { useEffect, useRef, useState } from 'react';

type Lang = 'ku' | 'so';
export const MAX_VOICE_SECS = 30;
const VOICE_RE = /\[\[voice:([A-Za-z0-9_\-/.]{5,120}):(\d{1,3})\]\]/;
export const voiceOf = (s: string): { path: string; secs: number } | null => {
  const m = String(s || '').match(VOICE_RE);
  return m ? { path: m[1], secs: Math.min(60, Number(m[2])) } : null;
};
export const voiceToken = (path: string, secs: number) => `[[voice:${path}:${Math.max(1, Math.min(MAX_VOICE_SECS, Math.round(secs)))}]]`;

export const voiceT = {
  ku: {
    rec: 'Deng tomar bike', stop: 'Raweste û tomar bike', cancel: 'Betal', play: 'Lêxe', pause: 'Raweste', remove: 'Rake',
    denied: 'Destûra mîkrofonê nehat dayîn.', nosup: 'Ev geroka te tomarkirina dengê piştgirî nake.',
    fail: 'Deng nehat şandin. Dibe ku hesabê te hê nû be (3 roj) an îro têra xwe deng şandibe.', max: 'Herî zêde 30 çirke',
  },
  so: {
    rec: 'دەنگ تۆمار بکە', stop: 'بوەستە و تۆمار بکە', cancel: 'هەڵوەشاندنەوە', play: 'لێدان', pause: 'وەستاندن', remove: 'لابردن',
    denied: 'ڕێگە بە مایکرۆفۆن نەدرا.', nosup: 'وێبگەڕەکەت پشتگیریی تۆمارکردنی دەنگ ناکات.',
    fail: 'دەنگەکە نەنێردرا. لەوانەیە هەژمارەکەت نوێ بێت (٣ ڕۆژ) یان ئەمڕۆ بەشی خۆت دەنگت ناردبێت.', max: 'زۆرترین ٣٠ چرکە',
  },
} as const;

const mmss = (n: number) => `${Math.floor(n / 60)}:${String(Math.max(0, Math.floor(n % 60))).padStart(2, '0')}`;
const MicSvg = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </svg>
);
export const MicIcon = MicSvg;

let currentAudio: HTMLAudioElement | null = null;

export function VoiceCard({ url, secs, lang, onRemove }: { url: string; secs: number; lang: Lang; onRemove?: () => void }) {
  const t = voiceT[lang];
  const ref = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  useEffect(() => () => { if (currentAudio === ref.current) currentAudio = null; ref.current?.pause(); }, []);
  const toggle = () => {
    const a = ref.current;
    if (!a) return;
    if (playing) { a.pause(); return; }
    if (currentAudio && currentAudio !== a) currentAudio.pause();
    currentAudio = a;
    a.play().catch(() => setPlaying(false));
  };
  const pct = secs > 0 ? Math.min(100, (pos / secs) * 100) : 0;
  return (
    <div className="mt-2 flex items-center gap-3 rounded-xl border border-amber-500/40 bg-gray-950 p-2.5 select-none" dir="ltr">
      <button type="button" onClick={toggle} aria-label={playing ? t.pause : t.play}
        className="shrink-0 w-10 h-10 rounded-full bg-amber-500 text-gray-950 flex items-center justify-center hover:bg-amber-400 transition">
        {playing ? (
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z" /></svg>
        ) : (
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
        )}
      </button>
      <div className="min-w-0 flex-1">
        <div className="h-1.5 rounded-full bg-gray-800 overflow-hidden"><div className="h-full bg-amber-500" style={{ width: pct + '%' }} /></div>
        <div className="mt-1 text-[11px] font-semibold text-gray-400">{mmss(playing || pos > 0 ? pos : 0)} / {mmss(secs)}</div>
      </div>
      <MicSvg className="w-4 h-4 text-amber-400 shrink-0" />
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label={t.remove} className="shrink-0 w-7 h-7 rounded-full text-gray-400 hover:text-white hover:bg-gray-800 flex items-center justify-center">✕</button>
      )}
      <audio ref={ref} src={url} preload="none"
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setPos(0); }}
        onTimeUpdate={(e) => setPos((e.target as HTMLAudioElement).currentTime)} />
    </div>
  );
}

export type Recorded = { blob: Blob; secs: number; mime: string; url: string };

export function VoiceRecorderPanel({ lang, onDone, onCancel }: { lang: Lang; onDone: (r: Recorded) => void; onCancel: () => void }) {
  const t = voiceT[lang];
  const [err, setErr] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const recRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const startRef = useRef(0);
  const cancelled = useRef(false);
  const timer = useRef<number | null>(null);

  const cleanup = () => {
    if (timer.current) window.clearInterval(timer.current);
    streamRef.current?.getTracks().forEach((x) => x.stop());
  };
  useEffect(() => {
    let dead = false;
    cancelled.current = false; // React strict mode mounts twice in development
    (async () => {
      try {
        if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) { setErr(t.nosup); return; }
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (dead) { stream.getTracks().forEach((x) => x.stop()); return; }
        streamRef.current = stream;
        const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
        const rec = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 32000 });
        recRef.current = rec;
        rec.ondataavailable = (e) => { if (e.data.size) chunks.current.push(e.data); };
        rec.onstop = () => {
          cleanup();
          if (cancelled.current) return;
          const type = rec.mimeType || mime || 'audio/webm';
          const blob = new Blob(chunks.current, { type });
          const secs = Math.max(1, Math.min(MAX_VOICE_SECS, Math.round((Date.now() - startRef.current) / 1000)));
          onDone({ blob, secs, mime: type, url: URL.createObjectURL(blob) });
        };
        startRef.current = Date.now();
        rec.start();
        timer.current = window.setInterval(() => {
          const s = (Date.now() - startRef.current) / 1000;
          setElapsed(s);
          if (s >= MAX_VOICE_SECS && rec.state === 'recording') rec.stop();
        }, 200);
      } catch {
        setErr(t.denied);
      }
    })();
    return () => { dead = true; cancelled.current = true; try { if (recRef.current?.state === 'recording') recRef.current.stop(); } catch {} cleanup(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (err) {
    return (
      <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-red-500/40 bg-gray-950 p-2.5 text-xs text-red-300" dir="auto">
        <span>{err}</span>
        <button type="button" onClick={onCancel} className="shrink-0 px-3 h-8 rounded-full border border-gray-700 text-gray-200">{t.cancel}</button>
      </div>
    );
  }
  return (
    <div className="mt-2 rounded-xl border border-red-500/50 bg-gray-950 p-3 space-y-2.5" dir="ltr">
      <div className="flex items-center gap-3">
        <span className="shrink-0 w-3 h-3 rounded-full bg-red-500 animate-pulse" />
        <div className="h-1.5 flex-1 min-w-0 rounded-full bg-gray-800 overflow-hidden"><div className="h-full bg-red-500" style={{ width: Math.min(100, (elapsed / MAX_VOICE_SECS) * 100) + '%' }} /></div>
        <span className="shrink-0 text-xs font-semibold text-gray-300 tabular-nums whitespace-nowrap">{mmss(elapsed)} / {mmss(MAX_VOICE_SECS)}</span>
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-gray-500 min-w-0" dir="auto">{t.max}</span>
        <div className="flex items-center gap-2 shrink-0">
          <button type="button" onClick={() => { cancelled.current = true; try { recRef.current?.stop(); } catch {} cleanup(); onCancel(); }}
            className="px-3 h-8 rounded-full border border-gray-700 text-xs font-semibold text-gray-200 hover:bg-gray-800 whitespace-nowrap">{t.cancel}</button>
          <button type="button" onClick={() => { try { recRef.current?.stop(); } catch {} }}
            className="px-3 h-8 rounded-full bg-red-500 text-xs font-semibold text-white hover:bg-red-400 whitespace-nowrap">{t.stop}</button>
        </div>
      </div>
    </div>
  );
}
