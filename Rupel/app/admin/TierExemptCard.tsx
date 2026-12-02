'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Badge, Btn, Card, inputCls } from './ui';

type U = { id: string; username: string; official: boolean; no_tier: boolean };

// Accounts that never show a level pill (Nûhatî / Çalak / Bandor): official accounts + accounts an admin exempted.
export default function TierExemptCard() {
  const [rows, setRows] = useState<U[]>([]);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await supabase.rpc('admin_users', { p_query: '', p_limit: 200 });
    if (r.error) { setError(r.error.message); return; }
    setRows(((r.data as U[]) || []).filter((u) => u.official || u.no_tier));
  }, []);
  useEffect(() => { load(); }, [load]);

  const set = async (id: string, v: boolean) => {
    setBusy(true); setError('');
    const r = await supabase.rpc('admin_set_no_tier', { p_user: id, p_value: v });
    setBusy(false);
    if (r.error) { setError(r.error.message); return; }
    load();
  };

  const add = async () => {
    const h = name.trim().replace(/^@+/, '').toLowerCase();
    if (!h) return;
    setBusy(true); setError('');
    const r = await supabase.rpc('admin_users', { p_query: h, p_limit: 50 });
    setBusy(false);
    const hit = ((r.data as U[]) || []).find((u) => String(u.username).replace(/^@+/, '').toLowerCase() === h);
    if (!hit) { setError('لا يوجد حساب بهذا الاسم.'); return; }
    setName('');
    await set(hit.id, true);
  };

  return (
    <Card>
      <h2 className="font-bold mb-1">حسابات مستثناة من المستوى</h2>
      <p className="text-xs text-gray-500 mb-3">هذه الحسابات لا يظهر عليها وسم المستوى (Nûhatî / Çalak / Bandor). الحسابات الرسمية مستثناة تلقائياً.</p>
      {error && <p className="text-sm text-red-600 mb-2" dir="ltr">{error}</p>}
      {rows.length === 0 && <p className="text-sm text-gray-500 mb-2">لا حسابات مستثناة.</p>}
      {rows.map((u) => (
        <div key={u.id} className="flex items-center justify-between gap-2 py-1 border-b border-gray-100 text-sm">
          <span dir="ltr">@{String(u.username).replace(/^@+/, '')}</span>
          {u.official ? <Badge tone="amber">رسمي (تلقائي)</Badge> : <Btn kind="danger" disabled={busy} onClick={() => set(u.id, false)}>إزالة الاستثناء</Btn>}
        </div>
      ))}
      <div className="flex gap-2 mt-3">
        <input className={inputCls} dir="ltr" value={name} onChange={(e) => setName(e.target.value)} placeholder="اسم المستخدم لإضافته" />
        <Btn kind="primary" disabled={busy || !name.trim()} onClick={add}>إضافة</Btn>
      </div>
    </Card>
  );
}
