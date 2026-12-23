'use client';
import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Btn, Card } from './ui';

// same thresholds as getTierInfo() in app/page.tsx (Çalak)
const NEED_DAYS = 14, NEED_POSTS = 7, NEED_INTER = 50;
type R = { id: string; username: string; created_at: string; orig_posts: number; interactions: number };
type V = R & { days: number; pct: number; done: boolean };

const view = (r: R): V => {
  const days = Math.max(0, Math.floor((Date.now() - new Date(r.created_at).getTime()) / 86400000));
  const a = Math.min(days / NEED_DAYS, 1), b = Math.min(r.orig_posts / NEED_POSTS, 1), c = Math.min(r.interactions / NEED_INTER, 1);
  return { ...r, days, pct: Math.round(((a + b + c) / 3) * 100), done: days >= NEED_DAYS && r.orig_posts >= NEED_POSTS && r.interactions >= NEED_INTER };
};

export default function LevelProgressCard() {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<V[] | null>(null);
  const [err, setErr] = useState('');
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setBusy(true); setErr('');
    const { data, error } = await supabase.rpc('admin_level_progress');
    setBusy(false);
    if (error) { setErr(error.message.includes('admin_level_progress') ? 'شغّل admin_level_progress.sql في Supabase أولاً' : error.message); return; }
    const list = ((data as R[]) || []).map(view).sort((x, y) => Number(y.done) - Number(x.done) || y.pct - x.pct);
    setRows(list);
  };
  const toggle = () => { const n = !open; setOpen(n); if (n && !rows) load(); };

  const done = rows?.filter((r) => r.done).length ?? 0;
  const shown = rows ? (all ? rows : rows.slice(0, 30)) : [];
  return (
    <Card>
      <button type="button" onClick={toggle} className="w-full flex items-center justify-between text-start">
        <span className="font-bold text-gray-900">تقدّم المستويات: من وصل إلى Çalak ومن اقترب</span>
        <span className="text-gray-400 text-sm">{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <div className="mt-3 space-y-3">
          <p className="text-xs text-gray-500">الشروط: عمر الحساب {NEED_DAYS} يوماً + {NEED_POSTS} منشورات أصلية + {NEED_INTER} تفاعلاً (إعجاب أو تعليق أو إعادة نشر). البوتات مستثناة.</p>
          {err && <p className="text-sm text-red-600">{err}</p>}
          {busy && <p className="text-sm text-gray-500">جارٍ التحميل…</p>}
          {rows && (
            <>
              <p className="text-sm text-gray-700">استوفى الشروط: <b>{done}</b> من {rows.length} عضواً</p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs text-gray-500 border-b border-gray-200">
                      <th className="text-start py-1.5 pe-2">العضو</th>
                      <th className="py-1.5 px-1">الأيام</th>
                      <th className="py-1.5 px-1">منشورات</th>
                      <th className="py-1.5 px-1">تفاعل</th>
                      <th className="text-start py-1.5 ps-2 min-w-[120px]">التقدّم</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((r) => (
                      <tr key={r.id} className="border-b border-gray-100">
                        <td className="py-1.5 pe-2 font-semibold" dir="ltr">@{String(r.username).replace(/^@+/, '')}</td>
                        <td className={`text-center px-1 ${r.days >= NEED_DAYS ? 'text-green-700 font-bold' : ''}`}>{r.days}/{NEED_DAYS}</td>
                        <td className={`text-center px-1 ${r.orig_posts >= NEED_POSTS ? 'text-green-700 font-bold' : ''}`}>{r.orig_posts}/{NEED_POSTS}</td>
                        <td className={`text-center px-1 ${r.interactions >= NEED_INTER ? 'text-green-700 font-bold' : ''}`}>{r.interactions}/{NEED_INTER}</td>
                        <td className="ps-2">
                          {r.done ? (
                            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-green-50 text-green-700">Çalak ✓</span>
                          ) : (
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden"><div className="h-full bg-amber-400" style={{ width: `${r.pct}%` }} /></div>
                              <span className="text-xs text-gray-600 w-9 text-end">{r.pct}%</span>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex gap-2">
                {rows.length > 30 && <Btn onClick={() => setAll(!all)}>{all ? 'عرض الأوائل فقط' : `عرض الكل (${rows.length})`}</Btn>}
                <Btn onClick={load}>تحديث</Btn>
              </div>
            </>
          )}
        </div>
      )}
    </Card>
  );
}
