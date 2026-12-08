'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Btn, Card, inputCls } from './ui';

type C = { slug: string; name_ku: string; name_so: string; emoji: string; kind: string; members: number };

export default function CommunitiesCard() {
  const [list, setList] = useState<C[]>([]);
  const [f, setF] = useState({ slug: '', ku: '', so: '', emoji: '💬', kind: 'topic' });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const r = await supabase.rpc('communities_list');
    if (r.error) setMsg(r.error.message + ' (شغّل communities.sql)');
    else setList((r.data || []) as C[]);
  };
  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    const slug = f.slug.trim().toLowerCase();
    if (!/^[a-z0-9_]{2,30}$/.test(slug) || !f.ku.trim() || !f.so.trim()) return setMsg('الاسم المختصر: حروف لاتينية صغيرة وأرقام و_ فقط (2–30)، والاسمان مطلوبان.');
    setBusy(true);
    const r = await supabase.rpc('admin_community_save', { p_slug: slug, p_ku: f.ku, p_so: f.so, p_emoji: f.emoji, p_kind: f.kind, p_sort: 100 });
    setBusy(false);
    if (r.error) return setMsg(r.error.message);
    setF({ slug: '', ku: '', so: '', emoji: '💬', kind: 'topic' });
    setMsg('تم الحفظ ✓');
    load();
  };
  const del = async (slug: string) => {
    if (!window.confirm('حذف المجتمع #' + slug + '؟ (المنشورات تبقى، وتُحذف عضويات المنضمين فقط)')) return;
    setBusy(true);
    const r = await supabase.rpc('admin_community_delete', { p_slug: slug });
    setBusy(false);
    if (r.error) return setMsg(r.error.message);
    load();
  };

  return (
    <Card>
      <h2 className="font-bold mb-1">المجتمعات</h2>
      <p className="text-xs text-gray-500 mb-3">كل مجتمع وسم (#اسم). المنشورات التي تحمل الوسم تظهر في صفحته. إضافة باسم مختصر موجود تعدّل المجتمع.</p>
      <div className="grid sm:grid-cols-5 gap-2 mb-3">
        <input dir="ltr" className={inputCls} placeholder="slug مثل hewler" value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value })} />
        <input dir="ltr" className={inputCls} placeholder="Kurmancî" value={f.ku} onChange={(e) => setF({ ...f, ku: e.target.value })} />
        <input dir="rtl" className={inputCls} placeholder="سۆرانی" value={f.so} onChange={(e) => setF({ ...f, so: e.target.value })} />
        <input className={inputCls} placeholder="🙂" value={f.emoji} onChange={(e) => setF({ ...f, emoji: e.target.value })} />
        <select className={inputCls} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
          <option value="topic">موضوع</option>
          <option value="city">مدينة/إقليم في كوردستان</option>
          <option value="abroad">خارج كوردستان</option>
        </select>
      </div>
      <Btn kind="primary" disabled={busy} onClick={save}>حفظ</Btn>
      <div className="mt-4 divide-y divide-gray-100">
        {list.map((c) => (
          <div key={c.slug} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span dir="auto">{c.emoji} {c.name_ku} · {c.name_so} <span className="text-gray-400">#{c.slug} · {Number(c.members)}</span></span>
            <Btn kind="danger" disabled={busy} onClick={() => del(c.slug)}>حذف</Btn>
          </div>
        ))}
      </div>
      {msg && <p className="text-sm mt-2" dir="auto">{msg}</p>}
    </Card>
  );
}
