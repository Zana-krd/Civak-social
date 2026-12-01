#!/usr/bin/env python3
"""Rupel polish: (1) post menu also for old posts without user_id, (2) "Read more" for long posts in the feed,
(3) comments: avatar + time + sort (newest / oldest).
Usage: python3 install_polish.py   |   python3 install_polish.py --undo
All-or-nothing: if any anchor is not found exactly once, NOTHING is changed."""
import pathlib, shutil, sys

def fail(m):
    print("[STOP]", m, "Nothing was changed."); sys.exit(1)

def rep_once(t, old, new, label, count=1):
    if t.count(old) != count:
        fail(f"Anchor '{label}' found {t.count(old)} times (expected {count}).")
    return t.replace(old, new)

KU = """    modReadMore: 'Bêtir bixwîne...',
    modShowLess: 'Kêmtir',
    cmSortNew: 'Nûtirîn',
    cmSortOld: 'Kevintirîn',
"""
SO = """    modReadMore: 'زیاتر بخوێنەوە...',
    modShowLess: 'کەمتر',
    cmSortNew: 'نوێترین',
    cmSortOld: 'کۆنترین',
"""

STATE_OLD = "  const [postMenuId, setPostMenuId] = useState<string | number | null>(null);\n"
STATE_NEW = STATE_OLD + """  const [expandedPosts, setExpandedPosts] = useState<string[]>([]);
  const [commentSort, setCommentSort] = useState<'new' | 'old'>('new');
  // owner id of a post; old posts without user_id are matched to a profile by @handle
  const modAuthorId = (post: any): string => {
    if (post?.user_id) return String(post.user_id);
    const h = String(post?.author_handle || (post?.author ? `@${post.author}` : ''))
      .toLowerCase()
      .replace(/^@+/, '');
    if (!h) return '';
    const pr: any = (allProfiles || []).find(
      (p: any) => String(p.username || '').toLowerCase().replace(/^@+/, '') === h
    );
    return pr?.id ? String(pr.id) : '';
  };
"""

RM_OLD = """  return (
    <div className="text-base text-gray-100 leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]" dir="auto">
      {renderContentWithTagsAndMentions(rawBody)}
    </div>
  );
})()}
"""
RM_NEW = """  const isLong = rawBody.length > 320 || rawBody.split('\\n').length > 7;
  const expanded = expandedPosts.includes(String(post.id));
  let shown = rawBody;
  if (isLong && !expanded) {
    const firstLines = rawBody.split('\\n').slice(0, 7).join('\\n');
    let cut = firstLines.length > 320 ? firstLines.slice(0, 320) : firstLines;
    if (cut.length === 320) {
      const sp = cut.search(/\\s\\S*$/);
      if (sp > 200) cut = cut.slice(0, sp);
    }
    shown = cut.trimEnd() + '…';
  }
  return (
    <div>
      <div className="text-base text-gray-100 leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]" dir="auto">
        {renderContentWithTagsAndMentions(shown)}
      </div>
      {isLong && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setExpandedPosts((prev) =>
              expanded ? prev.filter((x) => x !== String(post.id)) : [...prev, String(post.id)]
            );
          }}
          className="mt-1 text-sm font-semibold text-amber-400 hover:underline"
        >
          {expanded ? dict.modShowLess : dict.modReadMore}
        </button>
      )}
    </div>
  );
})()}
"""

SORT_OLD = """            {postComments.length === 0 ? (
              <p className="text-xs text-gray-500">{dict.noComments}</p>
            ) : (
              <div className="space-y-2">
                {postComments.map((c) => {
"""
SORT_NEW = """            {postComments.length > 1 && (
              <div className="flex items-center gap-1.5">
                {(['new', 'old'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setCommentSort(k)}
                    className={`px-3 h-7 rounded-full text-[11px] font-semibold border transition ${
                      commentSort === k
                        ? 'bg-amber-500/15 text-amber-400 border-amber-500/40'
                        : 'bg-gray-800 text-gray-300 border-gray-700 hover:bg-gray-700'
                    }`}
                  >
                    {k === 'new' ? dict.cmSortNew : dict.cmSortOld}
                  </button>
                ))}
              </div>
            )}
            {postComments.length === 0 ? (
              <p className="text-xs text-gray-500">{dict.noComments}</p>
            ) : (
              <div className="space-y-2">
                {[...postComments]
                  .sort((a: any, b: any) => {
                    const d = (Date.parse(String(a.created_at || '')) || 0) - (Date.parse(String(b.created_at || '')) || 0);
                    return commentSort === 'new' ? -d : d;
                  })
                  .map((c) => {
"""

HEAD_OLD = """                        <button
                          type="button"
                          onClick={() => openHandleProfile(c.author_handle, c.author_name)}
                          className="font-semibold text-amber-400 hover:underline text-start"
                        >
                          {c.author_name}{' '}
                          <span className="text-gray-500 font-normal">
                            {c.author_handle}
                          </span>
                        </button>
"""
HEAD_NEW = """                        <div className="flex items-center gap-2 min-w-0">
                          {(() => {
                            const ch = String(c.author_handle || '').toLowerCase().replace(/^@+/, '');
                            const cp: any = (allProfiles || []).find(
                              (p: any) =>
                                (c.user_id && String(p.id) === String(c.user_id)) ||
                                (ch && String(p.username || '').toLowerCase().replace(/^@+/, '') === ch)
                            );
                            return cp?.avatar_url ? (
                              <img src={cp.avatar_url} alt="" className="w-7 h-7 rounded-full object-cover shrink-0" />
                            ) : (
                              <span
                                className="w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-[11px] font-bold text-white"
                                style={{ background: 'linear-gradient(135deg,#F59E0B,#EA580C)' }}
                              >
                                {String(c.author_name || 'U').charAt(0).toUpperCase()}
                              </span>
                            );
                          })()}
                          <button
                            type="button"
                            onClick={() => openHandleProfile(c.author_handle, c.author_name)}
                            className="font-semibold text-amber-400 hover:underline text-start truncate"
                          >
                            {c.author_name}{' '}
                            <span className="text-gray-500 font-normal">
                              {c.author_handle}
                            </span>
                          </button>
                          {c.created_at && (
                            <span className="text-[10px] text-gray-500 shrink-0">• {pcFormatTimeAgo(c.created_at, dict)}</span>
                          )}
                        </div>
"""

def find_page():
    for c in ("app/page.tsx", "Rupel/app/page.tsx"):
        if pathlib.Path(c).exists(): return pathlib.Path(c)
    fail("app/page.tsx not found.")

def main():
    page = find_page(); bak = page.with_name(page.name + ".polish.bak")
    if "--undo" in sys.argv:
        if not bak.exists(): fail("No backup found.")
        shutil.copy(bak, page); bak.unlink(); print("Restored", page); return
    raw = open(page, encoding="utf-8", newline="").read()
    crlf = "\r\n" in raw; p = raw.replace("\r\n", "\n")
    if "modAuthorId" in p: fail("Already installed.")
    p = rep_once(p, "    modRsOther: 'Yên din',\n", "    modRsOther: 'Yên din',\n" + KU, "ku dict")
    p = rep_once(p, "    modRsOther: 'هۆکاری تر',\n", "    modRsOther: 'هۆکاری تر',\n" + SO, "so dict")
    p = rep_once(p, STATE_OLD, STATE_NEW, "state")
    # menu for every post that is not mine
    p = rep_once(p, "{!ownedByMe && post.user_id && (\n                  <div className=\"relative\">",
                 "{!ownedByMe && (\n                  <div className=\"relative\">", "menu condition")
    p = rep_once(p, "openReport('post', post.id, post.user_id)", "openReport('post', post.id, modAuthorId(post))", "report handler")
    p = rep_once(p, "onClick={() => handleMute(String(post.user_id))}\n                            className={`",
                 "disabled={!modAuthorId(post)}\n                            onClick={() => handleMute(modAuthorId(post))}\n                            className={`disabled:opacity-40 ", "mute handler")
    p = rep_once(p, "onClick={() => handleBlock(String(post.user_id))}\n                            className={`",
                 "disabled={!modAuthorId(post)}\n                            onClick={() => handleBlock(modAuthorId(post))}\n                            className={`disabled:opacity-40 ", "block handler")
    p = rep_once(p, RM_OLD, RM_NEW, "read more")
    p = rep_once(p, SORT_OLD, SORT_NEW, "comment sort")
    p = rep_once(p, HEAD_OLD, HEAD_NEW, "comment header")
    shutil.copy(page, bak)
    open(page, "w", encoding="utf-8", newline="").write(p.replace("\n", "\r\n") if crlf else p)
    print("Done. Backup:", bak.name)

if __name__ == "__main__":
    main()
