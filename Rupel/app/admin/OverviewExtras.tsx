'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Card } from './ui';

type X = {
  systems: { known: number; ios: number; android: number; desktop: number; pwa: number } | null;
  push: { users: number | null; apple: number; fcm: number; other: number } | null;
  ladder: { stage1: number; stage2: number; stage3: number; expired: number } | null;
  purgeOn: boolean;
  settings: { signups_open: boolean; read_only: boolean; bots_paused: boolean; maintenance: boolean };
};

function Row({ a, b }: { a: React.ReactNode; b: React.ReactNode }) {
  return <div className="flex items-center justify-between gap-2 py-1.5 border-b border-gray-100 last:border-0 text-sm"><span>{a}</span><b>{b}</b></div>;
}

function Switch({ on, onChange, disabled }: { on: boolean; onChange: () => void; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={onChange} className={`relative w-11 h-6 rounded-full shrink-0 transition disabled:opacity-50 ${on ? 'bg-green-600' : 'bg-gray-300'}`}>
      <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${on ? 'start-[22px]' : 'start-0.5'}`} />
    </button>
  );
}

export default function OverviewExtras() {
  const [x, setX] = useState<X | null>(null);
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
  useEffect(() => { load(); }, []);

  const toggle = async (key: 'signups_open' | 'read_only' | 'bots_paused', next: boolean, ask: string) => {
    if (ask && !window.confirm(ask)) return;
    setBusy(true); setMsg('');
    const r = await supabase.rpc('admin_set_setting', { p_key: key, p_value: next });
    setBusy(false);
    if (r.error) { setMsg(r.error.message.includes('bad_key') ? 'شغّل ملف site_controls.sql في Supabase أولاً.' : r.error.message); return; }
    setMsg('تم الحفظ ✓');
    load();
  };

  if (!x) return null;
  const s = x.systems, p = x.push, l = x.ladder, st = x.settings;
  const tot = s ? Math.max(1, s.ios + s.android + s.desktop) : 1;
  const pct = (n: number) => Math.round((n / tot) * 100);

  return (
    <div className="space-y-3 mb-6">
      <div className="grid sm:grid-cols-2 gap-3">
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
              <Row a="تنبيه 1 (تبقى 5 أيام) ينتظر الإرسال" b={l.stage1} />
              <Row a="تنبيه 2 (تبقى 3 أيام) ينتظر الإرسال" b={l.stage2} />
              <Row a="التنبيه الأخير ينتظر" b={x.purgeOn ? l.stage3 : `${l.stage3} (محجوز)`} />
              <Row a="جاهز للحذف الآن" b={l.expired} />
              <Row a="الحذف الآلي" b={<span className={x.purgeOn ? 'text-green-700' : 'text-red-700'}>{x.purgeOn ? 'مفعّل' : 'معطّل'}</span>} />
              <p className="text-xs text-gray-500 mt-2">المهمة تعمل يومياً 15:30 بتوقيت فيينا. الحذف الآلي يُفعَّل من متغير PURGE_UNVERIFIED في Vercel.</p>
            </>
          )}
        </Card>
      </div>

      <Card>
        <h2 className="font-bold mb-1">🎛 مفاتيح التحكم بالموقع</h2>
        <div className="divide-y divide-gray-100">
          <div className="flex items-center justify-between gap-3 py-2.5">
            <div><b className="text-sm">التسجيل مفتوح</b><p className="text-xs text-gray-500">إغلاقه يخفي زر «إنشاء حساب»؛ الأعضاء الحاليون يعملون كالعادة.</p></div>
            <Switch on={st.signups_open} disabled={busy} onChange={() => toggle('signups_open', !st.signups_open, st.signups_open ? 'إغلاق التسجيل الجديد؟' : '')} />
          </div>
          <div className="flex items-center justify-between gap-3 py-2.5">
            <div><b className="text-sm">وضع القراءة فقط</b><p className="text-xs text-gray-500">يمنع النشر والتعليق على الجميع عدا المشرفين (للصيانة). الإعجاب والقراءة يعملان.</p></div>
            <Switch on={st.read_only} disabled={busy} onChange={() => toggle('read_only', !st.read_only, st.read_only ? '' : 'تفعيل وضع القراءة فقط؟ لن يستطيع الأعضاء النشر أو التعليق.')} />
          </div>
          <div className="flex items-center justify-between gap-3 py-2.5">
            <div><b className="text-sm">إيقاف كل البوتات مؤقتاً</b><p className="text-xs text-gray-500">كل البوتات وبوت الصور لا تنشر ولا تتفاعل حتى تعيد تشغيلها.</p></div>
            <Switch on={st.bots_paused} disabled={busy} onChange={() => toggle('bots_paused', !st.bots_paused, st.bots_paused ? '' : 'إيقاف كل البوتات؟')} />
          </div>
          <div className="flex items-center justify-between gap-3 py-2.5">
            <div><b className="text-sm">وضع الصيانة (شريط أحمر)</b><p className="text-xs text-gray-500">{st.maintenance ? 'مفعّل حالياً' : 'غير مفعّل'} — يُعدَّل من تبويب الإعدادات.</p></div>
            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${st.maintenance ? 'bg-red-50 text-red-700' : 'bg-gray-100 text-gray-600'}`}>{st.maintenance ? 'مفعّل' : 'مطفأ'}</span>
          </div>
        </div>
        {msg && <p className="text-sm mt-2" dir="auto">{msg}</p>}
      </Card>
    </div>
  );
}
