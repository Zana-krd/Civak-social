'use client';
import type { CSSProperties, ReactNode } from 'react';
import { Languages, Smile, MessagesSquare, Users, Smartphone } from 'lucide-react';

type Lang = 'ku' | 'so';

const T: Record<Lang, Record<string, string>> = {
  ku: {
    headline: 'Zimanê te, dengê te, civaka te.',
    sub: 'Rûpel tora civakî ya kurdî ye — bi Kurmancî û Soranî.',
    register: 'Tomar bibe',
    login: 'Têketin',
    note: 'Ji 14 saliyê ve. Bi E-Mailekê tomar bibe.',
    f1t: 'Du alfabe',
    f1d: 'Kurmancî û Soranî, bi yek tikandinê.',
    f2t: 'Stîkerên kurdî',
    f2d: 'Bi karakterên kurdî xwe îfade bike.',
    f3t: 'Şîrove û bersiv',
    f3d: 'Hez bike, bersiv bide, bipeyive.',
    f4t: 'Civak',
    f4d: 'Li gorî mijar û herêmê civakan bibîne.',
    apkT: 'Rûpel ji bo Android',
    apkD: 'Appê dakêşe û rasterast vekir.',
    apkB: 'APK',
    privacy: 'Parastin',
    terms: 'Şert',
    help: 'Alîkarî',
    about: 'Derbarê me de',
  },
  so: {
    headline: 'زمانەکەت، دەنگەکەت، کۆمەڵگاکەت.',
    sub: 'ڕووپەڵ تۆڕی کۆمەڵایەتیی کوردییە — بە کرمانجی و سۆرانی.',
    register: 'خۆتۆمارکردن',
    login: 'چوونەژوورەوە',
    note: 'لە ١٤ ساڵییەوە. بە ئیمەیڵێک خۆت تۆمار بکە.',
    f1t: 'دوو ئەلفوبێ',
    f1d: 'کرمانجی و سۆرانی، بە یەک کرتە.',
    f2t: 'ستیکەری کوردی',
    f2d: 'بە کارەکتەری کوردی خۆت دەربڕە.',
    f3t: 'کۆمێنت و وەڵام',
    f3d: 'بەدڵ بکە، وەڵام بدەرەوە، گفتوگۆ بکە.',
    f4t: 'کۆمەڵگا',
    f4d: 'کۆمەڵگا بەپێی بابەت و هەرێم بدۆزەرەوە.',
    apkT: 'ڕووپەڵ بۆ ئەندرۆید',
    apkD: 'ئەپەکە دابەزێنە و ڕاستەوخۆ بیکەرەوە.',
    apkB: 'APK',
    privacy: 'تایبەتمەندی',
    terms: 'مەرج',
    help: 'یارمەتی',
    about: 'دەربارەی ئێمە',
  },
};

export default function Landing({
  lang,
  setLang,
  onLogin,
  onRegister,
}: {
  lang: Lang;
  setLang: (l: Lang) => void;
  onLogin: () => void;
  onRegister: () => void;
}) {
  const t = T[lang];
  const dir = lang === 'so' ? 'rtl' : 'ltr';
  const btn = (primary: boolean): CSSProperties => ({
    height: 46,
    borderRadius: 999,
    padding: '0 24px',
    fontWeight: 700,
    fontSize: 15,
    cursor: 'pointer',
    border: primary ? '1px solid #B45309' : '1px solid #D1D5DB',
    background: primary ? '#B45309' : '#fff',
    color: primary ? '#fff' : '#111827',
    textDecoration: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
  });
  const card: CSSProperties = {
    background: '#fff',
    border: '1px solid #E5E7EB',
    borderRadius: 16,
    padding: 14,
    textAlign: 'start',
  };
  const icon = (child: ReactNode, size = 36): ReactNode => (
    <div style={{ width: size, height: size, borderRadius: 12, background: '#FEF3C7', color: '#B45309', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {child}
    </div>
  );
  const features = [
    { i: <Languages size={20} />, t: t.f1t, d: t.f1d },
    { i: <Smile size={20} />, t: t.f2t, d: t.f2d },
    { i: <MessagesSquare size={20} />, t: t.f3t, d: t.f3d },
    { i: <Users size={20} />, t: t.f4t, d: t.f4d },
  ];

  return (
    <div dir={dir} style={{ position: 'fixed', inset: 0, zIndex: 45, overflowY: 'auto', background: '#F3F4F6', color: '#111827' }}>
      <div style={{ maxWidth: 520, margin: '0 auto', padding: '20px 18px 40px', textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: 8 }}>
            {(['ku', 'so'] as Lang[]).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                style={{
                  padding: '6px 14px',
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
          <button type="button" onClick={onLogin} style={{ background: 'none', border: 'none', color: '#B45309', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>
            {t.login}
          </button>
        </div>

        <div style={{ fontSize: 76, fontWeight: 800, letterSpacing: -2, lineHeight: 1, margin: '40px 0 16px' }} dir="ltr">
          <span style={{ color: '#B45309' }}>R</span>ûpel
        </div>
        <h1 style={{ fontSize: 24, fontWeight: 800, margin: '0 0 10px', lineHeight: 1.3 }}>{t.headline}</h1>
        <p style={{ fontSize: 15.5, color: '#4B5563', lineHeight: 1.7, margin: '0 0 22px' }}>{t.sub}</p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button type="button" onClick={onRegister} style={btn(true)}>{t.register}</button>
          <button type="button" onClick={onLogin} style={btn(false)}>{t.login}</button>
        </div>
        <p style={{ fontSize: 12.5, color: '#6B7280', margin: '10px 0 0' }}>{t.note}</p>

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/stickers/kawa/bixer.webp" alt="" width={150} height={150} style={{ display: 'block', margin: '22px auto 0' }} />

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10, marginTop: 22 }}>
          {features.map((f) => (
            <div key={f.t} style={card}>
              {icon(f.i)}
              <div style={{ fontWeight: 700, fontSize: 14, margin: '8px 0 2px' }}>{f.t}</div>
              <div style={{ fontSize: 12.5, color: '#4B5563', lineHeight: 1.55 }}>{f.d}</div>
            </div>
          ))}
        </div>

        <a href="/app" style={{ ...card, marginTop: 12, display: 'flex', alignItems: 'center', gap: 12, color: 'inherit', textDecoration: 'none' }}>
          {icon(<Smartphone size={24} />, 44)}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 14 }}>{t.apkT}</div>
            <div style={{ fontSize: 12.5, color: '#4B5563', marginTop: 2 }}>{t.apkD}</div>
          </div>
          <span style={{ ...btn(true), height: 36, padding: '0 16px', fontSize: 13 }}>{t.apkB}</span>
        </a>

        <div style={{ marginTop: 26 }}>
          <button type="button" onClick={onRegister} style={btn(true)}>{t.register}</button>
        </div>

        <div style={{ marginTop: 28, fontSize: 12.5, color: '#6B7280', display: 'flex', gap: 16, justifyContent: 'center', flexWrap: 'wrap' }}>
          <a href="/privacy" style={{ color: 'inherit' }}>{t.privacy}</a>
          <a href="/terms" style={{ color: 'inherit' }}>{t.terms}</a>
          <a href="/help" style={{ color: 'inherit' }}>{t.help}</a>
          <a href="/about" style={{ color: 'inherit' }}>{t.about}</a>
        </div>
      </div>
    </div>
  );
}
