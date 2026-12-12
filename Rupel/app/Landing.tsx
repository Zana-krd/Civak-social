'use client';
import type { CSSProperties, ReactNode } from 'react';
import { RIcon, type RupelIconName } from './RupelIcon';

type Lang = 'ku' | 'so';

const T: Record<Lang, Record<string, string>> = {
  ku: {
    headline: 'Zimanê te, dengê te, civaka te.',
    sub: 'Rûpel tora civakî ya kurdî ye — bi Kurmancî û Soranî.',
    register: 'Tomar bibe',
    login: 'Têkeve',
    f1t: 'Du alfabe',
    f1d: 'Kurmancî û Soranî, bi yek tikandinê.',
    f2t: 'Stîkerên kurdî',
    f2d: 'Bi karakterên kurdî xwe îfade bike.',
    f3t: 'Şîrove û bersiv',
    f3d: 'Hez bike, bersiv bide, bipeyive.',
    f4t: 'Civak',
    f4d: 'Li gorî mijar û herêmê civakan bibîne.',
    apkT: 'Rûpel ji bo Android',
    apkD: 'Appê dakêşe û rasterast veke.',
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


type Deco = { k: 's' | 'e' | 'i'; v: string; side: 'l' | 'r'; x: number; y: number; r: number };
// Faint background: stickers, emoji and icons from the site. Sits in the side margins so text stays readable.
const DECO: Deco[] = [
  { k: 's', v: 'kawa/silav', side: 'l', x: -14, y: 70, r: -10 },
  { k: 'e', v: '☕', side: 'r', x: 4, y: 90, r: 8 },
  { k: 'i', v: 'alphabet', side: 'l', x: 8, y: 170, r: -12 },
  { k: 's', v: 'sah/silav', side: 'r', x: -16, y: 190, r: 12 },
  { k: 'e', v: '🎶', side: 'l', x: 0, y: 260, r: -8 },
  { k: 's', v: 'kawa/newroz', side: 'r', x: -12, y: 300, r: -8 },
  { k: 'i', v: 'sticker', side: 'l', x: 12, y: 360, r: 10 },
  { k: 'e', v: '🔥', side: 'r', x: 6, y: 410, r: 6 },
  { k: 's', v: 'sah/dixwinim', side: 'l', x: -16, y: 430, r: 8 },
  { k: 'i', v: 'komele', side: 'r', x: 10, y: 500, r: -10 },
  { k: 'e', v: '🌄', side: 'l', x: 6, y: 560, r: -6 },
  { k: 's', v: 'kawa/zordesti', side: 'r', x: -14, y: 590, r: 10 },
  { k: 'i', v: 'pin', side: 'l', x: 10, y: 650, r: 8 },
  { k: 'e', v: '✨', side: 'r', x: 4, y: 700, r: 0 },
  { k: 's', v: 'sah/derman', side: 'l', x: -14, y: 720, r: -10 },
  { k: 'e', v: '🕊️', side: 'r', x: 8, y: 790, r: -8 },
  { k: 'i', v: 'newpost', side: 'l', x: 14, y: 830, r: 12 },
  { k: 's', v: 'sah/newroz', side: 'r', x: -14, y: 860, r: -6 },
  { k: 'e', v: '📚', side: 'l', x: 4, y: 920, r: 8 },
  { k: 's', v: 'kawa/rabe', side: 'l', x: -12, y: 990, r: -8 },
  { k: 'e', v: '🌿', side: 'r', x: 8, y: 980, r: 10 },
];

function Backdrop() {
  return (
    <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: -1 }}>
      {DECO.map((d, i) => {
        const pos: CSSProperties = { position: 'absolute', top: `${(d.y / 1040) * 100}%`, ...(d.side === 'l' ? { left: d.x } : { right: d.x }), transform: `rotate(${d.r}deg)` };
        if (d.k === 's')
          // eslint-disable-next-line @next/next/no-img-element
          return <img key={i} src={`/stickers/${d.v}.webp`} alt="" width={60} height={60} loading="lazy" style={{ ...pos, opacity: 0.12 }} />;
        if (d.k === 'e') return <span key={i} style={{ ...pos, fontSize: 28, opacity: 0.18, lineHeight: 1 }}>{d.v}</span>;
        return (
          <span key={i} style={{ ...pos, color: '#B45309', opacity: 0.2, lineHeight: 0 }}>
            <RIcon name={d.v as RupelIconName} className="w-7 h-7" />
          </span>
        );
      })}
    </div>
  );
}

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
    { i: <RIcon name="alphabet" className="w-5 h-5" />, t: t.f1t, d: t.f1d },
    { i: <RIcon name="sticker" className="w-5 h-5" />, t: t.f2t, d: t.f2d },
    { i: <RIcon name="comment" className="w-5 h-5" />, t: t.f3t, d: t.f3d },
    { i: <RIcon name="komele" className="w-5 h-5" />, t: t.f4t, d: t.f4d },
  ];

  return (
    <div dir={dir} style={{ position: 'fixed', inset: 0, zIndex: 45, overflowY: 'auto', background: '#F3F4F6', color: '#111827', overflowX: 'hidden' }}>
      <div style={{ position: 'relative', maxWidth: 520, margin: '0 auto', padding: '20px 18px 28px', boxSizing: 'border-box', textAlign: 'center', minHeight: '100%', display: 'flex', flexDirection: 'column' }}>
        <Backdrop />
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
        </div>

        <div style={{ margin: 'auto 0', padding: '24px 0' }}>
        <div style={{ fontSize: 76, fontWeight: 800, letterSpacing: -2, lineHeight: 1, margin: '0 0 18px' }} dir="ltr">
          <span style={{ color: '#B45309' }}>R</span>ûpel
        </div>
        <h1 style={{ fontSize: 19, fontWeight: 700, margin: '0 0 6px', lineHeight: 1.3 }}>{t.headline}</h1>
        <p style={{ fontSize: 13.5, color: '#6B7280', lineHeight: 1.6, margin: '0 0 20px' }}>{t.sub}</p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button type="button" onClick={onRegister} style={btn(true)}>{t.register}</button>
          <button type="button" onClick={onLogin} style={btn(false)}>{t.login}</button>
        </div>


        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10, marginTop: 40 }}>
          {features.map((f) => (
            <div key={f.t} style={card}>
              {icon(f.i)}
              <div style={{ fontWeight: 700, fontSize: 14, margin: '8px 0 2px' }}>{f.t}</div>
              <div style={{ fontSize: 12.5, color: '#4B5563', lineHeight: 1.55 }}>{f.d}</div>
            </div>
          ))}
        </div>

        <a href="/app" style={{ ...card, marginTop: 12, display: 'flex', alignItems: 'center', gap: 12, color: 'inherit', textDecoration: 'none' }}>
          {icon(<RIcon name="phone" className="w-6 h-6" />, 44)}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 14 }}>{t.apkT}</div>
            <div style={{ fontSize: 12.5, color: '#4B5563', marginTop: 2 }}>{t.apkD}</div>
          </div>
          <span style={{ ...btn(true), height: 36, padding: '0 16px', fontSize: 13 }}>{t.apkB}</span>
        </a>
        </div>

        <div style={{ marginTop: 8, fontSize: 12.5, color: '#6B7280', display: 'flex', gap: 16, justifyContent: 'center', flexWrap: 'wrap' }}>
          <a href="/privacy" style={{ color: 'inherit' }}>{t.privacy}</a>
          <a href="/terms" style={{ color: 'inherit' }}>{t.terms}</a>
          <a href="/help" style={{ color: 'inherit' }}>{t.help}</a>
          <a href="/about" style={{ color: 'inherit' }}>{t.about}</a>
        </div>
      </div>
    </div>
  );
}
