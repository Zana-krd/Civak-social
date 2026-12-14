'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Card, fmtDate } from './ui';

type Data = { total: number; quick: number; counts: Record<string, number>; others: { t: string; at: string; h: number | null }[] };
const LABELS: [string, string][] = [
  ['nothing', 'لم يجد ما يهمه'],
  ['noone', 'لا يعرف أحداً'],
  ['unclear', 'لم يفهم كيف يعمل'],
  ['email', 'تأكيد البريد كان صعباً'],
  ['privacy', 'قلق على خصوصيته'],
  ['mistake', 'فتحه بالخطأ / لديه حساب آخر'],
  ['break', 'استراحة فقط'],
  ['tech', 'مشكلة تقنية'],
  ['other', 'سبب آخر'],
];

export default function DeleteReasonsCard() {
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    (async () => {
      const r = await supabase.rpc('admin_delete_reasons');
      if (r.error) setErr(true);
      else setD(r.data as Data);
    })();
  }, []);
  if (err) return <Card><p className="text-xs text-gray-500">أسباب الحذف: شغّل ملف delete_reasons.sql في Supabase لتظهر هنا.</p></Card>;
  if (!d) return null;
  const max = Math.max(1, ...LABELS.map(([k]) => d.counts[k] || 0));
  return (
    <Card>
      <div className="flex items-center justify-between mb-1">
        <b className="text-sm">لماذا يحذفون حساباتهم؟</b>
        <span className="text-xs text-gray-500">{d.total} إجابة · {d.quick} خلال أول 24 ساعة</span>
      </div>
      <p className="text-xs text-gray-500 mb-3">اختيارية ومجهولة الهوية. يمكن اختيار أكثر من سبب.</p>
      <div className="space-y-1.5">
        {LABELS.map(([k, label]) => {
          const n = d.counts[k] || 0;
          return (
            <div key={k} className="flex items-center gap-2 text-xs">
              <span className="w-44 shrink-0 text-gray-700">{label}</span>
              <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden"><div className="h-full bg-amber-500" style={{ width: `${(n / max) * 100}%` }} /></div>
              <span className="w-6 text-end font-bold text-gray-800">{n}</span>
            </div>
          );
        })}
      </div>
      {d.others.length > 0 && (
        <div className="mt-3 border-t border-gray-100 pt-2 space-y-1">
          <p className="text-xs font-bold text-gray-700">آخر الإجابات الحرة</p>
          {d.others.map((o, i) => (
            <p key={i} className="text-xs text-gray-600" dir="auto">«{o.t}» <span className="text-gray-400">· {fmtDate(o.at)}{o.h !== null ? ` · عمر الحساب ${o.h} س` : ''}</span></p>
          ))}
        </div>
      )}
    </Card>
  );
}
