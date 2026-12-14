'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import AccountsCard from './AccountsCard';
import OverviewExtras from './OverviewExtras';

type Day = { day: string; users: number; posts: number; comments: number };
type Ov = {
  today: { posts: number; userPosts: number; users: number; comments: number };
  week: { composition: Record<string, number>; activeMembers: number; topMembers: { n: number; handle: string; name: string }[]; lang: { so: number; ku: number; none: number }; truncated: boolean };
  totals: { users: number; officials: number; bots: number };
  health: { news: { active: number; errors: number; lastPost: string | null } | null; bots: { active: number; errors: number; lastPost: string | null } | null; waitlistPending: number };
  visits: { views7: number; uniques7: number; signups7: number; viewsAll: number; uniquesAll: number; signupsAll: number } | null;
  latestMembers: { username: string; full_name: string; created_at: string }[];
  latestPosts: { id: string; handle: string; name: string; text: string; at: string }[];
};
const ago = (iso?: string | null) => {
  if (!iso) return '—';
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (m < 60) return `قبل ${m} د`;
  if (m < 1440) return `قبل ${Math.round(m / 60)} س`;
  return `قبل ${Math.round(m / 1440)} يوم`;
};

export default function StatsTab({ onOpen }: { onOpen?: (tab: string, kind?: 'post' | 'comment') => void }) {
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [days, setDays] = useState<Day[]>([]);
  const [error, setError] = useState('');
  const [range, setRange] = useState(30);
  const [ov, setOv] = useState<Ov | null>(null);
  const [vc, setVc] = useState<{ verified: number; unverified: number; to_delete: number } | null>(null);
  useEffect(() => {
    (async () => {
      try { const r = await supabase.rpc('admin_verify_counts'); if (!r.error && r.data) setVc(r.data as any); } catch { /* optional: needs verified_only.sql */ }
    })();
  }, []);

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

  useEffect(() => {
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const res = await fetch('/api/admin-overview', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token || ''}` }, body: JSON.stringify({ action: 'overview' }) });
        const j = await res.json();
        if (j.ok) setOv(j as Ov);
      } catch { /* the basic numbers below still work */ }
    })();
  }, []);

  // things that need attention, most important first
  const alerts: { text: string; go?: string }[] = [];
  if (stats?.reports_new) alerts.push({ text: `${stats.reports_new} بلاغ جديد ينتظر المراجعة`, go: 'reports' });
  if (ov?.health.news && ov.health.news.active > 0) {
    const h = ov.health.news.lastPost ? (Date.now() - Date.parse(ov.health.news.lastPost)) / 3600000 : 999;
    if (h > 8) alerts.push({ text: `لم يُنشر خبر منذ ${h > 100 ? 'مدة طويلة' : Math.round(h) + ' ساعة'} — تحقق من الجدولة`, go: 'news' });
    if (ov.health.news.errors) alerts.push({ text: `${ov.health.news.errors} مصدر أخبار فيه خطأ`, go: 'news' });
  }
  if (ov?.health.bots?.errors) alerts.push({ text: `${ov.health.bots.errors} بوت فيه خطأ أو نفد محتواه`, go: 'bots' });
  if (vc?.to_delete) alerts.push({ text: `${vc.to_delete} حساب غير مؤكد تجاوز مهلته`, go: 'users' });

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
      {ov && (alerts.length > 0 ? (
        <div className="mb-5 rounded-2xl border border-amber-300 bg-amber-50 p-4 space-y-1.5">
          <div className="font-bold text-sm">⚠️ يحتاج انتباهك</div>
          {alerts.map((a, i) => (
            <button key={i} type="button" onClick={() => a.go && onOpen?.(a.go)} className="block text-sm text-gray-800 hover:underline text-start">• {a.text}</button>
          ))}
        </div>
      ) : (
        <div className="mb-5 rounded-2xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">✅ كل شيء يعمل، لا شيء يحتاج انتباهك الآن.</div>
      ))}
      <OverviewExtras />
      {ov && (
        <>
          <h2 className="font-bold mb-3">اليوم</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            {card('أعضاء جدد اليوم', ov.today.users)}
            {card('منشورات اليوم (الكل)', ov.today.posts)}
            {card('منشورات الأعضاء اليوم', ov.today.userPosts)}
            {card('تعليقات اليوم', ov.today.comments)}
          </div>
        </>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {card('المستخدمون', stats?.users, ['users'])}
        {card('جدد (7 أيام)', stats?.users_7d, ['users'])}
        {vc && card('بريد مؤكَّد', vc.verified, ['users'])}
        {vc && card('بريد غير مؤكَّد', vc.unverified, ['users'])}
        {vc && card('سيُحذف قريباً', vc.to_delete, ['users'])}
        {card('المنشورات', stats?.posts, ['content', 'post'])}
        {card('منشورات (7 أيام)', stats?.posts_7d, ['content', 'post'])}
        {card('التعليقات', stats?.comments, ['content', 'comment'])}
        {card('بلاغات مفتوحة', stats?.reports_open, ['reports'])}
        {card('بلاغات جديدة', stats?.reports_new, ['reports'])}
      </div>

      <div className="mb-6"><AccountsCard /></div>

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

      {ov && (() => {
        const c = ov.week.composition;
        const tot = Math.max(1, (c.users || 0) + (c.official || 0) + (c.news || 0) + (c.bot || 0));
        const parts: [string, string, number][] = [['أعضاء', '#F59E0B', c.users || 0], ['رسمي', '#6366F1', c.official || 0], ['أخبار', '#10B981', c.news || 0], ['بوتات', '#38BDF8', c.bot || 0]];
        const lg = ov.week.lang;
        const ltot = Math.max(1, lg.so + lg.ku);
        const panel = 'bg-white border border-gray-200 rounded-2xl p-4';
        return (
          <div className="mt-8 space-y-4">
            <h2 className="font-bold">آخر 7 أيام</h2>
            {ov.visits ? (() => {
              const v = ov.visits;
              const rate = (su: number, un: number) => (un > 0 ? Math.min(100, Math.round((su / un) * 100)) + '%' : '—');
              return (
                <div className={panel}>
                  <div className="text-sm font-bold mb-2">الصفحة الترحيبية: من زارها ومن أنشأ حساباً؟</div>
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div><div className="text-xl font-extrabold text-amber-600">{v.uniques7}</div><div className="text-xs text-gray-500">أجهزة زارت (7 أيام)</div></div>
                    <div><div className="text-xl font-extrabold text-amber-600">{v.signups7}</div><div className="text-xs text-gray-500">حسابات جديدة (7 أيام)</div></div>
                    <div><div className="text-xl font-extrabold text-amber-600">{rate(v.signups7, v.uniques7)}</div><div className="text-xs text-gray-500">نسبة التسجيل</div></div>
                  </div>
                  <p className="text-xs text-gray-400 mt-2">مرات الفتح: {v.views7} (7 أيام) · {v.viewsAll} (الكل) · أجهزة: {v.uniquesAll} · حسابات جديدة منذ بدء العدّ: {v.signupsAll}. العدّ يبدأ من تشغيل visit_stats.sql، والحسابات تشمل من جاؤوا بدعوة أو من غير الصفحة الترحيبية.</p>
                </div>
              );
            })() : (
              <div className={panel}>
                <div className="text-sm font-bold mb-1">الصفحة الترحيبية</div>
                <p className="text-xs text-gray-500">لتفعيل عدّ الزيارات شغّل ملف visit_stats.sql في Supabase.</p>
              </div>
            )}
            <div className={panel}>
              <div className="text-sm font-bold mb-2">من يملأ الخلاصة؟</div>
              <div className="flex h-4 rounded-full overflow-hidden bg-gray-100" dir="ltr">
                {parts.map(([l, col, n]) => n > 0 && <div key={l} title={`${l}: ${n}`} style={{ width: `${(n / tot) * 100}%`, background: col }} />)}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-gray-600">
                {parts.map(([l, col, n]) => <span key={l}><i style={{ background: col }} className="inline-block w-2.5 h-2.5 rounded-sm me-1" />{l}: <b>{n}</b> ({Math.round((n / tot) * 100)}%)</span>)}
              </div>
              <p className="text-xs text-gray-400 mt-2">الهدف: أن يكون معظم الخلاصة للأعضاء. نشِط من الأعضاء: <b className="text-gray-700">{ov.week.activeMembers}</b>{ov.week.truncated ? ' (الأرقام مقتطعة عند 3000 منشور)' : ''}</p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className={panel}>
                <div className="text-sm font-bold mb-2">أكثر الأعضاء نشراً</div>
                {ov.week.topMembers.length === 0 ? <p className="text-xs text-gray-400">لا منشورات من الأعضاء بعد.</p> : (
                  <ol className="space-y-1.5 text-sm">
                    {ov.week.topMembers.map((m, i) => (
                      <li key={i} className="flex justify-between gap-2"><span className="truncate">{i + 1}. {m.name || m.handle} <span dir="ltr" className="text-xs text-gray-400">@{m.handle}</span></span><b>{m.n}</b></li>
                    ))}
                  </ol>
                )}
              </div>
              <div className={panel}>
                <div className="text-sm font-bold mb-2">لغة منشورات الأعضاء</div>
                <div className="flex h-4 rounded-full overflow-hidden bg-gray-100" dir="ltr">
                  <div style={{ width: `${(lg.ku / ltot) * 100}%`, background: '#F59E0B' }} />
                  <div style={{ width: `${(lg.so / ltot) * 100}%`, background: '#6366F1' }} />
                </div>
                <div className="flex gap-4 mt-2 text-xs text-gray-600">
                  <span><i style={{ background: '#F59E0B' }} className="inline-block w-2.5 h-2.5 rounded-sm me-1" />كرمانجي: <b>{lg.ku}</b></span>
                  <span><i style={{ background: '#6366F1' }} className="inline-block w-2.5 h-2.5 rounded-sm me-1" />سوراني: <b>{lg.so}</b></span>
                  {lg.none > 0 && <span className="text-gray-400">بلا نص: {lg.none}</span>}
                </div>
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className={panel}>
                <div className="text-sm font-bold mb-2">الأتمتة</div>
                <ul className="text-sm space-y-1.5 text-gray-700">
                  <li>📰 مصادر الأخبار: <b>{ov.health.news ? ov.health.news.active : '—'}</b> · آخر خبر: {ago(ov.health.news?.lastPost)}</li>
                  <li>🤖 البوتات: <b>{ov.health.bots ? ov.health.bots.active : 'غير مفعّلة'}</b> · آخر نشر: {ago(ov.health.bots?.lastPost)}</li>
                  <li>✅ حسابات رسمية: <b>{ov.totals.officials}</b></li>
                </ul>
              </div>
              <div className={panel}>
                <div className="text-sm font-bold mb-2">آخر الأعضاء انضماماً</div>
                <ul className="text-sm space-y-1.5">
                  {ov.latestMembers.map((m, i) => (
                    <li key={i} className="flex justify-between gap-2"><span className="truncate">{m.full_name || m.username} <span dir="ltr" className="text-xs text-gray-400">@{m.username}</span></span><span className="text-xs text-gray-400 shrink-0">{ago(m.created_at)}</span></li>
                  ))}
                </ul>
              </div>
            </div>
            <div className={panel}>
              <div className="flex items-center justify-between mb-2">
                <div className="text-sm font-bold">آخر منشورات الأعضاء</div>
                <button type="button" onClick={() => onOpen?.('content', 'post')} className="text-xs text-amber-700 font-semibold">إدارة المحتوى ›</button>
              </div>
              {ov.latestPosts.length === 0 ? <p className="text-xs text-gray-400">لا منشورات من الأعضاء في آخر 7 أيام.</p> : (
                <ul className="divide-y divide-gray-100">
                  {ov.latestPosts.map((p) => (
                    <li key={p.id} className="py-2 text-sm">
                      <div className="flex justify-between gap-2 text-xs text-gray-500"><span dir="ltr">@{p.handle}</span><span>{ago(p.at)}</span></div>
                      <div className="text-gray-800 line-clamp-2" dir="auto">{p.text || '—'}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
