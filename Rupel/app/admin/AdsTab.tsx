'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Badge, Btn, Card, Field, fmtDate, inputCls, toIso, toLocalInput } from './ui';

type Ad = {
  id: number; advertiser: string; title: string; body: string | null; image_url: string | null; link_url: string;
  starts_at: string; ends_at: string | null; active: boolean; max_impressions: number | null; impressions: number; clicks: number;
};
// Same look as the real sponsored card in the feed (dark app theme), so the admin sees what members will see.
function AdPreview({ f }: { f: { advertiser: string; title: string; body: string; image_url: string } }) {
  const [badImg, setBadImg] = useState(false);
  useEffect(() => { setBadImg(false); }, [f.image_url]);
  return (
    <div className="rounded-2xl bg-gray-950 p-3" dir="ltr">
      <div className="text-[11px] text-gray-500 mb-2" dir="rtl">معاينة كما سيراها الأعضاء في الخلاصة</div>
      <div className="px-1 py-3">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-md bg-gray-800 text-gray-400">Sponsor</span>
          <span className="text-xs text-gray-400" dir="auto">{f.advertiser || 'اسم المعلن'}</span>
        </div>
        <div className="block rounded-2xl overflow-hidden border border-gray-800 bg-gray-900">
          {f.image_url && /^https:\/\//.test(f.image_url) && !badImg && /* eslint-disable-next-line @next/next/no-img-element */ <img src={f.image_url} alt="" onError={() => setBadImg(true)} className="w-full max-h-64 object-cover" />}
          {f.image_url && badImg && <div className="p-3 text-xs text-red-400" dir="rtl">تعذّر تحميل الصورة، تحقق من الرابط.</div>}
          <div className="p-3">
            <p className="font-semibold text-white" dir="auto">{f.title || 'عنوان الإعلان'}</p>
            {f.body && <p className="text-sm text-gray-400 mt-1" dir="auto">{f.body}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

const EMPTY = { id: null as number | null, advertiser: '', title: '', body: '', image_url: '', link_url: '', ends_at: '', active: true, max_impressions: '' };

export default function AdsTab() {
  const [rows, setRows] = useState<Ad[]>([]);
  const [f, setF] = useState(EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<number | null>(null);

  const load = useCallback(async () => {
    const r = await supabase.rpc('admin_ads');
    if (r.error) { setError(r.error.message); return; }
    setRows((r.data as Ad[]) || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async () => {
    setError('');
    if (!f.advertiser.trim() || !f.title.trim()) { setError('اسم المعلن والعنوان مطلوبان.'); return; }
    if (!/^https:\/\//.test(f.link_url)) { setError('رابط الإعلان يجب أن يبدأ بـ https://'); return; }
    if (f.image_url && !/^https:\/\//.test(f.image_url)) { setError('رابط الصورة يجب أن يبدأ بـ https://'); return; }
    setBusy(true);
    const r = await supabase.rpc('admin_save_ad', {
      p_id: f.id, p_advertiser: f.advertiser.trim(), p_title: f.title.trim(), p_body: f.body, p_image_url: f.image_url,
      p_link_url: f.link_url.trim(), p_ends_at: toIso(f.ends_at), p_active: f.active,
      p_max_impressions: f.max_impressions ? Number(f.max_impressions) : null,
    });
    setBusy(false);
    if (r.error) { setError(r.error.message); return; }
    setF(EMPTY);
    load();
  };
  const edit = (a: Ad) => setF({ id: a.id, advertiser: a.advertiser, title: a.title, body: a.body || '', image_url: a.image_url || '', link_url: a.link_url, ends_at: toLocalInput(a.ends_at), active: a.active, max_impressions: a.max_impressions ? String(a.max_impressions) : '' });
  const del = async (id: number) => {
    const r = await supabase.rpc('admin_delete_ad', { p_id: id });
    setConfirm(null);
    if (r.error) setError(r.error.message); else load();
  };
  const toggle = async (a: Ad) => {
    await supabase.rpc('admin_save_ad', {
      p_id: a.id, p_advertiser: a.advertiser, p_title: a.title, p_body: a.body || '', p_image_url: a.image_url || '',
      p_link_url: a.link_url, p_ends_at: a.ends_at, p_active: !a.active, p_max_impressions: a.max_impressions,
    });
    load();
  };
  const set = (k: keyof typeof EMPTY, v: string | boolean) => setF((p) => ({ ...p, [k]: v }));

  return (
    <div className="space-y-4">
      <Card>
        <h2 className="font-bold mb-1">{f.id ? 'تعديل إعلان تجاري' : 'إعلان تجاري جديد'}</h2>
        <p className="text-xs text-gray-500 mb-3">يظهر في الخلاصة كل عدة منشورات بعلامة واضحة «Sponsor / پاڵپشتیکراو». لا يظهر شيء إن لم يوجد إعلان مفعّل.</p>
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="المعلن"><input className={inputCls} value={f.advertiser} onChange={(e) => set('advertiser', e.target.value)} /></Field>
          <Field label="العنوان"><input className={inputCls} value={f.title} onChange={(e) => set('title', e.target.value)} /></Field>
          <Field label="النص (اختياري)"><textarea rows={3} className={inputCls} value={f.body} onChange={(e) => set('body', e.target.value)} /></Field>
          <div className="space-y-3">
            <Field label="رابط الصورة (https://)"><input dir="ltr" className={inputCls} value={f.image_url} onChange={(e) => set('image_url', e.target.value)} /></Field>
            <Field label="رابط الوجهة (https://)"><input dir="ltr" className={inputCls} value={f.link_url} onChange={(e) => set('link_url', e.target.value)} /></Field>
          </div>
          <Field label="ينتهي في (اختياري)"><input type="datetime-local" className={inputCls} value={f.ends_at} onChange={(e) => set('ends_at', e.target.value)} /></Field>
          <Field label="حد الظهور الأقصى (اختياري)"><input type="number" min={1} className={inputCls} value={f.max_impressions} onChange={(e) => set('max_impressions', e.target.value)} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.active} onChange={(e) => set('active', e.target.checked)} /> مفعّل</label>
        </div>
        <div className="mt-3"><AdPreview f={f} /></div>
        {error && <p className="mt-3 text-sm text-red-700" dir="ltr">{error}</p>}
        <div className="flex gap-2 mt-3">
          <Btn kind="primary" disabled={busy} onClick={save}>{f.id ? 'حفظ التعديل' : 'نشر الإعلان'}</Btn>
          {f.id && <Btn onClick={() => setF(EMPTY)}>إلغاء التعديل</Btn>}
        </div>
      </Card>

      {rows.map((a) => {
        const ctr = a.impressions ? ((a.clicks / a.impressions) * 100).toFixed(1) : '0.0';
        return (
          <Card key={a.id}>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <Badge tone={a.active ? 'green' : 'gray'}>{a.active ? 'مفعّل' : 'متوقف'}</Badge>
              <b>{a.advertiser}</b>
              <span className="text-xs text-gray-400" dir="ltr">{fmtDate(a.starts_at)} → {fmtDate(a.ends_at)}</span>
            </div>
            <p className="font-semibold">{a.title}</p>
            {a.image_url && <img src={a.image_url} alt="" className="max-h-32 rounded-xl border border-gray-100 my-2" />}
            <p className="text-sm text-gray-600" dir="ltr">{a.link_url}</p>
            <p className="text-sm mt-2">مرّات الظهور: <b>{a.impressions}</b>{a.max_impressions ? ` / ${a.max_impressions}` : ''} · النقرات: <b>{a.clicks}</b> · نسبة النقر: <b>{ctr}%</b></p>
            <div className="flex flex-wrap gap-2 mt-3">
              <Btn onClick={() => edit(a)}>تعديل</Btn>
              <Btn onClick={() => toggle(a)}>{a.active ? 'إيقاف' : 'تفعيل'}</Btn>
              {confirm === a.id ? <Btn kind="dangerSolid" onClick={() => del(a.id)}>تأكيد الحذف</Btn> : <Btn kind="danger" onClick={() => setConfirm(a.id)}>حذف</Btn>}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
