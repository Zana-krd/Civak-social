'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Btn, Field, inputCls } from './ui';

type Acc = { id: string; username: string; full_name: string };
type QP = { id: string; author_handle: string; content_ku: string };
type Part = { text: string; file: File | null };

const newUuid = () =>
  typeof crypto !== 'undefined' && (crypto as any).randomUUID
    ? (crypto as any).randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
      });

async function upload(f: File, accId: string): Promise<string> {
  if (!f.type.startsWith('image/')) throw new Error('الملف ليس صورة.');
  if (f.size > 5 * 1024 * 1024) throw new Error('حجم الصورة يجب ألا يتجاوز 5MB.');
  const ext = (f.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const path = `posts/official-${accId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const up = await supabase.storage.from('media').upload(path, f, { cacheControl: '3600', upsert: false });
  if (up.error) throw up.error;
  return supabase.storage.from('media').getPublicUrl(path).data.publicUrl;
}

// One composer per official account: text, up to 4 images, place, poll, thread (Rêz) and a quote of another official post.
export default function OfficialComposer({ acc, otherIds, onDone }: { acc: Acc; otherIds: string[]; onDone: (m: string) => void }) {
  const [text, setText] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [place, setPlace] = useState('');
  const [pollOn, setPollOn] = useState(false);
  const [opts, setOpts] = useState(['', '']);
  const [days, setDays] = useState(1);
  const [parts, setParts] = useState<Part[]>([]);
  const [quotes, setQuotes] = useState<QP[]>([]);
  const [quoteId, setQuoteId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!otherIds.length) return;
    supabase.from('posts').select('id,author_handle,content_ku').in('user_id', otherIds)
      .order('created_at', { ascending: false }).limit(10)
      .then((r) => { if (!r.error && Array.isArray(r.data)) setQuotes(r.data as any); });
  }, [otherIds]);

  const send = async () => {
    setBusy(true); setError('');
    try {
      let content = text.trim();
      const q = quotes.find((x) => String(x.id) === quoteId);
      if (q) {
        const body = String(q.content_ku || '').replace(/[❝❞“”]/g, '').trim().slice(0, 500);
        content = `${content} ❝${body} @${String(q.author_handle).replace(/^@+/, '')} ❞`.trim();
      }
      const imgs: string[] = [];
      for (const f of files.slice(0, 4)) imgs.push(await upload(f, acc.id));
      const o = opts.map((x) => x.trim()).filter(Boolean);
      const poll = pollOn && o.length >= 2 ? { options: o.slice(0, 4), ends_at: new Date(Date.now() + days * 86400000).toISOString() } : null;
      const thread = parts.length ? newUuid() : null;
      const first = await supabase.rpc('admin_post_as', {
        p_user: acc.id, p_content: content, p_images: imgs.length ? imgs : null,
        p_place: place.trim() || null, p_poll: poll, p_thread: thread, p_pos: thread ? 0 : null,
      });
      if (first.error) throw first.error;
      for (let i = 0; i < parts.length; i++) {
        const pimg = parts[i].file ? [await upload(parts[i].file as File, acc.id)] : null;
        const r = await supabase.rpc('admin_post_as', {
          p_user: acc.id, p_content: parts[i].text, p_images: pimg, p_place: null, p_poll: null, p_thread: thread, p_pos: i + 1,
        });
        if (r.error) throw r.error;
      }
      setText(''); setFiles([]); setPlace(''); setPollOn(false); setOpts(['', '']); setParts([]); setQuoteId('');
      onDone('تم النشر.');
    } catch (e: any) {
      setError(String(e?.message || e));
    }
    setBusy(false);
  };

  return (
    <div className="space-y-3">
      <textarea className={inputCls} rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="نص المنشور" />
      {error && <p className="text-sm text-red-600" dir="ltr">{error}</p>}

      <Field label="صور (حتى 4)">
        <input type="file" accept="image/*" multiple onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 4))} />
      </Field>
      {files.length > 0 && <p className="text-xs text-gray-500">{files.length} صورة مختارة</p>}

      <Field label="الموقع (اختياري)">
        <input className={inputCls} value={place} maxLength={80} onChange={(e) => setPlace(e.target.value)} placeholder="Amed / Hewlêr…" />
      </Field>

      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={pollOn} onChange={(e) => setPollOn(e.target.checked)} /> استطلاع رأي</label>
      {pollOn && (
        <div className="space-y-2 p-3 bg-gray-50 rounded-xl">
          {opts.map((o, i) => (
            <input key={i} className={inputCls} value={o} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? e.target.value : x)))} placeholder={`الخيار ${i + 1}`} />
          ))}
          <div className="flex flex-wrap items-center gap-2">
            {opts.length < 4 && <Btn onClick={() => setOpts([...opts, ''])}>إضافة خيار</Btn>}
            <span className="text-sm">المدة:</span>
            <select className={inputCls + ' !w-auto'} value={days} onChange={(e) => setDays(Number(e.target.value))}>
              {[1, 3, 7].map((d) => <option key={d} value={d}>{d} يوم</option>)}
            </select>
          </div>
        </div>
      )}

      {quotes.length > 0 && (
        <Field label="اقتباس منشور من حساب رسمي آخر (اختياري)">
          <select className={inputCls} value={quoteId} onChange={(e) => setQuoteId(e.target.value)}>
            <option value="">بدون اقتباس</option>
            {quotes.map((q) => <option key={q.id} value={String(q.id)}>{q.author_handle} — {String(q.content_ku).slice(0, 50)}</option>)}
          </select>
        </Field>
      )}

      <div className="space-y-2">
        <b className="text-sm">سلسلة (Rêz): أجزاء تتبع المنشور الأول</b>
        {parts.map((p, i) => (
          <div key={i} className="p-3 bg-gray-50 rounded-xl space-y-2">
            <textarea className={inputCls} rows={2} value={p.text} onChange={(e) => setParts(parts.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} placeholder={`الجزء ${i + 2}`} />
            <input type="file" accept="image/*" onChange={(e) => setParts(parts.map((x, j) => (j === i ? { ...x, file: e.target.files?.[0] || null } : x)))} />
            <Btn kind="danger" onClick={() => setParts(parts.filter((_, j) => j !== i))}>حذف الجزء</Btn>
          </div>
        ))}
        {parts.length < 8 && <Btn onClick={() => setParts([...parts, { text: '', file: null }])}>إضافة جزء</Btn>}
      </div>

      <Btn kind="primary" disabled={busy || !text.trim() || parts.some((p) => !p.text.trim())} onClick={send}>
        {busy ? 'جارٍ النشر…' : 'نشر من هذا الحساب'}
      </Btn>
    </div>
  );
}
