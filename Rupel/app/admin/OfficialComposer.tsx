'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Btn, Field, inputCls } from './ui';
import { SongResults, songToken, makeRef, stripSong, mediaTokensOf, type PickedSong } from '../SongParts';
import { StickerPicker } from '../StickerParts';
import { stickerToken } from '../../lib/stickers';

type Acc = { id: string; username: string; full_name: string };
type QP = { id: string; author_handle: string; content_ku: string; image_url?: string | null; image_urls?: string[] | null };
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
  const [repostId, setRepostId] = useState('');
  const [vidIn, setVidIn] = useState('');
  const [song, setSong] = useState<PickedSong | null>(null);
  const [songPlay, setSongPlay] = useState(false);
  const [stkOpen, setStkOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const tog = (k: string) => setOpen((o) => ({ ...o, [k]: !o[k] }));

  useEffect(() => {
    if (!otherIds.length) return;
    supabase.from('posts').select('id,author_handle,content_ku,image_url,image_urls').in('user_id', otherIds)
      .order('created_at', { ascending: false }).limit(20)
      .then((r) => { if (!r.error && Array.isArray(r.data)) setQuotes(r.data as any); });
  }, [otherIds]);

  const send = async () => {
    setBusy(true); setError('');
    try {
      let content = text.trim();
      const rp = quotes.find((x) => String(x.id) === repostId);
      if (rp) {
        const raw = String(rp.content_ku || '');
        const body = stripSong(raw);
        const handle = '@' + String(rp.author_handle).replace(/^@+/, '');
        const media = mediaTokensOf(raw);
        content = (`${body}\n\n🔁 ${handle}` + (media.length ? '\n' + media.join('\n') : '')).slice(0, 2000);
      }
      const q = rp ? undefined : quotes.find((x) => String(x.id) === quoteId);
      if (q) {
        const body = String(q.content_ku || '').replace(/[❝❞“”]/g, '').trim().slice(0, 500);
        content = `${content} ❝${body} @${String(q.author_handle).replace(/^@+/, '')} ❞`.trim();
      }
      const vurl = /^https?:\/\//i.test(vidIn.trim()) ? vidIn.trim() : '';
      if (vurl) content = (content + '\n' + vurl).trim();
      if (song) content = (content + '\n' + songToken(makeRef(song.src, song.id, song.s, song.e))).trim();
      const imgs: string[] = [];
      if (rp) {
        const src = Array.isArray(rp.image_urls) && rp.image_urls.length ? rp.image_urls : rp.image_url ? [rp.image_url] : [];
        imgs.push(...src.slice(0, 4));
      } else {
        for (const f of files.slice(0, 4)) imgs.push(await upload(f, acc.id));
      }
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
      setText(''); setFiles([]); setPlace(''); setPollOn(false); setOpts(['', '']); setParts([]); setQuoteId(''); setRepostId(''); setOpen({}); setVidIn(''); setSong(null); setSongPlay(false);
      onDone('تم النشر.');
    } catch (e: any) {
      setError(String(e?.message || e));
    }
    setBusy(false);
  };

  const Tool = ({ k, label, on }: { k: string; label: string; on: boolean }) => (
    <button type="button" onClick={() => tog(k)} className={`px-3 h-8 rounded-full text-sm font-semibold border ${on ? 'bg-amber-100 border-amber-400 text-amber-900' : 'bg-white border-gray-300 text-gray-700'}`}>{label}</button>
  );
  const showPoll = pollOn;
  const total = parts.length ? parts.length + 1 : 0;

  return (
    <div className="space-y-3">
      <textarea className={inputCls} dir="auto" rows={4} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder="نص المنشور" />
      <p className="text-xs text-gray-400 -mt-2" dir="ltr">{text.length} / 2000</p>
      {error && <p className="text-sm text-red-700" dir="ltr">{error}</p>}

      <div className="flex flex-wrap gap-2">
        <Tool k="img" label={`صور${files.length ? ` (${files.length})` : ''}`} on={!!open.img || files.length > 0} />
        <Tool k="vid" label={`فيديو / أغنية${song || vidIn.trim() ? ' ✓' : ''}`} on={!!open.vid || !!song || !!vidIn.trim()} />
        <button type="button" onClick={() => setStkOpen(true)} className="px-3 h-8 rounded-full text-sm font-semibold border bg-white border-gray-300 text-gray-700">ملصق</button>
        <Tool k="place" label="موقع" on={!!open.place || !!place.trim()} />
        <button type="button" onClick={() => { setPollOn(!pollOn); }} className={`px-3 h-8 rounded-full text-sm font-semibold border ${pollOn ? 'bg-amber-100 border-amber-400 text-amber-900' : 'bg-white border-gray-300 text-gray-700'}`}>استطلاع</button>
        {quotes.length > 0 && <Tool k="quote" label="اقتباس" on={!!open.quote || !!quoteId} />}
        {quotes.length > 0 && <Tool k="repost" label="إعادة نشر 🔁" on={!!open.repost || !!repostId} />}
        <Tool k="thread" label="سلسلة Rêz" on={!!open.thread || parts.length > 0} />
      </div>

      {(open.img || files.length > 0) && (
        <div className="p-3 bg-gray-50 border border-gray-100 rounded-xl">
          <Field label="صور (حتى 4)">
            <input type="file" accept="image/*" multiple onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 4))} />
          </Field>
          {files.length > 0 && <p className="text-xs text-gray-500 mt-1">{files.length} صورة مختارة</p>}
        </div>
      )}

      {(open.vid || !!song || !!vidIn.trim()) && (
        <div className="space-y-2 p-3 bg-gray-50 border border-gray-100 rounded-xl">
          <Field label="رابط فيديو (TikTok · Instagram · Facebook · YouTube) أو اسم أغنية للبحث في يوتيوب">
            <input className={inputCls} dir="ltr" value={vidIn} onChange={(e) => { setVidIn(e.target.value); if (song) setSong(null); }} placeholder="https://… / Kirasê Te" />
          </Field>
          {vidIn.trim() && !/^https?:\/\//i.test(vidIn.trim()) && !song && (
            <SongResults q={vidIn.trim()} lang="ku" onPick={(sg) => { setSong(sg); setSongPlay(false); setVidIn(''); }} />
          )}
          {song && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 p-2 bg-white border border-amber-300 rounded-xl">
                {song.cover && <img src={song.cover} alt="" className="w-14 h-10 rounded-md object-cover" />}
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold truncate" dir="auto">{song.title}</div>
                  <div className="text-xs text-gray-500 truncate" dir="auto">{song.artist}</div>
                </div>
                {song.src === 'yt' && <Btn onClick={() => setSongPlay((v) => !v)}>▶ معاينة</Btn>}
                <Btn kind="danger" onClick={() => { setSong(null); setSongPlay(false); }}>حذف</Btn>
              </div>
              {songPlay && song.src === 'yt' && (
                <iframe key={String(song.id)} src={`https://www.youtube-nocookie.com/embed/${song.id}?autoplay=1&rel=0&playsinline=1`} title="YouTube" className="w-full aspect-video rounded-xl" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
              )}
            </div>
          )}
        </div>
      )}

      {(open.place || !!place.trim()) && (
        <div className="p-3 bg-gray-50 border border-gray-100 rounded-xl">
          <Field label="الموقع (اختياري)">
            <input className={inputCls} value={place} maxLength={80} onChange={(e) => setPlace(e.target.value)} placeholder="Amed / Hewlêr…" />
          </Field>
        </div>
      )}

      {showPoll && (
        <div className="space-y-2 p-3 bg-gray-50 border border-gray-100 rounded-xl">
          <b className="block text-sm text-gray-700">استطلاع رأي</b>
          {opts.map((o, i) => (
            <input key={i} className={inputCls} value={o} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? e.target.value : x)))} placeholder={`الخيار ${i + 1}`} />
          ))}
          <div className="flex flex-wrap items-center gap-2">
            {opts.length < 4 && <Btn onClick={() => setOpts([...opts, ''])}>+ خيار</Btn>}
            <span className="text-sm">المدة:</span>
            <select className={inputCls + ' !w-auto'} value={days} onChange={(e) => setDays(Number(e.target.value))}>
              {[1, 3, 7].map((d) => <option key={d} value={d}>{d} يوم</option>)}
            </select>
          </div>
        </div>
      )}

      {quotes.length > 0 && (open.quote || !!quoteId) && (
        <div className="p-3 bg-gray-50 border border-gray-100 rounded-xl">
          <Field label="اقتباس منشور من حساب رسمي آخر">
            <select className={inputCls} value={quoteId} onChange={(e) => setQuoteId(e.target.value)}>
              <option value="">بدون اقتباس</option>
              {quotes.map((q) => <option key={q.id} value={String(q.id)}>{q.author_handle} — {String(q.content_ku).slice(0, 50)}</option>)}
            </select>
          </Field>
        </div>
      )}

      {quotes.length > 0 && (open.repost || !!repostId) && (
        <div className="p-3 bg-gray-50 border border-gray-100 rounded-xl space-y-2">
          <Field label="إعادة نشر منشور من حساب رسمي آخر (Ji nû ve biweşîne)">
            <select className={inputCls} value={repostId} onChange={(e) => { setRepostId(e.target.value); if (e.target.value) setQuoteId(''); }}>
              <option value="">بدون إعادة نشر</option>
              {quotes.map((q) => <option key={q.id} value={String(q.id)}>{q.author_handle} — {stripSong(String(q.content_ku)).slice(0, 50)}</option>)}
            </select>
          </Field>
          {repostId && <p className="text-xs text-gray-500">سيُنشر المنشور كما هو (مع صوره) وتحته 🔁 واسم الحساب الأصلي. نص الصندوق أعلاه وأدوات الصور لن تُستخدم.</p>}
        </div>
      )}

      {(open.thread || parts.length > 0) && (
        <div className="space-y-2 p-3 bg-gray-50 border border-gray-100 rounded-xl">
          <b className="block text-sm text-gray-700">سلسلة Rêz: أجزاء تتبع المنشور الأول{total ? ` (${total} منشورات)` : ''}</b>
          {parts.map((p, i) => (
            <div key={i} className="p-2 bg-white border border-gray-200 rounded-xl space-y-2">
              <textarea className={inputCls} dir="auto" rows={2} value={p.text} onChange={(e) => setParts(parts.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} placeholder={`الجزء ${i + 2}`} />
              <input type="file" accept="image/*" onChange={(e) => setParts(parts.map((x, j) => (j === i ? { ...x, file: e.target.files?.[0] || null } : x)))} />
              <Btn kind="danger" onClick={() => setParts(parts.filter((_, j) => j !== i))}>حذف الجزء</Btn>
            </div>
          ))}
          {parts.length < 8 && <Btn onClick={() => setParts([...parts, { text: '', file: null }])}>+ إضافة جزء</Btn>}
        </div>
      )}

      {stkOpen && (
        <StickerPicker
          lang="ku"
          onClose={() => setStkOpen(false)}
          onPick={(pk, k) => { setText((prev) => { const next = (prev.trimEnd() ? prev.trimEnd() + ' ' : '') + stickerToken(pk, k); return next.length > 2000 ? prev : next; }); setStkOpen(false); }}
        />
      )}

      <Btn kind="primary" disabled={busy || (!text.trim() && !repostId) || parts.some((p) => !p.text.trim())} onClick={send}>
        {busy ? 'جارٍ النشر…' : repostId ? `إعادة نشر من ${String(acc.username).replace(/^@+/, '')}` : parts.length ? `نشر السلسلة (${total} منشورات)` : `نشر من ${String(acc.username).replace(/^@+/, '')}`}
      </Btn>
    </div>
  );
}
