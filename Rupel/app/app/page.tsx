import fs from 'node:fs'
import path from 'node:path'

export const metadata = { title: 'Rûpel — App' }

export default function AppPage() {
  const hasApk = fs.existsSync(path.join(process.cwd(), 'public', 'downloads', 'rupel.apk'))
  const box = { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 16, padding: 20, marginBottom: 16 } as const
  return (
    <main style={{ maxWidth: 560, margin: '0 auto', padding: '32px 16px', fontFamily: 'system-ui, sans-serif', color: '#111827' }}>
      <h1 style={{ fontSize: 28, fontWeight: 800, color: '#F59E0B', marginBottom: 4 }}>Rûpel</h1>
      <p style={{ marginBottom: 24, color: '#4b5563' }}>Sepana Rûpelê / ئەپی ڕووپەڵ</p>

      <section style={box}>
        <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Android</h2>
        {hasApk ? (
          <a
            href="/downloads/rupel.apk"
            download
            style={{ display: 'inline-block', background: '#FBBF24', color: '#111827', fontWeight: 700, padding: '12px 24px', borderRadius: 999, textDecoration: 'none' }}
          >
            APK · Daxe / دابەزاندن
          </a>
        ) : (
          <p style={{ color: '#6b7280' }}>Zû tê / بەزوویی دێت</p>
        )}
      </section>

      <section style={box}>
        <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Android · Chrome</h2>
        <p style={{ marginBottom: 8 }}>Menu (⋮) → <b>Install app</b> / <b>Add to Home screen</b></p>
        <p dir="rtl">مینیو (⋮) ← <b>Install app</b> یان <b>Add to Home screen</b></p>
      </section>

      <section style={box}>
        <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>iPhone · iPad (Safari)</h2>
        <p style={{ marginBottom: 8 }}>Share → <b>Add to Home Screen</b></p>
        <p dir="rtl">Share ← <b>Add to Home Screen</b></p>
      </section>

      <a href="/" style={{ color: '#B45309', fontWeight: 600 }}>← Rûpel</a>
    </main>
  )
}
