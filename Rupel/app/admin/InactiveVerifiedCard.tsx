'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Btn, Card, fmtDate } from './ui';

type R = { id: string; username: string; email: string; last_sign_in_at: string | null; last_post: string | null; last_active: string };

// Verified accounts with no sign-in and no post for N months: the admin decides to revoke the badge or keep it.
export default function InactiveVerifiedCard() {
  const [months, setMonths] = useState(6);
  const [rows, setRows] = useState<R[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (m: number) => {
    setError('');
    const r = await supabase.rpc('admin_inactive_verified', { p_months: m });
    if (r.error) { setError(r.error.message); return; }
    setRows((r.data as R[]) || []);
  }, []);
  useEffect(() => { load(months); }, [load, months]);

  const act = async (fn: () => PromiseLike<{ error: { message: string } | null }>) => {
    setBusy(true); setError('');
    const r = await fn();
    setBusy(false);
    if (r.error) { setError(r.error.message); return; }
    load(months);
  };

  return (
    <Card>
      <h2 className="font-bold mb-1">حسابات موثقة غير نشطة</h2>
      <p className="text-xs text-gray-500 mb-3">حسابات موثقة لم تسجّل دخولاً ولم تنشر خلال المدة المحددة. تقرر أنت: سحب الشارة (يصل صاحبها إشعار) أو الإبقاء عليها (يغيب الحساب عن القائمة مدة مماثلة). الحسابات الرسمية وحساب المؤسس لا تظهر هنا.</p>
      <div className="flex items-center gap-2 mb-3 text-sm">
        <span>المدة:</span>
        <select className="border border-gray-300 rounded-xl px-2 py-1" value={months} onChange={(e) => setMonths(Number(e.target.value))}>
          {[3, 6, 9, 12].map((m) => <option key={m} value={m}>{m} أشهر</option>)}
        </select>
      </div>
      {error && <p className="text-sm text-red-600 mb-2" dir="ltr">{error}</p>}
      {rows.length === 0 && !error && <p className="text-sm text-gray-500">لا حسابات تستدعي المراجعة.</p>}
      {rows.map((u) => (
        <div key={u.id} className="py-2 border-b border-gray-100 text-sm">
          <b dir="ltr">@{String(u.username).replace(/^@+/, '') || '—'}</b>
          <p className="text-xs text-gray-500">آخر دخول {fmtDate(u.last_sign_in_at)} · آخر منشور {fmtDate(u.last_post)}</p>
          <div className="flex gap-2 mt-2">
            <Btn kind="danger" disabled={busy} onClick={() => act(() => supabase.rpc('admin_set_verified', { p_user: u.id, p_verified: false }))}>سحب الشارة</Btn>
            <Btn disabled={busy} onClick={() => act(() => supabase.rpc('admin_keep_verified', { p_user: u.id }))}>إبقاء</Btn>
          </div>
        </div>
      ))}
    </Card>
  );
}
