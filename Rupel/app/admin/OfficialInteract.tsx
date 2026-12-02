'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Badge, Btn, fmtDate, inputCls } from './ui';

type Row = { section: string; id: string; kind: string; actor_handle: string; post_id: string; preview: string | null; is_read: boolean; created_at: string };
type P = { id: number; author_handle: string; content_ku: string };

const KIND: Record<string, string> = { comment: 'تعليق', mention: 'ذكر', reported_post: 'بلاغ على منشور', reported_comment: 'بلاغ على تعليق', reported_account: 'بلاغ على الحساب', post_removed: 'حذف منشور', comment_removed: 'حذف تعليق' };

// Interaction as an official account: inbox (replies / admin), recent posts (like, repost, comment) and follow.
export default function OfficialInteract({ acc, unread, onChange }: { acc: { id: string }; unread: { replies: number; admin: number }; onChange: () => void }) {
  const [view, setView] = useState<'inbox' | 'posts' | 'follow'>('inbox');
  const [rows, setRows] = useState<Row[]>([]);
  const [ctx, setCtx] = useState<Record<string, string>>({});
  const [posts, setPosts] = useState<P[]>([]);
  const [text, setText] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [uname, setUname] = useState('');
  const [found, setFound] = useState<{ id: string; username: string } | null>(null);

  const loadInbox = useCallback(async () => {
    const r = await supabase.rpc('admin_official_inbox', { p_user: acc.id });
    if (r.error) { setError(r.error.message); return; }
    const list = (r.data as Row[]) || [];
    setRows(list);
    const ids = Array.from(new Set(list.filter((x) => x.section === 'reply' && x.post_id).map((x) => x.post_id)));
    if (ids.length) {
      const pr = await supabase.from('posts').select('id,content_ku').in('id', ids.map(Number));
      const m: Record<string, string> = {};
      ((pr.data as any[]) || []).forEach((p) => { m[String(p.id)] = String(p.content_ku || '').slice(0, 100); });
      setCtx(m);
    }
  }, [acc.id]);
  const loadPosts = useCallback(async () => {
    const r = await supabase.from('posts').select('id,author_handle,content_ku').neq('user_id', acc.id)
      .order('created_at', { ascending: false }).limit(20);
    if (!r.error) setPosts((r.data as P[]) || []);
  }, [acc.id]);
  useEffect(() => { loadInbox(); }, [loadInbox]);
  useEffect(() => { if (view === 'posts') loadPosts(); }, [view, loadPosts]);

  const act = async (fn: () => PromiseLike<{ error: { message: string } | null }>, ok: string) => {
    setBusy(true); setError(''); setMsg('');
    const r = await fn();
    setBusy(false);
    if (r.error) { setError(r.error.message); return false; }
    setMsg(ok);
    return true;
  };

  const markRead = async (section: string) => {
    if (await act(() => supabase.rpc('admin_official_mark_read', { p_user: acc.id, p_section: section }), 'تم التعليم كمقروء.')) { loadInbox(); onChange(); }
  };
  const comment = async (key: string, postId: string, prefix: string) => {
    const body = `${prefix}${(text[key] || '').trim()}`;
    if (await act(() => supabase.rpc('admin_comment_as', { p_user: acc.id, p_post: Number(postId), p_content: body }), 'تم التعليق.')) {
      setText((t) => ({ ...t, [key]: '' })); setOpen(null);
    }
  };
  const search = async () => {
    const h = uname.trim().replace(/^@+/, '').toLowerCase();
    if (!h) return;
    const r = await supabase.rpc('admin_users', { p_query: h, p_limit: 20 });
    const hit = ((r.data as any[]) || []).find((u) => String(u.username).replace(/^@+/, '').toLowerCase() === h);
    setFound(hit ? { id: hit.id, username: hit.username } : null);
    if (!hit) setError('لا يوجد حساب بهذا الاسم.');
  };

  const replies = rows.filter((x) => x.section === 'reply');
  const admin = rows.filter((x) => x.section === 'admin');

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Btn kind={view === 'inbox' ? 'primary' : 'plain'} onClick={() => setView('inbox')}>الوارد {unread.replies + unread.admin > 0 ? `(${unread.replies + unread.admin})` : ''}</Btn>
        <Btn kind={view === 'posts' ? 'primary' : 'plain'} onClick={() => setView('posts')}>تفاعل مع المنشورات</Btn>
        <Btn kind={view === 'follow' ? 'primary' : 'plain'} onClick={() => setView('follow')}>المتابعة</Btn>
      </div>
      {error && <p className="text-sm text-red-600" dir="ltr">{error}</p>}
      {msg && <p className="text-sm text-green-700">{msg}</p>}

      {view === 'inbox' && (
        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1"><b className="text-sm">الإدارة {unread.admin > 0 && <Badge tone="red">{unread.admin}</Badge>}</b>
              {unread.admin > 0 && <Btn onClick={() => markRead('admin')}>تعليم الكل كمقروء</Btn>}</div>
            {admin.length === 0 && <p className="text-xs text-gray-500">لا إشعارات إدارة.</p>}
            {admin.map((x) => (
              <div key={'a' + x.id} className={`text-sm border-b border-gray-100 py-2 ${x.is_read ? '' : 'font-semibold'}`}>
                <span>{KIND[x.kind] || x.kind}</span> <span className="text-xs text-gray-500">{fmtDate(x.created_at)}</span>
                {x.preview && <p className="text-xs text-gray-600" dir="auto">{x.preview}</p>}
              </div>
            ))}
          </div>
          <div>
            <div className="flex items-center justify-between mb-1"><b className="text-sm">يحتاج رداً {unread.replies > 0 && <Badge tone="amber">{unread.replies}</Badge>}</b>
              {unread.replies > 0 && <Btn onClick={() => markRead('reply')}>تعليم الكل كمقروء</Btn>}</div>
            {replies.length === 0 && <p className="text-xs text-gray-500">لا تعليقات ولا ذكر جديد.</p>}
            {replies.map((x) => (
              <div key={'r' + x.id} className={`text-sm border-b border-gray-100 py-2 ${x.is_read ? '' : 'font-semibold'}`}>
                <b dir="ltr">{x.actor_handle}</b> · {KIND[x.kind] || x.kind} <span className="text-xs text-gray-500">{fmtDate(x.created_at)}</span>
                {x.preview && <p dir="auto">{x.preview}</p>}
                {ctx[x.post_id] && <p className="text-xs text-gray-500" dir="auto">على: « {ctx[x.post_id]} »</p>}
                {open === 'r' + x.id ? (
                  <div className="mt-2 space-y-2">
                    <textarea className={inputCls} rows={2} value={text['r' + x.id] || ''} onChange={(e) => setText((t) => ({ ...t, ['r' + x.id]: e.target.value }))} placeholder={`رد على ${x.actor_handle}`} />
                    <div className="flex gap-2">
                      <Btn kind="primary" disabled={busy || !(text['r' + x.id] || '').trim()} onClick={() => comment('r' + x.id, x.post_id, x.actor_handle ? x.actor_handle + ' ' : '')}>إرسال</Btn>
                      <Btn onClick={() => setOpen(null)}>إلغاء</Btn>
                    </div>
                  </div>
                ) : (
                  x.post_id && <div className="mt-1"><Btn onClick={() => setOpen('r' + x.id)}>رد</Btn></div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {view === 'posts' && (
        <div className="space-y-3">
          {posts.map((p) => (
            <div key={p.id} className="border-b border-gray-100 pb-3 text-sm">
              <b dir="ltr">{p.author_handle}</b>
              <p className="text-gray-700 line-clamp-3" dir="auto">{p.content_ku}</p>
              <div className="flex flex-wrap gap-2 mt-2">
                <Btn disabled={busy} onClick={() => act(() => supabase.rpc('admin_like_as', { p_user: acc.id, p_post: p.id }), 'تم تبديل الإعجاب.')}>إعجاب</Btn>
                <Btn disabled={busy} onClick={() => act(() => supabase.rpc('admin_repost_as', { p_user: acc.id, p_post: p.id }), 'تمت إعادة النشر.')}>إعادة نشر</Btn>
                <Btn onClick={() => setOpen(open === 'p' + p.id ? null : 'p' + p.id)}>تعليق</Btn>
              </div>
              {open === 'p' + p.id && (
                <div className="mt-2 space-y-2">
                  <textarea className={inputCls} rows={2} value={text['p' + p.id] || ''} onChange={(e) => setText((t) => ({ ...t, ['p' + p.id]: e.target.value }))} placeholder="نص التعليق" />
                  <Btn kind="primary" disabled={busy || !(text['p' + p.id] || '').trim()} onClick={() => comment('p' + p.id, String(p.id), '')}>إرسال التعليق</Btn>
                </div>
              )}
            </div>
          ))}
          {posts.length === 0 && <p className="text-xs text-gray-500">لا منشورات.</p>}
        </div>
      )}

      {view === 'follow' && (
        <div className="space-y-2">
          <div className="flex gap-2">
            <input className={inputCls} dir="ltr" value={uname} onChange={(e) => setUname(e.target.value)} placeholder="اسم المستخدم" />
            <Btn onClick={search}>بحث</Btn>
          </div>
          {found && (
            <div className="flex items-center justify-between gap-2 text-sm">
              <b dir="ltr">@{String(found.username).replace(/^@+/, '')}</b>
              <div className="flex gap-2">
                <Btn kind="primary" disabled={busy} onClick={() => act(() => supabase.rpc('admin_follow_as', { p_user: acc.id, p_target: found.id, p_follow: true }), 'تمت المتابعة.')}>متابعة</Btn>
                <Btn kind="danger" disabled={busy} onClick={() => act(() => supabase.rpc('admin_follow_as', { p_user: acc.id, p_target: found.id, p_follow: false }), 'أُلغيت المتابعة.')}>إلغاء المتابعة</Btn>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
