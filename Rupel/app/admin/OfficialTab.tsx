'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Btn, Card, Field, fmtDate, inputCls } from './ui';
import OfficialComposer from './OfficialComposer';
import OfficialProfile from './OfficialProfile';
import OfficialInteract from './OfficialInteract';
import OfficialPosts from './OfficialPosts';

type Acc = { id: string; username: string; full_name: string; posts: number; last_post: string | null };
type Pin = { post_id: string; preview: string | null; author: string | null; created_at: string };

export default function OfficialTab() {
  const [accs, setAccs] = useState<Acc[]>([]);
  const [pins, setPins] = useState<Pin[]>([]);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [uname, setUname] = useState('');
  const [fname, setFname] = useState('');
  const [pinId, setPinId] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const [tab, setTab] = useState<'post' | 'mine' | 'inbox' | 'profile'>('post');
  const [showNew, setShowNew] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [unread, setUnread] = useState<Record<string, { replies: number; admin: number }>>({});

  const load = useCallback(async () => {
    const a = await supabase.rpc('admin_official_accounts');
    if (a.error) setError(a.error.message); else setAccs((a.data as Acc[]) || []);
    const u = await supabase.rpc('admin_official_unread');
    if (!u.error) {
      const m: Record<string, { replies: number; admin: number }> = {};
      ((u.data as any[]) || []).forEach((x) => { m[x.user_id] = { replies: Number(x.replies), admin: Number(x.admin) }; });
      setUnread(m);
    }
    const p = await supabase.rpc('admin_pins');
    if (!p.error) setPins((p.data as Pin[]) || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const done = (ok: string) => { setMsg(ok); setBusy(false); load(); };

  const create = async () => {
    setBusy(true); setError(''); setMsg('');
    const { data } = await supabase.auth.getSession();
    const res = await fetch('/api/admin-official', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token || ''}` },
      body: JSON.stringify({ username: uname, fullName: fname }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { setBusy(false); setError(String(j.error || res.status)); return; }
    setUname(''); setFname('');
    setShowNew(false);
    done('تم إنشاء الحساب الرسمي.');
  };

  const pin = async (id: string, on: boolean) => {
    setBusy(true); setError(''); setMsg('');
    const r = await supabase.rpc('admin_pin_post', { p_post: id.trim(), p_pinned: on });
    if (r.error) { setBusy(false); setError(r.error.message); return; }
    setPinId('');
    done(on ? 'تم التثبيت في أعلى الخلاصة.' : 'أُلغي التثبيت.');
  };

  const cur = accs.find((a) => a.id === sel) || accs[0] || null;
  const cnt = (id: string) => (unread[id]?.replies || 0) + (unread[id]?.admin || 0);
  const chip = (on: boolean) => `flex items-center gap-2 px-4 h-9 rounded-full text-sm font-semibold border ${on ? 'bg-gray-900 border-gray-900 text-white' : 'bg-white border-gray-300 text-gray-800'}`;
  const seg = (on: boolean) => `flex-1 text-center text-sm font-bold py-2 rounded-lg ${on ? 'bg-white text-gray-900 shadow' : 'text-gray-600'}`;

  return (
    <div className="space-y-3">
      <div>
        <button type="button" onClick={() => setShowInfo(!showInfo)} className="text-sm text-gray-600 bg-white border border-gray-200 rounded-full px-3 py-1.5">
          ⓘ كيف تعمل الحسابات الرسمية؟
        </button>
        {showInfo && (
          <p className="text-sm text-gray-600 mt-2 leading-7">
            الحسابات الرسمية تظهر بشارة التوثيق ووسم «رسمي». منشوراتها تتصدر الخلاصة 48 ساعة دون أي وسم إعلان، ويمكن تثبيت منشور محدد (حتى 3) من تبويب المحتوى بزر «تثبيت في الخلاصة». لا يمكن تسجيل الدخول إلى هذه الحسابات؛ النشر منها يتم من هنا فقط.
          </p>
        )}
      </div>
      {error && <p className="text-sm text-red-600" dir="ltr">{error}</p>}
      {msg && <p className="text-sm text-green-700">{msg}</p>}

      <div className="flex flex-wrap gap-2">
        {accs.map((a) => (
          <button key={a.id} type="button" className={chip(cur?.id === a.id)} onClick={() => { setSel(a.id); setTab('post'); }}>
            {cnt(a.id) > 0 && <span className="bg-amber-400 text-gray-900 rounded-full text-xs font-extrabold px-2">{cnt(a.id)}</span>}
            <span dir="ltr">{String(a.username).replace(/^@+/, '')}</span>
          </button>
        ))}
        <button type="button" onClick={() => setShowNew(!showNew)} className="px-4 h-9 rounded-full text-sm font-semibold border border-dashed border-gray-400 text-gray-600">+ حساب رسمي جديد</button>
      </div>

      {showNew && (
        <Card>
          <b className="block mb-2">إنشاء حساب رسمي</b>
          <div className="space-y-2">
            <Field label="اسم المستخدم (إنجليزي صغير، أرقام، _ .)"><input className={inputCls} dir="ltr" value={uname} onChange={(e) => setUname(e.target.value)} placeholder="rupel" /></Field>
            <Field label="الاسم الظاهر"><input className={inputCls} value={fname} onChange={(e) => setFname(e.target.value)} placeholder="Rûpel" /></Field>
            <Btn kind="primary" disabled={busy || !uname.trim() || !fname.trim()} onClick={create}>إنشاء</Btn>
          </div>
        </Card>
      )}

      {cur && (
        <Card>
          <div className="flex items-center gap-3 mb-3">
            <div className="w-11 h-11 rounded-full bg-amber-500 text-white font-extrabold flex items-center justify-center text-lg">{String(cur.full_name || cur.username).charAt(0).toUpperCase()}</div>
            <div>
              <b>{cur.full_name}</b> <span dir="ltr" className="text-gray-500">@{String(cur.username).replace(/^@+/, '')}</span>
              <p className="text-xs text-gray-500">{cur.posts} منشور · آخر نشر {fmtDate(cur.last_post)}</p>
            </div>
          </div>
          <div className="flex bg-gray-100 rounded-xl p-1 mb-4 gap-1">
            <button type="button" className={seg(tab === 'post')} onClick={() => setTab('post')}>نشر</button>
            <button type="button" className={seg(tab === 'mine')} onClick={() => setTab('mine')}>منشوراتي</button>
            <button type="button" className={seg(tab === 'inbox')} onClick={() => setTab('inbox')}>
              الوارد{cnt(cur.id) > 0 && <span className="bg-amber-400 text-gray-900 rounded-full text-xs font-extrabold px-2 mx-1">{cnt(cur.id)}</span>}
            </button>
            <button type="button" className={seg(tab === 'profile')} onClick={() => setTab('profile')}>الملف الشخصي</button>
          </div>
          {tab === 'post' && <OfficialComposer key={cur.id} acc={cur} otherIds={accs.filter((x) => x.id !== cur.id).map((x) => x.id)} onDone={(m) => done(m)} />}
          {tab === 'mine' && <OfficialPosts key={cur.id} accId={cur.id} onDone={(m) => done(m)} />}
          {tab === 'inbox' && <OfficialInteract key={cur.id} acc={cur} unread={unread[cur.id] || { replies: 0, admin: 0 }} onChange={load} />}
          {tab === 'profile' && <OfficialProfile key={cur.id} id={cur.id} onDone={(m) => done(m)} />}
        </Card>
      )}
      {accs.length === 0 && !error && <p className="text-gray-500">لا توجد حسابات رسمية بعد.</p>}

      <details className="bg-white border border-gray-200 rounded-2xl p-4">
        <summary className="cursor-pointer font-bold">المنشورات المثبتة ({pins.length}/3)</summary>
        <div className="mt-2">
          {pins.map((p) => (
            <div key={p.post_id} className="flex items-center justify-between gap-2 py-1 border-b border-gray-100 text-sm">
              <span className="truncate" dir="auto">{p.author} — {p.preview || `#${p.post_id}`}</span>
              <Btn kind="danger" disabled={busy} onClick={() => pin(p.post_id, false)}>إلغاء</Btn>
            </div>
          ))}
          <div className="flex gap-2 mt-2">
            <input className={inputCls} dir="ltr" value={pinId} onChange={(e) => setPinId(e.target.value)} placeholder="أو الصق رقم المنشور (ID)" />
            <Btn disabled={busy || !pinId.trim()} onClick={() => pin(pinId, true)}>تثبيت</Btn>
          </div>
        </div>
      </details>
    </div>
  );
}
