'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { logAdmin } from '../../lib/adminLog';
import { Btn, fmtDate, inputCls } from './ui';

type P = { id: number; content_ku: string; created_at: string; thread_id: string | null; thread_pos: number | null; image_url: string | null; poll: unknown };
const PAGE = 20;

// "My posts" of an official account: recent posts with an edit box (text only; images, poll and place stay).
export default function OfficialPosts({ accId, onDone }: { accId: string; onDone: (m: string) => void }) {
  const [rows, setRows] = useState<P[]>([]);
  const [limit, setLimit] = useState(PAGE);
  const [editId, setEditId] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const r = await supabase.from('posts').select('id,content_ku,created_at,thread_id,thread_pos,image_url,poll')
      .eq('user_id', accId).order('created_at', { ascending: false }).limit(limit);
    if (r.error) setError(r.error.message); else setRows((r.data as unknown as P[]) || []);
  }, [accId, limit]);
  useEffect(() => { load(); }, [load]);

  const save = async (id: number) => {
    setBusy(true); setError('');
    const r = await supabase.rpc('admin_edit_official_post', { p_post: id, p_content: text });
    setBusy(false);
    if (r.error) { setError(r.error.message); return; }
    logAdmin('edit_official_post', '/p/' + id, text.slice(0, 80));
    setEditId(null);
    await load();
    onDone('تم حفظ التعديل.');
  };

  return (
    <div className="space-y-3">
      {error && <p className="text-sm text-red-600" dir="ltr">{error}</p>}
      {rows.length === 0 && !error && <p className="text-sm text-gray-500">لا توجد منشورات بعد.</p>}
      {rows.map((p) => {
        const editing = editId === p.id;
        return (
          <div key={p.id} className={`rounded-2xl p-3 border ${editing ? 'border-2 border-amber-400 bg-amber-50' : 'border-gray-200 bg-white'}`}>
            <div className="flex items-center justify-between gap-2 text-xs text-gray-500 mb-2">
              <span>{fmtDate(p.created_at)}</span>
              <span className="flex gap-1">
                {p.thread_id && <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-bold">Rêz {(p.thread_pos || 0) + 1}</span>}
                {p.image_url && <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 font-bold">صورة</span>}
                {p.poll ? <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 font-bold">استطلاع</span> : null}
              </span>
            </div>
            {editing ? (
              <div className="space-y-2">
                <textarea className={inputCls} dir="auto" rows={4} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} />
                <p className="text-xs text-gray-400" dir="ltr">{text.length} / 2000</p>
                <div className="flex gap-2">
                  <Btn kind="primary" disabled={busy || !text.trim()} onClick={() => save(p.id)}>{busy ? '…' : 'حفظ التعديل'}</Btn>
                  <Btn onClick={() => setEditId(null)}>إلغاء</Btn>
                </div>
                <p className="text-xs text-gray-500">يتغير النص فقط. الصور والاستطلاع والموقع تبقى كما هي.</p>
              </div>
            ) : (
              <>
                <p className="text-sm leading-7 whitespace-pre-line mb-2" dir="auto">{p.content_ku}</p>
                <div className="flex gap-2">
                  <Btn kind="primary" onClick={() => { setEditId(p.id); setText(p.content_ku || ''); }}>تعديل</Btn>
                  <a href={`/p/${p.id}`} target="_blank" rel="noreferrer" className="px-4 h-9 inline-flex items-center rounded-full text-sm font-semibold bg-white border border-gray-300 text-gray-800">فتح في التطبيق</a>
                </div>
              </>
            )}
          </div>
        );
      })}
      {rows.length >= limit && <div className="text-center"><Btn onClick={() => setLimit(limit + PAGE)}>تحميل المزيد</Btn></div>}
    </div>
  );
}
