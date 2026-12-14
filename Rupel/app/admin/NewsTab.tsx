'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Btn, Card, Field, inputCls } from './ui';

type Acc = { id: string; username: string; full_name: string };
type Source = { id: string; url: string; label: string | null; account_id: string; active: boolean; max_per_run: number; last_run: string | null; last_status: string | null };
type Item = { title: string; link: string; date: string | null; image: string; description: string };

const PRESETS: [string, string][] = [
  ['VOA كورمانجي', 'https://www.dengeamerika.com'],
  ['VOA سوراني', 'https://www.dengiamerika.com'],
  ['ANHA كورمانجي', 'https://hawarnews.com/kr/rss/latest-posts'],
];

async function call(body: any) {
  const { data } = await supabase.auth.getSession();
  const res = await fetch('/api/admin-news', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token || ''}` },
    body: JSON.stringify(body),
  });
  return res.json().catch(() => ({ error: 'bad_response' }));
}

// Pick news from a source (or paste one article link) and publish it from an official account.
export default function NewsTab() {
  const [accs, setAccs] = useState<Acc[]>([]);
  const [accId, setAccId] = useState('');
  const [src, setSrc] = useState('');
  const [items, setItems] = useState<Item[]>([]);
  const [sel, setSel] = useState<Record<string, boolean>>({});
  const [info, setInfo] = useState('');
  const [one, setOne] = useState('');
  const [oneTitle, setOneTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [sources, setSources] = useState<Source[]>([]);
  const [autoNote, setAutoNote] = useState('');
  const [edit, setEdit] = useState<{ id: string; label: string; url: string; accountId: string; max: number } | null>(null);

  const loadSources = async () => {
    const j = await call({ action: 'sources' });
    if (j.ok) { setSources(j.sources as Source[]); setAutoNote(''); }
    else setAutoNote(/does not exist|schema cache/i.test(String(j.error)) ? 'جدول المصادر غير موجود بعد: شغّل ملف news_sources.sql في Supabase.' : String(j.error || ''));
  };
  useEffect(() => { loadSources(); }, []);

  useEffect(() => {
    supabase.rpc('admin_official_accounts').then((r) => {
      if (!r.error && Array.isArray(r.data)) {
        setAccs(r.data as Acc[]);
        if ((r.data as Acc[])[0]) setAccId((r.data as Acc[])[0].id);
      }
    });
  }, []);

  const flash = (ok: string, err = '') => { setMsg(ok); setError(err); };

  const test = async () => {
    setBusy(true); flash('');
    setItems([]); setSel({}); setInfo('');
    const j = await call({ action: 'load', url: src });
    setBusy(false);
    if (!j.ok) {
      const tried = Array.isArray(j.tried) && j.tried.length ? ` — جُرّبت ${j.tried.length} عناوين` : '';
      return flash('', j.error === 'bad_url' ? 'العنوان غير صالح.' : `لم يُعثر على موجز أخبار يعمل لهذا الموقع${tried}. استخدم «نشر رابط خبر» أدناه.`);
    }
    setItems(j.items as Item[]);
    setInfo(`النوع: ${j.kind} — ${j.items.length} خبراً — ${j.feedUrl}`);
  };

  const publishSelected = async () => {
    const chosen = items.filter((i) => sel[i.link]);
    if (!chosen.length || !accId) return;
    setBusy(true); flash('');
    const j = await call({ action: 'publish', accountId: accId, items: chosen.map((i) => ({ title: i.title, link: i.link })) });
    setBusy(false);
    if (!j.ok) return flash('', String(j.error || 'فشل النشر'));
    setSel({});
    flash(`نُشر ${j.published}، تُجوهل ${j.skipped} (منشورة سابقاً)${j.failed?.length ? `، فشل ${j.failed.length}: ${j.failed[0]}` : ''}.`, j.failed?.length ? 'بعض العناصر لم تُنشر.' : '');
  };

  const fillOne = async () => {
    setBusy(true); flash('');
    const j = await call({ action: 'preview', url: one });
    setBusy(false);
    if (!j.ok) return flash('', 'تعذّر قراءة هذا الرابط. اكتب العنوان بنفسك.');
    setOneTitle(j.title || '');
    setOne(j.link || one);
  };

  const publishOne = async () => {
    setBusy(true); flash('');
    const j = await call({ action: 'publish', accountId: accId, items: [{ title: oneTitle, link: one.trim() }] });
    setBusy(false);
    if (!j.ok) return flash('', String(j.error || 'فشل النشر'));
    if (j.published) { setOne(''); setOneTitle(''); flash('تم النشر.'); }
    else flash('', j.skipped ? 'هذا الرابط منشور سابقاً.' : `لم يُنشر: ${j.failed?.[0] || ''}`);
  };

  const accName = (id: string) => accs.find((a) => a.id === id)?.full_name || id.slice(0, 8);
  const saveSource = async () => {
    setBusy(true); flash('');
    const j = await call({ action: 'source_save', url: src, accountId: accId, max: 1 });
    setBusy(false);
    if (!j.ok) return flash('', String(j.error || 'تعذّر الحفظ'));
    flash('حُفظ المصدر. سيُنشر منه خبر جديد كل ساعتين.'); loadSources();
  };
  const srcAct = async (action: string, id: string, extra: any = {}) => {
    setBusy(true); flash('');
    const j = await call({ action, id, ...extra });
    setBusy(false);
    if (!j.ok) return flash('', String(j.error || 'فشل'));
    if (action === 'source_run') { const r = j.reports?.[0]; flash(r ? `نُشر ${r.published}، تُجوهل ${r.skipped} — ${r.status}` : 'تم.'); }
    loadSources();
  };

  const saveEdit = async () => {
    if (!edit) return;
    setBusy(true); flash('');
    const j = await call({ action: 'source_update', id: edit.id, label: edit.label, url: edit.url, accountId: edit.accountId, max: edit.max });
    setBusy(false);
    if (!j.ok) return flash('', String(j.error === 'bad_url' ? 'عنوان المصدر غير صالح' : j.error || 'تعذّر التعديل'));
    setEdit(null); flash('تم تعديل المصدر.'); loadSources();
  };

  const n = items.filter((i) => sel[i.link]).length;
  const [sub, setSub] = useState<'auto' | 'add' | 'one'>('auto');

  return (
    <div className="space-y-4">
      <Card>
        <div className="space-y-3">
          <b>الأخبار</b>
          <Field label="النشر باسم الحساب">
            <select className={inputCls} value={accId} onChange={(e) => setAccId(e.target.value)}>
              {accs.map((a) => <option key={a.id} value={a.id}>{a.full_name} (@{a.username})</option>)}
            </select>
          </Field>
          {msg && <p className="text-sm text-green-700">{msg}</p>}
          {error && <p className="text-sm text-red-700">{error}</p>}
        </div>
      </Card>

      <div className="flex flex-wrap gap-2">
        {([['auto', `المصادر التلقائية (${sources.length})`], ['add', 'إضافة وتجربة مصدر'], ['one', 'نشر رابط واحد']] as const).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setSub(k)}
            className={`px-4 h-9 rounded-full text-sm font-semibold border ${sub === k ? 'bg-gray-900 border-gray-900 text-white' : 'bg-white border-gray-200 text-gray-700'}`}>{l}</button>
        ))}
      </div>

      {sub === 'add' && (<Card>
        <div className="space-y-3">
          <b>إضافة وتجربة مصدر أخبار</b>
          <p className="text-xs text-gray-500">الصق عنوان موقع أو موجز (RSS / Sitemap)، فيُكتشف الموجز تلقائياً.</p>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map(([l, u]) => <Btn key={u} onClick={() => setSrc(u)}>{l}</Btn>)}
          </div>
          <input className={inputCls} dir="ltr" value={src} onChange={(e) => setSrc(e.target.value)} placeholder="https://…" />
          <Btn kind="primary" disabled={busy || !src.trim()} onClick={test}>{busy ? 'جارٍ الفحص…' : 'اختبار المصدر وعرض الأخبار'}</Btn>
          {info && <p className="text-xs text-gray-500 break-all" dir="ltr">{info}</p>}
          {items.length > 0 && (
            <div className="space-y-2">
              {items.map((i) => (
                <label key={i.link} className="flex gap-3 items-start p-2 rounded-xl bg-gray-50 cursor-pointer">
                  <input type="checkbox" className="mt-1" checked={!!sel[i.link]} onChange={(e) => setSel({ ...sel, [i.link]: e.target.checked })} />
                  {i.image && /* eslint-disable-next-line @next/next/no-img-element */ <img src={i.image} alt="" className="w-16 h-16 object-cover rounded-lg shrink-0" />}
                  <span className="text-sm" dir="auto">
                    {i.title}
                    {i.date && <span className="block text-xs text-gray-400">{new Date(i.date).toLocaleDateString()}</span>}
                  </span>
                </label>
              ))}
              <Btn kind="primary" disabled={busy || !n || !accId} onClick={publishSelected}>{busy ? 'جارٍ النشر…' : `نشر المحدد (${n})`}</Btn>
              <p className="text-xs text-gray-500">حتى 10 أخبار في المرة الواحدة. يُنشر عنوان الخبر مع رابطه، وتظهر بطاقة المعاينة تلقائياً.</p>
            </div>
          )}
          <div className="pt-3 border-t border-gray-100 space-y-2">
            <p className="text-xs text-gray-500">أعجبك المصدر؟ احفظه ليُنشر منه خبر جديد كل ساعتين تلقائياً (لا أقدم من يومين، ولا تكرار) باسم الحساب المختار في الأعلى.</p>
            <Btn kind="primary" disabled={busy || !src.trim() || !accId} onClick={saveSource}>حفظ كمصدر تلقائي لهذا الحساب</Btn>
            {autoNote && <p className="text-sm text-red-700">{autoNote}</p>}
          </div>
        </div>
      </Card>)}

      {sub === 'auto' && (<Card>
        <div className="space-y-3">
          <b>المصادر التلقائية (خبر كل ساعتين من كل مصدر)</b>
          {sources.length === 0 && <p className="text-sm text-gray-500">لا مصادر محفوظة. أضف واحدًا من تبويب «إضافة وتجربة مصدر».</p>}
          {sources.map((s) => (
            <div key={s.id} className="p-3 bg-gray-50 rounded-xl space-y-1">
              <div className="text-sm font-semibold flex flex-wrap items-center gap-2">{s.label} ← {accName(s.account_id)} <span className={`text-[11px] px-2 py-0.5 rounded-full ${s.active ? 'bg-green-50 text-green-700' : 'bg-gray-200 text-gray-600'}`}>{s.active ? 'يعمل' : 'متوقف'}</span></div>
              <div className="text-xs text-gray-500 break-all" dir="ltr">{s.url}</div>
              {s.last_run && <div className="text-xs text-gray-500">آخر تشغيل: {new Date(s.last_run).toLocaleString()} — {s.last_status}</div>}
              <div className="flex flex-wrap gap-2 pt-1">
                <Btn disabled={busy} onClick={() => srcAct('source_run', s.id)}>تشغيل الآن</Btn>
                <Btn disabled={busy} onClick={() => srcAct('source_toggle', s.id, { active: !s.active })}>{s.active ? 'إيقاف' : 'تفعيل'}</Btn>
                <Btn disabled={busy} onClick={() => setEdit({ id: s.id, label: s.label || '', url: s.url, accountId: s.account_id, max: s.max_per_run || 1 })}>تعديل</Btn>
                <Btn kind="danger" disabled={busy} onClick={() => srcAct('source_delete', s.id)}>حذف</Btn>
              </div>
              {edit && edit.id === s.id && (
                <div className="pt-2 space-y-2 border-t border-gray-200">
                  <input className={inputCls} value={edit.label} onChange={(e) => setEdit({ ...edit, label: e.target.value })} placeholder="اسم المصدر" />
                  <input className={inputCls} dir="ltr" value={edit.url} onChange={(e) => setEdit({ ...edit, url: e.target.value })} placeholder="https://…" />
                  <select className={inputCls} value={edit.accountId} onChange={(e) => setEdit({ ...edit, accountId: e.target.value })}>
                    {accs.map((a) => <option key={a.id} value={a.id}>{a.full_name} (@{a.username})</option>)}
                  </select>
                  <label className="block text-xs text-gray-500">عدد الأخبار في كل تشغيل
                    <input className={inputCls} type="number" min={1} max={10} value={edit.max} onChange={(e) => setEdit({ ...edit, max: Number(e.target.value) || 1 })} />
                  </label>
                  <div className="flex gap-2">
                    <Btn kind="primary" disabled={busy || !edit.url.trim()} onClick={saveEdit}>حفظ التعديل</Btn>
                    <Btn disabled={busy} onClick={() => setEdit(null)}>إلغاء</Btn>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>)}

      {sub === 'one' && (<Card>
        <div className="space-y-3">
          <b>نشر رابط خبر</b>
          <input className={inputCls} dir="ltr" value={one} onChange={(e) => setOne(e.target.value)} placeholder="https://…" />
          <Btn disabled={busy || !one.trim()} onClick={fillOne}>جلب العنوان</Btn>
          <textarea className={inputCls} rows={2} dir="auto" value={oneTitle} onChange={(e) => setOneTitle(e.target.value)} placeholder="عنوان المنشور" />
          <Btn kind="primary" disabled={busy || !one.trim() || !oneTitle.trim() || !accId} onClick={publishOne}>نشر</Btn>
        </div>
      </Card>)}
    </div>
  );
}
