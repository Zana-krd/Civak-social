'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';

type Day = { day: string; users: number; posts: number; comments: number };

export default function StatsTab() {
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [days, setDays] = useState<Day[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const [s, d] = await Promise.all([supabase.rpc('admin_stats'), supabase.rpc('admin_daily', { p_days: 30 })]);
      if (s.error || d.error) {
        setError((s.error || d.error)!.message);
        return;
      }
      setStats(s.data as Record<string, number>);
      setDays((d.data as Day[]) || []);
    })();
  }, []);

  const card = (label: string, v?: number) => (
    <div className="bg-white border border-gray-200 rounded-2xl p-4 text-center">
      <div className="text-2xl font-extrabold text-amber-600">{v ?? '—'}</div>
      <div className="text-xs text-gray-500 mt-1">{label}</div>
    </div>
  );
  const max = Math.max(1, ...days.flatMap((d) => [d.users, d.posts, d.comments]));
  const series: [keyof Omit<Day, 'day'>, string, string][] = [
    ['users', 'مستخدمون جدد', '#F59E0B'],
    ['posts', 'منشورات', '#6366F1'],
    ['comments', 'تعليقات', '#10B981'],
  ];

  return (
    <div>
      {error && <p className="mb-3 text-sm text-red-600" dir="ltr">{error}</p>}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {card('المستخدمون', stats?.users)}
        {card('جدد (7 أيام)', stats?.users_7d)}
        {card('المنشورات', stats?.posts)}
        {card('منشورات (7 أيام)', stats?.posts_7d)}
        {card('التعليقات', stats?.comments)}
        {card('بلاغات مفتوحة', stats?.reports_open)}
        {card('بلاغات جديدة', stats?.reports_new)}
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="font-bold">آخر 30 يوماً</h2>
          <div className="flex gap-3 text-xs">
            {series.map(([, label, color]) => (
              <span key={label} className="inline-flex items-center gap-1">
                <i style={{ background: color }} className="inline-block w-3 h-3 rounded-sm" />
                {label}
              </span>
            ))}
          </div>
        </div>
        <div className="flex items-end gap-[3px] h-40" dir="ltr">
          {days.map((d) => (
            <div key={d.day} className="flex-1 flex items-end justify-center gap-[1px] h-full" title={`${d.day}  👤${d.users}  📝${d.posts}  💬${d.comments}`}>
              {series.map(([k, , color]) => (
                <div key={k} style={{ height: `${(Number(d[k]) / max) * 100}%`, background: color, minHeight: Number(d[k]) > 0 ? 3 : 0 }} className="flex-1 rounded-t-sm" />
              ))}
            </div>
          ))}
        </div>
        <div className="flex justify-between text-[10px] text-gray-400 mt-1" dir="ltr">
          <span>{days[0]?.day}</span>
          <span>{days[days.length - 1]?.day}</span>
        </div>
      </div>
    </div>
  );
}
