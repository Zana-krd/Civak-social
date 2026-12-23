'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Badge, Btn, Card, Field, fmtDate, inputCls } from './ui';
import AccountsCard from './AccountsCard';
import DeleteReasonsCard from './DeleteReasonsCard';
import ReactivationCard from './ReactivationCard';
import LevelProgressCard from './LevelProgressCard';
import { logAdmin } from '../../lib/adminLog';

type Client = { platform: string; os: string; device: string; browser: string; pwa: boolean; lang: string; last: string };
type U = {
  id: string; username: string; email: string; created_at: string; last_sign_in_at: string | null;
  posts: number; comments: number; is_admin: boolean; banned: boolean; ban_until: string | null; ban_reason: string | null; hidden: boolean; verified: boolean; official: boolean; no_tier: boolean; founder: boolean; friend: boolean;
  confirmed: boolean; is_bot: boolean; deactivated_until?: string | null; delete_after?: string | null; clients: Client[]; push: string[];
};

const PLAT: Record<string, string> = { ios: '🍎', android: '🤖', desktop: '💻', other: '❔' };
const PUSH: Record<string, string> = { apple: 'Apple', fcm: 'FCM', mozilla: 'Mozilla', other: 'Push' };
const uname = (u: U) => String(u.username).replace(/^@+/, '') || '—';
const ago = (v?: string | null) => {
  if (!v) return '—';
  const m = Math.max(0, Math.round((Date.now() - new Date(v).getTime()) / 60000));
  if (m < 2) return 'الآن';
  if (m < 60) return `قبل ${m} د`;
  if (m < 48 * 60) return `قبل ${Math.round(m / 60)} س`;
  return `قبل ${Math.round(m / 1440)} يوم`;
};
const daysLeft = (u: U) => Math.max(0, 7 - Math.floor((Date.now() - new Date(u.created_at).getTime()) / 86400000));
const bucketOf = (u: U): 'critical' | 'soon' | 'safe' => (daysLeft(u) <= 2 ? 'critical' : daysLeft(u) <= 4 ? 'soon' : 'safe');
const kindOf = (u: U) => (u.is_bot ? 'bot' : u.official ? 'official' : u.banned ? 'banned' : !u.confirmed ? 'unconfirmed' : 'member');
const lastActive = (u: U): number => Math.max(u.last_sign_in_at ? Date.parse(u.last_sign_in_at) : 0, ...u.clients.map((c) => (c.last ? Date.parse(c.last) : 0)), 0);
const DORMANT_OPTIONS: [number, string][] = [[14, '14 يومًا'], [30, 'شهر'], [90, '3 أشهر'], [180, '6 أشهر'], [365, 'سنة']];
const isDormantAfter = (u: U, days: number) => kindOf(u) === 'member' && Date.now() - Math.max(lastActive(u), Date.parse(u.created_at) || 0) > days * 86400000;
const platOf = (u: U) => (u.clients.length ? u.clients[0].platform : 'unknown');

function Chip({ on, onClick, children }: { on?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={`px-3 h-8 rounded-full text-xs font-semibold border whitespace-nowrap ${on ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-700 border-gray-300'}`}>
      {children}
    </button>
  );
}

export default function UsersTab() {
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<U[]>([]);
  const [error, setError] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const [mode, setMode] = useState<'ban' | 'delete' | null>(null);
  const [days, setDays] = useState('7');
  const [reason, setReason] = useState('');
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [founderId, setFounderId] = useState<string | null>(null);
  const [kind, setKind] = useState('all');
  const [plat, setPlat] = useState('all');
  const [flag, setFlag] = useState<'' | 'pwa' | 'push' | 'nopush' | 'ku' | 'so'>('');
  const [state, setState] = useState<'' | 'deactivated' | 'deleting' | 'banned'>('');
  const [showReasons, setShowReasons] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [dormantDays, setDormantDays] = useState(14);
  const [bucket, setBucket] = useState<'' | 'critical' | 'soon' | 'safe'>('');
  const [warnMsg, setWarnMsg] = useState('');
  const [sort, setSort] = useState<'active' | 'joined' | 'login' | 'posts' | 'deadline'>('active');
  useEffect(() => { supabase.rpc('admin_founder_id').then((r) => { if (!r.error && r.data) setFounderId(String(r.data)); }); }, []);

  const load = useCallback(async (query: string) => {
    setError('');
    const r = await supabase.rpc('admin_users2', { p_query: query, p_limit: 200 });
    if (r.error) { setError(r.error.message.includes('admin_users2') ? 'شغّل ملف admin_users_v2.sql في Supabase أولاً.' : r.error.message); return; }
    setRows(((r.data as U[]) || []).map((u) => ({ ...u, clients: u.clients || [], push: u.push || [] })));
  }, []);
  useEffect(() => { load(''); }, [load]);
  useEffect(() => { try { const k = sessionStorage.getItem('rupel_admin_users_kind'); if (k) { setKind(k); sessionStorage.removeItem('rupel_admin_users_kind'); } } catch { /* ignore */ } }, []);

  // every admin action also goes to the action log
  const rpcA = async (name: string, args: Record<string, any>) => {
    const r = await supabase.rpc(name, args);
    if (!r.error) {
      const t = rows.find((x) => x.id === args.p_user);
      const det = Object.entries(args).filter(([k]) => k !== 'p_user').map(([k, v]) => `${k.replace(/^p_/, '')}=${v === null ? 'permanent' : v}`).join(' · ');
      logAdmin(name.replace(/^admin_/, ''), t ? '@' + uname(t) : String(args.p_user || ''), det);
    }
    return r;
  };

  const warn = async (id: string) => {
    setBusy(true); setWarnMsg('');
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch('/api/admin-accounts', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token || ''}` }, body: JSON.stringify({ action: 'send', ids: [id] }) });
      const j = await res.json();
      if (j.ok && j.sent > 0) { logAdmin('warn_email', '@' + (rows.find((r) => r.id === id) ? uname(rows.find((r) => r.id === id)!) : id), 'تنبيه يدوي'); setWarnMsg('أُرسل التنبيه.'); }
      else setWarnMsg(j.skipped ? 'أُرسل له قبل أقل من 10 دقائق. انتظر قليلًا.' : 'لم يُرسل: ' + (j.message || j.error || ''));
    } catch { setWarnMsg('لم يُرسل.'); }
    setBusy(false);
  };

  const run = async (fn: () => PromiseLike<{ error: { message: string } | null }>) => {
    setBusy(true); setError('');
    const r = await fn();
    setBusy(false);
    if (r.error) { setError(r.error.message); return; }
    setMode(null); setReason(''); setTyped('');
    load(q);
  };

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: rows.length, member: 0, unconfirmed: 0, dormant: 0, bot: 0, official: 0, banned: 0, ios: 0, android: 0, desktop: 0, unknown: 0 };
    rows.forEach((u) => { c[kindOf(u)]++; if (isDormantAfter(u, dormantDays)) c.dormant++; const p = platOf(u); c[p] = (c[p] || 0) + 1; });
    return c;
  }, [rows, dormantDays]);

  const shown0 = rows.filter((u) => {
    if (kind === 'unconfirmed' && bucket && bucketOf(u) !== bucket) return false;
    if (kind === 'dormant') { if (!isDormantAfter(u, dormantDays)) return false; }
    else if (kind !== 'all' && kindOf(u) !== kind) return false;
    if (plat !== 'all' && !(plat === 'unknown' ? u.clients.length === 0 : u.clients.some((c) => c.platform === plat))) return false;
    if (state === 'deactivated' && !(u.deactivated_until && !u.delete_after)) return false;
    if (state === 'deleting' && !u.delete_after) return false;
    if (state === 'banned' && !u.banned) return false;
    if (flag === 'pwa' && !u.clients.some((c) => c.pwa)) return false;
    if (flag === 'push' && u.push.length === 0) return false;
    if (flag === 'nopush' && u.push.length > 0) return false;
    if ((flag === 'ku' || flag === 'so') && !u.clients.some((c) => c.lang === flag)) return false;
    return true;
  });
  const filterCount = (state ? 1 : 0) + (plat !== 'all' ? 1 : 0) + (flag ? 1 : 0);
  const sorted = [...shown0].sort((a, b) =>
    sort === 'deadline' ? Date.parse(a.created_at) - Date.parse(b.created_at)
    : sort === 'joined' ? Date.parse(b.created_at) - Date.parse(a.created_at)
    : sort === 'login' ? (b.last_sign_in_at ? Date.parse(b.last_sign_in_at) : 0) - (a.last_sign_in_at ? Date.parse(a.last_sign_in_at) : 0)
    : sort === 'posts' ? (b.posts + b.comments) - (a.posts + a.comments)
    : lastActive(b) - lastActive(a));
  const shown = sorted;

  const exportCsv = () => {
    const esc = (s: unknown) => `"${String(s ?? '').replace(/"/g, '""')}"`;
    const head = ['username', 'email', 'created', 'last_sign_in', 'confirmed', 'type', 'posts', 'comments', 'systems', 'push'];
    const lines = shown.map((u) => [uname(u), u.email, u.created_at, u.last_sign_in_at, u.confirmed, kindOf(u), u.posts, u.comments, u.clients.map((c) => `${c.device || c.os} ${c.browser}${c.pwa ? ' PWA' : ''}`).join(' | '), u.push.join('+')].map(esc).join(','));
    const blob = new Blob(['﻿' + [head.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'rupel-users.csv'; a.click();
  };

  const u = rows.find((x) => x.id === sel) || null;

  return (
    <div className="space-y-3">
      <form onSubmit={(e) => { e.preventDefault(); load(q); }} className="flex gap-2 items-center">
        <input className={inputCls} dir="ltr" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث باسم المستخدم أو البريد" />
        <Btn kind="primary" onClick={() => load(q)}>بحث</Btn>
        <Btn onClick={() => setShowFilters((v) => !v)}>تصفية{filterCount > 0 ? ` (${filterCount})` : ''}</Btn>
        <div className="relative">
          <Btn onClick={() => setShowMore((v) => !v)}>المزيد ▾</Btn>
          {showMore && (
            <div className="absolute end-0 mt-1 z-20 w-52 bg-white border border-gray-200 rounded-xl shadow-lg p-1">
              <button type="button" className="w-full text-start px-3 py-2 rounded-lg text-sm hover:bg-gray-50" onClick={() => { setShowMore(false); exportCsv(); }}>تصدير CSV</button>
              <button type="button" className="w-full text-start px-3 py-2 rounded-lg text-sm hover:bg-gray-50" onClick={() => { setShowMore(false); setShowReasons(true); }}>أسباب طلبات الحذف</button>
            </div>
          )}
        </div>
      </form>
      {error && <p className="text-sm text-red-700">{error}</p>}

      <div className="flex gap-1 overflow-x-auto border-b border-gray-200">
        {([['all', 'الكل'], ['member', 'أعضاء'], ['unconfirmed', 'غير مؤكد'], ['dormant', 'خاملون'], ['bot', 'بوتات'], ['official', 'رسمي'], ['banned', 'موقوف']] as const).map(([k, l]) => (
          <button key={k} type="button" onClick={() => { setKind(k); setBucket(''); if (k === 'unconfirmed') setSort('deadline'); else if (sort === 'deadline') setSort('active'); }}
            className={`px-4 py-2 text-sm whitespace-nowrap border-b-2 -mb-px ${kind === k ? 'border-gray-900 font-bold text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-800'}`}>
            {l} <span className="text-xs text-gray-400">{counts[k] ?? 0}</span>
          </button>
        ))}
      </div>

      {showFilters && (
      <Card>
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <span className="text-xs text-gray-500 w-14">الحالة</span>
          <Chip on={state === 'deactivated'} onClick={() => setState(state === 'deactivated' ? '' : 'deactivated')}>عطّلوا مؤقتًا {rows.filter((x) => x.deactivated_until && !x.delete_after).length}</Chip>
          <Chip on={state === 'deleting'} onClick={() => setState(state === 'deleting' ? '' : 'deleting')}>طلبوا الحذف {rows.filter((x) => x.delete_after).length}</Chip>
          <Chip on={state === 'banned'} onClick={() => setState(state === 'banned' ? '' : 'banned')}>أوقفتُهم أنا {rows.filter((x) => x.banned).length}</Chip>
        </div>
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <span className="text-xs text-gray-500 w-14">النظام</span>
          {([['all', 'الكل'], ['ios', 'iOS'], ['android', 'Android'], ['desktop', 'كمبيوتر'], ['unknown', 'غير معروف']] as const).map(([k, l]) => (
            <Chip key={k} on={plat === k} onClick={() => setPlat(k)}>{l} {k === 'all' ? '' : counts[k] ?? 0}</Chip>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-gray-500 w-14">أخرى</span>
          {([['pwa', 'PWA مثبّت'], ['push', 'إشعارات مفعّلة'], ['nopush', 'بلا إشعارات'], ['ku', 'كرمانجي'], ['so', 'سوراني']] as const).map(([k, l]) => (
            <Chip key={k} on={flag === k} onClick={() => setFlag(flag === k ? '' : k)}>{l}</Chip>
          ))}
          {filterCount > 0 && <button type="button" className="text-xs text-amber-700 font-semibold" onClick={() => { setState(''); setPlat('all'); setFlag(''); }}>مسح التصفية</button>}
        </div>
      </Card>
      )}
      <p className="text-xs text-gray-500">{shown.length} من {rows.length} · «النظام» يُسجَّل عندما يفتح العضو التطبيق، لذا بعض الحسابات القديمة تظهر «غير معروف».</p>

      {u && (
        <div className="border-2 border-amber-400 rounded-2xl bg-white p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <b className="text-base" dir="ltr">@{uname(u)}</b>
                {u.is_bot && <Badge tone="dark">🤖 بوت</Badge>}
                {u.is_admin && <Badge tone="dark">مشرف</Badge>}
                {u.hidden && <Badge>مخفي من الاكتشاف</Badge>}
                {u.official && <Badge tone="amber">حساب رسمي</Badge>}
                {u.no_tier && <Badge>المستوى مخفي</Badge>}
                {u.founder && <Badge tone="dark">مؤسس</Badge>}
                {u.friend && <Badge tone="amber">Hevalê Rûpelê</Badge>}
                {u.verified && !u.official && <Badge tone="amber">موثّق</Badge>}
                {u.confirmed ? <Badge tone="green">بريد مؤكد</Badge> : !u.is_bot && <Badge tone="amber">البريد غير مؤكد</Badge>}
                {u.delete_after && <Badge tone="red">طلب الحذف بنفسه — يُحذف {fmtDate(u.delete_after)}</Badge>}
                {u.deactivated_until && !u.delete_after && <Badge tone="amber">عطّل حسابه حتى {fmtDate(u.deactivated_until)}</Badge>}
                {u.banned && <Badge tone="red">{u.ban_until ? `موقوف حتى ${fmtDate(u.ban_until)}` : 'موقوف نهائياً'}</Badge>}
              </div>
              <p className="text-sm text-gray-600 mt-1" dir="ltr">{u.email}</p>
            </div>
            <button type="button" className="text-sm text-gray-500" onClick={() => { setSel(null); setMode(null); }}>✕ إغلاق</button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            {[['انضم', fmtDate(u.created_at)], ['آخر دخول', fmtDate(u.last_sign_in_at)], ['منشورات', String(u.posts)], ['تعليقات', String(u.comments)]].map(([a, b]) => (
              <div key={a} className="border border-gray-200 rounded-xl p-2"><div className="text-xs text-gray-500">{a}</div><div className="text-sm font-bold">{b}</div></div>
            ))}
          </div>

          <div>
            <p className="text-xs font-bold text-gray-500 mb-1">الأجهزة والأنظمة</p>
            {u.clients.length === 0 ? <p className="text-sm text-gray-400">لم تُسجَّل بعد (تظهر عندما يفتح العضو التطبيق).</p> : u.clients.map((c, i) => (
              <p key={i} className="text-sm">{PLAT[c.platform] || '❔'} {c.device ? `${c.device} · ` : ''}{c.os} · {c.browser}{c.pwa ? ' · PWA' : ''}{c.lang ? ` · ${c.lang === 'so' ? 'سوراني' : 'كرمانجي'}` : ''} <span className="text-xs text-gray-500">({ago(c.last)})</span></p>
            ))}
            <p className="text-sm mt-1">الإشعارات: {u.push.length ? u.push.map((p) => PUSH[p] || p).join(' + ') : 'غير مفعّلة'}</p>
          </div>
          {u.ban_reason && <p className="text-xs text-red-700">سبب الإيقاف: {u.ban_reason}</p>}

          <div>
            <p className="text-xs font-bold text-gray-500 mb-1">التوثيق والظهور</p>
            <div className="flex flex-wrap gap-2">
              {!u.official && <Btn disabled={busy} onClick={() => run(() => rpcA('admin_set_verified', { p_user: u.id, p_verified: !u.verified }))}>{u.verified ? 'سحب التوثيق' : 'منح التوثيق'}</Btn>}
              {!u.official && <Btn disabled={busy} onClick={() => run(() => rpcA('admin_set_friend', { p_user: u.id, p_value: !u.friend }))}>{u.friend ? 'إزالة «Hevalê Rûpelê»' : 'منح «Hevalê Rûpelê»'}</Btn>}
              {founderId === u.id && <Btn disabled={busy} onClick={() => run(() => rpcA('admin_set_founder', { p_user: u.id, p_value: !u.founder }))}>{u.founder ? 'إزالة وسم المؤسس' : 'وسم المؤسس'}</Btn>}
              {!u.official && <Btn disabled={busy} onClick={() => run(() => rpcA('admin_set_no_tier', { p_user: u.id, p_value: !u.no_tier }))}>{u.no_tier ? 'إظهار المستوى' : 'إخفاء المستوى'}</Btn>}
              <Btn disabled={busy} onClick={() => run(() => rpcA('admin_set_hidden', { p_user: u.id, p_hidden: !u.hidden }))}>{u.hidden ? 'إظهار في الاقتراحات والبحث' : 'إخفاء من الاقتراحات والبحث'}</Btn>
            </div>
          </div>

          {warnMsg && <p className="text-sm">{warnMsg}</p>}
          {!u.is_admin && (
            <div>
              <p className="text-xs font-bold text-gray-500 mb-1">الإيقاف والحذف</p>
              <div className="flex flex-wrap gap-2">
                {!u.confirmed && !u.is_bot && <Btn disabled={busy} onClick={() => warn(u.id)}>إرسال تنبيه التأكيد</Btn>}
                {u.banned ? <Btn disabled={busy} onClick={() => run(() => rpcA('admin_unban', { p_user: u.id }))}>رفع الإيقاف</Btn> : <Btn onClick={() => setMode('ban')}>إيقاف مؤقت</Btn>}
                <Btn kind="danger" onClick={() => setMode('delete')}>حذف الحساب…</Btn>
              </div>
            </div>
          )}

          {mode === 'ban' && (
            <div className="p-3 bg-gray-50 rounded-xl space-y-2">
              <p className="text-xs text-gray-600">الموقوف يستطيع القراءة فقط، ولا ينشر ولا يعلّق ولا يتابع.</p>
              <Field label="المدة">
                <select className={inputCls} value={days} onChange={(e) => setDays(e.target.value)}>
                  <option value="1">يوم</option><option value="7">7 أيام</option><option value="30">30 يوماً</option><option value="">نهائياً</option>
                </select>
              </Field>
              <Field label="السبب (اختياري)"><input className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
              <div className="flex gap-2">
                <Btn kind="dangerSolid" disabled={busy} onClick={() => run(() => rpcA('admin_ban', { p_user: u.id, p_days: days ? Number(days) : null, p_reason: reason }))}>تأكيد الإيقاف</Btn>
                <Btn onClick={() => setMode(null)}>إلغاء</Btn>
              </div>
            </div>
          )}
          {mode === 'delete' && (
            <div className="p-3 bg-red-50 rounded-xl space-y-2">
              <p className="text-sm text-red-700">حذف نهائي للحساب وكل منشوراته وتعليقاته ولا يمكن التراجع. اكتب اسم المستخدم للتأكيد:</p>
              <input className={inputCls} dir="ltr" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={uname(u)} />
              <div className="flex gap-2">
                <Btn kind="dangerSolid" disabled={busy || typed.trim().toLowerCase() !== uname(u).toLowerCase()} onClick={() => run(async () => { const r = await rpcA('admin_delete_user', { p_user: u.id }); if (!r.error) setSel(null); return r; })}>حذف نهائي</Btn>
                <Btn onClick={() => setMode(null)}>إلغاء</Btn>
              </div>
            </div>
          )}
        </div>
      )}
      <LevelProgressCard />
      {kind === 'unconfirmed' && (() => {
        const un = rows.filter((r) => kindOf(r) === 'unconfirmed');
        const counts = { critical: un.filter((r) => bucketOf(r) === 'critical').length, soon: un.filter((r) => bucketOf(r) === 'soon').length, safe: un.filter((r) => bucketOf(r) === 'safe').length };
        return <AccountsCard counts={counts} bucket={bucket} onPick={setBucket} dueCount={un.filter((r) => daysLeft(r) <= 3).length} />;
      })()}
      {kind === 'dormant' && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-gray-700 bg-gray-50 border border-gray-200 rounded-xl p-3">
          <span>أعضاء مؤكَّدون لم يظهر لهم نشاط منذ:</span>
          {DORMANT_OPTIONS.map(([d, l]) => <Chip key={d} on={dormantDays === d} onClick={() => setDormantDays(d)}>{l}</Chip>)}
          <span className="text-gray-500">العدد: <b className="text-gray-900">{counts.dormant}</b></span>
        </div>
      )}
      {kind === 'dormant' && <ReactivationCard minDays={dormantDays} />}
      {showReasons && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center p-4 overflow-y-auto" onClick={() => setShowReasons(false)}>
          <div className="bg-white rounded-2xl w-full max-w-2xl p-4 mt-8 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <b className="text-base">أسباب طلبات حذف الحسابات</b>
              <button type="button" className="text-sm text-gray-500" onClick={() => setShowReasons(false)}>✕ إغلاق</button>
            </div>
            <DeleteReasonsCard />
          </div>
        </div>
      )}
      {(
      <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto">
        <table className="w-full text-sm min-w-[860px]">
          <thead>
            <tr className="text-xs text-gray-500 bg-gray-50">
              <th className="text-start font-semibold p-2">الحساب</th>
              <th className="text-start font-semibold p-2">النظام / المتصفح</th>
              <th className="text-start font-semibold p-2">الإشعارات</th>
              {(kind === 'unconfirmed' ? [['deadline', 'المتبقي'], ['joined', 'انضمّ'], ['login', 'آخر دخول'], ['posts', 'نشاط']] : [['active', 'آخر نشاط'], ['joined', 'انضمّ'], ['login', 'آخر دخول'], ['posts', 'نشاط']] as const).map(([k, l]) => (
                <th key={k} className="text-start font-semibold p-2">
                  <button type="button" onClick={() => setSort(k as any)} className={`inline-flex items-center gap-1 ${sort === k ? 'text-gray-900 font-bold' : 'hover:text-gray-800'}`}>{l}<span className="text-[10px]">{sort === k ? '▼' : '⇅'}</span></button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && <tr><td colSpan={7} className="p-4 text-gray-500">لا نتائج.</td></tr>}
            {shown.map((x) => (
              <tr key={x.id} onClick={() => { setSel(x.id); setMode(null); }} className={`border-t border-gray-100 cursor-pointer ${sel === x.id ? 'bg-amber-50' : ''}`}>
                <td className="p-2 align-top">
                  <div className="flex flex-wrap items-center gap-1">
                    <b dir="ltr">@{uname(x)}</b>
                    {x.is_bot && <Badge tone="dark">🤖 بوت</Badge>}
                    {x.is_admin && <Badge tone="dark">مشرف</Badge>}
                    {x.official && <Badge tone="amber">رسمي</Badge>}
                    {x.banned && <Badge tone="red">موقوف</Badge>}
                    {x.delete_after && <Badge tone="red">طلب الحذف · {fmtDate(x.delete_after)}</Badge>}
                    {x.deactivated_until && !x.delete_after && <Badge tone="amber">معطّل حتى {fmtDate(x.deactivated_until)}</Badge>}
                    {!x.confirmed && !x.is_bot && <Badge tone="amber">غير مؤكد · {daysLeft(x)} يوم</Badge>}
                  </div>
                  <div className="text-xs text-gray-500 max-w-[220px] truncate" dir="ltr">{x.email}</div>
                </td>
                <td className="p-2 align-top text-xs">
                  {x.clients.length === 0 ? <span className="text-gray-400">—</span> : x.clients.slice(0, 2).map((c, i) => (
                    <div key={i}>{PLAT[c.platform] || '❔'} {c.device || c.os} · {c.browser}{c.pwa && <span className="ms-1 px-1.5 rounded-full bg-gray-100 text-gray-700 font-bold">PWA</span>}</div>
                  ))}
                </td>
                <td className="p-2 align-top text-xs">{x.push.length ? x.push.map((p) => PUSH[p] || p).join(' + ') + ' ✓' : <span className="text-gray-400">لا</span>}</td>
                <td className="p-2 align-top text-xs whitespace-nowrap">{kind === 'unconfirmed' ? <Badge tone={bucketOf(x) === 'critical' ? 'red' : bucketOf(x) === 'soon' ? 'amber' : 'green'}>{daysLeft(x) > 0 ? `${daysLeft(x)} يوم` : 'انتهت المهلة'}</Badge> : (lastActive(x) ? ago(new Date(lastActive(x)).toISOString()) : '—')}</td>
                <td className="p-2 align-top text-xs whitespace-nowrap">{fmtDate(x.created_at)}</td>
                <td className="p-2 align-top text-xs whitespace-nowrap">{ago(x.last_sign_in_at)}</td>
                <td className="p-2 align-top text-xs whitespace-nowrap">{x.posts} / {x.comments}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}

    </div>
  );
}
