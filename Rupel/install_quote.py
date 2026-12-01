#!/usr/bin/env python3
"""Rupel: quote a saved (bookmarked) post from the composer (repost with quote).
Usage: python3 install_quote.py   |   python3 install_quote.py --undo
All-or-nothing: if any anchor is not found exactly once, NOTHING is changed."""
import pathlib, shutil, sys

def fail(m):
    print("[STOP]", m, "Nothing was changed."); sys.exit(1)

def rep_once(t, old, new, label, count=1):
    if t.count(old) != count:
        fail(f"Anchor '{label}' found {t.count(old)} times (expected {count}).")
    return t.replace(old, new)

KU = """    cpQuote: 'Jêgirtin',
    cpQuotePick: 'Ji nivîsên tomarkirî hilbijêre',
    cpNoSaved: 'Nivîsa te ya tomarkirî tune ye.',
"""
SO = """    cpQuote: 'وەرگرتن',
    cpQuotePick: 'لە پۆستە پاشەکەوتکراوەکان هەڵبژێرە',
    cpNoSaved: 'هیچ پۆستێکی پاشەکەوتکراوت نییە.',
"""

STATE_OLD = "  const [posting, setPosting] = useState(false);\n"
STATE_NEW = STATE_OLD + """  const [composerQuote, setComposerQuote] = useState<any | null>(null);
  const [showQuotePicker, setShowQuotePicker] = useState(false);
"""

HELP_OLD = "  const handlePost = async (e: React.FormEvent) => {\n"
HELP_NEW = """  // plain text + @handle of a post, used when quoting it from the composer
  const quotePartsOf = (post: any) => {
    const raw = String(post?.content_ku || post?.content || '').trim();
    const parsed = renderEmbeddedPostCard(raw);
    let body = (parsed ? parsed.quotedBody : raw)
      .split('\\n')
      .filter((ln: string) => ln.trim() && !ln.trim().startsWith('🔁'))
      .join(' ')
      .replace(/[❝❞“”]/g, '')
      .replace(/@[A-Za-z0-9_.-]+\\s*$/, '')
      .trim();
    if (body.length > 200) body = body.slice(0, 200).replace(/\\s+\\S*$/, '') + '…';
    const handle = String(
      parsed?.quotedHandle || post?.author_handle || (post?.author ? `@${post.author}` : '')
    )
      .replace(/^@+/, '')
      .trim();
    return { body, handle };
  };

""" + HELP_OLD

CMP_OLD = """    const trimmedContent = content.trim();
    if (posting) return;
"""
CMP_NEW = """    let trimmedContent = content.trim();
    if (composerQuote) {
      const q = quotePartsOf(composerQuote);
      trimmedContent = `${trimmedContent} ❝${q.body}${q.handle ? ` @${q.handle}` : ''} ❞`.trim();
      if (trimmedContent.length > MAX_POST_LENGTH) {
        alert(dict.error + `${trimmedContent.length}/${MAX_POST_LENGTH}`);
        return;
      }
    }
    if (posting) return;
"""

OK_OLD = "      setPostAspect(0);\n      fetchPosts();\n"
OK_NEW = "      setPostAspect(0);\n      setComposerQuote(null);\n      fetchPosts();\n"

BTN_OLD = """                      <ImageIcon className="w-4 h-4" />
                      <span>{dict.cpImage}</span>
                    </button>
"""
BTN_NEW = BTN_OLD + """                    <button
                      type="button"
                      onClick={() => {
                        if (!composerQuote) setShowQuotePicker(true);
                      }}
                      disabled={Boolean(composerQuote)}
                      className="inline-flex items-center gap-1.5 px-3 h-9 rounded-full border border-gray-800 bg-gray-950 text-xs font-semibold text-gray-300 hover:text-amber-400 disabled:opacity-40 transition"
                      aria-label="Quote"
                    >
                      <Repeat2 className="w-4 h-4" />
                      <span>{dict.cpQuote}</span>
                    </button>
"""

CARD_OLD = """                    {postImagePreview && (
                      <div className="mt-2 space-y-2">
"""
CARD_NEW = """                    {composerQuote && (() => {
                      const q = quotePartsOf(composerQuote);
                      return (
                        <div
                          className="relative mt-2 rounded-xl border border-gray-700/80 bg-gray-900/75 p-3 pe-9 space-y-1.5"
                          style={{ borderInlineStartWidth: 4, borderInlineStartColor: '#f59e0b' }}
                        >
                          <div className="text-sm text-gray-200 leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]" dir="auto">
                            {q.body}
                          </div>
                          {q.handle && <div className="text-xs font-semibold text-amber-400">@{q.handle}</div>}
                          <button
                            type="button"
                            onClick={() => setComposerQuote(null)}
                            className="absolute top-2 end-2 w-6 h-6 rounded-full flex items-center justify-center text-gray-400 hover:text-white hover:bg-gray-800"
                            aria-label="Remove"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    })()}
""" + CARD_OLD

MODAL_OLD = "{quoteModalOpen && (\n"
MODAL_NEW = """{showQuotePicker && (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    onClick={() => setShowQuotePicker(false)}
  >
    <div
      className="w-full max-w-lg max-h-[80vh] rounded-2xl border border-gray-700 bg-gray-900 p-4 shadow-2xl space-y-3 flex flex-col"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between border-b border-gray-800 pb-2">
        <span className="text-sm font-bold text-amber-400">{dict.cpQuotePick}</span>
        <button
          type="button"
          onClick={() => setShowQuotePicker(false)}
          className="text-xs px-2.5 py-1 rounded-lg bg-gray-800 text-gray-300 hover:bg-gray-700"
        >
          ✕
        </button>
      </div>
      <div className="overflow-y-auto space-y-2">
        {bookmarkedPosts.length === 0 ? (
          <p className="text-xs text-gray-500 py-6 text-center">{dict.cpNoSaved}</p>
        ) : (
          bookmarkedPosts.map((bp: any) => {
            const q = quotePartsOf(bp);
            return (
              <button
                key={bp.id}
                type="button"
                onClick={() => {
                  setComposerQuote(bp);
                  setShowQuotePicker(false);
                }}
                className="w-full text-start p-3 rounded-xl bg-gray-950 border border-gray-800 hover:border-amber-400/40 space-y-1"
              >
                <div className="text-xs font-semibold text-amber-400">
                  {bp.author_name ? `${bp.author_name} ` : ''}
                  {q.handle ? `@${q.handle}` : ''}
                </div>
                <div dir="auto" className="text-sm text-gray-200 line-clamp-3 break-words">
                  {q.body}
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  </div>
)}

""" + MODAL_OLD

def find_page():
    for c in ("app/page.tsx", "Rupel/app/page.tsx"):
        if pathlib.Path(c).exists(): return pathlib.Path(c)
    fail("app/page.tsx not found.")

def main():
    page = find_page(); bak = page.with_name(page.name + ".quote.bak")
    if "--undo" in sys.argv:
        if not bak.exists(): fail("No backup found.")
        shutil.copy(bak, page); bak.unlink(); print("Restored", page); return
    raw = open(page, encoding="utf-8", newline="").read()
    crlf = "\r\n" in raw; p = raw.replace("\r\n", "\n")
    if "composerQuote" in p: fail("Already installed.")
    p = rep_once(p, "    cpTooBig: 'Wêne pir mezin e (herî zêde 5MB piştî pêçandinê).',\n",
                 "    cpTooBig: 'Wêne pir mezin e (herî zêde 5MB piştî pêçandinê).',\n" + KU, "ku dict")
    p = rep_once(p, "    cpTooBig: 'وێنەکە زۆر گەورەیە (زۆرترین ٥ مێگابایت دوای کەمکردنەوە).',\n",
                 "    cpTooBig: 'وێنەکە زۆر گەورەیە (زۆرترین ٥ مێگابایت دوای کەمکردنەوە).',\n" + SO, "so dict")
    p = rep_once(p, STATE_OLD, STATE_NEW, "state")
    p = rep_once(p, HELP_OLD, HELP_NEW, "helper")
    p = rep_once(p, CMP_OLD, CMP_NEW, "compose")
    p = rep_once(p, OK_OLD, OK_NEW, "success reset")
    p = rep_once(p, BTN_OLD, BTN_NEW, "toolbar button")
    p = rep_once(p, CARD_OLD, CARD_NEW, "quote card")
    p = rep_once(p, MODAL_OLD, MODAL_NEW, "picker modal")
    shutil.copy(page, bak)
    open(page, "w", encoding="utf-8", newline="").write(p.replace("\n", "\r\n") if crlf else p)
    print("Done. Backup:", bak.name)

if __name__ == "__main__":
    main()
