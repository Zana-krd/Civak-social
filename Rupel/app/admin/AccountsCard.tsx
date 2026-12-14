'use client';
import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { logAdmin } from '../../lib/adminLog';
import { Btn, Card } from './ui';

type Bucket = 'critical' | 'soon' | 'safe';

// Panel above the table of unconfirmed accounts: counts by urgency (click one to filter the table), how the ladder works, and the bulk warning button.
export default function AccountsCard({ counts, bucket, onPick, dueCount }: { counts: Record<Bucket, number>; bucket: '' | Bucket; onPick: (b: '' | Bucket) => void; dueCount: number }) {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmAll, setConfirmAll] = useState(false);

  const sendAll = async () => {
    setBusy(true); setMsg(''); setConfirmAll(false);
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch('/api/admin-accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token || ''}` },
        body: JSON.stringify({ action: 'send', all: true }),
      });
      const j = await res.json();
      if (!j.ok) setMsg('لم يُرسل: ' + (j.message || j.error || ''));
      else if (j.sent > 0) { logAdmin('warn_email', 'كل من بقي له 3 أيام أو أقل', `أُرسل ${j.sent}`); setMsg(`أُرسل إلى ${j.sent} حساب. إن لم يصل: افحص البريد غير الهام (Spam).`); }
      else setMsg('لا يوجد من يستحق الإرسال الآن.');
    } catch (e: any) { setMsg('لم يُرسل: ' + String(e?.message || e)); }
    setBusy(false);
  };

  const tiles: [Bucket, string, string][] = [['critical', 'حرجة', 'يومان أو أقل'], ['soon', 'قريبًا', '3 إلى 4 أيام'], ['safe', 'آمنة', '5 أيام أو أكثر']];
  return (
    <Card>
      <div className="grid grid-cols-3 gap-2 mb-3 text-center">
        {tiles.map(([k, t, sub]) => (
          <button key={k} type="button" onClick={() => onPick(bucket === k ? '' : k)}
            className={`rounded-xl p-2 border transition ${bucket === k ? 'bg-gray-900 border-gray-900 text-white' : 'bg-gray-50 border-gray-200 hover:border-gray-400'}`}>
            <div className="text-xl font-extrabold">{counts[k]}</div>
            <div className="text-xs font-semibold">{t}</div>
            <div className={`text-[11px] ${bucket === k ? 'text-gray-300' : 'text-gray-400'}`}>{sub}</div>
          </button>
        ))}
      </div>
      <details className="mb-3 text-xs text-gray-500">
        <summary className="cursor-pointer font-semibold text-gray-600">كيف يعمل التسلسل؟</summary>
        <p className="mt-1 leading-6">
          الحساب غير المؤكَّد يستطيع القراءة والإعجاب والمتابعة فقط، ولا ينشر ولا يعلّق. تنبيهات آلية بالبريد: عند بقاء 5 أيام، ثم 3 أيام، ثم تنبيه أخير عند بقاء يوم واحد. بعده يُحذف الحساب آليًا إن كان الحذف الآلي مفعّلًا، ولا يُحذف أبدًا قبل مرور 24 ساعة على التنبيه الأخير. من لديه نشاط (منشور أو تعليق) لا يُحذف ولا يصله هذا التسلسل. زر «تنبيه» في بطاقة الحساب يدوي لحالات خاصة.
        </p>
      </details>
      <div className="flex flex-wrap items-center gap-2">
        {!confirmAll ? (
          <Btn kind="primary" disabled={busy} onClick={() => setConfirmAll(true)}>إرسال تنبيه الحذف لمن بقي له 3 أيام أو أقل ({dueCount})</Btn>
        ) : (
          <>
            <span className="text-sm">سيصل التنبيه إلى {dueCount} حساب. متأكد؟</span>
            <Btn kind="primary" disabled={busy} onClick={sendAll}>نعم، أرسل</Btn>
            <Btn onClick={() => setConfirmAll(false)}>إلغاء</Btn>
          </>
        )}
        {bucket && <button type="button" className="text-xs text-amber-700 font-semibold" onClick={() => onPick('')}>إلغاء التصفية</button>}
      </div>
      {msg && <p className="text-sm mt-2">{msg}</p>}
    </Card>
  );
}
