'use client';
import { useState } from 'react';

export default function ShareApp() {
  const [copied, setCopied] = useState(false);
  const url = 'https://rupel.app/app';
  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Rûpel', text: 'Rûpel', url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };
  return (
    <button
      type="button"
      onClick={share}
      style={{ background: '#fff', color: '#111827', border: '1px solid #e5e7eb', fontWeight: 700, padding: '10px 28px', borderRadius: 999, textAlign: 'center', cursor: 'pointer', fontSize: 15 }}
    >
      {copied ? (
        '✓ Copied'
      ) : (
        <>
          <span style={{ display: 'block' }} dir="ltr">Parve bike</span>
          <span style={{ display: 'block', fontWeight: 600, fontSize: 13, color: '#6b7280' }} dir="rtl">هاوبەشی بکە</span>
        </>
      )}
    </button>
  );
}
