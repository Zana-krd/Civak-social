'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Badge, Btn, Card, Field, fmtDate, inputCls } from './ui';
import OfficialProfile from './OfficialProfile';
import { logAdmin } from '../../lib/adminLog';

type Bot = { id: string; account_id: string; username: string; full_name: string; kind: string; lang: 'ku' | 'so'; daily_max: number; active: boolean; last_post_at: string | null; last_status: string | null; left: number; used: number };
type Item = { id: string; body: string; used_at: string | null };

const KINDS: [string, string][] = [
  ['photo', 'صور (Wikimedia Commons)'], ['poetry', 'شعر كلاسيكي'], ['proverb', 'أمثال وحكم'], ['question', 'سؤال اليوم'],
  ['didyouknow', 'هل تعلم؟'], ['history', 'في مثل هذا اليوم'], ['riddle', 'ألغاز'],
  ['words', 'تعلّم كلمات (كرمانجي ↔ سوراني)'], ['names', 'أسماء كردية ومعانيها'], ['food', 'المطبخ الكردي'],
  ['places', 'جمال كردستان (أماكن وطبيعة)'], ['music', 'أغنية اليوم (رابط يوتيوب)'], ['folk', 'حكايات وأساطير شعبية'],
  ['quiz', 'مسابقة ثقافية'], ['humor', 'طرائف نظيفة'], ['wisdom', 'اقتباسات وحكمة'], ['other', 'أخرى'],
];

export default function BotsTab() {
  const [bots, setBots] = useState<Bot[]>([]);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [uname, setUname] = useState('');
  const [fname, setFname] = useState('');
  const [kind, setKind] = useState('poetry');
  const [lang, setLang] = useState<'ku' | 'so'>('ku');
  const [max, setMax] = useState(2);
  const [open, setOpen] = useState<Bot | null>(null);
  const [profOpen, setProfOpen] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [items, setItems] = useState<Item[]>([]);
  const [filter, setFilter] = useState<'all' | 'on' | 'off' | 'low'>('all');
  const [more, setMore] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  useEffect(() => { supabase.rpc('site_settings_public').then(({ data }) => setPaused(!!(data as any)?.bots_paused === true)); }, []);

  const call = useCallback(async (payload: any) => {
    const { data } = await supabase.auth.getSession();
    const res = await fetch('/api/admin-bots', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token || ''}` }, body: JSON.stringify(payload) });
    return res.json().catch(() => ({ error: String(res.status) }));
  }, []);
  const load = useCallback(async () => {
    const j = await call({ action: 'list' });
    if (!j.ok) setErr(/relation|schema cache|does not exist/i.test(String(j.error)) ? 'شغّل ملف bots.sql في Supabase أولاً.' : String(j.error)); else { setErr(''); setBots(j.bots); }
  }, [call]);
  useEffect(() => { load(); }, [load]);
  const loadItems = useCallback(async (b: Bot) => { const j = await call({ action: 'content_list', kind: b.kind, lang: b.lang }); if (j.ok) setItems(j.items); }, [call]);

  const run = async (payload: any, ok: string, after?: () => void) => {
    setBusy(true); setErr(''); setMsg('');
    const j = await call(payload);
    setBusy(false);
    if (!j.ok) return setErr(j.error === 'username_taken' ? 'اسم المستخدم مأخوذ.' : String(j.error || 'فشل'));
    {
      const bot = bots.find((x) => x.id === payload.id);
      logAdmin('bot_' + payload.action, bot ? '@' + bot.username : String(payload.username || payload.kind || ''), payload.action === 'update' ? `daily_max=${payload.dailyMax}` : payload.action === 'content_add' ? `${payload.kind}/${payload.lang}` : '');
    }
    setMsg(ok); load(); after?.();
  };

  return (
    <div className="space-y-4">
      <details className="bg-white border border-gray-200 rounded-2xl p-4">
        <summary className="cursor-pointer font-bold">➕ إنشاء بوت جديد</summary>
        <div className="space-y-3 mt-3">
          <p className="text-xs text-gray-500">يُنشأ الحساب مباشرة بدون بريد إلكتروني، ولا يمكن تسجيل الدخول إليه. تظهر عليه علامة 🤖 دائماً.</p>
          <div className="grid grid-cols-2 gap-3">
            <Field label="اسم المستخدم (إنجليزي)"><input className={inputCls} dir="ltr" value={uname} onChange={(e) => setUname(e.target.value)} placeholder="helbesta_roje" /></Field>
            <Field label="الاسم الظاهر"><input className={inputCls} value={fname} onChange={(e) => setFname(e.target.value)} placeholder="Helbesta Rojê" /></Field>
            <Field label="النوع"><select className={inputCls} value={kind} onChange={(e) => setKind(e.target.value)}>{KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
            <Field label="اللهجة"><select className={inputCls} value={lang} onChange={(e) => setLang(e.target.value as 'ku' | 'so')}><option value="ku">كرمانجي</option><option value="so">سوراني</option></select></Field>
            <Field label="أقصى عدد يومياً"><select className={inputCls} value={max} onChange={(e) => setMax(Number(e.target.value))}>{[1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}</select></Field>
          </div>
          <Btn kind="primary" disabled={busy || !uname.trim() || !fname.trim()} onClick={() => run({ action: 'create', username: uname, fullName: fname, kind, lang, dailyMax: max }, 'أُنشئ البوت. أضف له محتوى من «المحتوى».', () => { setUname(''); setFname(''); })}>إنشاء</Btn>
          {msg && <p className="text-sm text-green-700">{msg}</p>}
          {err && <p className="text-sm text-red-600">{err}</p>}
        </div>
      </details>

      {paused && <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">⏸ كل البوتات موقوفة الآن من «مفاتيح التحكم» في نظرة عامة، ولن تنشر حتى تعيد تشغيلها.</div>}
      {msg && <p className="text-sm text-green-700">{msg}</p>}
      {err && <p className="text-sm text-red-600">{err}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {([['all', `الكل ${bots.length}`], ['on', `يعمل ${bots.filter((b) => b.active).length}`], ['off', `متوقف ${bots.filter((b) => !b.active).length}`], ['low', `بنك المحتوى قارب على النفاد ${bots.filter((b) => b.kind !== 'photo' && b.left <= 3).length}`]] as const).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setFilter(k)} className={`px-3 h-8 rounded-full text-xs font-semibold border ${filter === k ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-700 border-gray-300'}`}>{l}</button>
        ))}
      </div>

      {bots.filter((b) => filter === 'all' || (filter === 'on' && b.active) || (filter === 'off' && !b.active) || (filter === 'low' && b.kind !== 'photo' && b.left <= 3)).map((b) => (
        <Card key={b.id}>
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <b>{b.full_name}</b><span dir="ltr" className="text-xs text-gray-500">@{b.username}</span>
              <Badge>{KINDS.find((k) => k[0] === b.kind)?.[1] || b.kind}</Badge>
              <Badge tone="amber">{b.lang === 'ku' ? 'كرمانجي' : 'سوراني'}</Badge>
              <Badge tone={b.active ? 'green' : 'red'}>{b.active ? 'يعمل' : 'متوقف'}</Badge>
            </div>
            <p className="text-xs text-gray-600">المتبقي في البنك: <b className={b.kind !== 'photo' && b.left <= 3 ? 'text-red-600' : ''}>{b.left}</b> · نُشر: {b.used} · أقصى يومياً: {b.daily_max} · آخر نشر: {fmtDate(b.last_post_at)}{b.last_status ? ` — ${b.last_status}` : ''}</p>
            <div className="flex gap-2 flex-wrap">
              <Btn disabled={busy} onClick={() => run({ action: 'toggle', id: b.id }, 'تم.')}>{b.active ? 'إيقاف' : 'تشغيل'}</Btn>
              <Btn onClick={() => { setOpen(open?.id === b.id ? null : b); setText(''); setItems([]); if (open?.id !== b.id) loadItems(b); }}>المحتوى</Btn>
              <Btn onClick={() => setMore(more === b.id ? null : b.id)}>{more === b.id ? 'أقل ▲' : 'المزيد ▼'}</Btn>
            </div>
            {more === b.id && (
              <div className="flex gap-2 flex-wrap">
                <Btn onClick={() => setProfOpen(profOpen === b.id ? null : b.id)}>الملف الشخصي</Btn>
                <select className="h-9 rounded-full border border-gray-300 bg-white px-3 text-sm font-semibold" value={b.daily_max} disabled={busy}
                  onChange={(e) => run({ action: 'update', id: b.id, dailyMax: Number(e.target.value) }, 'تم تعديل العدد اليومي.')}>
                  {[1, 2, 3].map((n) => <option key={n} value={n}>{n} يومياً</option>)}
                </select>
                <Btn kind="danger" disabled={busy} onClick={() => { if (confirm('إلغاء تسجيل هذا البوت؟ يبقى الحساب ومنشوراته.')) run({ action: 'delete', id: b.id }, 'أُلغي تسجيل البوت.'); }}>إلغاء التسجيل</Btn>
              </div>
            )}
            {profOpen === b.id && (
              <div className="border-t pt-3">
                <OfficialProfile id={b.account_id} bot onDone={(m) => { setMsg(m); setProfOpen(null); load(); }} />
              </div>
            )}
            {open?.id === b.id && (
              <div className="space-y-3 border-t pt-3">
                <Field label="أضف عناصر (افصل بين العناصر بسطر فارغ أو سطر ---)">
                  <textarea className={inputCls} rows={6} value={text} onChange={(e) => setText(e.target.value)} />
                </Field>
                <Btn kind="primary" disabled={busy || !text.trim()} onClick={() => run({ action: 'content_add', kind: b.kind, lang: b.lang, text }, 'أُضيف المحتوى.', () => { setText(''); loadItems(b); })}>إضافة</Btn>
                <div className="space-y-2">
                  {items.map((it) => (
                    <div key={it.id} className="flex gap-2 items-start text-sm border rounded-xl p-2">
                      <div className="flex-1 whitespace-pre-wrap" dir="auto">{it.body}{it.used_at ? <span className="text-xs text-gray-400"> — نُشر</span> : null}</div>
                      <Btn kind="danger" disabled={busy} onClick={() => run({ action: 'content_delete', id: it.id }, 'حُذف.', () => loadItems(b))}>حذف</Btn>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Card>
      ))}
    </div>
  );
}
