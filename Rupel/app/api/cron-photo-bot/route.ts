// GET /api/cron-photo-bot — called every 2 hours with the other bots (.github/workflows/bots.yml). Needs env CRON_SECRET as a Bearer token.
// Photo bot: takes the newest "Featured pictures" of Wikimedia Commons, keeps only freely licensed ones (public domain, CC0, CC BY, CC BY-SA),
// stores a copy in the media bucket and posts it with the fixed line "Wêneyê rojê" + photographer + licence + link to the original.
// Register the account in the admin panel (Bots -> create, kind "صور"). ?dry=1 shows what would be posted without posting.
import { createClient } from '@supabase/supabase-js';

export const maxDuration = 60;

const TZ_OFFSET_H = 3;          // Erbil (UTC+3), same as the other bots
const START_H = 9, END_H = 22;  // activity hours
const CATEGORY = 'Category:Featured_pictures_on_Wikimedia_Commons';
const UA = 'RupelPhotoBot/1.0 (https://rupel.app; info@rupel.app)';
const LINE = 'Wêneyê rojê';
const MAX_BYTES = 4.5 * 1024 * 1024;

// free licences only; anything with NC (non-commercial) or ND (no derivatives) is refused
const okLicense = (s: string) => /^(CC[ -]BY(-SA)?[ -]\d|CC0|Public domain|PD[ -])/i.test(s) && !/\b(NC|ND)\b/i.test(s) && !/-N[CD]/i.test(s);

const clean = (v: any, n: number) =>
  String(v ?? '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim().slice(0, n);

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret || !url || !service) return Response.json({ error: 'not_configured' }, { status: 500 });
  if ((req.headers.get('authorization') || '') !== `Bearer ${secret}`) return Response.json({ error: 'unauthorized' }, { status: 401 });
  const dry = new URL(req.url).searchParams.get('dry') === '1';
  const admin = createClient(url, service, { auth: { persistSession: false } });
  try { const ps = await admin.from('site_settings').select('value').eq('key', 'bots_paused').maybeSingle(); if (ps.data && (ps.data as any).value === true) return Response.json({ ok: true, paused: true }); } catch {}

  const now = new Date();
  const local = new Date(now.getTime() + TZ_OFFSET_H * 3600 * 1000);
  const hour = local.getUTCHours();
  const dayStartUtc = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - TZ_OFFSET_H * 3600 * 1000).toISOString();
  if (!dry && (hour < START_H || hour >= END_H)) return Response.json({ ok: true, note: 'outside activity hours' });

  const { data: bots, error } = await admin.from('bots').select('*').eq('kind', 'photo').eq('active', true);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const reports: any[] = [];

  for (const b of ((bots as any[]) || [])) {
    const rep: any = { bot: b.id, posted: 0, status: 'ok' };
    try {
      const today = await admin.from('posts').select('id', { count: 'exact', head: true }).eq('user_id', b.account_id).gte('created_at', dayStartUtc);
      if (!dry && (today.count || 0) >= Number(b.daily_max || 1)) { rep.status = 'done for today'; reports.push(rep); continue; }
      // one post per run, and not two within 3 hours
      if (!dry && b.last_post_at && now.getTime() - Date.parse(b.last_post_at) < 3 * 3600 * 1000) { rep.status = 'waiting between posts'; reports.push(rep); continue; }

      const prof = await admin.from('profiles').select('username, full_name').eq('id', b.account_id).maybeSingle();
      if (!prof.data) throw new Error('account missing');

      const api = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&generator=categorymembers'
        + `&gcmtitle=${encodeURIComponent(CATEGORY)}&gcmtype=file&gcmsort=timestamp&gcmdir=desc&gcmlimit=60`
        + '&prop=imageinfo&iiprop=url|mime|size|extmetadata&iiurlwidth=1280&iiextmetadatafilter=LicenseShortName|Artist|AttributionRequired';
      const r = await fetch(api, { headers: { 'User-Agent': UA, Accept: 'application/json' }, cache: 'no-store' });
      if (!r.ok) throw new Error(`commons ${r.status}`);
      const j: any = await r.json();
      const pages: any[] = Array.isArray(j?.query?.pages) ? j.query.pages : Object.values(j?.query?.pages || {});
      pages.sort((a, c) => (a.index || 0) - (c.index || 0));

      // what this bot already posted (links to the original pages)
      const prev = await admin.from('posts').select('content_ku').eq('user_id', b.account_id).order('created_at', { ascending: false }).limit(400);
      const seen = ((prev.data as any[]) || []).map((p) => String(p.content_ku || '')).join('\n');

      const cands: any[] = [];
      for (const p of pages) {
        const ii = p?.imageinfo?.[0];
        if (!ii || !ii.thumburl || !ii.descriptionurl) continue;
        if (!/^image\/(jpeg|png|webp)$/.test(String(ii.mime || ''))) continue;
        const lic = clean(ii.extmetadata?.LicenseShortName?.value, 40);
        if (!okLicense(lic)) continue;
        if (seen.includes(String(ii.descriptionurl))) continue;
        cands.push({ ii, lic });
      }
      rep.candidates = cands.length;
      if (!cands.length) { rep.status = 'no new free pictures'; reports.push(rep); continue; }
      const pick = cands[Math.floor(Math.random() * Math.min(cands.length, 15))];
      const artist = clean(pick.ii.extmetadata?.Artist?.value, 80) || 'Wikimedia Commons';
      const content = `${LINE}\n\nWêne: ${artist} · ${pick.lic}\n${pick.ii.descriptionurl}`;
      rep.preview = { content, image: pick.ii.thumburl };
      if (dry) { reports.push(rep); continue; }

      const img = await fetch(pick.ii.thumburl, { headers: { 'User-Agent': UA }, cache: 'no-store' });
      if (!img.ok) throw new Error(`image ${img.status}`);
      const buf = Buffer.from(await img.arrayBuffer());
      if (buf.length > MAX_BYTES) { rep.status = 'picture too big, will try another next run'; reports.push(rep); continue; }
      const ct = String(img.headers.get('content-type') || pick.ii.mime || 'image/jpeg').split(';')[0];
      const ext = ct.includes('png') ? 'png' : ct.includes('webp') ? 'webp' : 'jpg';
      const path = `posts/photo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const up = await admin.storage.from('media').upload(path, buf, { contentType: ct, cacheControl: '31536000', upsert: false });
      if (up.error) throw new Error(up.error.message);
      const pub = admin.storage.from('media').getPublicUrl(path).data.publicUrl;

      const handle = '@' + String((prof.data as any).username).replace(/^@+/, '');
      const name = (prof.data as any).full_name || (prof.data as any).username;
      const ins = await admin.from('posts').insert({ user_id: b.account_id, author_name: name, author_handle: handle, content_ku: content, image_url: pub, category: 'Giştî', likes: 0 });
      if (ins.error) throw new Error(ins.error.message);
      await admin.from('bots').update({ last_post_at: now.toISOString(), last_status: 'ok' }).eq('id', b.id);
      rep.posted = 1;
    } catch (e: any) {
      rep.status = `error: ${String(e?.message || e)}`.slice(0, 200);
      await admin.from('bots').update({ last_status: rep.status }).eq('id', b.id);
    }
    reports.push(rep);
  }
  return Response.json({ ok: true, reports });
}
