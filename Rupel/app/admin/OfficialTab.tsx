'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Btn, Card, Field, fmtDate, inputCls } from './ui';
import OfficialComposer from './OfficialComposer';
import OfficialProfile from './OfficialProfile';
import OfficialInteract from './OfficialInteract';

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
  const [editing, setEditing] = useState<string | null>(null);
  const [interact, setInteract] = useState<string | null>(null);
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
    done('تم إنشاء الحساب الرسمي.');
  };

  const pin = async (id: string, on: boolean) => {
    setBusy(true); setError(''); setMsg('');
    const r = await supabase.rpc('admin_pin_post', { p_post: id.trim(), p_pinned: on });
    if (r.error) { setBusy(false); setError(r.error.message); return; }
    setPinId('');
    done(on ? 'تم التثبيت في أعلى الخلاصة.' : 'أُلغي التثبيت.');
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-600">
        الحسابات الرسمية تظهر بشارة التوثيق ووسم «رسمي». منشوراتها تتصدر الخلاصة 48 ساعة دون أي وسم إعلان، ويمكن تثبيت منشور محدد (حتى 3) من تبويب المحتوى بزر «تثبيت في الخلاصة».
      </p>
      {error && <p className="text-sm text-red-600" dir="ltr">{error}</p>}
      {msg && <p className="text-sm text-green-700">{msg}</p>}

      <Card>
        <b className="block mb-2">إنشاء حساب رسمي</b>
        <div className="space-y-2">
          <Field label="اسم المستخدم (إنجليزي صغير، أرقام، _ .)"><input className={inputCls} dir="ltr" value={uname} onChange={(e) => setUname(e.target.value)} placeholder="rupel" /></Field>
          <Field label="الاسم الظاهر"><input className={inputCls} value={fname} onChange={(e) => setFname(e.target.value)} placeholder="Rûpel" /></Field>
          <Btn kind="primary" disabled={busy || !uname.trim() || !fname.trim()} onClick={create}>إنشاء</Btn>
          <p className="text-xs text-gray-500">لا يمكن تسجيل الدخول إلى هذه الحسابات؛ النشر منها يتم من هنا فقط.</p>
        </div>
      </Card>

      {accs.map((a) => (
        <Card key={a.id}>
          <div className="mb-2">
            <b>{a.full_name}</b> <span dir="ltr" className="text-gray-500">@{String(a.username).replace(/^@+/, '')}</span>
            <p className="text-xs text-gray-500">{a.posts} منشور · آخر نشر {fmtDate(a.last_post)}</p>
          </div>
          <div className="mb-3">
            <Btn onClick={() => setInteract(interact === a.id ? null : a.id)}>
              {interact === a.id ? 'إخفاء الوارد والتفاعل' : `الوارد والتفاعل${(unread[a.id]?.replies || 0) + (unread[a.id]?.admin || 0) > 0 ? ` (${(unread[a.id]?.replies || 0) + (unread[a.id]?.admin || 0)})` : ''}`}
            </Btn>
          </div>
          {interact === a.id && (
            <div className="mb-4 p-3 bg-gray-50 rounded-xl">
              <OfficialInteract acc={a} unread={unread[a.id] || { replies: 0, admin: 0 }} onChange={load} />
            </div>
          )}
          <div className="mb-3">
            <Btn onClick={() => setEditing(editing === a.id ? null : a.id)}>{editing === a.id ? 'إخفاء تعديل الملف' : 'تعديل الملف الشخصي'}</Btn>
          </div>
          {editing === a.id && <div className="mb-4 p-3 bg-gray-50 rounded-xl"><OfficialProfile id={a.id} onDone={(m) => done(m)} /></div>}
          <OfficialComposer acc={a} otherIds={accs.filter((x) => x.id !== a.id).map((x) => x.id)} onDone={(m) => done(m)} />
        </Card>
      ))}
      {accs.length === 0 && !error && <p className="text-gray-500">لا توجد حسابات رسمية بعد.</p>}

      <Card>
        <b className="block mb-2">المنشورات المثبتة ({pins.length}/3)</b>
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
      </Card>
    </div>
  );
}
