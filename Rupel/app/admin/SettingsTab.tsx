'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { logAdmin } from '../../lib/adminLog';
import { Btn, Card, Field, inputCls } from './ui';
import OverviewExtras from './OverviewExtras';
import TierExemptCard from './TierExemptCard';
import InactiveVerifiedCard from './InactiveVerifiedCard';
import BlockedWordsCard from './BlockedWordsCard';
import CommunitiesCard from './CommunitiesCard';

export default function SettingsTab() {
  const [maint, setMaint] = useState({ on: false, ku: '', so: '' });
  const [signups, setSignups] = useState(true);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.rpc('site_settings_public').then(({ data }) => {
      const d = (data || {}) as any;
      if (d.maintenance) setMaint({ on: !!d.maintenance.on, ku: d.maintenance.ku || '', so: d.maintenance.so || '' });
      if (typeof d.signups_open === 'boolean') setSignups(d.signups_open);
    });
  }, []);

  const save = async (key: string, value: unknown) => {
    setBusy(true);
    setMsg('');
    const r = await supabase.rpc('admin_set_setting', { p_key: key, p_value: value });
    setBusy(false);
    if (!r.error) logAdmin('set_setting', key, typeof value === 'boolean' ? (value ? 'تشغيل' : 'إيقاف') : JSON.stringify(value).slice(0, 120));
    setMsg(r.error ? r.error.message : 'تم الحفظ ✓');
  };

  return (
    <div className="space-y-4">
      <OverviewExtras part="switches" />
      <TierExemptCard />
      <InactiveVerifiedCard />
      <BlockedWordsCard />
      <CommunitiesCard />
      <Card>
        <h2 className="font-bold mb-1">وضع الصيانة</h2>
        <p className="text-xs text-gray-500 mb-3">عند التفعيل يظهر شريط تنبيه أحمر أعلى الموقع برسالتك. لا يوقف الموقع تقنياً، ولا يمنع المشرفين.</p>
        <label className="flex items-center gap-2 text-sm mb-3"><input type="checkbox" checked={maint.on} onChange={(e) => setMaint({ ...maint, on: e.target.checked })} /> مفعّل</label>
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="الرسالة — Kurmancî"><textarea dir="ltr" rows={2} className={inputCls} value={maint.ku} onChange={(e) => setMaint({ ...maint, ku: e.target.value })} /></Field>
          <Field label="الرسالة — سۆرانی"><textarea dir="rtl" rows={2} className={inputCls} value={maint.so} onChange={(e) => setMaint({ ...maint, so: e.target.value })} /></Field>
        </div>
        <div className="mt-3"><Btn kind="primary" disabled={busy} onClick={() => save('maintenance', maint)}>حفظ</Btn></div>
      </Card>

      <Card>
        <h2 className="font-bold mb-1">فتح التسجيل</h2>
        <p className="text-xs text-gray-500 mb-3">عند الإغلاق يختفي زر «إنشاء حساب» من الموقع. وهذا إخفاء لواجهة التسجيل فقط، وللإغلاق التام من الخادم فعّل خيار منع التسجيل في Supabase ← Authentication.</p>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={signups} onChange={(e) => setSignups(e.target.checked)} /> التسجيل مفتوح</label>
        <div className="mt-3"><Btn kind="primary" disabled={busy} onClick={() => save('signups_open', signups)}>حفظ</Btn></div>
      </Card>
      {msg && <p className="text-sm" dir="auto">{msg}</p>}
    </div>
  );
}
