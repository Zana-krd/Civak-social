'use client';
import { useState, type CSSProperties } from 'react';
import { supabase } from '../lib/supabase';

type Lang = 'ku' | 'so';

const T: Record<Lang, Record<string, string>> = {
  ku: {
    title: 'Rûpel nêzîk e',
    sub: 'Civaka kurdî ya dîjîtal, bi Kurmancî û Soranî. Em hêdî hêdî derî vedikin.',
    ph: 'E-peyama te',
    join: 'Têkevim rêzê',
    check: 'Kontrol bike',
    ok: 'Te hat tomarkirin. Gava rê li ber te vebe, em ê ji te re bêjin.',
    already: 'Ev e-peyam berê hatiye tomarkirin.',
    bad: 'E-peyameke derbasdar binivîse.',
    accepted: 'Hatî qebûlkirin! Niha dikarî tomar bibî.',
    register: 'Tomar bibe',
    waiting: 'Hîn di rêzê de yî.',
    none: 'Ev e-peyam di rêzê de nîne.',
    login: 'Hesabê te heye? Têkeve',
    err: 'Tiştek şaş çû. Dîsa biceribîne.',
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
    err: 'هەڵەیەک ڕوویدا. دووبارە هەوڵ بدەرەوە.',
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
    if (r.data === 'ok') return say(t.ok);
    if (r.data === 'already') return say(t.already);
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

        {msg && (
          <p style={{ marginTop: 18, fontSize: 14, fontWeight: 600, color: tone === 'ok' ? '#047857' : '#B91C1C' }}>{msg}</p>
        )}
        {canRegister && (
          <button type="button" onClick={() => onRegister(email)} style={{ ...btn(true), marginTop: 8 }}>
            {t.register}
          </button>
        )}

        <button
          type="button"
          onClick={onLogin}
          style={{ marginTop: 40, background: 'none', border: 'none', color: '#B45309', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}
        >
          {t.login}
        </button>
      </div>
    </div>
  );
}
