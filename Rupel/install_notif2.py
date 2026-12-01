#!/usr/bin/env python3
"""Rupel notifications part 2 + default theme:
  - "read" state is saved in the database (notifications.is_read), so the badge is in sync between
    your phone and iPad (kept a local fallback in case the database refuses the update).
  - Live: when a notification is marked read on one device, the other device updates too.
  - New visitors (nothing saved) now start in the LIGHT theme. People who chose dark keep dark.

Usage (project folder that contains app/):
    python3 install_notif2.py            install
    python3 install_notif2.py --undo     restore the backup
Then:  python3 install_light_mode.py --regen     and     npx tsc --noEmit

All-or-nothing: if any anchor is not found exactly once, NOTHING is changed.
"""
import pathlib
import re
import shutil
import sys

OPEN_NEW = r'''  const openNotifications = () => {
    const unread = myNotifications.filter((n) => !n.isRead && Date.parse(n.createdAt) > notifSeenAt);
    setNotifNewIds(new Set(unread.map((n) => n.id)));
    setNotifVisible(20);
    const newest = myNotifications.reduce((m, n) => Math.max(m, Date.parse(n.createdAt) || 0), 0);
    if (newest > notifSeenAt) {
      setNotifSeenAt(newest);
      try {
        window.localStorage.setItem('rupel_notif_seen_' + String(user?.id || ''), String(newest));
      } catch {}
    }
    if (unread.length > 0 && user?.id) {
      const ids = new Set(unread.map((n) => n.id));
      setNotifications((prev) => prev.map((n) => (ids.has(n.id) ? { ...n, isRead: true } : n)));
      supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('recipient_id', user.id)
        .eq('is_read', false)
        .then(() => {});
    }
    setShowNotificationsModal(true);
  };
'''

MERGE_NEW = r'''    const merge = (rows: any[]) => {
      const map = idMap();
      setNotifications((prev) => {
        const readIds = new Set(rows.filter((r) => r.is_read === true).map((r) => String(r.id)));
        let changed = false;
        const next = prev.map((n) => {
          if (readIds.has(n.id) && !n.isRead) {
            changed = true;
            return { ...n, isRead: true };
          }
          return n;
        });
        const have = new Set(prev.map((n) => n.id));
        const add = rows.filter((r) => !have.has(String(r.id))).map((r) => mapDbNotification(r, map));
        if (add.length === 0) return changed ? next : prev;
        return [...add, ...next].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      });
    };
'''

UPDATE_SUB = r'''          if (payload?.new) merge([payload.new]);
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'notifications' },
        (payload: any) => {
          if (payload?.new) merge([payload.new]);
        }
      )
      .subscribe();'''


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
    bak = page.with_name(page.name + ".notif2.bak")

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

    if "notifNewIds" in p:
        fail("Already installed.")
    if "openNotifications" not in p:
        fail("install_notif.py is not installed in this page.tsx.")

    p = rep_once(p, "  createdAt: string;\n}\n\nconst t = {",
                 "  createdAt: string;\n  isRead?: boolean;\n}\n\nconst t = {", "interface")
    p = rep_once(p,
                 "      createdAt: row.created_at ?? new Date().toISOString(),\n      recipientId,\n      actorId,\n    };",
                 "      createdAt: row.created_at ?? new Date().toISOString(),\n      isRead: row.is_read === true,\n      recipientId,\n      actorId,\n    };",
                 "mapDbNotification")
    p = rep_once(p, "  const [notifPrevSeen, setNotifPrevSeen] = useState<number>(0);\n",
                 "  const [notifNewIds, setNotifNewIds] = useState<Set<string>>(new Set());\n", "states")

    m = re.search(r"    const merge = \(rows: any\[\]\) => \{\n.*?\n    \};\n", p, re.S)
    if not m or len(re.findall(r"    const merge = \(rows: any\[\]\) => \{", p)) != 1:
        fail("merge function not found exactly once.")
    p = p[:m.start()] + MERGE_NEW + p[m.end():]

    p = rep_once(p, "          if (payload?.new) merge([payload.new]);\n        }\n      )\n      .subscribe();",
                 UPDATE_SUB, "realtime subscribe")

    p = rep_once(p,
                 "const unreadNotifCount = myNotifications.filter((n) => Date.parse(n.createdAt) > notifSeenAt).length;",
                 "const unreadNotifCount = myNotifications.filter((n) => !n.isRead && Date.parse(n.createdAt) > notifSeenAt).length;",
                 "unread count")

    m = re.search(r"  const openNotifications = \(\) => \{\n.*?    setShowNotificationsModal\(true\);\n  \};\n", p, re.S)
    if not m or len(re.findall(r"  const openNotifications = \(\) => \{", p)) != 1:
        fail("openNotifications not found exactly once.")
    p = p[:m.start()] + OPEN_NEW + p[m.end():]

    p = rep_once(p, "const isNew = Date.parse(n.createdAt) > notifPrevSeen;",
                 "const isNew = notifNewIds.has(n.id);", "isNew")

    p = rep_once(p, "const initial = saved === 'light' ? 'light' : 'dark';",
                 "const initial = saved === 'dark' ? 'dark' : 'light';", "default theme")

    if "notifPrevSeen" in p or "setNotifPrevSeen" in p:
        fail("Internal check failed: old notifPrevSeen still referenced.")

    shutil.copy(page, bak)
    out = p.replace("\n", "\r\n") if crlf else p
    with open(page, "w", encoding="utf-8", newline="") as fh:
        fh.write(out)
    print("Done.")
    print(f"  updated : {page}   (backup: {bak.name})")
    print("Next: python3 install_light_mode.py --regen   then   npx tsc --noEmit")
    print("Undo any time: python3 install_notif2.py --undo")


if __name__ == "__main__":
    main()
