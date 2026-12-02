import fs from 'node:fs'
import path from 'node:path'
import { Smartphone, Apple, AppWindow } from 'lucide-react'
import ShareApp from './ShareApp'

export const metadata = { title: 'Rûpel — Application' }

export default function AppPage() {
  const hasApk = fs.existsSync(path.join(process.cwd(), 'public', 'downloads', 'rupel.apk'))
  const box = { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 16, padding: 20, marginBottom: 16 } as const
  const h2 = { fontSize: 18, fontWeight: 700, marginBottom: 12 } as const
  const tag = { display: 'inline-block', background: '#FEF3C7', color: '#92400E', fontWeight: 700, fontSize: 13, padding: '2px 10px', borderRadius: 999 } as const
  const tile = { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 16, padding: '18px 8px', textAlign: 'center' } as const
  const dim = { ...tile, opacity: 0.4, filter: 'grayscale(1)' } as const
  const name = { fontWeight: 700, fontSize: 15, marginTop: 8 } as const
  const soon = { fontSize: 12, color: '#6b7280', marginTop: 4 } as const

  return (
    <div style={{ minHeight: '100vh', background: '#F9FAFB', color: '#111827' }}>
      <main style={{ maxWidth: 560, margin: '0 auto', padding: '32px 16px', fontFamily: 'system-ui, sans-serif' }}>
        <h1 style={{ fontSize: 30, fontWeight: 800, color: '#F59E0B', marginBottom: 4 }}>Rûpel</h1>
        <p style={{ marginBottom: 24, color: '#4b5563', fontSize: 18, fontWeight: 600 }}>Application</p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 16 }}>
          <div style={{ ...tile, border: '2px solid #FBBF24' }}>
            <Smartphone size={34} color="#B45309" />
            <p style={name}>Android</p>
            {hasApk ? (
              <a
                href="/downloads/rupel.apk"
                download
                style={{ display: 'inline-block', marginTop: 10, background: '#FBBF24', color: '#111827', fontWeight: 700, fontSize: 13, padding: '8px 14px', borderRadius: 999, textDecoration: 'none' }}
              >
                Download APK
              </a>
            ) : (
              <p style={soon}>Coming soon</p>
            )}
          </div>
          <div style={dim} aria-disabled="true">
            <Apple size={34} />
            <p style={name}>iPhone</p>
            <p style={soon}>Zû tê · بەم زووانە</p>
          </div>
          <div style={dim} aria-disabled="true">
            <AppWindow size={34} />
            <p style={name}>Windows</p>
            <p style={soon}>Zû tê · بەم زووانە</p>
          </div>
        </div>

        <section style={box}>
          <h2 style={h2}>Without Application · Bê Application · بەبێ Application</h2>
          <p style={{ marginBottom: 6 }}><span style={tag}>Kurmancî</span></p>
          <p style={{ marginBottom: 6 }} dir="ltr">Android / Windows: Chrome → Menu (⋮) → <b>Install app</b></p>
          <p style={{ marginBottom: 16 }} dir="ltr">iPhone / iPad: Safari → Share (⎙) → <b>Add to Home Screen</b></p>
          <p style={{ marginBottom: 6 }}><span style={tag}>سۆرانی</span></p>
          <p style={{ marginBottom: 6 }} dir="rtl">
            Android / Windows: Chrome ← <bdi>(⋮)</bdi> مینیو ← <bdi><b>Install app</b></bdi>
          </p>
          <p dir="rtl">
            iPhone / iPad: Safari ← <bdi>Share (⎙)</bdi> ← <bdi><b>Add to Home Screen</b></bdi>
          </p>
        </section>

        <div style={{ marginBottom: 20 }}>
          <ShareApp />
        </div>

        <a href="/" style={{ color: '#B45309', fontWeight: 600 }}>← Rûpel</a>
      </main>
    </div>
  )
}
