'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { logAdmin } from '../../lib/adminLog';
import { Badge, Btn, Card } from './ui';

type Un = { id: string; email: string; created_at: string; deadline: string; days_left: number; last_sent_at: string | null; reminded: boolean; has_activity: boolean };
type Ve = { email: string; created_at: string; last_active: string };

const ago = (iso?: string | null) => {
  if (!iso) return '—';
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (m < 60) return `قبل ${m} د`;
  if (m < 1440) return `قبل ${Math.round(m / 60)} س`;
  return `قبل ${Math.round(m / 1440)} يوم`;
};

// Unverified accounts (with the day they will be deleted) and verified accounts that have been quiet for a long time.
export default function AccountsCard() {
  const [un, setUn] = useState<Un[] | null>(null);
  const [ve, setVe] = useState<Ve[]>([]);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmAll, setConfirmAll] = useState(false);

  const call = useCallback(async (payload: Record<string, unknown>) => {
    const { data } = await supabase.auth.getSession();
    const res = await fetch('/api/admin-accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token || ''}` },
      body: JSON.stringify(payload),
    });
    return res.json();
  }, []);

  const load = useCallback(async () => {
    setError('');
    try {
      const j = await call({ action: 'list' });
      if (!j.ok) { setError(j.message || j.error || 'error'); return; }
      setUn(j.unverified as Un[]);
      setVe(j.verified as Ve[]);
    } catch (e: any) {
      setError(String(e?.message || e));
    }
  }, [call]);
  useEffect(() => { load(); }, [load]);

  const send = async (payload: Record<string, unknown>) => {
    setBusy(true); setMsg(''); setConfirmAll(false);
    try {
      const j = await call({ action: 'send', ...payload });
      if (j.ok && j.sent > 0) logAdmin('warn_email', payload.all ? 'كل من بقي له 3 أيام أو أقل' : `${Array.isArray(payload.ids) ? payload.ids.length : 1} حساب`, `أُرسل ${j.sent}`);
      if (!j.ok) setMsg('❌ لم يُرسل: ' + (j.message || j.error || ''));
      else if (j.sent > 0 && !j.failed) setMsg(`✅ أُرسل إلى ${j.sent} حساب${j.skipped ? ` · تُخطّي ${j.skipped} (أُرسل لهم قبل أقل من 10 دقائق)` : ''}. إن لم يصل: افحص البريد غير الهام (Spam).`);
      else if (j.failed) setMsg(`❌ فشل الإرسال (${j.failed})${j.sent ? ` · نجح ${j.sent}` : ''}: ${j.error || 'سبب غير معروف'}`);
      else if (j.skipped) setMsg('⏳ لم يُرسل شيء: أُرسل لهذا الحساب قبل أقل من 10 دقائق. انتظر قليلاً.');
      else setMsg('لا يوجد من يستحق الإرسال (لا حسابات بقي لها 3 أيام أو أقل).');
    } catch (e: any) {
      setMsg('❌ لم يُرسل: ' + String(e?.message || e));
    }
    setBusy(false);
    load();
  };


  return (
    <Card>
      <h2 className="font-bold mb-1">حسابات بريدها غير مؤكَّد{un ? ` (${un.length})` : ''}</h2>
      {un && un.length > 0 && (
        <div className="grid grid-cols-3 gap-2 mb-3 text-center">
          {[['حرجة', 'يومان أو أقل', un.filter((u) => !u.has_activity && u.days_left <= 2).length], ['قريبًا', '3 إلى 4 أيام', un.filter((u) => !u.has_activity && u.days_left >= 3 && u.days_left <= 4).length], ['آمنة', '5 أيام أو أكثر', un.filter((u) => u.has_activity || u.days_left >= 5).length]].map(([t, sub, n]) => (
            <div key={String(t)} className="bg-gray-50 border border-gray-200 rounded-xl p-2">
              <div className="text-xl font-extrabold text-gray-900">{n as number}</div>
              <div className="text-xs font-semibold text-gray-700">{t as string}</div>
              <div className="text-[11px] text-gray-400">{sub as string}</div>
            </div>
          ))}
        </div>
      )}
      <details className="mb-3 text-xs text-gray-500">
        <summary className="cursor-pointer font-semibold text-gray-600">كيف يعمل التسلسل؟</summary>
        <p className="mt-1 leading-6">
          الحساب غير المؤكَّد يستطيع القراءة والإعجاب والمتابعة فقط، ولا ينشر ولا يعلّق. تنبيهات آلية بالبريد: عند بقاء 5 أيام، ثم 3 أيام، ثم تنبيه أخير عند بقاء يوم واحد («سيُحذف بعد يوم واحد»). بعده يُحذف الحساب آلياً (إن كان الحذف الآلي مفعّلاً) ولا يُحذف أبداً قبل مرور 24 ساعة على التنبيه الأخير. من لديه نشاط (منشور أو تعليق) لا يُحذف ولا يصله هذا التسلسل. زر «تنبيه» يدوي لحالات خاصة.
        </p>
      </details>
      {error && <p className="text-sm text-red-700 mb-2">{error}</p>}
      {!un && !error && <p className="text-sm text-gray-500">جارٍ التحميل…</p>}
      {un && un.length === 0 && <p className="text-sm text-gray-500">لا توجد حسابات غير مؤكَّدة.</p>}
      {un && un.length > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-2 mb-3">
            {!confirmAll ? (
              <Btn kind="primary" disabled={busy} onClick={() => setConfirmAll(true)}>إرسال تنبيه الحذف لمن بقي له 3 أيام أو أقل</Btn>
            ) : (
              <>
                <span className="text-sm">سيصل التنبيه إلى {un.filter((u) => u.days_left <= 3).length} حساباً. متأكد؟</span>
                <Btn kind="primary" disabled={busy} onClick={() => send({ all: true })}>نعم، أرسل</Btn>
                <Btn onClick={() => setConfirmAll(false)}>إلغاء</Btn>
              </>
            )}
          </div>
          {msg && <p className="text-sm mb-3">{msg}</p>}
          <ul className="divide-y divide-gray-100">
            {un.map((u) => (
              <li key={u.id} className="py-2 flex items-center gap-2 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="truncate" dir="ltr" style={{ textAlign: 'right' }}>{u.email}</div>
                  <div className="text-xs text-gray-500">
                    أُنشئ {ago(u.created_at)} · آخر رابط: {u.last_sent_at ? ago(u.last_sent_at) : 'لم يُرسل'}
                    {u.has_activity ? ' · لديه نشاط (لن يُحذف)' : ''}
                  </div>
                </div>
                <Badge tone={u.has_activity ? 'gray' : u.days_left <= 2 ? 'red' : u.days_left <= 4 ? 'amber' : 'green'}>
                  {u.days_left > 0 ? `${u.days_left} يوم` : 'انتهت المهلة'}
                </Badge>
                <Btn disabled={busy} onClick={() => send({ ids: [u.id] })}>تنبيه</Btn>
              </li>
            ))}
          </ul>
          {msg && <p className="sticky bottom-3 mt-3 bg-gray-900 text-white rounded-xl px-4 py-2 text-sm shadow-lg">{msg}</p>}
        </>
      )}

    </Card>
  );
}
