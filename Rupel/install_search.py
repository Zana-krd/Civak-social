#!/usr/bin/env python3
"""Rupel search upgrade:
  - Search modal works: people (full_name / username), posts (text in content_ku), hashtags.
  - Tabs: All / People / Posts / Hashtags, with counts.
  - Empty search box shows trending hashtags with post counts.
  - '#tag' search shows tag matches and the posts using it. '@name' searches people and mentions.
  - Fixes the '@@' bug. Kurdish letters are matched leniently (ê = e, ş = s ...).
  - Clicking a post opens it in a post view window (same card as the feed).
  - Clicking a person opens the profile.
Everything is calculated in the browser from data the page already loads: no SQL needed.

Usage (project folder that contains app/):
    python3 install_search.py            install
    python3 install_search.py --undo     restore the backup
Then:  python3 install_light_mode.py --regen     and     npx tsc --noEmit

All-or-nothing: if any anchor is not found exactly once, NOTHING is changed.
"""
import pathlib
import re
import shutil
import sys

DICT_KU = """    searchTabAll: 'Hemû',
    searchTabPeople: 'Mirov',
    searchTabPosts: 'Post',
    searchTabTags: 'Etîket',
    searchPeopleTitle: 'Mirov',
    searchTagsTitle: 'Etîket',
    searchPostsTitle: 'Post',
    searchTrending: 'Etîketên di rojevê de',
    searchPostWord: 'post',
    searchNoResults: 'Tiştek nehat dîtin.',
    searchHint: 'Nav, @bikarhêner an #etîket binivîse',
    searchMore: 'Bêtir',
"""

DICT_SO = """    searchTabAll: 'هەموو',
    searchTabPeople: 'کەسەکان',
    searchTabPosts: 'بابەتەکان',
    searchTabTags: 'هاشتاگەکان',
    searchPeopleTitle: 'کەسەکان',
    searchTagsTitle: 'هاشتاگەکان',
    searchPostsTitle: 'بابەتەکان',
    searchTrending: 'هاشتاگە باوەکان',
    searchPostWord: 'بابەت',
    searchNoResults: 'هیچ شتێک نەدۆزرایەوە.',
    searchHint: 'ناو، @بەکارهێنەر یان #هاشتاگ بنووسە',
    searchMore: 'زیاتر',
"""

HELPERS = r'''// ---- Search helpers ---------------------------------------------------------------------------
const rsNorm = (s: any): string =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ًͯ-ٰٟـ]/g, '')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .toLowerCase();

const rsTagsOf = (text: string): string[] => {
  // links are removed first, so '#part' inside a URL is not a hashtag
  const noUrls = String(text || '').replace(/https?:\/\/[^\s<>"'`]+/gi, ' ');
  const found = noUrls.match(/(?:^|[\s(])#[^\s#]+/g) || [];
  const out: string[] = [];
  found.forEach((raw) => {
    const clean = raw.trim().replace(/^\(/, '').slice(1).replace(/[.,;:!?)\]}»”’…،؛؟]+$/, '').toLowerCase();
    if (clean && !out.includes(clean)) out.push(clean);
  });
  return out;
};

const rsHandle = (h: any): string => String(h || '').trim().replace(/^@+/, '');

const rsSnippet = (text: string, qn: string, max = 160): string => {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  let at = 0;
  if (qn) {
    const nc = rsNorm(clean);
    const i = nc.indexOf(qn);
    if (i > 40 && nc.length === clean.length) at = i - 40;
  }
  return (at > 0 ? '…' : '') + clean.slice(at, at + max) + (at + max < clean.length ? '…' : '');
};

'''

STATE = "  const [searchViewPostId, setSearchViewPostId] = useState<number | string | null>(null);\n"

EFFECT = r'''  // Close the search windows when a profile / another section opens (e.g. from the post view window)
  useEffect(() => {
    setSearchViewPostId(null);
    setShowSearchModal(false);
  }, [viewedAuthor, activeSection]);

'''

COMPUTE = r'''  // ---- Search results (search modal) ----
  const rsQ = searchQuery.trim();
  const rsIsTag = rsQ.startsWith('#');
  const rsIsMention = rsQ.startsWith('@');
  const rsQn = rsNorm(rsQ.replace(/^[@#]+/, '')).trim();
  const rsTagMap = new Map<string, number>();
  posts.forEach((pt: any) => {
    rsTagsOf(pt.content_ku || pt.content || '').forEach((tg) => {
      rsTagMap.set(tg, (rsTagMap.get(tg) || 0) + 1);
    });
  });
  const rsAllTags = Array.from(rsTagMap.entries()).sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
  );
  const rsTrending = rsAllTags.slice(0, 10);
  const rsTagResults = rsQn ? rsAllTags.filter(([tg]) => rsNorm(tg).includes(rsQn)) : [];
  const rsPeopleResults =
    rsQn && !rsIsTag
      ? ((allProfiles || []) as any[])
          .filter((pr: any) => {
            const un = rsNorm(rsHandle(pr?.username));
            if (!un) return false;
            return un.includes(rsQn) || rsNorm(pr?.full_name).includes(rsQn);
          })
          .sort((a: any, b: any) => {
            const as = rsNorm(rsHandle(a.username)).startsWith(rsQn) ? 0 : 1;
            const bs = rsNorm(rsHandle(b.username)).startsWith(rsQn) ? 0 : 1;
            return as - bs;
          })
      : [];
  const rsPostResults = !rsQn
    ? []
    : posts.filter((pt: any) => {
        const body = pt.content_ku || pt.content || '';
        if (rsIsTag) {
          return rsTagsOf(body).some((tg) =>
            selectedTag ? rsNorm(tg) === rsQn : rsNorm(tg).startsWith(rsQn)
          );
        }
        const h = rsNorm(rsHandle(pt.author_handle));
        if (rsIsMention) return h.includes(rsQn) || rsNorm(body).includes('@' + rsQn);
        return (
          rsNorm(body).includes(rsQn) ||
          rsNorm(pt.author_name).includes(rsQn) ||
          h.includes(rsQn)
        );
      });
  const rsOnAll = searchTab === 'all';
  const rsPeopleShown = rsPeopleResults.slice(0, rsOnAll ? 3 : 30);
  const rsTagsShown = rsTagResults.slice(0, rsOnAll ? 5 : 30);
  const rsPostsShown = rsPostResults.slice(0, rsOnAll ? 6 : 40);
  const rsNothing =
    rsQn.length > 0 &&
    rsPeopleResults.length === 0 &&
    rsTagResults.length === 0 &&
    rsPostResults.length === 0;

'''

TABS_RESULTS = r'''            {!rsQ && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-amber-400">{dict.searchTrending}</div>
                {rsTrending.length === 0 ? (
                  <div className="text-center text-xs text-gray-400 py-6">{dict.searchHint}</div>
                ) : (
                  <div className="space-y-1.5">
                    {rsTrending.map(([tag, count], i) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          setSelectedTag(tag);
                          setSearchQuery('#' + tag);
                          setSearchTab('all');
                        }}
                        className="w-full flex items-center justify-between p-2.5 rounded-xl bg-gray-950 border border-gray-800 hover:border-amber-400/40 text-left"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="text-xs text-gray-400 w-5 shrink-0">{i + 1}</span>
                          <span className="text-sm font-semibold text-amber-400 truncate">#{tag}</span>
                        </span>
                        <span className="text-xs text-gray-400 shrink-0">
                          {count} {dict.searchPostWord}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {rsQ && (
              <div className="flex gap-1.5 border-b border-gray-800 pb-2 text-xs overflow-x-auto">
                {(['all', 'people', 'posts', 'tags'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setSearchTab(tab)}
                    className={`px-3 py-1 rounded-lg font-medium whitespace-nowrap ${
                      searchTab === tab ? 'bg-amber-400 text-gray-950' : 'bg-gray-950 text-gray-400 hover:text-white'
                    }`}
                  >
                    {tab === 'all'
                      ? dict.searchTabAll
                      : tab === 'people'
                      ? `${dict.searchTabPeople} (${rsPeopleResults.length})`
                      : tab === 'posts'
                      ? `${dict.searchTabPosts} (${rsPostResults.length})`
                      : `${dict.searchTabTags} (${rsTagResults.length})`}
                  </button>
                ))}
              </div>
            )}

            {rsQ && (
              <div className="max-h-[55vh] overflow-y-auto space-y-4">
                {rsNothing && (
                  <div className="text-center text-xs text-gray-400 py-6">{dict.searchNoResults}</div>
                )}

                {(rsOnAll || searchTab === 'people') && rsPeopleShown.length > 0 && (
                  <div className="space-y-1.5">
                    {rsOnAll && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-gray-400">{dict.searchPeopleTitle}</span>
                        {rsPeopleResults.length > rsPeopleShown.length && (
                          <button type="button" onClick={() => setSearchTab('people')} className="text-amber-400">
                            {dict.searchMore} →
                          </button>
                        )}
                      </div>
                    )}
                    {rsPeopleShown.map((prof: any) => {
                      const uname = rsHandle(prof.username);
                      const shown = prof.full_name || uname;
                      return (
                        <button
                          key={prof.id || uname}
                          type="button"
                          onClick={() => {
                            setSearchQuery('');
                            setSelectedTag('');
                            setShowSearchModal(false);
                            openHandleProfile('@' + uname, shown);
                          }}
                          className="w-full flex items-center gap-3 p-2.5 rounded-xl bg-gray-950 border border-gray-800 hover:border-amber-400/40 text-left"
                        >
                          {prof.avatar_url ? (
                            <img src={prof.avatar_url} alt={shown} className="w-9 h-9 rounded-full object-cover shrink-0" />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-gray-800 text-amber-400 flex items-center justify-center text-sm font-bold shrink-0">
                              {String(shown).charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-semibold text-white truncate">{shown}</div>
                            <div className="text-xs text-gray-400 truncate">@{uname}</div>
                          </div>
                          <span className="text-xs text-amber-400">→</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {(rsOnAll || searchTab === 'tags') && rsTagsShown.length > 0 && (
                  <div className="space-y-1.5">
                    {rsOnAll && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-gray-400">{dict.searchTagsTitle}</span>
                        {rsTagResults.length > rsTagsShown.length && (
                          <button type="button" onClick={() => setSearchTab('tags')} className="text-amber-400">
                            {dict.searchMore} →
                          </button>
                        )}
                      </div>
                    )}
                    {rsTagsShown.map(([tag, count]) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          setSelectedTag(tag);
                          setSearchQuery('#' + tag);
                          setSearchTab('all');
                        }}
                        className="w-full flex items-center justify-between p-2.5 rounded-xl bg-gray-950 border border-gray-800 hover:border-amber-400/40 text-left"
                      >
                        <span className="text-sm font-semibold text-amber-400 truncate">#{tag}</span>
                        <span className="text-xs text-gray-400 shrink-0">
                          {count} {dict.searchPostWord}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {(rsOnAll || searchTab === 'posts') && rsPostsShown.length > 0 && (
                  <div className="space-y-2">
                    {rsOnAll && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-gray-400">
                          {dict.searchPostsTitle} ({rsPostResults.length})
                        </span>
                        {rsPostResults.length > rsPostsShown.length && (
                          <button type="button" onClick={() => setSearchTab('posts')} className="text-amber-400">
                            {dict.searchMore} →
                          </button>
                        )}
                      </div>
                    )}
                    {rsPostsShown.map((post: any) => {
                      const ph = rsHandle(post.author_handle);
                      return (
                        <div
                          key={post.id}
                          onClick={() => setSearchViewPostId(post.id)}
                          className="p-3 rounded-xl bg-gray-950 border border-gray-800 hover:border-amber-400/40 cursor-pointer space-y-1"
                        >
                          <div className="flex items-center gap-1.5 text-xs min-w-0">
                            {post.author_name && (
                              <span className="font-semibold text-white truncate">{post.author_name}</span>
                            )}
                            {ph && <span className="text-amber-400 shrink-0">@{ph}</span>}
                          </div>
                          <p className="text-sm text-gray-200 line-clamp-3 break-words">
                            {rsSnippet(post.content_ku || post.content || '', rsQn)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Post view window (opened from search) */}
      {searchViewPostId !== null && (() => {
        const vp = posts.find((x: any) => x.id === searchViewPostId);
        if (!vp) return null;
        return (
          <div
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-start justify-center p-3 sm:p-6 overflow-y-auto"
            onClick={() => setSearchViewPostId(null)}
          >
            <div
              className="w-full max-w-xl bg-gray-900 border border-gray-800 rounded-2xl px-4 pb-2 pt-3 mt-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setSearchViewPostId(null)}
                  className="px-2.5 py-1 text-xs text-gray-400 hover:text-white bg-gray-800 rounded-lg"
                >
                  ✕
                </button>
              </div>
              {renderPostCard(vp)}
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
    bak = page.with_name(page.name + ".search.bak")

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

    if "rsTagsOf" in p:
        fail("Already installed.")
    if "pcFavAdd" not in p or "pcFormatTimeAgo" not in p:
        fail("fix2 is not installed in this page.tsx (install_fix2.py first).")

    # dictionary
    p = rep_once(p, "    searchPlaceholder: 'Li post, @nav an #etîketan bigere...',\n",
                 "    searchPlaceholder: 'Li post, @nav an #etîketan bigere...',\n" + DICT_KU, "dict ku")
    p = rep_once(p, "    searchPlaceholder: 'گەڕان لە بابەت، @ناو یان #هاشتاگەکان...',\n",
                 "    searchPlaceholder: 'گەڕان لە بابەت، @ناو یان #هاشتاگەکان...',\n" + DICT_SO, "dict so")

    # module-level helpers
    p = rep_once(p, "export default function Home() {", HELPERS + "export default function Home() {", "Home()")

    # state
    p = rep_once(p, "  const [showSearchModal, setShowSearchModal] = useState(false);\n",
                 "  const [showSearchModal, setShowSearchModal] = useState(false);\n" + STATE, "states")

    # effect (before the early return, after all state it uses is declared)
    p = rep_once(p, "  if (!mounted) return null;\n\n  const dict = t[lang];\n",
                 EFFECT + "  if (!mounted) return null;\n\n  const dict = t[lang];\n", "early return")

    # computed results
    p = rep_once(p, "  const myFollowingHandles = user\n", COMPUTE + "  const myFollowingHandles = user\n", "compute")

    # typing a new query clears a stale tag filter
    p = rep_once(p,
                 "                onChange={(e) => setSearchQuery(e.target.value)}\n"
                 "                placeholder={dict.searchPlaceholder}\n"
                 '                className="flex-1 bg-gray-950 border border-gray-800 focus:border-amber-400',
                 "                onChange={(e) => {\n"
                 "                  setSearchQuery(e.target.value);\n"
                 "                  if (selectedTag) setSelectedTag('');\n"
                 "                }}\n"
                 "                placeholder={dict.searchPlaceholder}\n"
                 '                className="flex-1 bg-gray-950 border border-gray-800 focus:border-amber-400',
                 "search input")

    # replace tabs + results region of the modal
    start_marker = "            {!searchQuery.trim() && !selectedTag && (\n"
    end_marker = "      {/* Suggested Users Modal */}"
    if p.count(start_marker) != 1 or p.count(end_marker) != 1:
        fail("Search modal region markers not found exactly once.")
    s = p.index(start_marker)
    e = p.index(end_marker)
    if e < s:
        fail("Search modal region markers are in the wrong order.")
    old_region = p[s:e]
    if not old_region.endswith("          </div>\n        </div>\n      )}\n\n"):
        fail("Search modal region does not end as expected.")
    if "dict.noTagPosts" not in old_region or "prof.handle" not in old_region:
        fail("Search modal region is not the expected old version.")
    p = p[:s] + TABS_RESULTS + p[e:]

    for needle in ("rsPostResults", "searchViewPostId", "rsTrending", "dict.searchHint"):
        if needle not in p:
            fail("Internal check failed: missing " + needle)

    shutil.copy(page, bak)
    out = p.replace("\n", "\r\n") if crlf else p
    with open(page, "w", encoding="utf-8", newline="") as fh:
        fh.write(out)
    print("Done.")
    print(f"  updated : {page}   (backup: {bak.name})")
    print("Next: python3 install_light_mode.py --regen   then   npx tsc --noEmit")
    print("No SQL needed for this step.")
    print("Undo any time: python3 install_search.py --undo")


if __name__ == "__main__":
    main()
