#!/usr/bin/env python3
"""Rupel fix 2 (small fixes):
  1. Clear divider line between posts (works in dark + light mode).
  2. Other people's profile: smaller follow button, a bit lower, plus a "favorite" star button
     (saved in Supabase table `favorite_accounts` -> run favorites.sql once).
  3. Copy profile link (own profile + others) from the (...) menu, working Share button on your profile,
     and deep links:  https://<site>/?u=handle  opens that profile.
  4. Links inside posts are clickable (new tab). YouTube links show a thumbnail card, direct image links show the image.
  5. Quote-reposts are now saved with "@" in author_handle (like all other posts).
  6. Small toast message (used by copy link / favorite errors).

Usage (project folder, the one that contains the app/ folder):
    python3 install_fix2.py            install
    python3 install_fix2.py --undo     restore the backup
Then:  python3 install_light_mode.py --regen     and     npx tsc --noEmit

All-or-nothing: if any anchor is not found exactly once, NOTHING is changed.
"""
import pathlib
import re
import shutil
import sys

# ----------------------------------------------------------------------------------------------
# New text blocks
# ----------------------------------------------------------------------------------------------

DICT_KU = """    pcFavAdd: 'Bijare',
    pcFavOn: 'Di bijareyan de ye',
    pcFavSqlHint: 'Tabloya favorite_accounts di databasê de tune ye. SQL-ya favorites.sql bimeşîne.',
    pcLinkCopied: 'Lînk hat kopîkirin',
    pcShare: 'Parve bike',
"""

DICT_SO = """    pcFavAdd: 'دڵخواز',
    pcFavOn: 'لە دڵخوازەکانە',
    pcFavSqlHint: 'خشتەی favorite_accounts لە داتابەیس نییە. SQLـی favorites.sql کار پێبکە.',
    pcLinkCopied: 'بەستەر کۆپی کرا',
    pcShare: 'هاوبەشپێکردن',
"""

HELPERS = r'''// ---- Links inside posts: clickable links + simple previews -----------------------------------
type PcTextPart = { type: 'text' | 'url'; value: string };

const PC_URL_RE = /(https?:\/\/[^\s<>"'`]+)/gi;

const pcTrimUrl = (raw: string): { url: string; tail: string } => {
  let url = raw;
  let tail = '';
  while (url.length > 0) {
    const ch = url[url.length - 1];
    if (!'.,;:!?)]}»”’…،؛؟'.includes(ch)) break;
    if (ch === ')' && url.includes('(')) break;
    tail = ch + tail;
    url = url.slice(0, -1);
  }
  return { url, tail };
};

const pcIsHttpUrl = (u: string): boolean => {
  try {
    const x = new URL(u);
    return (x.protocol === 'http:' || x.protocol === 'https:') && x.hostname.includes('.');
  } catch {
    return false;
  }
};

const pcSplitUrls = (text: string): PcTextPart[] => {
  const out: PcTextPart[] = [];
  String(text || '')
    .split(PC_URL_RE)
    .forEach((chunk, i) => {
      if (!chunk) return;
      if (i % 2 === 1) {
        const { url, tail } = pcTrimUrl(chunk);
        if (pcIsHttpUrl(url)) {
          out.push({ type: 'url', value: url });
          if (tail) out.push({ type: 'text', value: tail });
          return;
        }
      }
      out.push({ type: 'text', value: chunk });
    });
  return out;
};

const pcFirstUrl = (text: string): string => {
  const hit = pcSplitUrls(text).find((x) => x.type === 'url');
  return hit ? hit.value : '';
};

const pcLinkLabel = (url: string): string => {
  const s = url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
  return s.length > 42 ? s.slice(0, 41) + '…' : s;
};

const pcYouTubeId = (url: string): string => {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    let id = '';
    if (host === 'youtu.be') {
      id = u.pathname.split('/').filter(Boolean)[0] || '';
    } else if (host === 'youtube.com' || host === 'music.youtube.com' || host === 'youtube-nocookie.com') {
      const parts = u.pathname.split('/').filter(Boolean);
      if (parts[0] === 'watch') id = u.searchParams.get('v') || '';
      else if (['shorts', 'embed', 'live', 'v'].includes(parts[0])) id = parts[1] || '';
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : '';
  } catch {
    return '';
  }
};

const pcIsImageUrl = (url: string): boolean => {
  try {
    return /\.(jpe?g|png|gif|webp|avif)$/i.test(new URL(url).pathname);
  } catch {
    return false;
  }
};

'''

STATES = """  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [toastMsg, setToastMsg] = useState('');
  const [authReady, setAuthReady] = useState(false);
  const [deepLinkHandle, setDeepLinkHandle] = useState('');
"""

EFFECTS = r'''  // Toast auto-hide
  useEffect(() => {
    if (!toastMsg) return;
    const id = setTimeout(() => setToastMsg(''), 2400);
    return () => clearTimeout(id);
  }, [toastMsg]);

  // Deep link: ?u=handle opens that profile
  useEffect(() => {
    try {
      const u = new URLSearchParams(window.location.search).get('u');
      if (u && /^[A-Za-z0-9_.-]{1,40}$/.test(u)) setDeepLinkHandle(u.toLowerCase());
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!deepLinkHandle || !authReady) return;
    const mine = [
      profile?.username,
      user?.user_metadata?.username,
      user?.email ? String(user.email).split('@')[0] : '',
    ]
      .map((v: any) => String(v || '').toLowerCase().replace(/\s+/g, '').replace(/^@+/, ''))
      .filter(Boolean);
    if (user && mine.includes(deepLinkHandle)) {
      setViewedAuthor(null);
    } else {
      setViewedAuthor({ name: deepLinkHandle, handle: '@' + deepLinkHandle });
    }
    setIsEditingProfile(false);
    setActiveSection('profile');
    setDeepLinkHandle('');
    try {
      window.history.replaceState(null, '', window.location.pathname);
    } catch {
      // ignore
    }
  }, [deepLinkHandle, authReady]);

'''

FAV_FETCH = r'''  async function fetchFavorites() {
    const { data: authData } = await supabase.auth.getUser();
    const currentUser = authData?.user;
    if (!currentUser) {
      setFavoriteIds([]);
      return;
    }
    const { data, error } = await supabase
      .from('favorite_accounts')
      .select('favorite_id')
      .eq('user_id', currentUser.id);
    if (error || !data) {
      setFavoriteIds([]);
      return;
    }
    setFavoriteIds(data.map((r: any) => String(r.favorite_id)));
  }

  useEffect(() => {
    fetchFavorites();
  }, [user?.id]);

'''

HANDLERS = r'''
  const handleToggleFavorite = async (targetId: string) => {
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    if (!targetId || targetId === user.id) return;
    const isFav = favoriteIds.includes(targetId);
    setFavoriteIds((prev) => (isFav ? prev.filter((i) => i !== targetId) : [...prev, targetId]));
    const res = isFav
      ? await supabase
          .from('favorite_accounts')
          .delete()
          .eq('user_id', user.id)
          .eq('favorite_id', targetId)
      : await supabase.from('favorite_accounts').insert([{ user_id: user.id, favorite_id: targetId }]);
    if (res.error && String((res.error as any).code || '') !== '23505') {
      setFavoriteIds((prev) => (isFav ? [...prev, targetId] : prev.filter((i) => i !== targetId)));
      const msg = String(res.error.message || '');
      setToastMsg(msg.includes('favorite_accounts') ? dict.pcFavSqlHint : dict.error + msg);
    }
  };

  const copyTextToClipboard = async (text: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return ok;
      } catch {
        return false;
      }
    }
  };

  const buildProfileLink = (handleRaw: string): string => {
    const h = String(handleRaw || '').replace(/^@+/, '').trim().toLowerCase();
    if (!h) return '';
    return `${window.location.origin}/?u=${encodeURIComponent(h)}`;
  };

  const handleCopyProfileLink = async (handleRaw: string) => {
    const link = buildProfileLink(handleRaw);
    if (!link) return;
    const ok = await copyTextToClipboard(link);
    setToastMsg(ok ? dict.pcLinkCopied : link);
  };

  const handleShareProfile = async (handleRaw: string, nameRaw: string) => {
    const link = buildProfileLink(handleRaw);
    if (!link) return;
    try {
      if (typeof navigator !== 'undefined' && (navigator as any).share) {
        await (navigator as any).share({ title: nameRaw || dict.title, url: link });
        return;
      }
    } catch (err: any) {
      if (err && err.name === 'AbortError') return;
    }
    await handleCopyProfileLink(handleRaw);
  };
'''

LINK_PREVIEW = r'''{(() => {
        if (postImage) return null;
        const firstUrl = pcFirstUrl(String(cleanPostBody || ''));
        if (!firstUrl) return null;
        const ytId = pcYouTubeId(firstUrl);
        if (ytId) {
          return (
            <a
              href={firstUrl}
              target="_blank"
              rel="noopener noreferrer nofollow ugc"
              onClick={(e) => e.stopPropagation()}
              className="block relative overflow-hidden rounded-xl border border-gray-800 bg-gray-950"
            >
              <img
                src={`https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`}
                alt="YouTube"
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-full aspect-video object-cover"
                onError={(e) => {
                  const a = e.currentTarget.closest('a');
                  if (a) (a as HTMLElement).style.display = 'none';
                }}
              />
              <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <span
                  className="w-14 h-14 rounded-full flex items-center justify-center"
                  style={{ background: 'rgba(0,0,0,0.65)' }}
                >
                  <svg viewBox="0 0 24 24" className="w-7 h-7" fill="#ffffff" aria-hidden="true">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </span>
              </span>
              <span
                className="absolute bottom-2 start-2 text-[11px] font-semibold px-2 py-0.5 rounded-full"
                style={{ background: 'rgba(0,0,0,0.65)', color: '#ffffff' }}
              >
                YouTube
              </span>
            </a>
          );
        }
        if (pcIsImageUrl(firstUrl)) {
          return (
            <a
              href={firstUrl}
              target="_blank"
              rel="noopener noreferrer nofollow ugc"
              onClick={(e) => e.stopPropagation()}
              className="block overflow-hidden rounded-xl border border-gray-800 bg-gray-950"
            >
              <img
                src={firstUrl}
                alt=""
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-full max-h-80 object-cover"
                onError={(e) => {
                  const a = e.currentTarget.closest('a');
                  if (a) (a as HTMLElement).style.display = 'none';
                }}
              />
            </a>
          );
        }
        return null;
      })()}
'''

URL_RENDERER = r'''  const renderContentWithTagsAndMentions = (text: string) => {
    if (!text) return null;
    return pcSplitUrls(text).map((seg, si) => {
      if (seg.type === 'url') {
        return (
          <a
            key={`u${si}`}
            href={seg.value}
            target="_blank"
            rel="noopener noreferrer nofollow ugc"
            onClick={(e) => e.stopPropagation()}
            dir="ltr"
            className="text-amber-400 hover:text-amber-300 underline break-words [overflow-wrap:anywhere]"
            style={{ unicodeBidi: 'isolate' }}
          >
            {pcLinkLabel(seg.value)}
          </a>
        );
      }
      return <Fragment key={`t${si}`}>{renderTagsAndMentionsOnly(seg.value, `t${si}`)}</Fragment>;
    });
  };

'''

MENU_COPY_NEW = r'''<button
                              type="button"
                              onClick={() => {
                                setProfileMenuOpen(false);
                                handleCopyProfileLink(pfHandle);
                              }}
                              className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium text-start text-gray-100 hover:bg-gray-800 transition"
                            >
                              <Copy className="w-5 h-5" />
                              <span>{dict.pcCopyLink}</span>
                            </button>'''

SHARE_NEW = r'''<button
                              type="button"
                              onClick={() => handleShareProfile(pfHandle, pfName)}
                              className={`${roundBtn} hover:bg-gray-800 transition`}
                              aria-label={dict.pcShare}
                              title={dict.pcShare}
                            >
                              <Share2 className="w-5 h-5" />
                            </button>'''

FOLLOW_NEW = r'''{isOther ? (
                        <>
                          <button
                            type="button"
                            disabled={!pfUserId}
                            onClick={() => handleToggleFavorite(pfUserId)}
                            aria-pressed={isFavViewed}
                            aria-label={isFavViewed ? dict.pcFavOn : dict.pcFavAdd}
                            title={isFavViewed ? dict.pcFavOn : dict.pcFavAdd}
                            className={`w-9 h-9 rounded-full border flex items-center justify-center shrink-0 transition disabled:opacity-50 ${
                              isFavViewed
                                ? 'border-amber-500/40 bg-amber-500/15'
                                : 'border-gray-700 text-gray-300 hover:bg-gray-800'
                            }`}
                          >
                            <Star
                              className="w-[18px] h-[18px]"
                              style={{ color: isFavViewed ? '#f59e0b' : undefined }}
                              fill={isFavViewed ? '#f59e0b' : 'none'}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleFollow(va.handle, pfUserId || undefined)}
                            className={`flex items-center gap-1.5 px-4 h-9 rounded-full text-xs font-semibold transition ${
                              isFollowingViewed
                                ? 'bg-gray-800 text-amber-400 border border-amber-500/40 hover:bg-gray-700'
                                : 'bg-amber-500 text-gray-950 hover:bg-amber-400'
                            }`}
                          >
                            {isFollowingViewed ? (
                              <>
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>{dict.followingBtn}</span>
                              </>
                            ) : (
                              <>
                                <UserPlus2 className="w-3.5 h-3.5" />
                                <span>{dict.followBtn}</span>
                              </>
                            )}
                          </button>
                        </>'''

FOLLOW_OLD = r'''{isOther ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleToggleFollow(va.handle, pfUserId || undefined)}
                            className={`flex items-center gap-1.5 px-5 h-11 rounded-full text-sm font-semibold transition ${
                              isFollowingViewed
                                ? 'bg-gray-800 text-amber-400 border border-amber-500/40 hover:bg-gray-700'
                                : 'bg-amber-500 text-gray-950 hover:bg-amber-400'
                            }`}
                          >
                            {isFollowingViewed ? (
                              <>
                                <UserCheck className="w-4 h-4" />
                                <span>{dict.followingBtn}</span>
                              </>
                            ) : (
                              <>
                                <UserPlus2 className="w-4 h-4" />
                                <span>{dict.followBtn}</span>
                              </>
                            )}
                          </button>
                        </>'''

MENU_COPY_OLD = r'''<button type="button" disabled className={`${disabledItem} text-gray-100`}>
                              <Copy className="w-5 h-5" />
                              <span>{dict.pcCopyLink}</span>
                            </button>'''

SHARE_OLD = r'''<button type="button" disabled className={`${roundBtn} opacity-50 cursor-not-allowed`} aria-label="Share">
                              <Share2 className="w-5 h-5" />
                            </button>'''

TOAST = r'''{toastMsg && (
        <div className="fixed inset-x-0 bottom-20 z-[60] flex justify-center px-4 pointer-events-none">
          <div
            role="status"
            className="max-w-sm rounded-full border border-gray-700 bg-gray-900 px-4 py-2 text-xs font-semibold text-gray-100 shadow-xl break-words [overflow-wrap:anywhere]"
          >
            {toastMsg}
          </div>
        </div>
      )}

'''


# ----------------------------------------------------------------------------------------------
# helpers
# ----------------------------------------------------------------------------------------------
def fail(msg):
    print("\n[STOP] " + msg)
    print("Nothing was changed.")
    sys.exit(1)


def rep_once(text, old, new, label):
    n = text.count(old)
    if n != 1:
        fail(f"Anchor '{label}': expected exactly 1 match, found {n}.")
    return text.replace(old, new, 1)


def rep_flex(text, old, new, label):
    """Like rep_once, but ignores differences in whitespace/indentation."""
    pat = r"\s+".join(re.escape(tok) for tok in old.split())
    hits = list(re.finditer(pat, text))
    if len(hits) != 1:
        fail(f"Anchor '{label}': expected exactly 1 match, found {len(hits)}.")
    m = hits[0]
    return text[: m.start()] + new + text[m.end():]


def find_page():
    for cand in ("app/page.tsx", "Rupel/app/page.tsx"):
        p = pathlib.Path(cand)
        if p.exists():
            return p
    fail("app/page.tsx not found. Run this script from the project folder (the one that contains 'app').")


def main():
    page = find_page()
    bak = page.with_name(page.name + ".fix2.bak")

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

    if "pcFavAdd" in p:
        fail("Already installed.")
    if "pcFormatTimeAgo" not in p or "getTierInfo" not in p:
        fail("The cards/profile redesign is not installed in this page.tsx (install_cards.py / install_fix1.py first).")

    # 1) lucide import: Star
    p = rep_once(p, "  Flag,\n  Copy,\n} from 'lucide-react';",
                 "  Flag,\n  Copy,\n  Star,\n} from 'lucide-react';", "lucide import")

    # 2) dictionary keys (ku + so)
    p = rep_once(p, "    pcReport: 'Gilî bike',\n", "    pcReport: 'Gilî bike',\n" + DICT_KU, "dict ku")
    p = rep_once(p, "    pcReport: 'ڕاپۆرتکردن',\n", "    pcReport: 'ڕاپۆرتکردن',\n" + DICT_SO, "dict so")

    # 3) module-level link helpers
    p = rep_once(p, "export default function Home() {", HELPERS + "export default function Home() {", "Home()")

    # 4) states
    p = rep_once(p, "  const [profileShowSuggested, setProfileShowSuggested] = useState(true);\n",
                 "  const [profileShowSuggested, setProfileShowSuggested] = useState(true);\n" + STATES,
                 "states")

    # 5) authReady
    p = rep_once(p,
                 "    supabase.auth.getSession().then(({ data: { session } }) => {\n"
                 "      setUser(session?.user ?? null);\n"
                 "    });\n",
                 "    supabase.auth.getSession().then(({ data: { session } }) => {\n"
                 "      setUser(session?.user ?? null);\n"
                 "      setAuthReady(true);\n"
                 "    });\n", "getSession")

    # 6) effects (toast, deep link) before changeLanguage
    p = rep_once(p, "  const changeLanguage = (nextLang: 'ku' | 'so') => {",
                 EFFECTS + "  const changeLanguage = (nextLang: 'ku' | 'so') => {", "changeLanguage")

    # 7) favorites fetch before the early return
    p = rep_once(p, "  if (!mounted) return null;\n\n  const dict = t[lang];\n",
                 FAV_FETCH + "  if (!mounted) return null;\n\n  const dict = t[lang];\n" + HANDLERS,
                 "early return + dict")

    # 8) quote reposts: author_handle with "@"
    p = rep_once(p, "if (authorHandle) payload.author_handle = authorHandle;",
                 "if (authorHandle) payload.author_handle = '@' + authorHandle.toLowerCase().replace(/\\s+/g, '');",
                 "quote author_handle")

    # 9) clickable links in post text
    start = p.find("  const renderContentWithTagsAndMentions = (text: string) => {")
    end = p.find("  const tagCounts: Record<string, number> = {};")
    if start < 0 or end < 0 or p.count("  const renderContentWithTagsAndMentions = (text: string) => {") != 1 or end < start:
        fail("renderContentWithTagsAndMentions block not found exactly once.")
    old_fn = p[start:end]
    if old_fn.count("key={idx}") != 3:
        fail("renderContentWithTagsAndMentions: expected 3 'key={idx}'.")
    inner = old_fn.replace(
        "const renderContentWithTagsAndMentions = (text: string) => {",
        "const renderTagsAndMentionsOnly = (text: string, keyPrefix: string) => {", 1)
    inner = inner.replace("key={idx}", "key={`${keyPrefix}-${idx}`}")
    p = p[:start] + inner.rstrip("\n") + "\n\n" + URL_RENDERER + p[end:]

    # 10) divider between posts
    p = rep_once(p,
                 '<article key={post.id} className="flex gap-3 py-4 border-b border-gray-800/70">',
                 '<article\n'
                 '        key={post.id}\n'
                 '        className="flex gap-3 py-5 border-b"\n'
                 "        style={{ borderBottomColor: 'rgba(107,114,128,0.45)' }}\n"
                 '      >', "article divider")

    # 11) link preview card (replaces the empty placeholder)
    p = rep_once(p, "{(() => null)()}", LINK_PREVIEW.rstrip("\n"), "preview placeholder")

    # 12) profile: copy link / share / follow + favorite
    p = rep_flex(p, MENU_COPY_OLD, MENU_COPY_NEW, "menu copy link")
    p = rep_flex(p, SHARE_OLD, SHARE_NEW, "share button")
    p = rep_once(p,
                 "const isVerifiedProfile = VERIFIED_HANDLES.includes(pfHandle.replace(/^@+/, '').toLowerCase());\n",
                 "const isVerifiedProfile = VERIFIED_HANDLES.includes(pfHandle.replace(/^@+/, '').toLowerCase());\n"
                 "              const isFavViewed = Boolean(pfUserId) && favoriteIds.includes(pfUserId);\n",
                 "isVerifiedProfile")
    p = rep_once(p, '<div className="flex items-center gap-2 pb-1">',
                 "<div className={`flex items-center gap-2 ${isOther ? 'pb-0 translate-y-1.5' : 'pb-1'}`}>",
                 "actions wrapper")
    p = rep_flex(p, FOLLOW_OLD, FOLLOW_NEW, "follow button")

    # 13) toast
    p = rep_once(p, "</main>", TOAST + "</main>", "toast")

    # final sanity checks
    for needle in ("handleToggleFavorite", "handleCopyProfileLink", "handleShareProfile", "pcSplitUrls",
                   "renderTagsAndMentionsOnly", "deepLinkHandle", "toastMsg", "isFavViewed"):
        if needle not in p:
            fail("Internal check failed: missing " + needle)

    shutil.copy(page, bak)
    out = p.replace("\n", "\r\n") if crlf else p
    with open(page, "w", encoding="utf-8", newline="") as fh:
        fh.write(out)
    print("Done.")
    print(f"  updated : {page}   (backup: {bak.name})")
    print("Next: python3 install_light_mode.py --regen   then   npx tsc --noEmit")
    print("Run favorites.sql once in Supabase (SQL Editor) so the favorite star can be saved.")
    print("Undo any time: python3 install_fix2.py --undo")


if __name__ == "__main__":
    main()
