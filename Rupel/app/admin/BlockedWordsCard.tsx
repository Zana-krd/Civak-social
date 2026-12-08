'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Btn, Card, inputCls } from './ui';

type W = { word: string; created_at: string };

export default function BlockedWordsCard() {
  const [list, setList] = useState<W[]>([]);
  const [word, setWord] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const r = await supabase.rpc('admin_blocked_words');
    if (r.error) setMsg(r.error.message + ' (شغّل word_filter.sql)');
    else setList((r.data || []) as W[]);
  };
  useEffect(() => {
    load();
  }, []);

  const add = async () => {
    const w = word.trim();
    if (w.length < 2) return;
    setBusy(true);
    const r = await supabase.rpc('admin_add_blocked_word', { p_word: w });
    setBusy(false);
    if (r.error) return setMsg(r.error.message);
    setWord('');
    setMsg('');
    load();
  };
  const remove = async (w: string) => {
    setBusy(true);
    const r = await supabase.rpc('admin_remove_blocked_word', { p_word: w });
    setBusy(false);
    if (r.error) return setMsg(r.error.message);
    load();
  };

  return (
    <Card>
      <h2 className="font-bold mb-1">الكلمات الممنوعة</h2>
      <p className="text-xs text-gray-500 mb-3">
        أي منشور أو تعليق يحتوي إحدى هذه الكلمات (ككلمة كاملة) يُرفض، ويُطلب من العضو تعديله. المشرفون والبوتات مستثنون. يمكن كتابة عبارة من كلمتين أيضًا. الأفضل كتابة الكلمة بالأبجديتين.
      </p>
      <div className="flex gap-2 mb-3">
        <input dir="auto" className={inputCls} value={word} onChange={(e) => setWord(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} placeholder="كلمة أو عبارة" />
        <Btn kind="primary" disabled={busy || word.trim().length < 2} onClick={add}>إضافة</Btn>
      </div>
      <div className="flex flex-wrap gap-2">
        {list.length === 0 && <p className="text-sm text-gray-500">لا توجد كلمات بعد.</p>}
        {list.map((w) => (
          <span key={w.word} className="inline-flex items-center gap-2 bg-gray-100 rounded-full ps-3 pe-1 h-8 text-sm" dir="auto">
            {w.word}
            <button type="button" disabled={busy} onClick={() => remove(w.word)} className="w-6 h-6 rounded-full bg-white text-gray-600 hover:bg-red-50 hover:text-red-700" aria-label="حذف">×</button>
          </span>
        ))}
      </div>
      {msg && <p className="text-sm text-red-700 mt-2" dir="auto">{msg}</p>}
    </Card>
  );
}
