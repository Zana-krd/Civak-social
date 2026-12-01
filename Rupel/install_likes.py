#!/usr/bin/env python3
"""Rupel real likes:
  - Like / unlike goes through the database function toggle_like (run likes.sql first or right after).
  - Your likes are loaded when you sign in, so they are still there after a page refresh.
  - Not signed in -> the sign-in window opens instead of a fake like.
  - Tap the number next to the heart to see who liked the post (tap a name to open the profile).

Usage (project folder that contains app/):
    python3 install_likes.py            install
    python3 install_likes.py --undo     restore the backup
Then:  python3 install_light_mode.py --regen     and     npx tsc --noEmit

All-or-nothing: if any anchor is not found exactly once, NOTHING is changed.
"""
import pathlib
import re
import shutil
import sys

DICT_KU = """    likersTitle: 'Kî eciband',
    likersEmpty: 'Hîn kes bi nav neciband.',
    likersOlder: 'Like-yên berê (bê nav)',
"""
DICT_SO = """    likersTitle: 'کێ بەدڵی بوو',
    likersEmpty: 'هێشتا کەس بە ناو بەدڵی نەبووە.',
    likersOlder: 'بەدڵکردنە کۆنەکان (بێ ناو)',
"""

STATES = r'''  const [likersPostId, setLikersPostId] = useState<number | null>(null);
  const [likersList, setLikersList] = useState<any[]>([]);
  const [likersLoading, setLikersLoading] = useState(false);
  useEffect(() => {
    const uid = user?.id ? String(user.id) : '';
    if (!uid) {
      setLikedPostIds([]);
      return;
    }
    let cancelled = false;
    supabase
      .from('post_likes')
      .select('post_id')
      .eq('user_id', uid)
      .then(({ data }: any) => {
        if (!cancelled && Array.isArray(data)) setLikedPostIds(data.map((r: any) => Number(r.post_id)));
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);
'''

HANDLE_LIKE = r'''  const handleLike = async (post: any) => {
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    const id = Number(post.id);
    const alreadyLiked = likedPostIds.includes(id);
    const delta = alreadyLiked ? -1 : 1;

    // instant feedback, rolled back if the database says no
    setLikedPostIds((prev) => (alreadyLiked ? prev.filter((x) => x !== id) : [...prev, id]));
    setPosts((prev) =>
      prev.map((p: any) =>
        Number(p.id) === id
          ? {
              ...p,
              likes: Math.max(0, (p.likes || 0) + delta),
              likes_count: Math.max(0, (p.likes_count || 0) + delta),
            }
          : p
      )
    );

    const { data, error } = await supabase.rpc('toggle_like', { p_post_id: id });
    if (error) {
      setLikedPostIds((prev) => (alreadyLiked ? [...prev, id] : prev.filter((x) => x !== id)));
      setToastMsg(dict.error + error.message);
      fetchPosts();
      return;
    }
    const row: any = Array.isArray(data) ? data[0] : data;
    if (row) {
      setLikedPostIds((prev) => {
        const without = prev.filter((x) => x !== id);
        return row.is_liked ? [...without, id] : without;
      });
      setPosts((prev) =>
        prev.map((p: any) =>
          Number(p.id) === id ? { ...p, likes: row.like_count, likes_count: row.like_count } : p
        )
      );
    }

    if (row?.is_liked) {
      const targetHandle = (
        post.author_handle ||
        (post.author ? `@${post.author}` : '')
      ).toLowerCase();
      if (targetHandle && targetHandle !== myHandle) {
        pushNotification({
          type: 'like',
          actorHandle: myHandle,
          targetHandle,
          postId: id,
          preview: (post.content_ku || post.content || '').slice(0, 60),
        });
      }
    }
  };

  const openLikers = async (post: any) => {
    const id = Number(post.id);
    setLikersPostId(id);
    setLikersList([]);
    setLikersLoading(true);
    const { data } = await supabase
      .from('post_likes')
      .select('user_id, created_at')
      .eq('post_id', id)
      .order('created_at', { ascending: false })
      .limit(100);
    setLikersList(Array.isArray(data) ? data : []);
    setLikersLoading(false);
  };

'''

LIKE_BUTTON_OLD = r'''          <button
            type="button"
            onClick={() => handleLike(post)}
            className={`flex items-center gap-1.5 transition ${isLiked ? 'font-semibold' : 'hover:text-red-400'}`}
            style={isLiked ? { color: '#ef4444' } : undefined}
          >
            <Heart className="w-[18px] h-[18px]" fill={isLiked ? '#ef4444' : 'none'} />
            <span>{post.likes || 0}</span>
          </button>
'''

LIKE_BUTTON_NEW = r'''          <span
            className={`flex items-center gap-1.5 transition ${isLiked ? 'font-semibold' : ''}`}
            style={isLiked ? { color: '#ef4444' } : undefined}
          >
            <button
              type="button"
              onClick={() => handleLike(post)}
              aria-pressed={isLiked}
              className={`transition ${isLiked ? '' : 'hover:text-red-400'}`}
            >
              <Heart className="w-[18px] h-[18px]" fill={isLiked ? '#ef4444' : 'none'} />
            </button>
            <button
              type="button"
              onClick={() => openLikers(post)}
              className="hover:underline"
            >
              {post.likes || 0}
            </button>
          </span>
'''

LIKERS_MODAL = r'''      {/* Likers window (who liked a post) */}
      {likersPostId !== null && (() => {
        const lp = posts.find((x: any) => Number(x.id) === likersPostId);
        const namedCount = likersList.length;
        const older = Math.max(0, ((lp?.likes as number) || 0) - namedCount);
        return (
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50"
            onClick={() => setLikersPostId(null)}
          >
            <div
              className="bg-gray-900 border border-gray-800 rounded-2xl p-5 w-full max-w-sm shadow-2xl relative space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setLikersPostId(null)}
                className="absolute top-4 end-4 text-gray-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
              <h2 className="text-base font-bold text-amber-400 flex items-center gap-2">
                <Heart className="w-4 h-4" />
                <span>{dict.likersTitle}</span>
                <span className="text-xs text-gray-400 font-normal">{(lp?.likes as number) || 0}</span>
              </h2>
              {likersLoading ? (
                <p className="text-xs text-gray-400 py-4 text-center">…</p>
              ) : namedCount === 0 ? (
                <p className="text-xs text-gray-400 py-4 text-center">{dict.likersEmpty}</p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {likersList.map((lk: any) => {
                    const pr = ((allProfiles || []) as any[]).find((p: any) => String(p.id) === String(lk.user_id));
                    const uname = rsHandle(pr?.username);
                    const shown = pr?.full_name || uname || '…';
                    return (
                      <button
                        key={String(lk.user_id)}
                        type="button"
                        disabled={!uname}
                        onClick={() => {
                          setLikersPostId(null);
                          openHandleProfile('@' + uname, shown);
                        }}
                        className="w-full flex items-center gap-3 p-2.5 rounded-xl bg-gray-950 border border-gray-800 hover:border-amber-400/40 text-left"
                      >
                        {pr?.avatar_url ? (
                          <img src={pr.avatar_url} alt={shown} className="w-9 h-9 rounded-full object-cover shrink-0" />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-gray-800 text-amber-400 flex items-center justify-center text-sm font-bold shrink-0">
                            {String(shown).charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-white truncate">{shown}</div>
                          {uname && <div className="text-xs text-gray-400 truncate">@{uname}</div>}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
              {older > 0 && (
                <p className="text-xs text-gray-500 text-center">
                  {dict.likersOlder}: {older}
                </p>
              )}
            </div>
          </div>
        );
      })()}

'''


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
    bak = page.with_name(page.name + ".likes.bak")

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

    if "toggle_like" in p:
        fail("Already installed.")
    if "notifNewIds" not in p or "rsHandle" not in p:
        fail("Search + notifications upgrades are not installed in this page.tsx.")

    p = rep_once(p, "    notifNew: 'Nû',\n", "    notifNew: 'Nû',\n" + DICT_KU, "dict ku")
    p = rep_once(p, "    notifNew: 'نوێ',\n", "    notifNew: 'نوێ',\n" + DICT_SO, "dict so")

    p = rep_once(p, "const [likedPostIds, setLikedPostIds] = useState<number[]>([]);\n",
                 "const [likedPostIds, setLikedPostIds] = useState<number[]>([]);\n" + STATES, "states")

    a = "  const handleLike = async (post: any) => {\n"
    b = "  const openAuthorProfile = (post: any) => {\n"
    if p.count(a) != 1 or p.count(b) != 1:
        fail("handleLike / openAuthorProfile markers not found exactly once.")
    s, e = p.index(a), p.index(b)
    old_fn = p[s:e]
    if e < s or ".update({ likes: nextLikes, likes_count: nextLikes })" not in old_fn:
        fail("handleLike is not the expected old version.")
    p = p[:s] + HANDLE_LIKE + p[e:]

    p = rep_once(p, LIKE_BUTTON_OLD, LIKE_BUTTON_NEW, "like button")

    p = rep_once(p, "      {/* Suggested Users Modal */}\n", LIKERS_MODAL + "      {/* Suggested Users Modal */}\n", "likers modal")

    shutil.copy(page, bak)
    out = p.replace("\n", "\r\n") if crlf else p
    with open(page, "w", encoding="utf-8", newline="") as fh:
        fh.write(out)
    print("Done.")
    print(f"  updated : {page}   (backup: {bak.name})")
    print("Next: python3 install_light_mode.py --regen   then   npx tsc --noEmit")
    print("Run likes.sql once in Supabase (the like button needs the toggle_like function).")
    print("Undo any time: python3 install_likes.py --undo")


if __name__ == "__main__":
    main()
