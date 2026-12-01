#!/usr/bin/env python3
"""Rupel composer fixes: compact toolbar (smaller buttons + publish button), and the floating button opens the
composer as its own full-screen page (sheet) from any section instead of scrolling back to the top.
Usage: python3 install_fix21.py   |   python3 install_fix21.py --undo
All-or-nothing."""
import pathlib, shutil, sys

def fail(m):
    print("[STOP]", m, "Nothing was changed."); sys.exit(1)

def rep_once(t, old, new, label, count=1):
    if t.count(old) != count:
        fail(f"Anchor '{label}' found {t.count(old)} times (expected {count}).")
    return t.replace(old, new)

KU = "    cpNewPost: 'Nivîsa nû',\n"
SO = "    cpNewPost: 'پۆستی نوێ',\n"

STATE_OLD = "  const [lightbox, setLightbox] = useState<{ urls: string[]; idx: number } | null>(null);\n"
STATE_NEW = STATE_OLD + """  const [composerOpen, setComposerOpen] = useState(false);
  const composerReturnRef = useRef<{ section: any; viewed: any } | null>(null);
"""

FN_OLD = "  const votePoll = async (postId: any, idx: number) => {\n"
FN_NEW = """  // the floating button: open the composer as its own full-screen page, from any section
  const openComposer = () => {
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    composerReturnRef.current =
      activeSection === 'feed' ? null : { section: activeSection, viewed: viewedAuthor };
    setIsSidebarOpen(false);
    setViewedAuthor(null);
    setActiveSection('feed');
    setComposerOpen(true);
    setTimeout(() => postTextareaRef.current?.focus(), 120);
  };
  const closeComposer = () => {
    setComposerOpen(false);
    const r = composerReturnRef.current;
    composerReturnRef.current = null;
    if (r) {
      setViewedAuthor(r.viewed);
      setActiveSection(r.section);
    }
  };
""" + FN_OLD

FORM_OLD = """                className="bg-gray-900 border border-gray-800 rounded-2xl p-4 shadow-lg"
              >
                <div className="flex gap-3">
                  {profile?.avatar_url ? ("""
FORM_NEW = """                className={
                  composerOpen
                    ? 'fixed inset-0 z-[60] max-w-2xl mx-auto overflow-y-auto bg-gray-900 p-4 pt-3 shadow-2xl'
                    : 'bg-gray-900 border border-gray-800 rounded-2xl p-4 shadow-lg'
                }
              >
                {composerOpen && (
                  <div className="flex items-center justify-between mb-3">
                    <button
                      type="button"
                      onClick={closeComposer}
                      className="p-2 rounded-full bg-gray-800 text-gray-200 hover:bg-gray-700 transition"
                      aria-label="Close"
                    >
                      <X className="w-4 h-4" />
                    </button>
                    <span className="text-sm font-bold text-amber-400">{dict.cpNewPost}</span>
                    <span className="w-8" />
                  </div>
                )}
                <div className="flex gap-3">
                  {profile?.avatar_url ? ("""

TB_OLD = "inline-flex items-center justify-center w-9 h-9 rounded-full border border-gray-800 bg-gray-950 text-gray-300 hover:text-amber-400"
TB_NEW = "inline-flex items-center justify-center w-8 h-8 shrink-0 rounded-full border border-gray-800 bg-gray-950 text-gray-300 hover:text-amber-400"

GAP_OLD = """                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => postFileRef.current?.click()}"""
GAP_NEW = """                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => postFileRef.current?.click()}"""

PUB_OLD = """                    className="bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-gray-950 text-sm font-semibold px-5 h-10 rounded-full flex items-center gap-2 transition"
                  >
                    <Send className="w-4 h-4" />"""
PUB_NEW = """                    className="bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-gray-950 text-sm font-semibold px-4 h-9 rounded-full flex items-center gap-1.5 shrink-0 transition"
                  >
                    <Send className="w-3.5 h-3.5" />"""

OK_OLD = "      setThreadParts([]);\n      setExtraImages([]);\n      setContent('');\n"
OK_NEW = OK_OLD + "      if (composerOpen) closeComposer();\n"

FAB_OLD = "      {['feed', 'profile', 'bookmarks'].includes(activeSection) && !showAuthModal && !isSidebarOpen && (\n"
FAB_NEW = "      {['feed', 'profile', 'bookmarks'].includes(activeSection) && !showAuthModal && !isSidebarOpen && !composerOpen && (\n"
FABCLICK_OLD = "          onClick={handleNewPostShortcut}\n          aria-label=\"Write\"\n"
FABCLICK_NEW = "          onClick={openComposer}\n          aria-label=\"Write\"\n"

NAV_OLD = 'className="fixed bottom-0 inset-x-0 z-40 bg-gray-900/95 backdrop-blur border-t border-gray-800"'
NAV_NEW = 'className={`fixed bottom-0 inset-x-0 z-40 bg-gray-900/95 backdrop-blur border-t border-gray-800 ${composerOpen ? \'hidden\' : \'\'}`}'

def find_page():
    for c in ("app/page.tsx", "Rupel/app/page.tsx"):
        if pathlib.Path(c).exists(): return pathlib.Path(c)
    fail("app/page.tsx not found.")

def main():
    page = find_page(); bak = page.with_name(page.name + ".fix21.bak")
    if "--undo" in sys.argv:
        if not bak.exists(): fail("No backup found.")
        shutil.copy(bak, page); bak.unlink(); print("Restored", page); return
    raw = open(page, encoding="utf-8", newline="").read()
    crlf = "\r\n" in raw; p = raw.replace("\r\n", "\n")
    if "openComposer" in p: fail("Already installed.")
    p = rep_once(p, "    rzMoreImg: 'Wêneyên din',\n", "    rzMoreImg: 'Wêneyên din',\n" + KU, "ku dict")
    p = rep_once(p, "    rzMoreImg: 'وێنەی زیاتر',\n", "    rzMoreImg: 'وێنەی زیاتر',\n" + SO, "so dict")
    p = rep_once(p, STATE_OLD, STATE_NEW, "state")
    p = rep_once(p, FN_OLD, FN_NEW, "functions")
    p = rep_once(p, FORM_OLD, FORM_NEW, "form class")
    p = rep_once(p, TB_OLD, TB_NEW, "toolbar buttons", count=5)
    p = rep_once(p, GAP_OLD, GAP_NEW, "toolbar gap")
    p = rep_once(p, PUB_OLD, PUB_NEW, "publish button")
    p = rep_once(p, OK_OLD, OK_NEW, "close after publish")
    p = rep_once(p, FAB_OLD, FAB_NEW, "fab condition")
    p = rep_once(p, FABCLICK_OLD, FABCLICK_NEW, "fab click")
    p = rep_once(p, NAV_OLD, NAV_NEW, "bottom nav")
    shutil.copy(page, bak)
    open(page, "w", encoding="utf-8", newline="").write(p.replace("\n", "\r\n") if crlf else p)
    print("Done. Backup:", bak.name)

if __name__ == "__main__":
    main()
