'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import StatsTab from './StatsTab';
import Icon from './icons';
import UsersTab from './UsersTab';
import ContentTab from './ContentTab';
import AnnouncementsTab from './AnnouncementsTab';
import AdsTab from './AdsTab';
import SettingsTab from './SettingsTab';
import OfficialTab from './OfficialTab';
import NewsTab from './NewsTab';
import BotsTab from './BotsTab';
import WaitlistTab from './WaitlistTab';
import AuditTab from './AuditTab';
import { logAdmin } from '../../lib/adminLog';

type Report = {
  id: number; target_type: string; target_id: string; reason: string; details: string | null; status: string;
  created_at: string; reporter: string; target_user: string; preview: string | null; image_url: string | null; report_count: number;
};

const REASONS: Record<string, string> = {
  abuse: 'تنمّر أو تحرش أو إساءة', hate: 'خطاب كراهية أو تمييز', violence: 'عنف أو محتوى صادم أو تهديد',
  inappropriate: 'محتوى غير لائق', child_safety: 'مشكلة تخص شخصاً دون 18 سنة', self_harm: 'انتحار أو إيذاء النفس',
  spam: 'سبام أو احتيال أو معلومات مضللة', illegal: 'أشياء ممنوعة أو نشاط غير قانوني',
  impersonation: 'انتحال هوية أو حساب مزيف', other: 'أخرى',
};
const STATUS: Record<string, string> = { new: 'جديد', reviewing: 'قيد المراجعة', dismissed: 'مرفوض', actioned: 'تم الإجراء' };
const TYPES: Record<string, string> = { post: 'منشور', comment: 'تعليق', account: 'حساب' };
const FILTERS: [string, string][] = [['open', 'المفتوحة'], ['new', 'الجديدة'], ['dismissed', 'المرفوضة'], ['actioned', 'المنفّذة'], ['all', 'الكل']];

function ReportsTab() {
  const [reports, setReports] = useState<Report[]>([]);
  const [filter, setFilter] = useState('open');
  const [busy, setBusy] = useState<number | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [reason, setReason] = useState('');

  const load = useCallback(async (f: string) => {
    setError('');
    const r = await supabase.rpc('admin_reports', { p_status: f, p_limit: 100 });
    if (r.error) { setError(r.error.message); return; }
    setReports((r.data as Report[]) || []);
  }, []);
  useEffect(() => { load('open'); }, [load]);

  const act = async (r: Report, action: 'dismiss' | 'review' | 'delete') => {
    setBusy(r.id);
    setError('');
    const res = action === 'delete'
      ? await supabase.rpc('admin_delete_content', { p_type: r.target_type, p_id: r.target_id, p_reason: reason.trim() || null })
      : await supabase.rpc('admin_set_report_status', { p_id: r.id, p_status: action === 'dismiss' ? 'dismissed' : 'reviewing' });
    setBusy(null);
    setConfirmId(null);
    setReason('');
    if (res.error) { setError(res.error.message); return; }
    logAdmin(action === 'delete' ? 'delete_content' : 'set_report_status', `${r.target_type} · @${String(r.target_user).replace(/^@+/, '')}`, action === 'delete' ? (reason.trim() ? `السبب: ${reason.trim()}` : '') : action === 'dismiss' ? 'رفض' : 'قيد المراجعة');
    load(filter);
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4">
        {FILTERS.map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => { setFilter(k); load(k); }}
            className={`px-4 h-9 rounded-full text-sm font-semibold border ${filter === k ? 'bg-amber-400 border-amber-400 text-gray-900' : 'bg-white border-gray-200 text-gray-700'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <p className="mb-3 text-sm text-red-700" dir="ltr">{error}</p>}
      {reports.length === 0 && !error && <p className="text-gray-500">لا توجد بلاغات.</p>}

      <div className="space-y-3">
        {reports.map((r) => (
          <div key={r.id} className="bg-white border border-gray-200 rounded-2xl p-4">
            <div className="flex flex-wrap items-center gap-2 text-xs mb-2">
              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold">{TYPES[r.target_type] || r.target_type}</span>
              <span className="px-2 py-0.5 rounded-full bg-red-50 text-red-700 font-bold">{REASONS[r.reason] || r.reason}</span>
              <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">{STATUS[r.status] || r.status}</span>
              {r.report_count > 1 && <span className="px-2 py-0.5 rounded-full bg-gray-900 text-white">{r.report_count} بلاغات</span>}
              <span className="text-gray-400 ms-auto" dir="ltr">{new Date(r.created_at).toLocaleString()}</span>
            </div>
            <p className="text-sm text-gray-600 mb-1">
              الكاتب: <b dir="ltr">@{String(r.target_user).replace(/^@+/, '')}</b> · المُبلِّغ: <b dir="ltr">@{String(r.reporter).replace(/^@+/, '')}</b>
            </p>
            {r.preview ? (
              <p className="bg-gray-50 border border-gray-100 rounded-xl p-3 text-sm whitespace-pre-wrap break-words mb-2">{r.preview}</p>
            ) : r.target_type !== 'account' ? (
              <p className="text-sm text-gray-400 mb-2">(المحتوى محذوف أو غير موجود)</p>
            ) : null}
            {r.image_url && <img src={r.image_url} alt="" className="max-h-48 rounded-xl border border-gray-100 mb-2" />}
            {r.details && <p className="text-sm text-gray-700 mb-2">«{r.details}»</p>}
            <div className="flex flex-wrap gap-2">
              {r.status !== 'dismissed' && (
                <button type="button" disabled={busy === r.id} onClick={() => act(r, 'dismiss')} className="px-4 h-9 rounded-full bg-white border border-gray-300 text-sm font-semibold">
                  رفض البلاغ
                </button>
              )}
              {r.status === 'new' && (
                <button type="button" disabled={busy === r.id} onClick={() => act(r, 'review')} className="px-4 h-9 rounded-full bg-white border border-gray-300 text-sm font-semibold">
                  قيد المراجعة
                </button>
              )}
              {r.target_type !== 'account' && r.preview !== null && (
                confirmId === r.id ? (
                  <div className="w-full space-y-2">
                    <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200}
                      placeholder="سبب الحذف (اختياري، يظهر لصاحب المحتوى)"
                      className="w-full h-10 px-3 rounded-xl border border-gray-300 text-sm" />
                    <button type="button" disabled={busy === r.id} onClick={() => act(r, 'delete')} className="px-4 h-9 rounded-full bg-red-600 text-white text-sm font-bold">
                      تأكيد الحذف النهائي
                    </button>
                  </div>
                ) : (
                  <button type="button" onClick={() => setConfirmId(r.id)} className="px-4 h-9 rounded-full bg-red-50 border border-red-200 text-red-700 text-sm font-semibold">
                    حذف المحتوى
                  </button>
                )
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const GROUPS: { title: string; items: [string, string, string][] }[] = [
  { title: 'الرئيسية', items: [['overview', 'نظرة عامة', 'overview'], ['analytics', 'تحليلات', 'analytics']] },
  { title: 'المجتمع', items: [['users', 'المستخدمون', 'users'], ['reports', 'البلاغات', 'reports'], ['content', 'المحتوى والأخبار', 'content']] },
  { title: 'الحسابات الخاصة', items: [['official', 'حسابات رسمية', 'official'], ['bots', 'البوتات', 'bots']] },
  { title: 'الإعلانات', items: [['notices', 'إعلانات رسمية', 'notices'], ['ads', 'إعلانات تجارية', 'ads']] },
  { title: 'النظام', items: [['audit', 'سجل الإجراءات', 'audit'], ['settings', 'الإعدادات', 'settings']] },
];
const TABS: [string, string][] = GROUPS.flatMap((g) => g.items.map(([k, l]) => [k, l] as [string, string]));

export default function AdminClient() {
  const [state, setState] = useState<'loading' | 'nosession' | 'denied' | 'ok'>('loading');
  const [tab, setTab] = useState('overview');
  const [newReports, setNewReports] = useState(0);
  const [waitPending, setWaitPending] = useState(0);
  const [contentKind, setContentKind] = useState<'post' | 'comment'>('post');
  const [contentSub, setContentSub] = useState<'posts' | 'news'>('posts');

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) { setState('nosession'); return; }
      const a = await supabase.rpc('is_admin');
      if (a.error || a.data !== true) { setState('denied'); return; }
      setState('ok');
    })();
  }, []);

  useEffect(() => {
    if (state !== 'ok') return;
    let stop = false;
    const poll = async () => {
      const r = await supabase.rpc('admin_stats');
      if (!stop && !r.error && r.data) setNewReports(Number((r.data as any).reports_new) || 0);
      try {
        const { data } = await supabase.auth.getSession();
        const res = await fetch('/api/admin-overview', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token || ''}` }, body: JSON.stringify({ action: 'badges' }) });
        const j = await res.json();
        if (!stop && j.ok) setWaitPending(Number(j.waitlistPending) || 0);
      } catch { /* badge is optional */ }
    };
    poll();
    const t = setInterval(poll, 60000);
    return () => { stop = true; clearInterval(t); };
  }, [state, tab]);

  useEffect(() => {
    document.title = (newReports > 0 ? `(${newReports}) ` : '') + 'Rûpel · لوحة التحكم';
  }, [newReports]);

  const wrap = 'min-h-screen bg-gray-50 text-gray-900 p-4 sm:p-8';
  if (state === 'loading') return <div className={wrap} dir="rtl">...</div>;
  if (state === 'nosession') return (
    <div className={wrap} dir="rtl">
      <p className="mb-3">سجّل الدخول في Rûpel أولاً ثم ارجع إلى هذه الصفحة.</p>
      <a className="text-amber-700 font-semibold" href="/">← Rûpel</a>
    </div>
  );
  if (state === 'denied') return (
    <div className={wrap} dir="rtl">
      <p className="mb-3">هذه الصفحة للمشرفين فقط.</p>
      <a className="text-amber-700 font-semibold" href="/">← Rûpel</a>
    </div>
  );

  const badgeOf = (k: string) => (k === 'reports' ? newReports : 0);
  const go = (k: string) => { if (k === 'news') { setContentSub('news'); k = 'content'; } setTab(k); window.scrollTo(0, 0); };
  return (
    <div className={wrap} dir="rtl">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-5">
          <h1 className="text-2xl font-extrabold text-amber-500">Rûpel · لوحة التحكم</h1>
          <a className="text-amber-700 font-semibold text-sm" href="/">← Rûpel</a>
        </div>

        {/* narrow screens: horizontal tabs */}
        <div className="flex gap-2 overflow-x-auto pb-2 mb-4 md:hidden">
          {TABS.map(([k, label]) => (
            <button key={k} type="button" onClick={() => go(k)}
              className={`shrink-0 px-4 h-9 rounded-full text-sm font-semibold border ${tab === k ? 'bg-gray-900 border-gray-900 text-white' : 'bg-white border-gray-200 text-gray-700'}`}>
              {label}
              {badgeOf(k) > 0 && <span className="ms-1.5 px-1.5 rounded-full bg-red-600 text-white text-[11px] font-bold">{badgeOf(k)}</span>}
            </button>
          ))}
        </div>

        {/* wide screens: the tab column on the right (first in the RTL row), content on the left */}
        <div className="flex gap-6 items-start">
          <aside className="hidden md:block w-56 shrink-0 sticky top-6 self-start">
            <nav className="bg-white border border-gray-200 rounded-2xl p-3 space-y-4">
              {GROUPS.map((g) => (
                <div key={g.title}>
                  <div className="px-2 mb-1 text-[11px] font-bold text-gray-400">{g.title}</div>
                  <div className="space-y-1">
                    {g.items.map(([k, label, icon]) => (
                      <button key={k} type="button" onClick={() => go(k)}
                        className={`w-full flex items-center gap-2 px-3 h-10 rounded-xl text-sm font-semibold text-start transition ${tab === k ? 'bg-gray-900 text-white' : 'text-gray-700 hover:bg-amber-50'}`}>
                        <Icon name={icon} className="w-5 h-5 shrink-0" />
                        <span className="flex-1">{label}</span>
                        {badgeOf(k) > 0 && <span className="px-1.5 rounded-full bg-red-600 text-white text-[11px] font-bold">{badgeOf(k)}</span>}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </nav>
          </aside>
          <div className="flex-1 min-w-0">
        {tab === 'overview' && <StatsTab onOpen={(t, k) => { if (k) setContentKind(k); if (t === 'news') { setContentSub('news'); t = 'content'; } else if (t === 'content') setContentSub('posts'); setTab(t); window.scrollTo(0, 0); }} />}
        {tab === 'analytics' && <StatsTab part="analytics" />}
        {tab === 'reports' && <ReportsTab />}
        {tab === 'users' && <UsersTab />}
        {tab === 'official' && <OfficialTab />}
        {tab === 'bots' && <BotsTab />}
        {tab === 'content' && (
          <div className="space-y-3">
            <div className="flex gap-2">
              {([['posts', 'المنشورات والتعليقات'], ['news', 'مصادر الأخبار']] as const).map(([k, l]) => (
                <button key={k} type="button" onClick={() => setContentSub(k)}
                  className={`px-4 h-9 rounded-full text-sm font-semibold border ${contentSub === k ? 'bg-gray-900 border-gray-900 text-white' : 'bg-white border-gray-200 text-gray-700'}`}>{l}</button>
              ))}
            </div>
            {contentSub === 'news' ? <NewsTab /> : <ContentTab key={contentKind} initialKind={contentKind} />}
          </div>
        )}
        {tab === 'notices' && <AnnouncementsTab />}
        {tab === 'ads' && <AdsTab />}
        {tab === 'audit' && <AuditTab />}
        {tab === 'settings' && <SettingsTab />}
          </div>
        </div>
      </div>
    </div>
  );
}
