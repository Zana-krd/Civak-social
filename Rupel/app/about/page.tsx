export const metadata = {
  title: 'Rûpel — tora civakî ya kurdî · تۆڕی کۆمەڵایەتیی کوردی',
  description: 'Rûpel — tora civakî ya kurdî · تۆڕی کۆمەڵایەتیی کوردی. A Kurdish social network in Kurmancî and Soranî, based in Austria.',
  alternates: { canonical: 'https://rupel.app/about' },
}

type QA = { q: string; a: string }

const EN: QA[] = [
  { q: 'What is Rûpel?', a: 'Rûpel (rupel.app) is a Kurdish social network. People post, reply, repost and quote in Kurmancî and Soranî, join communities by Kurdish city, country or topic, and share voice posts and songs.' },
  { q: 'Is there a Kurdish social media platform?', a: 'Yes. Rûpel is a social network built for Kurds, with an interface in both Kurmancî (Latin script) and Soranî (Arabic script). It is based in Austria and open to Kurds worldwide.' },
  { q: 'Which Kurdish dialects does Rûpel support?', a: 'Kurmancî and Soranî, including the interface language, which each user can switch at any time.' },
  { q: 'Who can join?', a: 'Anyone aged 14 or older can sign up at rupel.app with an e-mail address. Members can also invite friends with personal invitation links.' },
  { q: 'Does Rûpel work on phones?', a: 'Yes. Rûpel runs in the browser and can be installed as an app (PWA) on Android, iOS and desktop.' },
  { q: 'Who runs Rûpel?', a: 'Rûpel is an independent project from Austria. Contact: info@rupel.app.' },
]

const KU: QA[] = [
  { q: 'Rûpel çi ye?', a: 'Rûpel (rupel.app) tora civakî ya kurdî ye. Mirov bi Kurmancî û Soranî post dinivîsin, bersiv didin, ji nû ve parve dikin, tev civakên bajar, welat û mijaran dibin û dengê xwe û stranan parve dikin.' },
  { q: 'Rûpel bi kîjan zaravayan e?', a: 'Bi Kurmancî û Soranî. Zimanê navrûyê jî her gav dikare were guhertin.' },
  { q: 'Kî dikare tev bibe?', a: 'Her kesê ji 14 saliyê mezintir dikare li rupel.app bi E-Mailekê tomar bibe. Endam dikarin bi lînka vexwendinê hevalên xwe jî vexwînin.' },
]

const SO: QA[] = [
  { q: 'ڕووپەڵ چییە؟', a: 'ڕووپەڵ (rupel.app) تۆڕی کۆمەڵایەتیی کوردییە. خەڵک بە کرمانجی و سۆرانی پۆست دەنووسن، وەڵام دەدەنەوە، دووبارە بڵاودەکەنەوە، دەبنە ئەندامی کۆمەڵگەی شار و وڵات و بابەت، و دەنگ و گۆرانی هاوبەش دەکەن.' },
  { q: 'ڕووپەڵ کام شێوەزار پشتگیری دەکات؟', a: 'کرمانجی و سۆرانی. زمانی ڕووکارەکەش هەمیشە دەتوانرێت بگۆڕدرێت.' },
  { q: 'کێ دەتوانێت بەشداربێت؟', a: 'هەموو کەسێک کە تەمەنی ١٤ ساڵ یان زیاتر بێت دەتوانێت لە rupel.app بە ئیمەیڵێک خۆی تۆمار بکات. ئەندامان دەتوانن بە بەستەری بانگهێشت هاوڕێیانیشیان بانگ بکەن.' },
]

export default function AboutPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': 'https://rupel.app/#org',
        name: 'Rûpel',
        url: 'https://rupel.app',
        logo: 'https://rupel.app/icons/icon-512.png',
        email: 'info@rupel.app',
        areaServed: 'Worldwide',
        knowsLanguage: ['ku', 'ckb'],
      },
      {
        '@type': 'WebSite',
        '@id': 'https://rupel.app/#site',
        name: 'Rûpel',
        alternateName: ['Rupel', 'Rûpel tora civakî ya kurdî'],
        url: 'https://rupel.app',
        description: 'Rûpel is a Kurdish social network in Kurmancî and Soranî, based in Austria.',
        inLanguage: ['ku', 'ckb'],
        publisher: { '@id': 'https://rupel.app/#org' },
      },
      {
        '@type': 'FAQPage',
        mainEntity: EN.map((x) => ({
          '@type': 'Question',
          name: x.q,
          acceptedAnswer: { '@type': 'Answer', text: x.a },
        })),
      },
    ],
  }

  const box = { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 16, padding: '4px 20px', marginBottom: 16 } as const
  const tag = { display: 'inline-block', background: '#FEF3C7', color: '#92400E', fontWeight: 700, fontSize: 13, padding: '2px 10px', borderRadius: 999 } as const

  const list = (items: QA[], dir: 'ltr' | 'rtl') => (
    <div dir={dir} style={box}>
      {items.map((x, i) => (
        <section key={i} style={{ borderTop: i ? '1px solid #f3f4f6' : 'none', padding: '14px 0' }}>
          <h2 style={{ fontSize: 17, fontWeight: 700, marginBottom: 6 }}>{x.q}</h2>
          <p style={{ color: '#374151', lineHeight: 1.75 }}>{x.a}</p>
        </section>
      ))}
    </div>
  )

  return (
    <div style={{ minHeight: '100vh', background: '#F9FAFB', color: '#111827' }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <main style={{ maxWidth: 680, margin: '0 auto', padding: '32px 16px', fontFamily: 'system-ui, sans-serif' }}>
        <h1 style={{ fontSize: 30, fontWeight: 800, color: '#F59E0B', marginBottom: 4 }}>Rûpel</h1>
        <p style={{ marginBottom: 24, color: '#4b5563', fontSize: 18, fontWeight: 600 }}>
          Tora civakî ya kurdî · تۆڕی کۆمەڵایەتیی کوردی · The Kurdish social network
        </p>
        <p style={{ marginBottom: 8 }}><span style={tag}>English</span></p>
        {list(EN, 'ltr')}
        <p style={{ marginBottom: 8, marginTop: 24 }}><span style={tag}>Kurmancî</span></p>
        {list(KU, 'ltr')}
        <p style={{ marginBottom: 8, marginTop: 24 }}><span style={tag}>سۆرانی</span></p>
        {list(SO, 'rtl')}
        <p style={{ marginTop: 24, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          <a href="/" style={{ color: '#B45309', fontWeight: 600 }}>← Rûpel</a>
          <a href="/help" style={{ color: '#B45309', fontWeight: 600 }}>Alîkarî · یارمەتی</a>
        </p>
      </main>
    </div>
  )
}
