export type Sec = { h: string; p: string[] }

export default function LegalDoc({ title, ku, so }: { title: string; ku: Sec[]; so: Sec[] }) {
  const box = { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 16, padding: '8px 20px 16px', marginBottom: 16 } as const
  const tag = { display: 'inline-block', background: '#FEF3C7', color: '#92400E', fontWeight: 700, fontSize: 13, padding: '2px 10px', borderRadius: 999 } as const
  const render = (secs: Sec[], dir: 'ltr' | 'rtl') => (
    <div dir={dir} style={box}>
      {secs.map((s, i) => (
        <section key={i} style={{ marginTop: 16 }}>
          <h2 style={{ fontSize: 17, fontWeight: 700, marginBottom: 6 }}>{s.h}</h2>
          {s.p.map((t, j) => (
            <p key={j} style={{ color: '#374151', lineHeight: 1.75, marginBottom: 6 }}>{t}</p>
          ))}
        </section>
      ))}
    </div>
  )
  return (
    <div style={{ minHeight: '100vh', background: '#F9FAFB', color: '#111827' }}>
      <main style={{ maxWidth: 680, margin: '0 auto', padding: '32px 16px', fontFamily: 'system-ui, sans-serif' }}>
        <h1 style={{ fontSize: 30, fontWeight: 800, color: '#F59E0B', marginBottom: 4 }}>Rûpel</h1>
        <p style={{ marginBottom: 24, color: '#4b5563', fontSize: 18, fontWeight: 600 }}>{title}</p>
        <p style={{ marginBottom: 8 }}><span style={tag}>Kurmancî</span></p>
        {render(ku, 'ltr')}
        <p style={{ marginBottom: 8, marginTop: 24 }}><span style={tag}>سۆرانی</span></p>
        {render(so, 'rtl')}
        <p style={{ marginTop: 24, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          <a href="/" style={{ color: '#B45309', fontWeight: 600 }}>← Rûpel</a>
          <a href="/privacy" style={{ color: '#B45309', fontWeight: 600 }}>Parastina Nehêniyê · تایبەتمەندی</a>
          <a href="/terms" style={{ color: '#B45309', fontWeight: 600 }}>Şert · مەرج</a>
          <a href="/help" style={{ color: '#B45309', fontWeight: 600 }}>Alîkarî · یارمەتی</a>
        </p>
      </main>
    </div>
  )
}
