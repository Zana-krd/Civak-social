// Automatic news posting (server side only). Reads every active source, and posts the newest unseen articles
// from its official account. Needs a Supabase client made with the service role key.
import type { SupabaseClient } from '@supabase/supabase-js';
import { loadFeed, scriptOf } from './newsFeed';

const MAX_AGE_MS = 48 * 3600 * 1000; // never post old news
const MAX_PER_SOURCE_PER_DAY = 2; // at most 2 posts per source in any 24 hours
const MIN_GAP_MS = 5 * 3600 * 1000; // at least 5 hours between two posts of the same source

export type RunReport = { sourceId: string; label: string; published: number; skipped: number; status: string };

export async function runSources(admin: SupabaseClient, onlyId?: string): Promise<RunReport[]> {
  let q = admin.from('news_sources').select('*').eq('active', true);
  if (onlyId) q = admin.from('news_sources').select('*').eq('id', onlyId);
  const { data: sources, error } = await q;
  if (error) throw new Error(error.message);
  const reports: RunReport[] = [];

  for (const s of (sources as any[]) || []) {
    const rep: RunReport = { sourceId: s.id, label: s.label || s.url, published: 0, skipped: 0, status: 'ok' };
    try {
      const prof = await admin.from('profiles').select('username, full_name, official').eq('id', s.account_id).maybeSingle();
      if (!prof.data || !(prof.data as any).official) throw new Error('الحساب غير رسمي أو محذوف');
      const handle = '@' + String((prof.data as any).username).replace(/^@+/, '');
      const name = (prof.data as any).full_name || (prof.data as any).username;

      // The account's script decides which titles it accepts: a Latin name (Rûpel Nûçe) is Kurmancî, an Arabic-script name is Soranî.
      const acctScript: 'ar' | 'lat' = /[\u0600-\u06FF]/.test(String(name)) ? 'ar' : 'lat';
      const feed = await loadFeed(s.url);
      // daily cap per source: count what this account already posted from this site in the last 24 hours
      let host = '';
      try { host = new URL(s.url).hostname.replace(/^www\./, ''); } catch { /* keep empty */ }
      let left = MAX_PER_SOURCE_PER_DAY;
      if (host) {
        const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
        const c = await admin.from('posts').select('id', { count: 'exact', head: true })
          .eq('user_id', s.account_id).gte('created_at', since).ilike('content_ku', `%${host}%`);
        left = MAX_PER_SOURCE_PER_DAY - (c.count || 0);
      }
      if (left <= 0) {
        rep.status = `ok — بلغ الحد اليومي (${MAX_PER_SOURCE_PER_DAY} أخبار لكل مصدر)`;
        await admin.from('news_sources').update({ last_run: new Date().toISOString(), last_status: rep.status }).eq('id', s.id);
        reports.push(rep);
        continue;
      }
      // Spread the day's posts: one post per source per run, and at least MIN_GAP_MS since this source's last post,
      // so the 2 daily posts land hours apart instead of in one batch.
      if (host) {
        const last = await admin.from('posts').select('created_at').eq('user_id', s.account_id).ilike('content_ku', `%${host}%`)
          .order('created_at', { ascending: false }).limit(1);
        const lastT = Date.parse(String((last.data as any[])?.[0]?.created_at || ''));
        if (Number.isFinite(lastT) && Date.now() - lastT < MIN_GAP_MS) {
          rep.status = 'ok — انتظار الفاصل بين خبرين من هذا المصدر';
          await admin.from('news_sources').update({ last_run: new Date().toISOString(), last_status: rep.status }).eq('id', s.id);
          reports.push(rep);
          continue;
        }
      }
      const limit = 1;
      const fresh = feed.items.filter((i) => {
        const sc = scriptOf(i.title);
        if (sc && sc !== acctScript) { rep.skipped++; return false; } // wrong language for this account
        const t = Date.parse(i.date || '');
        return !Number.isFinite(t) || Date.now() - t < MAX_AGE_MS;
      });
      const toPost: typeof fresh = [];
      for (const it of fresh) {
        if (toPost.length >= limit) break;
        const dup = await admin.from('posts').select('id').ilike('content_ku', `%${it.link}%`).limit(1);
        if (dup.data && dup.data.length) { rep.skipped++; continue; }
        toPost.push(it);
      }
      for (const it of toPost.reverse()) { // oldest first, so the newest ends on top
        const title = it.title.replace(/\s+/g, ' ').trim().slice(0, 300);
        const ins = await admin.from('posts').insert({
          user_id: s.account_id, author_name: name, author_handle: handle,
          content_ku: `${title}\n\n${it.link}`, category: 'Giştî', likes: 0,
        });
        if (ins.error) throw new Error(ins.error.message);
        rep.published++;
      }
      rep.status = `ok — ${feed.kind}، ${feed.items.length} خبراً في الموجز`;
    } catch (e: any) {
      rep.status = e?.message === 'no_feed' ? 'لم يُعثر على موجز أخبار' : `خطأ: ${String(e?.message || e)}`.slice(0, 200);
    }
    await admin.from('news_sources').update({ last_run: new Date().toISOString(), last_status: rep.status }).eq('id', s.id);
    reports.push(rep);
  }
  return reports;
}
