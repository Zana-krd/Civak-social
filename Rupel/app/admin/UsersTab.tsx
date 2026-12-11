'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Badge, Btn, Card, Field, fmtDate, inputCls } from './ui';

type U = {
  id: string; username: string; email: string; created_at: string; last_sign_in_at: string | null;
  posts: number; comments: number; is_admin: boolean; banned: boolean; ban_until: string | null; ban_reason: string | null; hidden: boolean; verified: boolean; official: boolean; no_tier: boolean; founder: boolean; friend: boolean;
};

export default function UsersTab() {
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<U[]>([]);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<{ id: string; mode: 'ban' | 'delete' } | null>(null);
  const [days, setDays] = useState('7');
  const [reason, setReason] = useState('');
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [founderId, setFounderId] = useState<string | null>(null);
  useEffect(() => { supabase.rpc('admin_founder_id').then((r) => { if (!r.error && r.data) setFounderId(String(r.data)); }); }, []);

  const load = useCallback(async (query: string) => {
    setError('');
    const r = await supabase.rpc('admin_users', { p_query: query, p_limit: 50 });
    if (r.error) { setError(r.error.message); return; }
    setRows((r.data as U[]) || []);
  }, []);
  useEffect(() => { load(''); }, [load]);

  const run = async (fn: () => PromiseLike<{ error: { message: string } | null }>) => {
    setBusy(true);
    setError('');
    const r = await fn();
    setBusy(false);
    if (r.error) { setError(r.error.message); return; }
    setOpen(null); setReason(''); setTyped('');
    load(q);
  };

  return (
    <div className="space-y-3">
      <form onSubmit={(e) => { e.preventDefault(); load(q); }} className="flex gap-2">
        <input className={inputCls} dir="ltr" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث باسم المستخدم أو البريد" />
        <Btn kind="primary" onClick={() => load(q)}>بحث</Btn>
      </form>
      {error && <p className="text-sm text-red-600" dir="ltr">{error}</p>}
      {rows.length === 0 && !error && <p className="text-gray-500">لا نتائج.</p>}

      {rows.map((u) => (
        <Card key={u.id}>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <b dir="ltr">@{String(u.username).replace(/^@+/, '') || '—'}</b>
            {u.is_admin && <Badge tone="dark">مشرف</Badge>}
            {u.hidden && <Badge>مخفي من الاكتشاف</Badge>}
            {u.official && <Badge tone="amber">حساب رسمي</Badge>}
            {u.no_tier && <Badge>المستوى مخفي</Badge>}
            {u.founder && <Badge tone="dark">مؤسس</Badge>}
            {u.friend && <Badge tone="amber">Hevalê Rûpelê</Badge>}
            {u.verified && !u.official && <Badge tone="amber">موثّق</Badge>}
            {u.banned && <Badge tone="red">{u.ban_until ? `موقوف حتى ${fmtDate(u.ban_until)}` : 'موقوف نهائياً'}</Badge>}
          </div>
          <p className="text-sm text-gray-600" dir="ltr">{u.email}</p>
          <p className="text-xs text-gray-500 mt-1">
            انضم {fmtDate(u.created_at)} · آخر دخول {fmtDate(u.last_sign_in_at)} · {u.posts} منشور · {u.comments} تعليق
          </p>
          {u.ban_reason && <p className="text-xs text-red-700 mt-1">السبب: {u.ban_reason}</p>}

          <div className="mt-3 flex flex-wrap gap-2">
            {!u.official && (
              <Btn disabled={busy} onClick={() => run(() => supabase.rpc('admin_set_verified', { p_user: u.id, p_verified: !u.verified }))}>
                {u.verified ? 'سحب التوثيق' : 'منح التوثيق'}
              </Btn>
            )}
            {!u.official && (
              <Btn disabled={busy} onClick={() => run(() => supabase.rpc('admin_set_friend', { p_user: u.id, p_value: !u.friend }))}>
                {u.friend ? 'إزالة «Hevalê Rûpelê»' : 'منح «Hevalê Rûpelê»'}
              </Btn>
            )}
            {founderId === u.id && (
              <Btn disabled={busy} onClick={() => run(() => supabase.rpc('admin_set_founder', { p_user: u.id, p_value: !u.founder }))}>
                {u.founder ? 'إزالة وسم المؤسس' : 'وسم المؤسس'}
              </Btn>
            )}
            {!u.official && (
              <Btn disabled={busy} onClick={() => run(() => supabase.rpc('admin_set_no_tier', { p_user: u.id, p_value: !u.no_tier }))}>
                {u.no_tier ? 'إظهار المستوى' : 'إخفاء المستوى'}
              </Btn>
            )}
            <Btn disabled={busy} onClick={() => run(() => supabase.rpc('admin_set_hidden', { p_user: u.id, p_hidden: !u.hidden }))}>
              {u.hidden ? 'إظهار في الاقتراحات والبحث' : 'إخفاء من الاقتراحات والبحث'}
            </Btn>
          </div>

          {!u.is_admin && (
            <div className="flex flex-wrap gap-2 mt-3">
              {u.banned ? (
                <Btn disabled={busy} onClick={() => run(() => supabase.rpc('admin_unban', { p_user: u.id }))}>رفع الإيقاف</Btn>
              ) : (
                <Btn onClick={() => setOpen({ id: u.id, mode: 'ban' })}>إيقاف</Btn>
              )}
              <Btn kind="danger" onClick={() => setOpen({ id: u.id, mode: 'delete' })}>حذف الحساب</Btn>
            </div>
          )}

          {open?.id === u.id && open.mode === 'ban' && (
            <div className="mt-3 p-3 bg-gray-50 rounded-xl space-y-2">
              <p className="text-xs text-gray-600">الموقوف يستطيع القراءة فقط، ولا ينشر ولا يعلّق ولا يتابع.</p>
              <Field label="المدة">
                <select className={inputCls} value={days} onChange={(e) => setDays(e.target.value)}>
                  <option value="1">يوم</option><option value="7">7 أيام</option><option value="30">30 يوماً</option><option value="">نهائياً</option>
                </select>
              </Field>
              <Field label="السبب (اختياري)"><input className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
              <div className="flex gap-2">
                <Btn kind="dangerSolid" disabled={busy} onClick={() => run(() => supabase.rpc('admin_ban', { p_user: u.id, p_days: days ? Number(days) : null, p_reason: reason }))}>تأكيد الإيقاف</Btn>
                <Btn onClick={() => setOpen(null)}>إلغاء</Btn>
              </div>
            </div>
          )}
          {open?.id === u.id && open.mode === 'delete' && (
            <div className="mt-3 p-3 bg-red-50 rounded-xl space-y-2">
              <p className="text-sm text-red-800">حذف نهائي للحساب وكل منشوراته وتعليقاته ولا يمكن التراجع. اكتب اسم المستخدم للتأكيد:</p>
              <input className={inputCls} dir="ltr" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={String(u.username).replace(/^@+/, '')} />
              <div className="flex gap-2">
                <Btn kind="dangerSolid" disabled={busy || typed.trim().toLowerCase() !== String(u.username).replace(/^@+/, '').toLowerCase()} onClick={() => run(() => supabase.rpc('admin_delete_user', { p_user: u.id }))}>حذف نهائي</Btn>
                <Btn onClick={() => setOpen(null)}>إلغاء</Btn>
              </div>
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}
