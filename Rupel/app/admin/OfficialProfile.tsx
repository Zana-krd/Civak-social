'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Btn, Field, inputCls } from './ui';

async function upload(f: File, accId: string, folder: 'avatars' | 'covers'): Promise<string> {
  if (!f.type.startsWith('image/')) throw new Error('الملف ليس صورة.');
  if (f.size > 5 * 1024 * 1024) throw new Error('حجم الصورة يجب ألا يتجاوز 5MB.');
  const ext = (f.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const path = `${folder}/official-${accId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const up = await supabase.storage.from('media').upload(path, f, { cacheControl: '3600', upsert: false });
  if (up.error) throw up.error;
  return supabase.storage.from('media').getPublicUrl(path).data.publicUrl;
}

// Profile editor for an official account (they cannot sign in, so the admin sets name, bio, place, avatar and cover here).
export default function OfficialProfile({ id, onDone, bot }: { id: string; onDone: (m: string) => void; bot?: boolean }) {
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [place, setPlace] = useState('');
  const [avatar, setAvatar] = useState('');
  const [cover, setCover] = useState('');
  const [avFile, setAvFile] = useState<File | null>(null);
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase.from('profiles').select('full_name,bio,location,avatar_url,cover_url').eq('id', id).maybeSingle().then((r) => {
      const d: any = r.data || {};
      setName(d.full_name || ''); setBio(d.bio || ''); setPlace(d.location || '');
      setAvatar(d.avatar_url || ''); setCover(d.cover_url || '');
    });
  }, [id]);

  const save = async () => {
    setBusy(true); setError('');
    try {
      const av = avFile ? await upload(avFile, id, 'avatars') : null;
      const cv = cvFile ? await upload(cvFile, id, 'covers') : null;
      if (bot) {
        // bot accounts are not "official": saved through the server route
        const { data } = await supabase.auth.getSession();
        const res = await fetch('/api/admin-bots', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token || ''}` },
          body: JSON.stringify({ action: 'profile_update', accountId: id, fullName: name, bio, location: place, avatar: av, cover: cv }),
        });
        const j = await res.json().catch(() => ({}));
        if (!j.ok) throw new Error(String(j.error || res.status));
      } else {
        const r = await supabase.rpc('admin_update_official', {
          p_user: id, p_full_name: name, p_bio: bio, p_location: place, p_avatar: av, p_cover: cv,
        });
        if (r.error) throw r.error;
      }
      if (av) setAvatar(av);
      if (cv) setCover(cv);
      setAvFile(null); setCvFile(null);
      onDone('تم حفظ الملف الشخصي.');
    } catch (e: any) {
      setError(String(e?.message || e));
    }
    setBusy(false);
  };

  return (
    <div className="space-y-3">
      {error && <p className="text-sm text-red-600" dir="ltr">{error}</p>}
      <Field label="الاسم الظاهر"><input className={inputCls} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></Field>
      <Field label="النبذة"><textarea className={inputCls} rows={3} maxLength={300} value={bio} onChange={(e) => setBio(e.target.value)} /></Field>
      <Field label="المكان (اختياري)"><input className={inputCls} value={place} maxLength={60} onChange={(e) => setPlace(e.target.value)} /></Field>
      <div className="flex items-center gap-3">
        {avatar && <img src={avatar} alt="" className="w-14 h-14 rounded-full border border-gray-200 object-cover" />}
        <Field label="الصورة الشخصية"><input type="file" accept="image/*" onChange={(e) => setAvFile(e.target.files?.[0] || null)} /></Field>
      </div>
      <div>
        {cover && <img src={cover} alt="" className="w-full max-h-28 rounded-xl border border-gray-200 object-cover mb-2" />}
        <Field label="صورة الغلاف"><input type="file" accept="image/*" onChange={(e) => setCvFile(e.target.files?.[0] || null)} /></Field>
      </div>
      <Btn kind="primary" disabled={busy} onClick={save}>{busy ? 'جارٍ الحفظ…' : 'حفظ الملف الشخصي'}</Btn>
    </div>
  );
}
