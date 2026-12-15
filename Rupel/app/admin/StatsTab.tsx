'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import OverviewExtras from './OverviewExtras';

type Day = { day: string; users: number; posts: number; comments: number };
type Ov = {
  today: { posts: number; userPosts: number; users: number; comments: number };
  week: { composition: Record<string, number>; activeMembers: number; topMembers: { n: number; handle: string; name: string }[]; lang: { so: number; ku: number; none: number }; truncated: boolean };
  totals: { users: number; officials: number; bots: number };
  health: { news: { active: number; errors: number; lastPost: string | null } | null; bots: { active: number; errors: number; lastPost: string | null } | null; waitlistPending: number };
  visits: { views7: number; uniques7: number; signups7: number; viewsAll: number; uniquesAll: number; signupsAll: number } | null;
  sources: { list: { source: string; uniques7: number; uniquesAll: number; signups7: number; signupsAll: number }[]; withSource: number } | null;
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

export default function StatsTab({ part = 'overview', onOpen }: { part?: 'overview' | 'analytics'; onOpen?: (tab: string, kind?: 'post' | 'comment') => void }) {
  const isA = part === 'analytics';
  const [ser, setSer] = useState(0);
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
        <div dir="ltr">
          <svg viewBox="0 0 600 170" className="w-full h-44" role="img" aria-label={label}>
            {[0, 0.5, 1].map((g) => (
              <g key={g}>
                <line x1="34" x2="596" y1={140 - g * 120} y2={140 - g * 120} stroke="#E5E7EB" strokeDasharray={g === 0 ? '0' : '3 4'} />
                <text x="28" y={144 - g * 120} textAnchor="end" fontSize="10" fill="#9CA3AF">{Math.round(top * g)}</text>
              </g>
            ))}
            {(() => {
              const n = Math.max(1, vals.length - 1);
              const pts = vals.map((v, i) => [34 + (i / n) * 562, 140 - (v / top) * 120] as const);
              const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
              return (
                <>
                  <polygon points={`34,140 ${line} 596,140`} fill={color} opacity="0.10" />
                  <polyline points={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
                  {pts.map(([x, y], i) => (vals[i] > 0 && vals.length <= 40 ? <circle key={i} cx={x} cy={y} r="3" fill={color}><title>{`${days[i].day}: ${vals[i]}`}</title></circle> : null))}
                  {days.map((d, i) => (i % step === 0 ? <text key={d.day} x={34 + (i / n) * 562} y="160" textAnchor="middle" fontSize="10" fill="#9CA3AF">{short(d.day)}</text> : null))}
                </>
              );
            })()}
          </svg>
        </div>
      </div>
    );
  };

  return (
    <div>
      {error && <p className="mb-3 text-sm text-red-700" dir="ltr">{error}</p>}
      <OverviewExtras part={part} alerts={alerts} reportsOpen={stats?.reports_open || 0} onOpen={(t) => onOpen?.(t)} />
      {!isA && (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {card('المستخدمون', stats?.users, ['users'])}
        {card('المنشورات', stats?.posts, ['content', 'post'])}
        {card('التعليقات', stats?.comments, ['content', 'comment'])}
        {card('بلاغات مفتوحة', stats?.reports_open, ['reports'])}
      </div>
      )}


      {!isA && (<>
      <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
        <h2 className="font-bold">النشاط اليومي</h2>
        <div className="flex gap-2 flex-wrap">
          {series.map(([k, label], n) => (
            <button key={k} type="button" onClick={() => setSer(n)}
              className={`px-3 h-8 rounded-full text-xs font-semibold border ${ser === n ? 'bg-gray-900 border-gray-900 text-white' : 'bg-white border-gray-200'}`}>{label}</button>
          ))}
          <span className="text-gray-300">|</span>
          {[7, 30, 90].map((r) => (
            <button key={r} type="button" onClick={() => setRange(r)}
              className={`px-3 h-8 rounded-full text-xs font-semibold border ${range === r ? 'bg-amber-400 border-amber-400' : 'bg-white border-gray-200'}`}>
              {r} يوم
            </button>
          ))}
        </div>
      </div>
      {chart(series[ser][0], series[ser][1], series[ser][2])}
      </>)}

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
            {!isA && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {card('أعضاء نشطون', ov.week.activeMembers)}
                {card('زيارات الصفحة الترحيبية', ov.visits?.uniques7)}
                {card('حسابات جديدة', ov.visits?.signups7)}
                <div className="bg-white border border-gray-200 rounded-2xl p-4 text-center"><div className="text-2xl font-extrabold text-amber-600">{ov.visits && ov.visits.uniques7 > 0 ? Math.min(100, Math.round((ov.visits.signups7 / ov.visits.uniques7) * 100)) + '%' : '—'}</div><div className="text-xs text-gray-500 mt-1">نسبة التسجيل</div></div>
              </div>
            )}
            {isA && (<>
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
              <div className="text-sm font-bold mb-1">من أين يأتي الزوار والأعضاء الجدد؟</div>
              {!ov.sources ? (
                <p className="text-xs text-gray-500">لتفعيل تتبع المصدر شغّل ملف utm_source.sql في Supabase، ثم ضع <span dir="ltr">?utm_source=meta</span> في رابط الإعلان.</p>
              ) : ov.sources.list.length === 0 ? (
                <p className="text-xs text-gray-500">التتبع يعمل. لم يصل أحد برابط يحمل utm_source بعد. مثال لرابط الإعلان: <span dir="ltr">https://rupel.app/?utm_source=meta</span></p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="text-xs text-gray-500 text-start"><th className="text-start py-1 font-medium">المصدر</th><th className="font-medium">زوار 7 أيام</th><th className="font-medium">حسابات 7 أيام</th><th className="font-medium">زوار (الكل)</th><th className="font-medium">حسابات (الكل)</th><th className="font-medium">النسبة</th></tr></thead>
                    <tbody>
                      {ov.sources.list.map((r) => (
                        <tr key={r.source} className="border-t border-gray-100 text-center">
                          <td className="text-start py-1.5 font-bold" dir="ltr">{r.source}</td>
                          <td>{r.uniques7}</td><td>{r.signups7}</td><td>{r.uniquesAll}</td><td>{r.signupsAll}</td>
                          <td>{r.uniquesAll > 0 ? Math.min(100, Math.round((r.signupsAll / r.uniquesAll) * 100)) + '%' : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="text-xs text-gray-400 mt-2">المصدر هو كلمة قصيرة فقط من الرابط (بلا عنوان IP ولا بيانات شخصية). يُحفظ أول مصدر جاء منه الشخص. من فتح الموقع بدون وسم لا يظهر هنا.</p>
            </div>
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
            </>)}
            <div className="grid gap-4 md:grid-cols-2">
              {isA && (
              <div className={panel}>
                <div className="text-sm font-bold mb-2">الأتمتة</div>
                <ul className="text-sm space-y-1.5 text-gray-700">
                  <li>📰 مصادر الأخبار: <b>{ov.health.news ? ov.health.news.active : '—'}</b> · آخر خبر: {ago(ov.health.news?.lastPost)}</li>
                  <li>🤖 البوتات: <b>{ov.health.bots ? ov.health.bots.active : 'غير مفعّلة'}</b> · آخر نشر: {ago(ov.health.bots?.lastPost)}</li>
                  <li>✅ حسابات رسمية: <b>{ov.totals.officials}</b></li>
                </ul>
              </div>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
