'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Card } from './ui';
import { logAdmin } from '../../lib/adminLog';

type Pair = (number | null)[];
type X = {
  daily: { users: Pair; posts: Pair; notifs: Pair; active: number | null };
  runs: { reminder: string | null; news: string | null; bots: string | null };
  botsStopped: number;
  systems: { known: number; ios: number; android: number; desktop: number; pwa: number } | null;
  push: { users: number | null; apple: number; fcm: number; other: number } | null;
  ladder: { stage1: number; stage2: number; stage3: number; expired: number } | null;
  purgeOn: boolean;
  settings: { signups_open: boolean; read_only: boolean; bots_paused: boolean; maintenance: boolean; maintenance_full: any };
};

const ago = (iso?: string | null) => {
  if (!iso) return '—';
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (m < 60) return `قبل ${m} د`;
  if (m < 1440) return `قبل ${Math.round(m / 60)} س`;
  return `قبل ${Math.round(m / 1440)} يوم`;
};

function Row({ a, b, onClick }: { a: React.ReactNode; b: React.ReactNode; onClick?: () => void }) {
  const cls = 'flex items-center justify-between gap-2 py-1.5 border-b border-gray-100 last:border-0 text-sm';
  if (!onClick) return <div className={cls}><span>{a}</span><b>{b}</b></div>;
  return <button type="button" onClick={onClick} className={`${cls} w-full text-start hover:bg-gray-50 rounded-lg px-1`}><span>{a} <span className="text-gray-300">›</span></span><b>{b}</b></button>;
}

function Switch({ on, onChange, disabled }: { on: boolean; onChange: () => void; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={onChange} className={`relative w-11 h-6 rounded-full shrink-0 transition disabled:opacity-50 ${on ? 'bg-green-600' : 'bg-gray-300'}`}>
      <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${on ? 'start-[22px]' : 'start-0.5'}`} />
    </button>
  );
}

function Kpi({ label, v, pair, sub }: { label: string; v: React.ReactNode; pair?: Pair; sub?: string }) {
  const d = pair && pair[0] != null && pair[1] != null ? pair[0]! - pair[1]! : null;
  return (
    <div className="border border-gray-200 rounded-2xl p-3 text-center">
      <div className="text-xs text-gray-500">{label}</div>
      <div className="text-2xl font-extrabold">{v}</div>
      {d !== null ? <div className={`text-xs font-semibold ${d > 0 ? 'text-green-700' : d < 0 ? 'text-red-700' : 'text-gray-400'}`} dir="ltr">{d > 0 ? '▲ +' : d < 0 ? '▼ ' : '= '}{d}</div> : <div className="text-xs text-gray-400">{sub || ' '}</div>}
    </div>
  );
}

export default function OverviewExtras({ part = 'overview', alerts = [], reportsOpen = 0, onOpen }: { part?: 'overview' | 'analytics' | 'switches'; alerts?: { text: string; go?: string }[]; reportsOpen?: number; onOpen?: (tab: string) => void }) {
  const [x, setX] = useState<X | null>(null);
  const [vc, setVc] = useState<{ verified: number; unverified: number } | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch('/api/admin-overview', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token || ''}` }, body: JSON.stringify({ action: 'extras' }) });
      const j = await res.json();
      if (j.ok) setX(j as X);
    } catch { /* optional card */ }
  };
  useEffect(() => {
    load();
    (async () => { try { const r = await supabase.rpc('admin_verify_counts'); if (!r.error && r.data) setVc(r.data as any); } catch { /* optional */ } })();
  }, []);

  const save = async (key: string, value: unknown, ask: string) => {
    if (ask && !window.confirm(ask)) return;
    setBusy(true); setMsg('');
    const r = await supabase.rpc('admin_set_setting', { p_key: key, p_value: value });
    setBusy(false);
    if (r.error) { setMsg(r.error.message.includes('bad_key') ? 'شغّل ملف site_controls.sql في Supabase أولاً.' : r.error.message); return; }
    logAdmin('set_setting', key, typeof value === 'boolean' ? (value ? 'تشغيل' : 'إيقاف') : JSON.stringify(value).slice(0, 120));
    setMsg('تم الحفظ ✓');
    load();
  };

  if (!x) return null;
  const s = x.systems, p = x.push, l = x.ladder, st = x.settings;
  const tot = s ? Math.max(1, s.ios + s.android + s.desktop) : 1;
  const pct = (n: number) => Math.round((n / tot) * 100);
  const confPct = vc && vc.verified + vc.unverified > 0 ? Math.round((vc.verified / (vc.verified + vc.unverified)) * 100) : null;
  const tomorrow = l ? l.stage1 + l.stage2 : 0;
  const chips: { text: string; go?: string }[] = [];
  if (reportsOpen > 0) chips.push({ text: `🚩 ${reportsOpen} بلاغ مفتوح`, go: 'reports' });
  if (tomorrow > 0) chips.push({ text: `⏳ ${tomorrow} حساب يصله تنبيه غداً`, go: 'users' });
  if (x.botsStopped > 0) chips.push({ text: `🤖 ${x.botsStopped} بوت متوقف`, go: 'bots' });
  alerts.filter((a) => !/بلاغ/.test(a.text)).forEach((a) => chips.push({ text: a.text, go: a.go }));
  const openUnconfirmed = () => { try { sessionStorage.setItem('rupel_admin_users_kind', 'unconfirmed'); } catch { /* ignore */ } onOpen?.('users'); };
  const maint = st.maintenance_full || { on: false, ku: '', so: '' };

  return (
    <div className="space-y-3 mb-6">
      {part === 'overview' && (<>
      {chips.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5">
          <b className="text-sm">{chips.length} أمور تحتاج انتباهك:</b>
          {chips.map((c, i) => (
            <button key={i} type="button" onClick={() => c.go && onOpen?.(c.go)} className="px-3 h-8 rounded-full bg-white border border-gray-200 text-xs font-semibold hover:border-amber-400">{c.text}</button>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">كل شيء يعمل، لا شيء يحتاج انتباهك الآن.</div>
      )}

      <Card>
        <h2 className="font-bold mb-2">اليوم مقابل أمس</h2>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <Kpi label="تسجيلات جديدة" v={x.daily.users[0] ?? '—'} pair={x.daily.users} />
          <Kpi label="نشطون اليوم" v={x.daily.active ?? '—'} sub="دخلوا اليوم" />
          <Kpi label="منشورات" v={x.daily.posts[0] ?? '—'} pair={x.daily.posts} />
          <Kpi label="تأكيد البريد" v={confPct === null ? '—' : `${confPct}%`} sub={vc ? `${vc.unverified} معلّق` : ''} />
          <Kpi label="إشعارات اليوم للأعضاء" v={x.daily.notifs[0] ?? '—'} pair={x.daily.notifs} />
        </div>
      </Card>
      </>)}

      {part === 'analytics' && (<div className="grid sm:grid-cols-2 gap-3">
        <Card>
          <h2 className="font-bold mb-1">من أي نظام يدخلون؟</h2>
          {!s ? <p className="text-xs text-gray-500">شغّل ملف admin_users_v2.sql أولاً.</p> : (
            <>
              <p className="text-xs text-gray-500 mb-2">{s.known} حساب معروف النظام (يُسجَّل عند فتح التطبيق)</p>
              <div className="flex h-2.5 rounded-full overflow-hidden bg-gray-200 mb-2">
                <i style={{ width: `${pct(s.ios)}%`, background: '#111827' }} /><i style={{ width: `${pct(s.android)}%`, background: '#F59E0B' }} /><i style={{ width: `${pct(s.desktop)}%`, background: '#3B82F6' }} />
              </div>
              <Row a="🍎 iOS" b={`${s.ios} · ${pct(s.ios)}%`} />
              <Row a="🤖 Android" b={`${s.android} · ${pct(s.android)}%`} />
              <Row a="💻 كمبيوتر" b={`${s.desktop} · ${pct(s.desktop)}%`} />
              <Row a="مثبّت كتطبيق (PWA)" b={s.pwa} />
              {p && <Row a="إشعارات مفعّلة (حسابات)" b={`${p.users} · Apple ${p.apple} · FCM ${p.fcm}`} />}
            </>
          )}
        </Card>
        <Card>
          <h2 className="font-bold mb-1">تسلسل تأكيد البريد</h2>
          {!l ? <p className="text-xs text-gray-500">شغّل ملف verify_ladder.sql أولاً.</p> : (
            <>
              <Row a="تنبيه 1 (تبقى 5 أيام) ينتظر" b={l.stage1} onClick={openUnconfirmed} />
              <Row a="تنبيه 2 (تبقى 3 أيام) ينتظر" b={l.stage2} onClick={openUnconfirmed} />
              <Row a="التنبيه الأخير ينتظر" b={x.purgeOn ? l.stage3 : `${l.stage3} (محجوز)`} onClick={openUnconfirmed} />
              <Row a="جاهز للحذف الآن" b={l.expired} onClick={openUnconfirmed} />
              <Row a="الحذف الآلي" b={<span className={`px-2 py-0.5 rounded-full text-xs ${x.purgeOn ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{x.purgeOn ? 'مفعّل' : 'معطّل'}</span>} />
            </>
          )}
          <p className="text-xs text-gray-500 mt-2 mb-1">آخر نشاط للمهام الآلية</p>
          <Row a="آخر تنبيه بريد أُرسل" b={ago(x.runs.reminder)} />
          <Row a="آخر خبر" b={ago(x.runs.news)} />
          <Row a="آخر نشر بوت" b={ago(x.runs.bots)} />
        </Card>
      </div>)}

      {part === 'switches' && (<Card>
        <h2 className="font-bold mb-1">مفاتيح التحكم بالموقع</h2>
        <div className="divide-y divide-gray-100">
          <div className="flex items-center justify-between gap-3 py-2.5">
            <div><b className="text-sm">التسجيل الجديد</b><p className="text-xs text-gray-500">إيقافه يمنع إنشاء حسابات، والأعضاء الحاليون يعملون عادي</p></div>
            <Switch on={st.signups_open} disabled={busy} onChange={() => save('signups_open', !st.signups_open, st.signups_open ? 'إغلاق التسجيل الجديد؟' : '')} />
          </div>
          <div className="flex items-center justify-between gap-3 py-2.5">
            <div><b className="text-sm">وضع القراءة فقط</b><p className="text-xs text-gray-500">يمنع النشر والتعليق مؤقتاً على الجميع عدا المشرفين (للصيانة)</p></div>
            <Switch on={st.read_only} disabled={busy} onChange={() => save('read_only', !st.read_only, st.read_only ? '' : 'تفعيل وضع القراءة فقط؟ لن يستطيع الأعضاء النشر أو التعليق.')} />
          </div>
          <div className="flex items-center justify-between gap-3 py-2.5">
            <div><b className="text-sm">شريط إعلان أعلى التطبيق</b><p className="text-xs text-gray-500">رسالة تظهر للجميع (كرمانجي + سوراني) — نصّها يُكتب في تبويب الإعدادات</p></div>
            <Switch on={st.maintenance} disabled={busy} onChange={() => save('maintenance', { ...maint, on: !st.maintenance }, '')} />
          </div>
          <div className="flex items-center justify-between gap-3 py-2.5">
            <div><b className="text-sm">الحذف الآلي للحسابات غير المؤكدة</b><p className="text-xs text-gray-500">يُفعَّل من متغير PURGE_UNVERIFIED في Vercel (للأمان لا يُغيَّر من هنا)</p></div>
            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${x.purgeOn ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{x.purgeOn ? 'مفعّل' : 'معطّل'}</span>
          </div>
          <div className="flex items-center justify-between gap-3 py-2.5">
            <div><b className="text-sm">تشغيل البوتات</b><p className="text-xs text-gray-500">إطفاؤه يوقف كل البوتات وبوت الصور فوراً</p></div>
            <Switch on={!st.bots_paused} disabled={busy} onChange={() => save('bots_paused', !st.bots_paused ? true : false, !st.bots_paused ? 'إيقاف كل البوتات؟' : '')} />
          </div>
        </div>
        {msg && <p className="text-sm mt-2" dir="auto">{msg}</p>}
      </Card>)}
    </div>
  );
}
