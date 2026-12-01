#!/usr/bin/env python3
"""Rupel notifications upgrade (stages 1 + 2):
  Stage 1 (list):
    - unread counter is based on "newest notification I have seen" (saved per user), not on a raw count
    - opening the list shows unread ones highlighted, 20 per page ("show more")
    - tapping a notification opens the post (post view window) or the person's profile
    - shows time ago + a snippet of the post; hides notifications caused by yourself
  Stage 2 (live):
    - fixes live notifications: the incoming row used ids instead of handles and was filtered out
    - re-subscribes after login (before, notifications were only loaded once at page open)
    - light polling every 30 s (only while the tab is visible) as a safety net
    - no duplicates when you are the one who triggered it
  For true real-time (instant) run notifications_realtime.sql once in Supabase.

Usage (project folder that contains app/):
    python3 install_notif.py            install
    python3 install_notif.py --undo     restore the backup
Then:  python3 install_light_mode.py --regen     and     npx tsc --noEmit

All-or-nothing: if any anchor is not found exactly once, NOTHING is changed.
"""
import pathlib
import re
import shutil
import sys

DICT_KU = """    notifMore: 'Bêtir nîşan bide',
    notifNew: 'Nû',
"""
DICT_SO = """    notifMore: 'زیاتر پیشان بدە',
    notifNew: 'نوێ',
"""

STATES = r'''  const [notifSeenAt, setNotifSeenAt] = useState<number>(0);
  const [notifPrevSeen, setNotifPrevSeen] = useState<number>(0);
  const [notifVisible, setNotifVisible] = useState<number>(20);
  const allProfilesRef = useRef<any[]>([]);
'''

NEW_EFFECT = r'''  useEffect(() => {
    allProfilesRef.current = allProfiles as any[];
  }, [allProfiles]);

  useEffect(() => {
    const uid = user?.id ? String(user.id) : '';
    const seenKey = 'rupel_notif_seen_' + uid;
    try {
      const raw = uid ? window.localStorage.getItem(seenKey) : null;
      const n = raw ? Number(raw) : 0;
      setNotifSeenAt(Number.isFinite(n) ? n : 0);
    } catch {
      setNotifSeenAt(0);
    }
    fetchNotifications().catch(() => {});
    if (!uid) return;

    const idMap = () => {
      const m = new Map<string, string>();
      (allProfilesRef.current || []).forEach((p: any) => {
        if (p?.id && p?.username) m.set(String(p.id), '@' + normHandle(p.username).replace(/^@/, ''));
      });
      return m;
    };
    const merge = (rows: any[]) => {
      const map = idMap();
      setNotifications((prev) => {
        const have = new Set(prev.map((n) => n.id));
        const add = rows.filter((r) => !have.has(String(r.id))).map((r) => mapDbNotification(r, map));
        if (add.length === 0) return prev;
        return [...add, ...prev].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      });
    };
    const poll = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const { data } = await supabase
        .from('notifications')
        .select('*')
        .eq('recipient_id', uid)
        .order('created_at', { ascending: false })
        .limit(50);
      if (data) merge(data);
    };
    const timer = window.setInterval(poll, 30000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') poll();
    };
    document.addEventListener('visibilitychange', onVisible);

    const channel = supabase
      .channel('notifications-realtime-' + uid)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications' },
        (payload: any) => {
          if (payload?.new) merge([payload.new]);
        }
      )
      .subscribe();

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      supabase.removeChannel(channel);
    };
  }, [user?.id]);
'''

MY_NOTIFS = r'''  const myNotifications = user
    ? notifications.filter((n) => {
        const mine =
          String((n as any).recipientId || '') === String(user.id) ||
          (!!myHandle && normHandle(n.targetHandle) === normHandle(myHandle));
        const self =
          String((n as any).actorId || '') === String(user.id) ||
          (!!myHandle && normHandle(n.actorHandle) === normHandle(myHandle));
        return mine && !self;
      })
    : [];
  const unreadNotifCount = myNotifications.filter((n) => Date.parse(n.createdAt) > notifSeenAt).length;
  const openNotifications = () => {
    const newest = myNotifications.reduce((m, n) => Math.max(m, Date.parse(n.createdAt) || 0), 0);
    setNotifPrevSeen(notifSeenAt);
    setNotifVisible(20);
    if (newest > notifSeenAt) {
      setNotifSeenAt(newest);
      try {
        window.localStorage.setItem('rupel_notif_seen_' + String(user?.id || ''), String(newest));
      } catch {}
    }
    setShowNotificationsModal(true);
  };
'''

MODAL = r'''      {/* Modal Agahdarî (Notifications) */}
      {showNotificationsModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 w-full max-w-sm shadow-2xl relative space-y-4">
            <button
              type="button"
              onClick={() => setShowNotificationsModal(false)}
              className="absolute top-4 end-4 text-gray-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-base font-bold text-amber-400 flex items-center gap-2">
              <Bell className="w-4 h-4" />
              <span>{dict.notificationsTitle}</span>
            </h2>
            {myNotifications.length === 0 ? (
              <p className="text-xs text-gray-400 py-4 text-center">
                {dict.noNotifications}
              </p>
            ) : (
              <div className="space-y-2 max-h-[60vh] overflow-y-auto">
                {myNotifications.slice(0, notifVisible).map((n) => {
                  const label =
                    n.type === 'like'
                      ? dict.notifLike
                      : n.type === 'comment'
                        ? dict.notifComment
                        : n.type === 'repost'
                          ? dict.notifRepost
                          : dict.notifFollow;
                  const isNew = Date.parse(n.createdAt) > notifPrevSeen;
                  let actorH = n.actorHandle || '';
                  if (!actorH.startsWith('@')) {
                    const pr = ((allProfiles || []) as any[]).find(
                      (p: any) => String(p.id) === String((n as any).actorId || actorH)
                    );
                    if (pr?.username) actorH = '@' + rsHandle(pr.username);
                  }
                  const np =
                    n.postId !== undefined && n.postId !== null
                      ? posts.find((x: any) => String(x.id) === String(n.postId))
                      : null;
                  const pv = n.preview || (np ? rsSnippet(np.content_ku || np.content || '', '', 90) : '');
                  return (
                    <div
                      key={n.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        setShowNotificationsModal(false);
                        if (np) setSearchViewPostId(np.id);
                        else openHandleProfile(actorH);
                      }}
                      className={`bg-gray-950 border rounded-xl p-3 text-xs space-y-1 cursor-pointer hover:border-amber-400/40 ${
                        isNew ? 'border-amber-400/40' : 'border-gray-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-gray-200 min-w-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowNotificationsModal(false);
                              openHandleProfile(actorH);
                            }}
                            className="font-semibold text-amber-400 hover:underline"
                          >
                            {actorH}
                          </button>{' '}
                          {label}
                        </p>
                        <span className="flex items-center gap-1.5 shrink-0 text-[10px] text-gray-500">
                          {isNew && (
                            <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-gray-950 font-bold">
                              {dict.notifNew}
                            </span>
                          )}
                          {pcFormatTimeAgo(n.createdAt, dict)}
                        </span>
                      </div>
                      {pv && <p className="text-gray-500 line-clamp-2 break-words">{pv}</p>}
                    </div>
                  );
                })}
                {myNotifications.length > notifVisible && (
                  <button
                    type="button"
                    onClick={() => setNotifVisible((v) => v + 20)}
                    className="w-full py-2 text-xs font-semibold text-amber-400 bg-gray-950 border border-gray-800 rounded-xl"
                  >
                    {dict.notifMore}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

'''

SQL = """-- Rupel: make notifications arrive instantly (Supabase Realtime)
-- Run once in Supabase -> SQL Editor. Safe to run more than once.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;

-- Read-only check: lists who may read notifications (RLS policies).
select policyname, cmd, roles, qual
from pg_policies
where schemaname = 'public' and tablename = 'notifications';
"""
SQL_UNDO = """-- Undo: stop broadcasting notifications in realtime
alter publication supabase_realtime drop table public.notifications;
"""


def fail(msg):
    print("\n[STOP] " + msg)
    print("Nothing was changed.")
    sys.exit(1)


def rep_once(text, old, new, label):
    n = text.count(old)
    if n != 1:
        fail(f"Anchor '{label}': expected exactly 1 match, found {n}.")
    return text.replace(old, new, 1)


def find_page():
    for cand in ("app/page.tsx", "Rupel/app/page.tsx"):
        p = pathlib.Path(cand)
        if p.exists():
            return p
    fail("app/page.tsx not found. Run this script from the project folder (the one that contains 'app').")


def main():
    page = find_page()
    bak = page.with_name(page.name + ".notif.bak")

    if "--undo" in sys.argv:
        if not bak.exists():
            fail("No backup found (" + str(bak) + ").")
        shutil.copy(bak, page)
        bak.unlink()
        print("Restored", page)
        return

    with open(page, encoding="utf-8", newline="") as fh:
        raw = fh.read()
    crlf = "\r\n" in raw
    p = raw.replace("\r\n", "\n")

    if "openNotifications" in p:
        fail("Already installed.")
    if "rsTagsOf" not in p or "searchViewPostId" not in p:
        fail("The search upgrade is not installed in this page.tsx (install_search.py first).")

    # dictionary
    p = rep_once(p, "    noNotifications: 'Hîn ti agahdarî nînin.',\n",
                 "    noNotifications: 'Hîn ti agahdarî nînin.',\n" + DICT_KU, "dict ku")
    p = rep_once(p, "    noNotifications: 'هیچ ئاگادارکردنەوەیەک نییە.',\n",
                 "    noNotifications: 'هیچ ئاگادارکردنەوەیەک نییە.',\n" + DICT_SO, "dict so")

    # states + profiles ref
    p = rep_once(p, "  const [showNotificationsModal, setShowNotificationsModal] = useState(false);\n",
                 "  const [showNotificationsModal, setShowNotificationsModal] = useState(false);\n" + STATES, "states")

    # dedupe when we are the actor (saved row may already have arrived through realtime)
    p = rep_once(p,
                 "setNotifications((prev) => [saved, ...prev.filter((n) => n.id !== optimistic.id)]);",
                 "setNotifications((prev) => [saved, ...prev.filter((n) => n.id !== optimistic.id && n.id !== saved.id)]);",
                 "pushNotification dedupe")

    # realtime effect
    m = re.search(r"  useEffect\(\(\) => \{\n    fetchNotifications\(\);\n    const channel = supabase\n.*?\n  \}, \[\]\);\n", p, re.S)
    if not m or len(re.findall(r"    fetchNotifications\(\);\n    const channel = supabase", p)) != 1:
        fail("Old realtime effect not found exactly once.")
    old_eff = p[m.start():m.end()]
    if 'notifications-realtime"' not in old_eff or "mapDbNotification(payload.new)" not in old_eff:
        fail("Old realtime effect is not the expected version.")
    p = p[:m.start()] + NEW_EFFECT + p[m.end():]

    # my notifications / unread
    old_my = ("  const myNotifications = user\n"
              "    ? notifications.filter((n) => normHandle(n.targetHandle) === normHandle(myHandle))\n"
              "    : [];\n"
              "  const unreadNotifCount = Math.max(0, myNotifications.length - clearedNotifCount);\n")
    p = rep_once(p, old_my, MY_NOTIFS, "myNotifications")

    # bell click
    m = re.search(r"\(\(\) => \{ const nextCleared = myNotifications\.length;.*?\}\)\(\)\n\s*setShowNotificationsModal\(true\);", p, re.S)
    if not m or len(re.findall(r"const nextCleared = myNotifications\.length", p)) != 1:
        fail("Bell click code not found exactly once.")
    p = p[:m.start()] + "openNotifications();" + p[m.end():]

    # modal
    a = "      {/* Modal Agahdarî (Notifications) */}\n"
    b = "      {/* Modal Lîsteya Şopîner û Şopandî (Followers / Following) */}\n"
    if p.count(a) != 1 or p.count(b) != 1:
        fail("Notifications modal markers not found exactly once.")
    s, e = p.index(a), p.index(b)
    if e < s or "myNotifications.map" not in p[s:e]:
        fail("Notifications modal region is not the expected old version.")
    p = p[:s] + MODAL + p[e:]

    for needle in ("notifSeenAt", "openNotifications", "allProfilesRef", "notifVisible", "dict.notifMore"):
        if needle not in p:
            fail("Internal check failed: missing " + needle)

    shutil.copy(page, bak)
    out = p.replace("\n", "\r\n") if crlf else p
    with open(page, "w", encoding="utf-8", newline="") as fh:
        fh.write(out)
    print("Done.")
    print(f"  updated : {page}   (backup: {bak.name})")
    print("Next: python3 install_light_mode.py --regen   then   npx tsc --noEmit")
    print("For instant (real-time) notifications run notifications_realtime.sql once in Supabase.")
    print("Undo any time: python3 install_notif.py --undo")


if __name__ == "__main__":
    main()
