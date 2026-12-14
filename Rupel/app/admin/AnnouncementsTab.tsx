'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Badge, Btn, Card, Field, fmtDate, inputCls, toIso, toLocalInput } from './ui';

type A = {
  id: number; title_ku: string | null; title_so: string | null; body_ku: string | null; body_so: string | null;
  level: string; link_url: string | null; starts_at: string; ends_at: string | null; active: boolean;
};
const TONE: Record<string, string> = {
  info: 'bg-sky-500/10 border-sky-500/40',
  warning: 'bg-amber-500/10 border-amber-500/50',
  success: 'bg-emerald-500/10 border-emerald-500/40',
};
// Same look as the real notice bar at the top of the app (dark theme), in both languages.
function NoticePreview({ f }: { f: { title_ku: string; title_so: string; body_ku: string; body_so: string; level: string; link_url: string } }) {
  const [lng, setLng] = useState<'ku' | 'so'>('ku');
  const title = lng === 'ku' ? f.title_ku : f.title_so;
  const body = lng === 'ku' ? f.body_ku : f.body_so;
  return (
    <div className="rounded-2xl bg-gray-950 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[11px] text-gray-500">معاينة كما سيراها الأعضاء أعلى التطبيق</span>
        <span className="flex gap-1">
          {([['ku', 'Kurmancî'], ['so', 'سۆرانی']] as const).map(([k, l]) => (
            <button key={k} type="button" onClick={() => setLng(k)} className={`px-2.5 h-7 rounded-full text-[11px] font-semibold border ${lng === k ? 'bg-amber-400 border-amber-400 text-gray-900' : 'border-gray-700 text-gray-300'}`}>{l}</button>
          ))}
        </span>
      </div>
      <div className={`rounded-2xl border px-4 py-3 text-sm text-gray-100 flex gap-3 ${TONE[f.level] || TONE.info}`}>
        <div className="flex-1 min-w-0" dir={lng === 'so' ? 'rtl' : 'ltr'}>
          {title ? <p className="font-semibold">{title}</p> : <p className="font-semibold text-gray-500">{lng === 'ku' ? 'Sernav' : 'ناونیشان'}</p>}
          {body && <p className="text-gray-300 mt-0.5 whitespace-pre-wrap break-words">{body}</p>}
          {f.link_url && <span className="inline-block mt-1 text-xs font-semibold text-amber-400">{lng === 'ku' ? 'Zêdetir' : 'زیاتر'}</span>}
        </div>
        <span className="shrink-0 text-gray-400 self-start">✕</span>
      </div>
      {!(lng === 'ku' ? f.title_ku || f.body_ku : f.title_so || f.body_so) && <p className="text-[11px] text-amber-400">لا نص بهذه اللغة: سيرى أعضاؤها نص اللغة الأخرى.</p>}
    </div>
  );
}

const EMPTY = { id: null as number | null, title_ku: '', title_so: '', body_ku: '', body_so: '', level: 'info', link_url: '', ends_at: '', active: true };
const LEVELS: Record<string, string> = { info: 'معلومة', warning: 'تنبيه', success: 'خبر سار' };

export default function AnnouncementsTab() {
  const [rows, setRows] = useState<A[]>([]);
  const [f, setF] = useState(EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<number | null>(null);

  const load = useCallback(async () => {
    const r = await supabase.rpc('admin_announcements');
    if (r.error) { setError(r.error.message); return; }
    setRows((r.data as A[]) || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async () => {
    setError('');
    if (!(f.title_ku || f.title_so || f.body_ku || f.body_so)) { setError('اكتب عنواناً أو نصاً بإحدى اللغتين.'); return; }
    setBusy(true);
    const r = await supabase.rpc('admin_save_announcement', {
      p_id: f.id, p_title_ku: f.title_ku, p_title_so: f.title_so, p_body_ku: f.body_ku, p_body_so: f.body_so,
      p_level: f.level, p_link_url: f.link_url, p_ends_at: toIso(f.ends_at), p_active: f.active,
    });
    setBusy(false);
    if (r.error) { setError(r.error.message); return; }
    setF(EMPTY);
    load();
  };
  const edit = (a: A) => setF({ id: a.id, title_ku: a.title_ku || '', title_so: a.title_so || '', body_ku: a.body_ku || '', body_so: a.body_so || '', level: a.level, link_url: a.link_url || '', ends_at: toLocalInput(a.ends_at), active: a.active });
  const del = async (id: number) => {
    const r = await supabase.rpc('admin_delete_announcement', { p_id: id });
    setConfirm(null);
    if (r.error) setError(r.error.message); else load();
  };
  const toggle = async (a: A) => {
    await supabase.rpc('admin_save_announcement', {
      p_id: a.id, p_title_ku: a.title_ku || '', p_title_so: a.title_so || '', p_body_ku: a.body_ku || '', p_body_so: a.body_so || '',
      p_level: a.level, p_link_url: a.link_url || '', p_ends_at: a.ends_at, p_active: !a.active,
    });
    load();
  };
  const set = (k: keyof typeof EMPTY, v: string | boolean) => setF((p) => ({ ...p, [k]: v }));

  return (
    <div className="space-y-4">
      <Card>
        <h2 className="font-bold mb-3">{f.id ? 'تعديل إعلان' : 'إعلان رسمي جديد'}</h2>
        <p className="text-xs text-gray-500 mb-3">يظهر كشريط أعلى الموقع لكل المستخدمين، بلغة واجهتهم، حتى تاريخ الانتهاء.</p>
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="العنوان — Kurmancî"><input dir="ltr" className={inputCls} value={f.title_ku} onChange={(e) => set('title_ku', e.target.value)} /></Field>
          <Field label="العنوان — سۆرانی"><input dir="rtl" className={inputCls} value={f.title_so} onChange={(e) => set('title_so', e.target.value)} /></Field>
          <Field label="النص — Kurmancî"><textarea dir="ltr" rows={3} className={inputCls} value={f.body_ku} onChange={(e) => set('body_ku', e.target.value)} /></Field>
          <Field label="النص — سۆرانی"><textarea dir="rtl" rows={3} className={inputCls} value={f.body_so} onChange={(e) => set('body_so', e.target.value)} /></Field>
          <Field label="النوع">
            <select className={inputCls} value={f.level} onChange={(e) => set('level', e.target.value)}>
              {Object.entries(LEVELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="رابط (اختياري، يبدأ بـ https://)"><input dir="ltr" className={inputCls} value={f.link_url} onChange={(e) => set('link_url', e.target.value)} /></Field>
          <Field label="ينتهي في (اختياري)"><input type="datetime-local" className={inputCls} value={f.ends_at} onChange={(e) => set('ends_at', e.target.value)} /></Field>
          <label className="flex items-center gap-2 text-sm mt-6"><input type="checkbox" checked={f.active} onChange={(e) => set('active', e.target.checked)} /> مفعّل</label>
        </div>
        <div className="mt-3"><NoticePreview f={f} /></div>
        {error && <p className="mt-3 text-sm text-red-700" dir="ltr">{error}</p>}
        <div className="flex gap-2 mt-3">
          <Btn kind="primary" disabled={busy} onClick={save}>{f.id ? 'حفظ التعديل' : 'نشر الإعلان'}</Btn>
          {f.id && <Btn onClick={() => setF(EMPTY)}>إلغاء التعديل</Btn>}
        </div>
      </Card>

      {rows.map((a) => (
        <Card key={a.id}>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <Badge tone={a.level === 'warning' ? 'amber' : a.level === 'success' ? 'green' : 'gray'}>{LEVELS[a.level] || a.level}</Badge>
            <Badge tone={a.active ? 'green' : 'gray'}>{a.active ? 'مفعّل' : 'متوقف'}</Badge>
            <span className="text-xs text-gray-400" dir="ltr">{fmtDate(a.starts_at)} → {fmtDate(a.ends_at)}</span>
          </div>
          <p className="font-semibold" dir="auto">{a.title_ku || a.title_so}</p>
          <p className="text-sm text-gray-600" dir="auto">{a.body_ku || a.body_so}</p>
          <div className="flex flex-wrap gap-2 mt-3">
            <Btn onClick={() => edit(a)}>تعديل</Btn>
            <Btn onClick={() => toggle(a)}>{a.active ? 'إيقاف' : 'تفعيل'}</Btn>
            {confirm === a.id ? <Btn kind="dangerSolid" onClick={() => del(a.id)}>تأكيد الحذف</Btn> : <Btn kind="danger" onClick={() => setConfirm(a.id)}>حذف</Btn>}
          </div>
        </Card>
      ))}
    </div>
  );
}
