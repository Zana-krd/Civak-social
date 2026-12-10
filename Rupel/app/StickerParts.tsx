'use client';
import { Fragment, useState, type ReactNode } from 'react';
import { STICKER_PACKS, splitStickers, stickerUrl, stickerCaption, stickerTokensOf } from '../lib/stickers';

type Lang = 'ku' | 'so';
const T = {
  ku: { title: 'Stîker', close: 'Bigire' },
  so: { title: 'ستیکەر', close: 'داخستن' },
} as const;

// the sticker button icon (a rounded square with a folded corner)
export const StickerIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 12v-4a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v8a4 4 0 0 0 4 4h4" />
    <path d="M20 12l-8 8v-4a4 4 0 0 1 4-4z" />
    <circle cx="9" cy="10" r="0.8" fill="currentColor" />
    <circle cx="14" cy="10" r="0.8" fill="currentColor" />
    <path d="M9 14c1 .8 2.2 1 3.2.5" />
  </svg>
);

export function StickerImg({ pack, keyName, size = 128 }: { pack: string; keyName: string; size?: number }) {
  const cap = stickerCaption(pack, keyName);
  return (
    <img
      src={stickerUrl(pack, keyName)}
      alt={cap}
      title={cap}
      loading="lazy"
      draggable={false}
      width={size}
      height={size}
      className="inline-block align-middle select-none"
      style={{ width: size, height: size, maxWidth: '100%' }}
    />
  );
}

// renders a text where [[stk:pack/key]] tokens become sticker images; plain parts go through renderText
export function renderWithStickers(text: string, renderText: (s: string, key: string) => ReactNode, size = 128): ReactNode {
  const parts = splitStickers(text);
  if (!parts.some((p) => p.t === 'stk')) return renderText(text, 't0');
  return parts.map((p, i) =>
    p.t === 'stk' ? (
      <StickerImg key={`s${i}`} pack={p.pack} keyName={p.key} size={size} />
    ) : (
      <Fragment key={`p${i}`}>{renderText(p.v, `p${i}`)}</Fragment>
    )
  );
}

export function StickerPicker({ onPick, onClose, lang = 'ku' }: { onPick: (pack: string, key: string) => void; onClose: () => void; lang?: Lang }) {
  const t = T[lang];
  const [tab, setTab] = useState(STICKER_PACKS[0].id);
  const pack = STICKER_PACKS.find((p) => p.id === tab) || STICKER_PACKS[0];
  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/70 sm:p-4" onClick={onClose}>
      <div
        className="w-full sm:max-w-lg max-h-[82vh] sm:rounded-2xl rounded-t-2xl border border-gray-700 bg-gray-900 shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-gray-800 px-3 pt-3 pb-2">
          <div className="flex items-center gap-1.5">
            {STICKER_PACKS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setTab(p.id)}
                aria-label={p.name}
                className={`flex items-center gap-1.5 rounded-full border px-2 py-1 text-xs font-semibold transition ${
                  tab === p.id ? 'border-amber-500 bg-amber-500/15 text-amber-300' : 'border-gray-700 bg-gray-950 text-gray-300 hover:text-amber-400'
                }`}
              >
                <img src={stickerUrl(p.id, p.items[0][0])} alt="" width={28} height={28} className="w-[28px] h-[28px]" />
              </button>
            ))}
          </div>
          <button type="button" onClick={onClose} aria-label={t.close} className="text-xs px-2.5 py-1 rounded-lg bg-gray-800 text-gray-300 hover:bg-gray-700">✕</button>
        </div>
        <div className="overflow-y-auto p-3 grid grid-cols-4 sm:grid-cols-5 gap-2" dir="ltr">
          {pack.items.map(([key, cap]) => (
            <button
              key={key}
              type="button"
              onClick={() => onPick(pack.id, key)}
              title={cap}
              aria-label={cap}
              className="rounded-xl p-1 hover:bg-gray-800 active:scale-95 transition"
            >
              <img src={stickerUrl(pack.id, key)} alt={cap} loading="lazy" draggable={false} className="w-full aspect-square object-contain" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// shows the stickers attached to a text being written, as pictures with a small remove button
export function StickerStrip({ value, onRemove, size = 64 }: { value: string; onRemove: (index: number) => void; size?: number }) {
  const toks = stickerTokensOf(value);
  if (!toks.length) return null;
  return (
    <div className="flex flex-wrap gap-2 py-1">
      {toks.map((tok, i) => {
        const m = tok.match(/^\[\[stk:([a-z0-9]+)\/([a-z0-9]+)\]\]$/);
        if (!m) return null;
        return (
          <div key={i + tok} className="relative" style={{ width: size, height: size }}>
            <img src={stickerUrl(m[1], m[2])} alt="" draggable={false} className="w-full h-full object-contain" />
            <button type="button" onClick={() => onRemove(i)} aria-label="✕" className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-gray-800 border border-gray-600 text-[11px] leading-none text-gray-200 hover:bg-gray-700">✕</button>
          </div>
        );
      })}
    </div>
  );
}
