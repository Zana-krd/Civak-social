'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Badge, Btn, Card, Field, fmtDate, inputCls } from './ui';

type W = { id: string; email: string; lang: string; status: string; created_at: string; accepted_at: string | null; batch: string | null };
type Inv = { code: string; label: string; batch: string | null; created_at: string; revoked: boolean; used_by: string | null; used_at: string | null; used_name: string | null };

export default function WaitlistTab() {
  const [open, setOpen] = useState<boolean | null>(null);
  const [wl, setWl] = useState<W[]>([]);
  const [inv, setInv] = useState<Inv[]>([]);
  const [sel, setSel] = useState<string[]>([]);
  const [batch, setBatch] = useState('');
  const [label, setLabel] = useState('');
  const [invBatch, setInvBatch] = useState('founding-1');
  const [firstN, setFirstN] = useState('10');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [copyBox, setCopyBox] = useState('');

  const load = useCallback(async () => {
    const s = await supabase.rpc('site_settings_public');
    if (!s.error && s.data) setOpen((s.data as any).signups_open !== false);
    const w = await supabase.rpc('admin_waitlist_list');
    if (w.error) setError(w.error.message); else { setError(''); setWl((w.data as W[]) || []); }
    const i = await supabase.rpc('admin_invite_list');
    if (!i.error) setInv((i.data as Inv[]) || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const link = (code: string) => `${window.location.origin}/join/${code}`;
  const copy = async (t: string) => { try { await navigator.clipboard.writeText(t); setMsg('تم النسخ.'); } catch { setCopyBox(t); } };

  const setGate = async (v: boolean) => {
    setBusy(true); setMsg('');
    const r = await supabase.rpc('admin_set_setting', { p_key: 'signups_open', p_value: v });
    setBusy(false);
    if (r.error) setError(r.error.message); else { setOpen(v); setMsg(v ? 'التسجيل مفتوح للجميع.' : 'تم إغلاق الموقع: تظهر صفحة «قريباً».'); }
  };

  const createInvite = async () => {
    setBusy(true); setMsg(''); setError('');
    const r = await supabase.rpc('admin_invite_create', { p_label: label, p_batch: invBatch });
    setBusy(false);
    if (r.error) { setError(r.error.message); return; }
    const l = link(String(r.data));
    setLabel('');
    setMsg('أُنشئ الرابط: ' + l);
    await copy(l);
    load();
  };

  const revoke = async (code: string) => {
    const r = await supabase.rpc('admin_invite_revoke', { p_code: code });
    if (r.error) setError(r.error.message); else load();
  };

  const pickFirst = () => {
    const n = Math.max(0, parseInt(firstN, 10) || 0);
    setSel(wl.filter((x) => x.status === 'waiting').slice(0, n).map((x) => x.id));
  };

  const accept = async () => {
    if (!sel.length) return;
    setBusy(true); setMsg(''); setError(''); setCopyBox('');
    const r = await supabase.rpc('admin_waitlist_accept', { p_ids: sel, p_batch: batch });
    if (r.error) { setBusy(false); setError(r.error.message); return; }
    const items = ((r.data as { email: string; lang: string }[]) || []);
    setSel([]);
    let note = `قُبل ${items.length}.`;
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch('/api/waitlist-notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token || ''}` },
        body: JSON.stringify({ items }),
      });
      const j = await res.json();
      if (j.ok) note += ` أُرسل بريد لـ ${j.sent}` + (j.failed?.length ? `، وفشل: ${j.failed.join(', ')} (السبب: ${j.reason || 'غير معروف'})` : '.');
      else { note += ` لم يُرسل بريد تلقائي (${j.error === 'not_configured' ? `المتغيّرات الناقصة في Vercel: ${(j.missing || []).join(', ')}. صحّح الاسم وأعد النشر` : j.error || 'خطأ غير معروف'}): انسخ العناوين وأبلغهم بنفسك.`; setCopyBox(items.map((x) => x.email).join('\n')); }
    } catch { setCopyBox(items.map((x) => x.email).join('\n')); }
    setBusy(false); setMsg(note); load();
  };

  const del = async (id: string) => {
    const r = await supabase.rpc('admin_waitlist_delete', { p_id: id });
    if (r.error) setError(r.error.message); else load();
  };

  const unaccept = async (id: string) => {
    const r = await supabase.rpc('admin_waitlist_unaccept', { p_id: id });
    if (r.error) setError(r.error.message); else { setMsg('أُعيد إلى قائمة الانتظار.'); load(); }
  };

  const resend = async (x: W) => {
    setMsg(''); setError('');
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch('/api/waitlist-notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token || ''}` },
        body: JSON.stringify({ items: [{ email: x.email, lang: x.lang }] }),
      });
      const j = await res.json();
      if (j.ok && j.sent) setMsg(`أُرسل البريد إلى ${x.email}.`);
      else setError(`لم يُرسل: ${j.reason || (j.error === 'not_configured' ? `المتغيّرات الناقصة في Vercel: ${(j.missing || []).join(', ')}` : j.error) || 'خطأ غير معروف'}`);
    } catch { setError('تعذّر الاتصال بخدمة البريد.'); }
  };

  const waiting = wl.filter((x) => x.status === 'waiting');
  const accepted = wl.filter((x) => x.status === 'accepted');

  return (
    <div className="space-y-4">
      {(error || msg) && (
        <div
          className={`fixed bottom-4 inset-x-4 z-50 mx-auto max-w-xl rounded-2xl px-4 py-3 text-sm font-semibold shadow-lg flex items-start gap-3 ${error ? 'bg-red-600 text-white' : 'bg-green-700 text-white'}`}
          dir="rtl"
        >
          <span className="flex-1 break-all">{error || msg}</span>
          <button type="button" className="shrink-0 font-bold" onClick={() => { setError(''); setMsg(''); }}>✕</button>
        </div>
      )}
      {copyBox && <textarea readOnly value={copyBox} rows={4} className={inputCls} onFocus={(e) => e.currentTarget.select()} />}

      <Card>
        <div className="font-bold mb-1">حالة الموقع</div>
        <p className="text-sm text-gray-600 mb-3">
          {open === null ? '…' : open ? 'التسجيل مفتوح للجميع.' : 'الموقع مغلق أمام العامة: تظهر صفحة «قريباً»، ويدخل فقط أصحاب الحسابات والمدعوون والمقبولون.'}
        </p>
        {open === false
          ? <Btn disabled={busy} onClick={() => setGate(true)}>فتح التسجيل للجميع</Btn>
          : <Btn kind="dangerSolid" disabled={busy} onClick={() => setGate(false)}>إغلاق الموقع (صفحة قريباً)</Btn>}
      </Card>

      <Card>
        <div className="font-bold mb-1">روابط الدعوة الفردية</div>
        <p className="text-sm text-gray-600 mb-3">كل رابط يُستعمل مرة واحدة لشخص واحد، ويتجاوز قائمة الانتظار.</p>
        <div className="grid grid-cols-2 gap-2 mb-3">
          <Field label="اسم الشخص (للتذكير)"><input className={inputCls} value={label} onChange={(e) => setLabel(e.target.value)} /></Field>
          <Field label="الدفعة"><input className={inputCls} value={invBatch} onChange={(e) => setInvBatch(e.target.value)} dir="ltr" /></Field>
        </div>
        <Btn kind="primary" disabled={busy} onClick={createInvite}>إنشاء رابط ونسخه</Btn>
        <div className="mt-4 space-y-2">
          {inv.length === 0 && <p className="text-sm text-gray-500">لا توجد روابط بعد.</p>}
          {inv.map((x) => (
            <div key={x.code} className="flex items-center justify-between gap-2 border border-gray-200 rounded-xl p-2 text-sm">
              <div className="min-w-0">
                <div className="font-semibold truncate">{x.label || '—'} {x.batch && <Badge>{x.batch}</Badge>}</div>
                <div className="text-xs text-gray-500" dir="ltr">{x.code} · {fmtDate(x.created_at)}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {x.used_by ? <Badge tone="green">استُعمل{x.used_name ? ` @${x.used_name}` : ''}</Badge>
                  : x.revoked ? <Badge tone="red">موقوف</Badge>
                  : <><Btn onClick={() => copy(link(x.code))}>نسخ</Btn><Btn kind="danger" onClick={() => revoke(x.code)}>إيقاف</Btn></>}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <div className="font-bold mb-1">قائمة الانتظار ({waiting.length} ينتظر · {accepted.length} مقبول)</div>
        <div className="flex flex-wrap items-end gap-2 mb-3">
          <Field label="أول كم شخصاً"><input className={inputCls + ' w-24'} value={firstN} onChange={(e) => setFirstN(e.target.value)} inputMode="numeric" /></Field>
          <Btn onClick={pickFirst}>تحديد الأوائل</Btn>
          <Field label="اسم الدفعة"><input className={inputCls + ' w-40'} value={batch} onChange={(e) => setBatch(e.target.value)} dir="ltr" placeholder="batch-2" /></Field>
          <Btn kind="primary" disabled={busy || !sel.length} onClick={accept}>قبول المحدّدين ({sel.length})</Btn>
        </div>
        <div className="space-y-1">
          {waiting.length === 0 && <p className="text-sm text-gray-500">لا أحد ينتظر.</p>}
          {waiting.map((x) => (
            <label key={x.id} className="flex items-center gap-2 border border-gray-200 rounded-xl p-2 text-sm">
              <input type="checkbox" checked={sel.includes(x.id)} onChange={(e) => setSel((p) => (e.target.checked ? [...p, x.id] : p.filter((i) => i !== x.id)))} />
              <span className="flex-1 min-w-0 truncate" dir="ltr">{x.email}</span>
              <Badge>{x.lang === 'so' ? 'سوراني' : 'كرمانجي'}</Badge>
              <span className="text-xs text-gray-500">{fmtDate(x.created_at)}</span>
              <button type="button" className="text-red-600 text-xs" onClick={(e) => { e.preventDefault(); del(x.id); }}>حذف</button>
            </label>
          ))}
        </div>
        {accepted.length > 0 && (
          <details className="mt-3">
            <summary className="text-sm font-semibold cursor-pointer">المقبولون ({accepted.length})</summary>
            <div className="mt-2 space-y-1">
              {accepted.map((x) => (
                <div key={x.id} className="flex flex-wrap items-center gap-2 text-sm border border-gray-100 rounded-xl p-2">
                  <span className="flex-1 truncate" dir="ltr">{x.email}</span>
                  {x.batch && <Badge>{x.batch}</Badge>}
                  <span className="text-xs text-gray-500">{fmtDate(x.accepted_at)}</span>
                  <Btn onClick={() => resend(x)}>إعادة إرسال</Btn>
                  <Btn onClick={() => unaccept(x.id)}>إرجاع للانتظار</Btn>
                  <button type="button" className="text-red-600 text-xs" onClick={() => del(x.id)}>حذف</button>
                </div>
              ))}
            </div>
          </details>
        )}
      </Card>
    </div>
  );
}
