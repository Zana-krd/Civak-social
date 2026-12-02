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
      style={{ background: '#fff', color: '#111827', border: '1px solid #e5e7eb', fontWeight: 700, padding: '12px 24px', borderRadius: 999, cursor: 'pointer', fontSize: 15 }}
    >
      {copied ? '✓ Copied' : 'Share · Parve bike · هاوبەشی بکە'}
    </button>
  );
}
