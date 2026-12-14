'use client';
// The page people see when the app crashes (used by error.tsx and global-error.tsx).
// - one automatic reload (an old cached version after an update is the most common cause)
// - offline variant, retry / home / sign-out-and-in buttons
// - sends a short anonymous report (code + message) to /api/client-error so the cause can be found
import { useEffect, useState, type ReactNode } from 'react';

const T = {
  ku: {
    title: 'Tiştek şaş çû', body: 'Rûpel nehat barkirin.\nJi kerema xwe dîsa biceribîne.',
    retry: 'Dîsa biceribîne', home: 'Vegere serê rûpelê', relog: 'Derkeve û dîsa têkeve', code: 'Kod',
    offTitle: 'Girêdana înternetê tune ye', offBody: 'Înterneta xwe kontrol bike û dîsa biceribîne.',
    updTitle: 'Guhertoya nû tê barkirin…', updBody: 'Tenê çend çirke.', name: 'Rûpel',
  },
  so: {
    title: 'هەڵەیەک ڕوویدا', body: 'رووپەل بار نەبوو.\nتکایە دیسان هەوڵبدەرەوە.',
    retry: 'دیسان هەوڵبدەرەوە', home: 'گەڕانەوە بۆ سەرەتا', relog: 'بچۆ دەرەوە و دیسان بچۆ ژوورەوە', code: 'کۆد',
    offTitle: 'پەیوەندی ئینتەرنێت نییە', offBody: 'ئینتەرنێتەکەت بپشکنە و دیسان هەوڵبدەرەوە.',
    updTitle: 'وەشانی نوێ بار دەکرێت…', updBody: 'تەنها چەند چرکەیەک.', name: 'رووپەل',
  },
} as const;

const mkCode = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h.toString(16).toUpperCase().padStart(6, '0').slice(-6);
};

const Glow = ({ c, children }: { c: string; children: ReactNode }) => (
  <svg width="120" height="120" viewBox="0 0 120 120" fill="none" aria-hidden="true">
    <defs>
      <radialGradient id="eg" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor={c} stopOpacity=".35" /><stop offset="1" stopColor={c} stopOpacity="0" /></radialGradient>
    </defs>
    <circle cx="60" cy="60" r="58" fill="url(#eg)" />
    {children}
  </svg>
);

export default function ErrorScreen({ error, reset }: { error: Error & { digest?: string }; reset?: () => void }) {
  const [lang, setLang] = useState<'ku' | 'so'>('ku');
  const [offline, setOffline] = useState(false);
  const [reloading, setReloading] = useState(false);
  const code = mkCode(String(error?.digest || error?.message || 'x'));

  useEffect(() => {
    try { if (window.localStorage.getItem('rupel_lang') === 'so') setLang('so'); } catch {}
    const off = typeof navigator !== 'undefined' && navigator.onLine === false;
    setOffline(off);
    try { console.error('Rûpel error', code, error); } catch {}
    // one automatic reload per minute (a stale version after an update is the usual cause); never when offline
    if (!off) {
      try {
        const last = Number(window.sessionStorage.getItem('rupel_err_reload') || 0);
        if (Date.now() - last > 60000) {
          window.sessionStorage.setItem('rupel_err_reload', String(Date.now()));
          setReloading(true);
          setTimeout(() => window.location.reload(), 900);
          return;
        }
      } catch {}
    }
    try {
      fetch('/api/client-error', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code, message: String(error?.message || error || ''), path: window.location.pathname,
          lang: window.localStorage.getItem('rupel_lang') || '', ua: navigator.userAgent, offline: off,
        }),
        keepalive: true,
      }).catch(() => {});
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const d = T[lang];
  const rtl = lang === 'so';
  const relog = () => {
    try {
      Object.keys(window.localStorage).filter((k) => k.startsWith('sb-')).forEach((k) => window.localStorage.removeItem(k));
    } catch {}
    window.location.href = '/';
  };
  const P = { display: 'block', width: '100%', padding: 14, borderRadius: 14, fontWeight: 700, fontSize: 15, marginBottom: 10, cursor: 'pointer', border: 0, background: '#F59E0B', color: '#111827' } as const;
  const S = { ...P, background: '#111827', color: '#e5e7eb', border: '1px solid #374151' } as const;

  let icon: ReactNode;
  let title: string = d.title;
  let body: string = d.body;
  if (reloading) {
    icon = (
      <Glow c="#F59E0B">
        <circle cx="60" cy="60" r="26" stroke="#374151" strokeWidth="7" />
        <path d="M60 34a26 26 0 0 1 26 26" stroke="#F59E0B" strokeWidth="7" strokeLinecap="round">
          <animateTransform attributeName="transform" type="rotate" from="0 60 60" to="360 60 60" dur="0.9s" repeatCount="indefinite" />
        </path>
      </Glow>
    );
    title = d.updTitle; body = d.updBody;
  } else if (offline) {
    icon = (
      <Glow c="#6B7280">
        <g stroke="#9CA3AF" strokeWidth="7" strokeLinecap="round"><path d="M28 56a46 46 0 0 1 64 0M40 69a29 29 0 0 1 40 0" /><circle cx="60" cy="84" r="3" fill="#9CA3AF" /><path d="M26 26l68 68" stroke="#F59E0B" /></g>
      </Glow>
    );
    title = d.offTitle; body = d.offBody;
  } else {
    icon = (
      <Glow c="#F59E0B">
        <g stroke="#F59E0B" strokeWidth="7" strokeLinecap="round" fill="none"><path d="M50 70 38 82a14 14 0 0 1-20-20l12-12a14 14 0 0 1 20 0" /><path d="M70 50 82 38a14 14 0 0 1 20 20L90 70a14 14 0 0 1-20 0" /></g>
        <g stroke="#FBBF24" strokeWidth="4" strokeLinecap="round"><path d="M56 44 52 36M64 76l4 8M44 56l-8-4M76 64l8 4" /></g>
      </Glow>
    );
  }

  return (
    <div dir={rtl ? 'rtl' : 'ltr'} style={{ minHeight: '100vh', background: '#0a0a0a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, fontFamily: "system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif" }}>
      <div style={{ width: '100%', maxWidth: 360, textAlign: 'center' }}>
        <div style={{ fontSize: 26, fontWeight: 800, color: '#F59E0B', marginBottom: 18 }}>{d.name}</div>
        <div style={{ height: 120, marginBottom: 10, display: 'flex', justifyContent: 'center' }}>{icon}</div>
        <h1 style={{ fontSize: 22, margin: '0 0 8px' }}>{title}</h1>
        <p style={{ fontSize: 15, lineHeight: 1.6, color: '#9ca3af', margin: '0 0 24px', whiteSpace: 'pre-line' }}>{body}</p>
        {!reloading && (
          <>
            <button type="button" style={P} onClick={() => (reset && !offline ? reset() : window.location.reload())}>{d.retry}</button>
            {!offline && (
              <>
                <button type="button" style={S} onClick={() => { window.location.href = '/'; }}>{d.home}</button>
                <a role="button" onClick={relog} style={{ display: 'block', color: '#9ca3af', fontSize: 13, textDecoration: 'underline', margin: '14px 0 22px', cursor: 'pointer' }}>{d.relog}</a>
                <div style={{ display: 'inline-block', fontFamily: 'ui-monospace,Menlo,monospace', fontSize: 12, color: '#6b7280', border: '1px solid #1f2937', borderRadius: 999, padding: '5px 12px' }}>{d.code}: <bdi>{code}</bdi></div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
