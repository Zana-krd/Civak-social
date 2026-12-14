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
  const [quietDays, setQuietDays] = useState(90);
  const [showQuiet, setShowQuiet] = useState(false);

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

  const quiet = ve.filter((v) => Date.now() - Date.parse(v.last_active) > quietDays * 86400000);

  return (
    <Card>
      <h2 className="font-bold mb-1">حسابات بريدها غير مؤكَّد{un ? ` (${un.length})` : ''}</h2>
      <p className="text-xs text-gray-500 mb-3">
        الحساب غير المؤكَّد يستطيع القراءة والإعجاب والمتابعة فقط، ولا ينشر ولا يعلّق. تنبيهات آلية بالبريد: عند بقاء 5 أيام، ثم 3 أيام، ثم تنبيه أخير عند بقاء يوم واحد («سيُحذف بعد يوم واحد»). بعده يُحذف الحساب آلياً (إن كان الحذف الآلي مفعّلاً) ولا يُحذف أبداً قبل مرور 24 ساعة على التنبيه الأخير. من لديه نشاط (منشور أو تعليق) لا يُحذف ولا يصله هذا التسلسل. زر «تنبيه» يدوي لحالات خاصة.
      </p>
      {error && <p className="text-sm text-red-600 mb-2">{error}</p>}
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

      <div className="mt-5 pt-4 border-t border-gray-100">
        <h2 className="font-bold mb-1">حسابات مؤكَّدة خاملة</h2>
        <div className="flex items-center gap-2 mb-2 text-sm">
          <span>لم تدخل منذ:</span>
          <select className="border border-gray-300 rounded-xl px-2 py-1" value={quietDays} onChange={(e) => setQuietDays(Number(e.target.value))}>
            {[30, 60, 90, 180, 365].map((d) => <option key={d} value={d}>{d} يوماً</option>)}
          </select>
          <span className="font-bold">{quiet.length}</span>
          <span className="text-gray-500">من {ve.length}</span>
          {quiet.length > 0 && <Btn onClick={() => setShowQuiet((v) => !v)}>{showQuiet ? 'إخفاء' : 'عرض'}</Btn>}
        </div>
        <p className="text-xs text-gray-500">آخر نشاط = أحدث نشر أو تعليق أو إعجاب أو متابعة أو تصويت أو دخول. للمعلومة فقط: لا يُحذف شيء تلقائياً.</p>
        {showQuiet && (
          <ul className="divide-y divide-gray-100 mt-2">
            {quiet.slice(0, 50).map((v, i) => (
              <li key={i} className="py-1.5 text-sm flex justify-between gap-2">
                <span className="truncate" dir="ltr">{v.email}</span>
                <span className="text-xs text-gray-500 shrink-0">آخر نشاط {ago(v.last_active)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
