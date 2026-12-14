'use client';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Card, inputCls } from './ui';

type Row = { id: number; at: string; admin_name: string; action: string; target: string; details: string };

const LABEL: Record<string, string> = {
  set_verified: 'تغيير التوثيق', set_friend: 'تغيير «Hevalê Rûpelê»', set_founder: 'تغيير وسم المؤسس', set_no_tier: 'إخفاء/إظهار المستوى', set_hidden: 'إخفاء/إظهار من البحث',
  ban: 'إيقاف حساب', unban: 'رفع إيقاف', delete_user: 'حذف حساب', delete_content: 'حذف محتوى', set_report_status: 'تغيير حالة بلاغ',
  set_setting: 'تغيير إعداد الموقع', edit_official_post: 'تعديل منشور رسمي', warn_email: 'إرسال تنبيه تأكيد بريد',
  bot_create: 'إنشاء بوت', bot_toggle: 'تشغيل/إيقاف بوت', bot_update: 'تعديل بوت', bot_delete: 'إلغاء تسجيل بوت', bot_content_add: 'إضافة محتوى لبوت', bot_content_delete: 'حذف محتوى بوت',
};
const GROUP: [string, string, (a: string) => boolean][] = [
  ['all', 'الكل', () => true],
  ['users', 'الأعضاء', (a) => /verified|friend|founder|tier|hidden|ban|delete_user|warn_email/.test(a)],
  ['content', 'المحتوى والبلاغات', (a) => /content|report|official_post/.test(a) && !/^bot_/.test(a)],
  ['bots', 'البوتات', (a) => /^bot_/.test(a)],
  ['site', 'إعدادات الموقع', (a) => /setting/.test(a)],
];
const t = (iso: string) => new Date(iso).toLocaleString();

export default function AuditTab() {
  const [rows, setRows] = useState<Row[]>([]);
  const [err, setErr] = useState('');
  const [grp, setGrp] = useState('all');
  const [q, setQ] = useState('');
  useEffect(() => {
    supabase.rpc('admin_audit_list', { p_limit: 300 }).then((r) => {
      if (r.error) { setErr(/admin_audit_list|does not exist/i.test(r.error.message) ? 'شغّل ملف admin_audit.sql في Supabase أولاً.' : r.error.message); return; }
      setRows((r.data as Row[]) || []);
    });
  }, []);
  const g = GROUP.find((x) => x[0] === grp)!;
  const shown = useMemo(() => rows.filter((r) => g[2](r.action) && (!q || `${r.target} ${r.details} ${r.admin_name} ${r.action}`.toLowerCase().includes(q.toLowerCase()))), [rows, g, q]);

  return (
    <div className="space-y-3">
      <Card>
        <h2 className="font-bold mb-1">🧾 سجل إجراءات الإدارة</h2>
        <p className="text-xs text-gray-500 mb-3">كل ما يُفعل من لوحة التحكم يُسجَّل: من، ومتى، وعلى من. يُسجَّل ابتداءً من تفعيل هذا السجل، لا بأثر رجعي.</p>
        <div className="flex flex-wrap gap-2 mb-3">
          {GROUP.map(([k, l]) => (
            <button key={k} type="button" onClick={() => setGrp(k)} className={`px-3 h-8 rounded-full text-xs font-semibold border ${grp === k ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-700 border-gray-300'}`}>{l}</button>
          ))}
        </div>
        <input className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث في السجل" />
      </Card>
      {err && <p className="text-sm text-red-600">{err}</p>}
      <div className="bg-white border border-gray-200 rounded-2xl divide-y divide-gray-100">
        {shown.length === 0 && !err && <p className="p-4 text-sm text-gray-500">لا توجد إجراءات مسجَّلة بعد.</p>}
        {shown.map((r) => (
          <div key={r.id} className="p-3 text-sm flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-xs text-gray-400 w-40 shrink-0" dir="ltr">{t(r.at)}</span>
            <b>{LABEL[r.action] || r.action}</b>
            {r.target && <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-xs font-bold" dir="ltr">{r.target}</span>}
            {r.details && <span className="text-xs text-gray-600" dir="auto">{r.details}</span>}
            <span className="ms-auto px-2 py-0.5 rounded-full bg-gray-100 text-xs" dir="ltr">@{r.admin_name || '—'}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
