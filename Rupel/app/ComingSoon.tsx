'use client';
import { useState, type CSSProperties, useEffect } from 'react';
import { supabase } from '../lib/supabase';

type Lang = 'ku' | 'so';

const T: Record<Lang, Record<string, string>> = {
  ku: {
    title: 'Rûpel nêzîk e',
    sub: 'Civaka kurdî ya dîjîtal, bi Kurmancî û Soranî. Em hêdî hêdî derî vedikin.',
    ph: 'E-Mail',
    join: 'Têkevim rêzê',
    check: 'Kontrol bike',
    ok: 'Tu hatî tomarkirin! Gava dora te were, em ê ji te re E-Mail bişînin.',
    already: 'Ev E-Mail berê hatiye tomarkirin.',
    bad: 'E-Mailek derbasdar binivîse.',
    accepted: 'Hatî qebûlkirin! Niha dikarî tomar bibî.',
    register: 'Tomar bibe',
    waiting: 'Hîn di rêzê de yî.',
    none: 'Ev E-Mail di rêzê de nîne.',
    login: 'Hesabê te heye? Têkeviyê',
    doneTitle: 'Daxwaza te hat tomarkirin',
    doneText: 'Gava derî ji te re vebe, em ê E-Mailekê bişînin vir:',
    spam: 'E-Maila me dikare bikeve peldanka Spam: li wê jî binêre.',
    noNeed: 'Pêdivî nake dîsa tomar bikî.',
    wrong: 'E-Mail şaş e? Biguhere',
    err: 'Tiştek şaş çû. Dîsa biceribîne.',
    hint: 'Hatî qebûlkirin? E-Maila xwe binivîse û “Kontrol bike” bitikîne.',
  },
  so: {
    title: 'Rûpel نزیکە',
    sub: 'کۆمەڵگای دیجیتاڵی کوردی، بە کرمانجی و سۆرانی. هەنگاو بە هەنگاو دەرگا دەکەینەوە.',
    ph: 'ئیمەیڵەکەت',
    join: 'بچمە ڕیزەوە',
    check: 'پشکنین',
    ok: 'تۆمار کرایت. کە ڕێگا بۆ تۆ کرایەوە پێت دەڵێین.',
    already: 'ئەم ئیمەیڵە پێشتر تۆمار کراوە.',
    bad: 'ئیمەیڵێکی دروست بنووسە.',
    accepted: 'قبووڵ کرایت! ئێستا دەتوانیت خۆت تۆمار بکەیت.',
    register: 'تۆمارکردن',
    waiting: 'هێشتا لە ڕیزدایت.',
    none: 'ئەم ئیمەیڵە لە ڕیزدا نییە.',
    login: 'هەژمارت هەیە؟ بچۆ ژوورەوە',
    doneTitle: 'داواکارییەکەت تۆمار کرا',
    doneText: 'کە ڕێگات بۆ بکرێتەوە، ئیمەیڵێک دەنێرین بۆ:',
    spam: 'ڕەنگە ئیمەیڵەکە بچێتە بەشی سپام (Spam): ئەوێش بپشکنە.',
    noNeed: 'پێویست ناکات دووبارە خۆت تۆمار بکەیت.',
    wrong: 'ئیمەیڵەکە هەڵەیە؟ بیگۆڕە',
    err: 'هەڵەیەک ڕوویدا. دووبارە هەوڵ بدەرەوە.',
    hint: 'قبووڵ کراویت؟ ئیمەیڵەکەت بنووسە و «پشکنین» دابگرە.',
  },
};

export default function ComingSoon({
  lang,
  setLang,
  onLogin,
  onRegister,
}: {
  lang: Lang;
  setLang: (l: Lang) => void;
  onLogin: () => void;
  onRegister: (email: string) => void;
}) {
  const t = T[lang];
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [tone, setTone] = useState<'ok' | 'bad'>('ok');
  const [canRegister, setCanRegister] = useState(false);
  // once this device has joined, the page switches to a clear "done" screen (and remembers it on the next visit)
  const [joined, setJoined] = useState<string | null>(null);

  useEffect(() => {
    let saved = '';
    try { saved = localStorage.getItem('rupel_waitlist_email') || ''; } catch {}
    if (!saved) return;
    setJoined(saved);
    setEmail(saved);
    supabase.rpc('waitlist_status', { p_email: saved }).then((r) => {
      if (r.error) return;
      if (r.data === 'accepted') { setMsg(T[lang].accepted); setTone('ok'); setCanRegister(true); }
      else if (r.data === 'waiting') { setMsg(T[lang].waiting); setTone('ok'); }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // link from the acceptance e-mail: https://rupel.app/?reg=<email> -> check the status and open the sign-up right away
  useEffect(() => {
    let em = '';
    try { em = (new URLSearchParams(window.location.search).get('reg') || '').trim().toLowerCase(); } catch {}
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return;
    setEmail(em);
    supabase.rpc('waitlist_status', { p_email: em }).then((r) => {
      if (r.error) return;
      if (r.data === 'accepted') { setMsg(T[lang].accepted); setTone('ok'); setCanRegister(true); onRegister(em); }
      else if (r.data === 'waiting') { setMsg(T[lang].waiting); setTone('ok'); }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // count this visit (no personal data): total opens, plus one "device" per day via a local flag
  useEffect(() => {
    try {
      const today = new Date().toISOString().slice(0, 10);
      const isNewToday = localStorage.getItem('rupel_cs_day') !== today;
      localStorage.setItem('rupel_cs_day', today);
      supabase.rpc('track_visit', { p_page: 'coming_soon', p_unique: isNewToday }).then(() => {}, () => {});
    } catch {
      supabase.rpc('track_visit', { p_page: 'coming_soon', p_unique: false }).then(() => {}, () => {});
    }
  }, []);

  const rememberJoined = (addr: string) => {
    const a = addr.trim().toLowerCase();
    setJoined(a);
    try { localStorage.setItem('rupel_waitlist_email', a); } catch {}
  };
  const forgetJoined = () => {
    setJoined(null); setMsg(''); setCanRegister(false);
    try { localStorage.removeItem('rupel_waitlist_email'); } catch {}
  };

  const say = (m: string, k: 'ok' | 'bad' = 'ok', reg = false) => {
    setMsg(m);
    setTone(k);
    setCanRegister(reg);
  };

  const join = async () => {
    setBusy(true);
    setCanRegister(false);
    const r = await supabase.rpc('waitlist_join', { p_email: email, p_lang: lang });
    setBusy(false);
    if (r.error) return say(t.err, 'bad');
    if (r.data === 'ok') { rememberJoined(email); return say(''); }
    if (r.data === 'already') {
      // the address is already on the list: if it was accepted, go straight to sign-up instead of the "you are on the list" screen
      const st = await supabase.rpc('waitlist_status', { p_email: email });
      if (!st.error && st.data === 'accepted') { say(t.accepted, 'ok', true); onRegister(email.trim().toLowerCase()); return; }
      rememberJoined(email);
      return say('');
    }
    return say(t.bad, 'bad');
  };

  const check = async () => {
    setBusy(true);
    const r = await supabase.rpc('waitlist_status', { p_email: email });
    setBusy(false);
    if (r.error) return say(t.err, 'bad');
    if (r.data === 'accepted') return say(t.accepted, 'ok', true);
    if (r.data === 'waiting') return say(t.waiting);
    return say(t.none, 'bad');
  };

  const dir = lang === 'so' ? 'rtl' : 'ltr';
  const btn = (primary: boolean): CSSProperties => ({
    height: 46,
    borderRadius: 999,
    padding: '0 22px',
    fontWeight: 700,
    fontSize: 15,
    cursor: 'pointer',
    border: primary ? '1px solid #B45309' : '1px solid #D1D5DB',
    background: primary ? '#B45309' : '#fff',
    color: primary ? '#fff' : '#111827',
    opacity: busy ? 0.6 : 1,
  });

  return (
    <div
      dir={dir}
      style={{ position: 'fixed', inset: 0, zIndex: 45, overflowY: 'auto', background: '#F3F4F6', color: '#111827' }}
    >
      <div style={{ maxWidth: 480, margin: '0 auto', padding: '28px 20px 40px', textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 56 }}>
          {(['ku', 'so'] as Lang[]).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLang(l)}
              style={{
                padding: '6px 16px',
                borderRadius: 999,
                fontWeight: 700,
                fontSize: 13,
                cursor: 'pointer',
                border: '1px solid ' + (lang === l ? '#111827' : '#D1D5DB'),
                background: lang === l ? '#111827' : '#fff',
                color: lang === l ? '#fff' : '#374151',
              }}
            >
              {l === 'ku' ? 'Kurmancî' : 'سۆرانی'}
            </button>
          ))}
        </div>

        <div style={{ fontSize: 84, fontWeight: 800, letterSpacing: -2, lineHeight: 1 }} dir="ltr">
          <span style={{ color: '#B45309' }}>R</span>ûpel
        </div>
        <h1 style={{ fontSize: 22, fontWeight: 800, margin: '22px 0 8px' }}>{t.title}</h1>
        <p style={{ fontSize: 15, color: '#4B5563', lineHeight: 1.7, margin: '0 0 28px' }}>{t.sub}</p>

        {joined ? (
          <div style={{ background: '#fff', border: '1px solid #D1FAE5', borderRadius: 20, padding: '26px 20px', boxShadow: '0 1px 2px rgba(0,0,0,.04)' }}>
            <div style={{ width: 64, height: 64, borderRadius: 999, background: '#D1FAE5', color: '#047857', fontSize: 38, lineHeight: '64px', margin: '0 auto 14px', fontWeight: 800 }}>✓</div>
            <div style={{ fontSize: 19, fontWeight: 800, marginBottom: 8 }}>{t.doneTitle}</div>
            <p style={{ fontSize: 14.5, color: '#4B5563', lineHeight: 1.7, margin: '0 0 8px' }}>{t.doneText}</p>
            <div dir="ltr" style={{ fontSize: 16, fontWeight: 700, wordBreak: 'break-all', marginBottom: 12 }}>{joined}</div>
            <p style={{ fontSize: 13, color: '#6B7280', lineHeight: 1.7, margin: '0 0 4px' }}>{t.spam}</p>
            <p style={{ fontSize: 13, color: '#6B7280', margin: '0 0 12px' }}>{t.noNeed}</p>
            <button type="button" onClick={forgetJoined} style={{ background: 'none', border: 'none', color: '#B45309', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
              {t.wrong}
            </button>
          </div>
        ) : (
          <>
        <p style={{ fontSize: 13.5, color: '#6B7280', lineHeight: 1.7, margin: '0 0 10px' }}>{t.hint}</p>
        <input
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t.ph}
            dir="ltr"
            style={{
              width: '100%',
              height: 48,
              borderRadius: 14,
              border: '1px solid #D1D5DB',
              padding: '0 16px',
              fontSize: 16,
              background: '#fff',
              color: '#111827',
              boxSizing: 'border-box',
              textAlign: 'center',
            }}
          />
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 12 }}>
            <button type="button" disabled={busy || !email} onClick={join} style={btn(true)}>
              {t.join}
            </button>
            <button type="button" disabled={busy || !email} onClick={check} style={btn(false)}>
              {t.check}
            </button>
          </div>
          </>
        )}

        {msg && (
          <p style={{ marginTop: 18, fontSize: 14, fontWeight: 600, color: tone === 'ok' ? '#047857' : '#B91C1C' }}>{msg}</p>
        )}
        {canRegister && (
          <button type="button" onClick={() => onRegister(email)} style={{ ...btn(true), display: 'block', margin: '14px auto 0' }}>
            {t.register}
          </button>
        )}

        <button
          type="button"
          onClick={onLogin}
          style={{ display: 'block', margin: '40px auto 0', background: 'none', border: 'none', color: '#B45309', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}
        >
          {t.login}
        </button>

        <div style={{ marginTop: 22, fontSize: 12, color: '#6B7280', display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap' }}>
          <a href="/privacy" style={{ color: 'inherit' }}>Parastin · تایبەتمەندی</a>
          <a href="/terms" style={{ color: 'inherit' }}>Şert · مەرج</a>
          <a href="/help" style={{ color: 'inherit' }}>Alîkarî · یارمەتی</a>
        </div>
      </div>
    </div>
  );
}
