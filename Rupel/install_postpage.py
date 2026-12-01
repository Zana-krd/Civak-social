#!/usr/bin/env python3
"""Rupel standalone post page: clicking a post opens it on its own page (like Facebook) with ?p=<id> link,
back button / browser back, full text, comments open, copy-link button. Search results and notifications open it too.
Usage: python3 install_postpage.py   |   python3 install_postpage.py --undo
All-or-nothing: if any anchor is not found exactly once, NOTHING is changed."""
import pathlib, shutil, sys

def fail(m):
    print("[STOP]", m, "Nothing was changed."); sys.exit(1)

def rep_once(t, old, new, label, count=1):
    if t.count(old) != count:
        fail(f"Anchor '{label}' found {t.count(old)} times (expected {count}).")
    return t.replace(old, new)

KU = """    ppTitle: 'Nivîs',
    ppNotFound: 'Ev nivîs nehat dîtin an nayê nîşandan.',
    ppShare: 'Lînkê kopî bike',
"""
SO = """    ppTitle: 'پۆست',
    ppNotFound: 'ئەم پۆستە نەدۆزرایەوە یان نیشان نادرێت.',
    ppShare: 'کۆپیکردنی بەستەر',
"""

STATE_OLD = "  const [expandedPosts, setExpandedPosts] = useState<string[]>([]);\n"
STATE_NEW = STATE_OLD + "  const [postPageId, setPostPageId] = useState<string | number | null>(null);\n"

ANCHOR = "  useEffect(() => {\n    loadModeration();\n    // eslint-disable-next-line react-hooks/exhaustive-deps\n  }, [user?.id]);\n"
LOGIC = ANCHOR + """
  // ---- standalone post page (?p=<id>) ----
  const postReturnRef = useRef<{ section: any; viewed: any } | null>(null);
  const prevSectionRef = useRef<string>('feed');
  const showPostState = (s: string) => {
    setSearchViewPostId(null);
    setPostPageId(s);
    setOpenCommentsPostId(Number(s));
    setExpandedPosts((p) => (p.includes(s) ? p : [...p, s]));
    setActiveSection('post');
  };
  const openPostPage = (id: any) => {
    const s = String(id);
    postReturnRef.current = {
      section: activeSection === 'post' ? 'feed' : activeSection,
      viewed: activeSection === 'post' ? null : viewedAuthor,
    };
    showPostState(s);
    try {
      window.history.pushState({ rupelPost: 1 }, '', '?p=' + encodeURIComponent(s));
      window.scrollTo(0, 0);
    } catch {}
  };
  const restoreAfterPost = () => {
    const r = postReturnRef.current;
    setPostPageId(null);
    setViewedAuthor(r ? r.viewed : null);
    setActiveSection(r ? r.section : 'feed');
  };
  const closePostPage = () => {
    try {
      if (window.history.state && (window.history.state as any).rupelPost) {
        window.history.back();
        return;
      }
      window.history.replaceState(null, '', window.location.pathname);
    } catch {}
    restoreAfterPost();
  };
  useEffect(() => {
    try {
      const p = new URLSearchParams(window.location.search).get('p');
      if (p && /^\\d{1,15}$/.test(p)) showPostState(p);
    } catch {}
    const onPop = () => {
      try {
        const p = new URLSearchParams(window.location.search).get('p');
        if (p && /^\\d{1,15}$/.test(p)) showPostState(p);
        else {
          restoreAfterPostIfOnPost();
        }
      } catch {}
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const activeSectionRef = useRef<string>('feed');
  activeSectionRef.current = activeSection;
  const restoreAfterPostIfOnPost = () => {
    if (activeSectionRef.current === 'post') restoreAfterPost();
  };
  useEffect(() => {
    // leaving the post page by any other navigation: drop ?p= from the address bar
    if (prevSectionRef.current === 'post' && activeSection !== 'post') {
      try {
        if (new URLSearchParams(window.location.search).get('p')) {
          window.history.replaceState(null, '', window.location.pathname);
        }
      } catch {}
    }
    prevSectionRef.current = activeSection;
  }, [activeSection]);
"""

ARTICLE_OLD = """      <article
        key={post.id}
        className="flex gap-3 py-5 border-b"
        style={{ borderBottomColor: 'rgba(107,114,128,0.45)' }}
      >
"""
ARTICLE_NEW = """      <article
        key={post.id}
        className={`flex gap-3 py-5 border-b ${activeSection === 'post' ? '' : 'cursor-pointer'}`}
        style={{ borderBottomColor: 'rgba(107,114,128,0.45)' }}
        onClick={(e) => {
          if (activeSection === 'post' || editingPostId === post.id) return;
          const el = e.target as HTMLElement;
          if (el.closest('button,a,input,textarea,label,select,video,[role=button]')) return;
          try {
            if (String(window.getSelection()?.toString() || '').length > 0) return;
          } catch {}
          openPostPage(post.id);
        }}
      >
"""

SECTION_OLD = "        {activeSection === 'blocked' && (\n"
SECTION_NEW = """        {activeSection === 'post' && (
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={closePostPage}
                  className="p-2 rounded-full bg-gray-800 text-gray-200 hover:bg-gray-700 transition"
                  aria-label={dict.modBack}
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <h2 className="text-base font-bold text-amber-400">{dict.ppTitle}</h2>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const link = `${window.location.origin}/?p=${encodeURIComponent(String(postPageId ?? ''))}`;
                  const ok = await copyTextToClipboard(link);
                  setToastMsg(ok ? dict.pcLinkCopied : link);
                }}
                className="flex items-center gap-1.5 px-3.5 h-9 rounded-full bg-gray-800 border border-gray-700 text-xs font-semibold text-amber-400 hover:bg-gray-700 transition"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{dict.ppShare}</span>
              </button>
            </div>
            {(() => {
              const pp = posts.find((x: any) => String(x.id) === String(postPageId));
              if (!pp) {
                return (
                  <p className="text-sm text-gray-400 py-8 text-center">
                    {rawPosts.length === 0 ? '…' : dict.ppNotFound}
                  </p>
                );
              }
              return <div className="bg-gray-900 border border-gray-800 rounded-2xl px-4">{renderPostCard(pp)}</div>;
            })()}
          </section>
        )}

""" + SECTION_OLD

def find_page():
    for c in ("app/page.tsx", "Rupel/app/page.tsx"):
        if pathlib.Path(c).exists(): return pathlib.Path(c)
    fail("app/page.tsx not found.")

def main():
    page = find_page(); bak = page.with_name(page.name + ".postpage.bak")
    if "--undo" in sys.argv:
        if not bak.exists(): fail("No backup found.")
        shutil.copy(bak, page); bak.unlink(); print("Restored", page); return
    raw = open(page, encoding="utf-8", newline="").read()
    crlf = "\r\n" in raw; p = raw.replace("\r\n", "\n")
    if "openPostPage" in p: fail("Already installed.")
    p = rep_once(p, "    cmSortOld: 'Kevintirîn',\n", "    cmSortOld: 'Kevintirîn',\n" + KU, "ku dict")
    p = rep_once(p, "    cmSortOld: 'کۆنترین',\n", "    cmSortOld: 'کۆنترین',\n" + SO, "so dict")
    p = rep_once(p, STATE_OLD, STATE_NEW, "state")
    p = rep_once(p, "    'feed' | 'bookmarks' | 'profile' | 'settings' | 'blocked'\n",
                 "    'feed' | 'bookmarks' | 'profile' | 'settings' | 'blocked' | 'post'\n", "section type")
    p = rep_once(p, ANCHOR, LOGIC, "effects anchor")
    p = rep_once(p, ARTICLE_OLD, ARTICLE_NEW, "article")
    p = rep_once(p, SECTION_OLD, SECTION_NEW, "post section")
    p = rep_once(p, "onClick={() => setSearchViewPostId(post.id)}", "onClick={() => openPostPage(post.id)}", "search result")
    p = rep_once(p, "if (np) setSearchViewPostId(np.id);", "if (np) openPostPage(np.id);", "notification click")
    shutil.copy(page, bak)
    open(page, "w", encoding="utf-8", newline="").write(p.replace("\n", "\r\n") if crlf else p)
    print("Done. Backup:", bak.name)

if __name__ == "__main__":
    main()
