export const metadata = { title: 'Rûpel — Alîkarî · یارمەتی' }

const EMAIL = 'info@rupel.app'

type QA = { q: string; a: string }

const KU: QA[] = [
  { q: 'Ez çawa hesab çêkim?', a: 'Rûpelê veke, E-Mail û şîfreyekê binivîse. Lînkek tê E-Maila te; li ser lînkê bitikîne û hesabê te amade ye. Eger E-Mail nehat, peldanka Spam jî kontrol bike.' },
  { q: 'Şîfreya min ji bîr çû.', a: 'Li rûpela têketinê “Şîfre ji bîr kirî?” bitikîne. Girêdanek ji bo guhertina şîfreyê tê E-Maila te.' },
  { q: 'Ez çawa @navê xwe biguherînim?', a: 'Mîheng → Hesab → Navê bikarhêner. Tu dikarî her 30 rojan carekê biguherînî. Navê kevn 90 rojan ji bo kesî din nayê vekirin.' },
  { q: 'Kesek behsa min bike çi dibe?', a: 'Dema kesek di post an bersivekê de @navê te binivîse, agahdariyek digihîje te. Tu dikarî wê di Mîhengê de vemirînî.' },
  { q: 'Ez çawa kesekî asteng bikim?', a: 'Li profîla wî/wê menuyê (⋯) veke û “Asteng bike” hilbijêre. Lîsteya astengan di Mîhengê de ye û ji wir dikarî vekî.' },
  { q: 'Ez çawa postek an bikarhênerek raporê bikim?', a: 'Li ser post an profîlê menuyê (⋯) veke û “Rapor” hilbijêre. Eger pirsgirêk mezin be, ji me re binivîse: ' + EMAIL },
  { q: 'Hesabê xwe demkî veşêrim an jê bibim?', a: 'Mîheng → Cihê metirsîdar. Veşartin vedigere dema tu dîsa têkevî. Jêbirin tevahî ye û nayê paşvekişandin.' },
  { q: 'Ez çawa Rûpelê wekî Application saz bikim?', a: 'Rûpela “Application” veke (/app) û gavan bişopîne. Di Chrome de: menu (⋮) → Install app.' },
  { q: 'Zarave (şêwezar) çawa biguherînim?', a: 'Mîheng → Zarave û Werger. Kurmancî û Soranî herdu têne piştgirî kirin.' },
]

const SO: QA[] = [
  { q: 'چۆن هەژمار دروست بکەم؟', a: 'رووپەل بکەرەوە، E-Mail و وشەی نهێنییەک بنووسە. بەستەرێک بۆ E-Mailەکەت دێت؛ کلیک لێ بکە و هەژمارەکەت ئامادەیە. ئەگەر E-Mail نەهات، بوخچەی Spam بپشکنە.' },
  { q: 'وشەی نهێنیم لەبیر چووە.', a: 'لە پەڕەی چوونەژوورەوە «وشەی نهێنیت لەبیرچووە؟» دابگرە. بەستەرێک بۆ گۆڕینی وشەی نهێنی دێت بۆ E-Mailەکەت.' },
  { q: 'چۆن @ناوی بەکارهێنەرەکەم بگۆڕم؟', a: 'ڕێکخستن ← هەژمار ← ناوی بەکارهێنەر. دەتوانیت هەر ٣٠ ڕۆژ جارێک بیگۆڕیت. ناوە کۆنەکە بۆ ٩٠ ڕۆژ بۆ کەسی تر نادرێتەوە.' },
  { q: 'ئەگەر کەسێک ئاماژەم پێ بکات چی دەبێت؟', a: 'کاتێک کەسێک لە پۆست یان لێدوانێکدا @ناوی تۆ بنووسێت، ئاگادارکردنەوەیەکت پێ دەگات. دەتوانیت لە ڕێکخستنەکان بیکوژێنیتەوە.' },
  { q: 'چۆن کەسێک بلۆک بکەم؟', a: 'لە پڕۆفایلەکەی مینیو (⋯) بکەرەوە و «بلۆک بکە» هەڵبژێرە. لیستی بلۆککراوان لە ڕێکخستنەکانە و لەوێ دەتوانیت لایبەریت.' },
  { q: 'چۆن ڕاپۆرتی پۆست یان بەکارهێنەرێک بکەم؟', a: 'لەسەر پۆست یان پڕۆفایل مینیو (⋯) بکەرەوە و «ڕاپۆرت» هەڵبژێرە. ئەگەر کێشەکە گەورە بوو، بۆمان بنووسە: ' + EMAIL },
  { q: 'هەژمارەکەم بشارمەوە یان بیسڕمەوە؟', a: 'ڕێکخستن ← شوێنی مەترسیدار. شاردنەوە دەگەڕێتەوە کاتێک دووبارە دەچیتەوە ژوورەوە. سڕینەوە تەواوە و ناگەڕێتەوە.' },
  { q: 'چۆن رووپەل وەک Application دابمەزرێنم؟', a: 'پەڕەی «Application» بکەرەوە (/app) و هەنگاوەکان بەدوادا بڕۆ. لە Chrome: مینیو (⋮) ← Install app.' },
  { q: 'چۆن شێوەزار بگۆڕم؟', a: 'ڕێکخستن ← شێوەزار و وەرگێڕان. هەردوو کورمانجی و سۆرانی پشتگیری دەکرێن.' },
]

export default function HelpPage() {
  const box = { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 16, padding: '4px 20px', marginBottom: 16 } as const
  const tag = { display: 'inline-block', background: '#FEF3C7', color: '#92400E', fontWeight: 700, fontSize: 13, padding: '2px 10px', borderRadius: 999 } as const
  const sum = { cursor: 'pointer', fontWeight: 700, padding: '14px 0', listStyle: 'none' } as const

  const list = (items: QA[], dir: 'ltr' | 'rtl') => (
    <div dir={dir} style={box}>
      {items.map((x, i) => (
        <details key={i} style={{ borderTop: i ? '1px solid #f3f4f6' : 'none' }}>
          <summary style={sum}>{x.q}</summary>
          <p style={{ color: '#374151', lineHeight: 1.7, paddingBottom: 14 }}>{x.a}</p>
        </details>
      ))}
    </div>
  )

  return (
    <div style={{ minHeight: '100vh', background: '#F9FAFB', color: '#111827' }}>
      <main style={{ maxWidth: 640, margin: '0 auto', padding: '32px 16px', fontFamily: 'system-ui, sans-serif' }}>
        <h1 style={{ fontSize: 30, fontWeight: 800, color: '#F59E0B', marginBottom: 4 }}>Rûpel</h1>
        <p style={{ marginBottom: 24, color: '#4b5563', fontSize: 18, fontWeight: 600 }}>Alîkarî · یارمەتی</p>

        <p style={{ marginBottom: 8 }}><span style={tag}>Kurmancî</span></p>
        {list(KU, 'ltr')}

        <p style={{ marginBottom: 8, marginTop: 24 }}><span style={tag}>سۆرانی</span></p>
        {list(SO, 'rtl')}

        <section style={{ ...box, padding: 20, marginTop: 24 }}>
          <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 12 }}>Pêwendî · پەیوەندی</h2>
          <p dir="ltr" style={{ marginBottom: 6, color: '#374151' }}>Pirsa te nehat bersivandin? Ji me re binivîse.</p>
          <p dir="rtl" style={{ marginBottom: 14, color: '#374151' }}>پرسیارەکەت وەڵام نەدرایەوە؟ بۆمان بنووسە.</p>
          <a
            href={`mailto:${EMAIL}`}
            style={{ display: 'inline-block', background: '#FBBF24', color: '#111827', fontWeight: 700, padding: '12px 28px', borderRadius: 999, textDecoration: 'none' }}
          >
            {EMAIL}
          </a>
        </section>

        <a href="/" style={{ color: '#B45309', fontWeight: 600 }}>← Rûpel</a>
      </main>
    </div>
  )
}
