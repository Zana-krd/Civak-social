'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Btn, Card } from './ui';

// "We miss you" mail: one mail per member, confirmed members quiet for 10-60 days, max 20 a day (automatic).
export default function ReactivationCard() {
  const [info, setInfo] = useState<{ due: number; already_sent: number; opted_out: number } | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const call = useCallback(async (action: string) => {
    const { data } = await supabase.auth.getSession();
    const res = await fetch('/api/admin-reactivation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token || ''}` },
      body: JSON.stringify({ action }),
    });
    return res.json();
  }, []);
  useEffect(() => { call('preview').then((j) => { if (j?.ok) setInfo(j); else setMsg(j?.message || j?.error || 'خطأ (هل شغّلت reactivation.sql؟)'); }).catch(() => setMsg('خطأ')); }, [call]);
  return (
    <Card>
      <div className="space-y-2">
        <div className="font-bold text-gray-900">📧 رسالة «نشتاق إليك» (مرة واحدة لكل عضو)</div>
        <p className="text-sm text-gray-600">تُرسل تلقائيًا يوميًا (حتى 20) لمن أكّد بريده وغاب بين 10 و60 يومًا. لا تتكرر، وفيها رابط إلغاء بنقرة واحدة.</p>
        {info && <p className="text-sm text-gray-800">المؤهلون الآن: <b>{info.due}</b> · أُرسلت سابقًا: <b>{info.already_sent}</b> · ألغوا: <b>{info.opted_out}</b></p>}
        <Btn disabled={busy} onClick={async () => { setBusy(true); setMsg(''); try { const j = await call('test'); setMsg(j?.ok ? `أُرسلت نسخة تجريبية إلى ${j.to}` : `فشل: ${j?.error || ''}`); } catch { setMsg('فشل'); } setBusy(false); }}>أرسل نسخة تجريبية لبريدي أنا</Btn>
        {msg && <p className="text-sm text-gray-700">{msg}</p>}
      </div>
    </Card>
  );
}
