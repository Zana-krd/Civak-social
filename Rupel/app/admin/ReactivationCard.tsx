'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Btn, Card } from './ui';

type Due = { id: string; username: string; email: string; last_active: string };
type Sent = { id: string; username: string; sent_at: string };
type Info = { due: number; already_sent: number; opted_out: number; due_list?: Due[]; sent_list?: Sent[] };


export default function ReactivationCard({ minDays }: { minDays?: number }) {
  const [info, setInfo] = useState<Info | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmAll, setConfirmAll] = useState(false);
  const call = useCallback(async (action: string, extra: Record<string, unknown> = {}) => {
    extra = { min_days: minDays, ...extra };
    const { data } = await supabase.auth.getSession();
    const res = await fetch('/api/admin-reactivation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token || ''}` },
      body: JSON.stringify({ action, ...extra }),
    });
    return res.json();
  }, [minDays]);
  const load = useCallback(() => { call('preview').then((j) => { if (j?.ok) setInfo(j); else setMsg(j?.message || j?.error || 'خطأ (هل شغّلت reactivation.sql؟)'); }).catch(() => setMsg('خطأ')); }, [call]);
  useEffect(() => { load(); }, [load]);

  const send = async (ids: string[]) => {
    setBusy(true); setMsg(''); setConfirmAll(false);
    try {
      const j = await call('send', { ids });
      setMsg(j?.ok ? `أُرسلت ${j.sent} رسالة${j.skipped ? ` · تخطّي ${j.skipped}` : ''}${j.failed?.length ? ` · فشل ${j.failed.length}` : ''}` : `فشل: ${j?.error || ''}`);
    } catch { setMsg('فشل'); }
    setBusy(false); load();
  };
  const d = info?.due_list || [];
  return (
    <Card>
      <div className="space-y-3">
        <div className="font-bold text-gray-900">رسالة «نشتاق إليك» (يدوية)</div>
        <p className="text-sm text-gray-600">لا يُرسل شيء تلقائيًا. تختار أنت من تُرسل له، ويمكن إعادة الإرسال لمن وصلته. المؤهلون: أكّدوا بريدهم وغابوا المدة المختارة أعلاه أو أكثر. من ضغط «لا أريد» لا يمكن الإرسال له.</p>
        {info && <p className="text-sm text-gray-800">المؤهلون الآن: <b>{info.due}</b> · أُرسلت سابقًا: <b>{info.already_sent}</b> · ألغوا: <b>{info.opted_out}</b></p>}
        {d.length > 0 && (
          <div className="text-sm">
            <div className="font-semibold text-gray-800 mb-1">المؤهلون الآن:</div>
            <ul className="divide-y divide-gray-100 border border-gray-200 rounded-xl">
              {d.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2 px-3 py-2">
                  <span className="min-w-0">
                    <span className="font-medium text-gray-900">@{r.username || '—'}</span>
                    <span className="block text-gray-500 text-xs truncate" dir="ltr">{r.email}</span>
                    <span className="block text-gray-500 text-xs">آخر نشاط: {r.last_active ? new Date(r.last_active).toLocaleDateString('en-GB') : '—'}</span>
                  </span>
                  <Btn disabled={busy} onClick={() => send([r.id])}>أرسل</Btn>
                </li>
              ))}
            </ul>
            {!confirmAll
              ? <div className="mt-2"><Btn disabled={busy} onClick={() => setConfirmAll(true)}>أرسل للجميع ({d.length})</Btn></div>
              : <div className="mt-2 flex items-center gap-2"><span className="text-xs text-gray-700">تأكيد الإرسال لـ {d.length}؟</span><Btn disabled={busy} onClick={() => send(d.map((r) => r.id).slice(0, 30))}>نعم، أرسل</Btn><Btn onClick={() => setConfirmAll(false)}>إلغاء</Btn></div>}
          </div>
        )}
        {(info?.sent_list || []).length > 0 && (
          <div className="text-sm">
            <div className="font-semibold text-gray-800 mb-1">أُرسلت لهم (يمكن الإرسال مجددًا):</div>
            <ul className="divide-y divide-gray-100 border border-gray-200 rounded-xl">
              {(info?.sent_list || []).map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2 px-3 py-2">
                  <span className="min-w-0">
                    <span className="font-medium text-gray-900">@{r.username || '—'}</span>
                    <span className="block text-gray-500 text-xs">{new Date(r.sent_at).toLocaleString('en-GB')}</span>
                  </span>
                  <Btn disabled={busy} onClick={() => send([r.id])}>أرسل مجددًا</Btn>
                </li>
              ))}
            </ul>
          </div>
        )}
        <Btn disabled={busy} onClick={async () => { setBusy(true); setMsg(''); try { const j = await call('test'); setMsg(j?.ok ? `أُرسلت نسخة تجريبية إلى ${j.to}` : `فشل: ${j?.error || ''}`); } catch { setMsg('فشل'); } setBusy(false); }}>أرسل نسخة تجريبية لبريدي أنا</Btn>
        {msg && <p className="text-sm text-gray-700">{msg}</p>}
      </div>
    </Card>
  );
}
