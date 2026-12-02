'use client';
import type { ReactNode } from 'react';

export const inputCls = 'w-full bg-white border border-gray-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-amber-500';

export function Btn({ children, onClick, kind = 'plain', disabled }: { children: ReactNode; onClick?: () => void; kind?: 'plain' | 'primary' | 'danger' | 'dangerSolid'; disabled?: boolean }) {
  const cls = {
    plain: 'bg-white border border-gray-300 text-gray-800',
    primary: 'bg-amber-400 border border-amber-400 text-gray-900 font-bold',
    danger: 'bg-red-50 border border-red-200 text-red-700',
    dangerSolid: 'bg-red-600 border border-red-600 text-white font-bold',
  }[kind];
  return (
    <button type="button" disabled={disabled} onClick={onClick} className={`px-4 h-9 rounded-full text-sm font-semibold disabled:opacity-50 ${cls}`}>
      {children}
    </button>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="block text-gray-600 mb-1">{label}</span>
      {children}
    </label>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return <div className="bg-white border border-gray-200 rounded-2xl p-4">{children}</div>;
}

export function Badge({ children, tone = 'gray' }: { children: ReactNode; tone?: 'gray' | 'amber' | 'red' | 'green' | 'dark' }) {
  const cls = { gray: 'bg-gray-100 text-gray-700', amber: 'bg-amber-100 text-amber-800', red: 'bg-red-50 text-red-700', green: 'bg-green-50 text-green-700', dark: 'bg-gray-900 text-white' }[tone];
  return <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${cls}`}>{children}</span>;
}

export const fmtDate = (v?: string | null) => (v ? new Date(v).toLocaleString() : '—');
export const toIso = (v: string) => (v ? new Date(v).toISOString() : null);
export const toLocalInput = (v?: string | null) => {
  if (!v) return '';
  const d = new Date(v);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
