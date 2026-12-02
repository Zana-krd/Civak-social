'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';

type Day = { day: string; users: number; posts: number; comments: number };

export default function StatsTab({ onOpen }: { onOpen?: (tab: string, kind?: 'post' | 'comment') => void }) {
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [days, setDays] = useState<Day[]>([]);
  const [error, setError] = useState('');
  const [range, setRange] = useState(30);

  useEffect(() => {
    (async () => {
      const [s, d] = await Promise.all([supabase.rpc('admin_stats'), supabase.rpc('admin_daily', { p_days: range })]);
      if (s.error || d.error) {
        setError((s.error || d.error)!.message);
        return;
      }
      setStats(s.data as Record<string, number>);
      setDays((d.data as Day[]) || []);
    })();
  }, [range]);

  const card = (label: string, v?: number, go?: [string, ('post' | 'comment')?]) => {
    const body = (
      <>
        <div className="text-2xl font-extrabold text-amber-600">{v ?? '—'}</div>
        <div className="text-xs text-gray-500 mt-1">{label}{go ? ' ›' : ''}</div>
      </>
    );
    return go && onOpen ? (
      <button type="button" onClick={() => onOpen(go[0], go[1])} className="bg-white border border-gray-200 rounded-2xl p-4 text-center hover:border-amber-400 active:scale-95 transition">
        {body}
      </button>
    ) : (
      <div className="bg-white border border-gray-200 rounded-2xl p-4 text-center">{body}</div>
    );
  };
  const series: [keyof Omit<Day, 'day'>, string, string][] = [
    ['users', 'مستخدمون جدد', '#F59E0B'],
    ['posts', 'منشورات جديدة', '#6366F1'],
    ['comments', 'تعليقات جديدة', '#10B981'],
  ];
  const short = (d?: string) => (d ? d.slice(5).replace('-', '/') : '');

  const chart = (k: keyof Omit<Day, 'day'>, label: string, color: string) => {
    const vals = days.map((d) => Number(d[k]));
    const total = vals.reduce((a, b) => a + b, 0);
    const top = Math.max(1, ...vals);
    const step = Math.max(1, Math.ceil(days.length / 6));
    return (
      <div key={k} className="bg-white border border-gray-200 rounded-2xl p-4">
        <div className="flex items-baseline justify-between mb-3">
          <h3 className="font-bold text-sm flex items-center gap-2">
            <i style={{ background: color }} className="inline-block w-3 h-3 rounded-sm" />
            {label}
          </h3>
          <span className="text-xs text-gray-500">المجموع: <b className="text-gray-900 text-base">{total}</b></span>
        </div>
        <div className="flex gap-2" dir="ltr">
          <div className="flex flex-col justify-between text-[10px] text-gray-400 h-32 text-right w-5">
            <span>{top}</span>
            <span>{Math.round(top / 2)}</span>
            <span>0</span>
          </div>
          <div className="flex-1">
            <div className="relative h-32 border-b border-gray-300">
              <div className="absolute inset-x-0 top-0 border-t border-dashed border-gray-100" />
              <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-gray-100" />
              <div className="absolute inset-0 flex items-end gap-[2px]">
                {days.map((d, i) => (
                  <div key={d.day} className="flex-1 h-full flex items-end" title={`${d.day}: ${vals[i]}`}>
                    <div style={{ height: `${(vals[i] / top) * 100}%`, background: color, minHeight: vals[i] > 0 ? 3 : 0 }} className="w-full rounded-t-sm" />
                  </div>
                ))}
              </div>
            </div>
            <div className="flex mt-1 text-[10px] text-gray-400">
              {days.map((d, i) => (
                <span key={d.day} className="flex-1 text-center overflow-visible whitespace-nowrap">{i % step === 0 ? short(d.day) : ''}</span>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div>
      {error && <p className="mb-3 text-sm text-red-600" dir="ltr">{error}</p>}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {card('المستخدمون', stats?.users, ['users'])}
        {card('جدد (7 أيام)', stats?.users_7d, ['users'])}
        {card('المنشورات', stats?.posts, ['content', 'post'])}
        {card('منشورات (7 أيام)', stats?.posts_7d, ['content', 'post'])}
        {card('التعليقات', stats?.comments, ['content', 'comment'])}
        {card('بلاغات مفتوحة', stats?.reports_open, ['reports'])}
        {card('بلاغات جديدة', stats?.reports_new, ['reports'])}
      </div>

      <div className="flex items-center justify-between mb-3">
        <h2 className="font-bold">النشاط اليومي</h2>
        <div className="flex gap-2">
          {[7, 30, 90].map((r) => (
            <button key={r} type="button" onClick={() => setRange(r)}
              className={`px-3 h-8 rounded-full text-xs font-semibold border ${range === r ? 'bg-amber-400 border-amber-400' : 'bg-white border-gray-200'}`}>
              {r} يوم
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {series.map(([k, label, color]) => chart(k, label, color))}
      </div>
      <p className="text-xs text-gray-400 mt-2">كل عمود يمثل يوماً واحداً، والرقم على اليسار هو أعلى قيمة في الفترة.</p>
    </div>
  );
}
