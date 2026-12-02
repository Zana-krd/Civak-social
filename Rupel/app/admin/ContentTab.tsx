'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Badge, Btn, Card, fmtDate, inputCls } from './ui';

type P = { id: number; post_id: string; author_handle: string | null; content: string | null; ends_at: string; active: boolean; impressions: number };
type C = { id: string; post_id: string | null; author_handle: string; content: string; image_url: string | null; created_at: string; extra: number };

export default function ContentTab({ initialKind = 'post' }: { initialKind?: 'post' | 'comment' }) {
  const [kind, setKind] = useState<'post' | 'comment'>(initialKind);
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<C[]>([]);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [promos, setPromos] = useState<P[]>([]);
  const [promoFor, setPromoFor] = useState<string | null>(null);
  const [days, setDays] = useState(3);
  const [reason, setReason] = useState('');

  const load = useCallback(async (k: 'post' | 'comment', query: string) => {
    setError('');
    const r = await supabase.rpc('admin_content', { p_kind: k, p_query: query, p_limit: 50 });
    if (r.error) { setError(r.error.message); return; }
    setRows((r.data as C[]) || []);
  }, []);
  const loadPromos = useCallback(async () => {
    const r = await supabase.rpc('admin_promotions');
    if (r.error) { setError(r.error.message); return; }
    setPromos((r.data as P[]) || []);
  }, []);
  useEffect(() => { load(initialKind, ''); loadPromos(); }, [load, loadPromos, initialKind]);

  const promote = async (c: C) => {
    setBusy(true);
    const r = await supabase.rpc('admin_promote_post', { p_post: c.id, p_days: days });
    setBusy(false);
    setPromoFor(null);
    if (r.error) { setError(r.error.message); return; }
    loadPromos();
  };
  const stopPromo = async (id: number) => {
    setBusy(true);
    const r = await supabase.rpc('admin_stop_promotion', { p_id: id });
    setBusy(false);
    if (r.error) { setError(r.error.message); return; }
    loadPromos();
  };
  const pinPost = async (c: C) => {
    setBusy(true);
    const r = await supabase.rpc('admin_pin_post', { p_post: c.id, p_pinned: true });
    setBusy(false);
    setError(r.error ? (r.error.message === 'max_3_pins' ? 'الحد الأقصى 3 منشورات مثبتة (ألغِ تثبيت أحدها من تبويب الحسابات الرسمية).' : r.error.message) : '');
  };
  const isLive = (p: P) => p.active && new Date(p.ends_at).getTime() > Date.now();

  const del = async (c: C) => {
    setBusy(true);
    const r = await supabase.rpc('admin_delete_content', { p_type: kind, p_id: c.id, p_reason: reason.trim() || null });
    setBusy(false);
    setConfirm(null);
    setReason('');
    if (r.error) { setError(r.error.message); return; }
    load(kind, q);
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        {(['post', 'comment'] as const).map((k) => (
          <button key={k} type="button" onClick={() => { setKind(k); load(k, q); }}
            className={`px-4 h-9 rounded-full text-sm font-semibold border ${kind === k ? 'bg-amber-400 border-amber-400' : 'bg-white border-gray-200'}`}>
            {k === 'post' ? 'المنشورات' : 'التعليقات'}
          </button>
        ))}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); load(kind, q); }} className="flex gap-2">
        <input className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث في النص أو في الكاتب" />
        <Btn kind="primary" onClick={() => load(kind, q)}>بحث</Btn>
      </form>
      {error && <p className="text-sm text-red-600" dir="ltr">{error}</p>}
      {kind === 'post' && promos.length > 0 && (
        <Card>
          <h3 className="font-bold text-sm mb-2">المنشورات المروَّجة</h3>
          <div className="space-y-2">
            {promos.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center gap-2 text-xs border-b border-gray-100 pb-2">
                <b dir="ltr">{p.author_handle || '—'}</b>
                <span className="text-gray-500 truncate max-w-[14rem]" dir="auto">{p.content}</span>
                <Badge>{isLive(p) ? 'فعّال' : 'منتهٍ'}</Badge>
                <span className="text-gray-400" dir="ltr">→ {fmtDate(p.ends_at)}</span>
                <span className="text-gray-500">{p.impressions} ظهور</span>
                {isLive(p) && <Btn kind="danger" disabled={busy} onClick={() => stopPromo(p.id)}>إيقاف</Btn>}
              </div>
            ))}
          </div>
        </Card>
      )}
      {rows.length === 0 && !error && <p className="text-gray-500">لا نتائج.</p>}
      {rows.map((c) => (
        <Card key={c.id}>
          <div className="flex flex-wrap items-center gap-2 text-xs mb-2">
            <b dir="ltr" className="text-sm">{c.author_handle}</b>
            <span className="text-gray-400" dir="ltr">{fmtDate(c.created_at)}</span>
            {kind === 'post' && <Badge>{c.extra} تعليق</Badge>}
          </div>
          <p className="bg-gray-50 border border-gray-100 rounded-xl p-3 text-sm whitespace-pre-wrap break-words mb-2">{c.content}</p>
          {c.image_url && <img src={c.image_url} alt="" className="max-h-40 rounded-xl border border-gray-100 mb-2" />}
          {confirm === c.id ? (
            <div className="space-y-2">
              <input className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200}
                placeholder="سبب الحذف (اختياري، يظهر لصاحب المحتوى)" />
              <div className="flex gap-2">
                <Btn kind="dangerSolid" disabled={busy} onClick={() => del(c)}>تأكيد الحذف النهائي</Btn>
                <Btn onClick={() => { setConfirm(null); setReason(''); }}>إلغاء</Btn>
              </div>
            </div>
          ) : promoFor === c.id ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm">مدة الترويج:</span>
              <select className={inputCls + ' !w-auto'} value={days} onChange={(e) => setDays(Number(e.target.value))}>
                {[1, 3, 7, 14, 30].map((d) => <option key={d} value={d}>{d} يوم</option>)}
              </select>
              <Btn kind="primary" disabled={busy} onClick={() => promote(c)}>تأكيد الترويج</Btn>
              <Btn onClick={() => setPromoFor(null)}>إلغاء</Btn>
            </div>
          ) : (
            <div className="flex gap-2">
              {kind === 'post' && <Btn kind="primary" onClick={() => setPromoFor(c.id)}>ترويج</Btn>}
              {kind === 'post' && <Btn disabled={busy} onClick={() => pinPost(c)}>تثبيت في الخلاصة</Btn>}
              <Btn kind="danger" onClick={() => setConfirm(c.id)}>حذف</Btn>
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}
