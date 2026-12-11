// POST /api/push  { notificationId }  (Authorization: Bearer <user access token>)
// Sends a device push for a notification the caller just created. The caller must be the actor of the
// notification, so this cannot be used to spam arbitrary people.
// Needs env: NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, SUPABASE_SERVICE_ROLE_KEY (all optional: if missing, it silently does nothing).
import { createClient } from '@supabase/supabase-js';
import { sendPush } from '../../../lib/webpush';

const TEXT: Record<string, Record<string, string>> = {
  ku: {
    like: 'ji postê te hez kir',
    comment: 'bersiv da te',
    reply: 'bersiv da şîroveya te',
    comment_like: 'şîroveya te hez kir',
    repost: 'nivîsa te dubare kir',
    follow: 'te şopand',
    mention: 'behsa te kir',
    fallback: 'tiştek nû ji te re heye',
  },
  so: {
    like: 'پۆستەکەتی بەدڵ بوو',
    comment: 'وەڵامی دایتەوە',
    reply: 'وەڵامی کۆمێنتەکەی تۆی دایەوە',
    comment_like: 'کۆمێنتەکەتی بەدڵ بوو',
    repost: 'پۆستەکەتی دووبارە بڵاوکردەوە',
    follow: 'شوێنت کەوت',
    mention: 'ئاماژەی بۆ کردیت',
    fallback: 'شتێکی نوێت هەیە',
  },
};

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const prv = process.env.VAPID_PRIVATE_KEY;
  if (!url || !anon || !service || !pub || !prv) return Response.json({ skipped: 'not configured' });

  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  let notificationId: string | undefined;
  try {
    notificationId = (await req.json())?.notificationId;
  } catch {}
  if (!token || !notificationId) return Response.json({ error: 'bad request' }, { status: 400 });

  const userClient = createClient(url, anon, { auth: { persistSession: false } });
  const { data: u } = await userClient.auth.getUser(token);
  const me = u?.user?.id;
  if (!me) return Response.json({ error: 'unauthorized' }, { status: 401 });

  const admin = createClient(url, service, { auth: { persistSession: false } });
  const { data: n } = await admin
    .from('notifications')
    .select('id, recipient_id, actor_id, type, post_id, created_at')
    .eq('id', notificationId)
    .maybeSingle();
  if (!n || n.actor_id !== me || n.recipient_id === me) return Response.json({ skipped: 'not allowed' });
  if (Date.now() - new Date(n.created_at).getTime() > 2 * 60 * 1000) return Response.json({ skipped: 'too old' });

  const [{ data: subs }, { data: prof }] = await Promise.all([
    admin.from('push_subscriptions').select('id, endpoint, p256dh, auth, lang').eq('user_id', n.recipient_id),
    admin.from('profiles').select('username').eq('id', me).maybeSingle(),
  ]);
  if (!subs?.length) return Response.json({ sent: 0 });

  const who = prof?.username ? '@' + String(prof.username).replace(/^@+/, '') : 'Rûpel';
  let sent = 0;
  const dead: string[] = [];
  await Promise.all(
    subs.map(async (s: any) => {
      const tx = TEXT[s.lang === 'so' ? 'so' : 'ku'];
      const payload = { title: 'Rûpel', body: `${who} ${tx[n.type] || tx.fallback}`, url: n.post_id ? `/?p=${n.post_id}` : '/', tag: `n-${n.id}` };
      try {
        const status = await sendPush(s, payload, { publicKey: pub, privateKey: prv, subject: 'mailto:info@rupel.app' });
        if (status === 404 || status === 410) dead.push(s.id);
        else if (status >= 200 && status < 300) sent++;
      } catch {}
    })
  );
  if (dead.length) await admin.from('push_subscriptions').delete().in('id', dead);
  return Response.json({ sent });
}
