#!/usr/bin/env python3
"""Rupel composer page: follow the visible area when the keyboard opens, so the toolbar stays above the keyboard.
Usage: python3 install_kb.py   |   python3 install_kb.py --undo
All-or-nothing."""
import pathlib, shutil, sys

def fail(m):
    print("[STOP]", m, "Nothing was changed."); sys.exit(1)

def rep_once(t, old, new, label, count=1):
    if t.count(old) != count:
        fail(f"Anchor '{label}' found {t.count(old)} times (expected {count}).")
    return t.replace(old, new)

STATE_OLD = "  const [composerOpen, setComposerOpen] = useState(false);\n"
STATE_NEW = STATE_OLD + "  const [vv, setVv] = useState<{ h: number; top: number }>({ h: 800, top: 0 });\n"

EFF_OLD = "  useEffect(() => {\n    loadPollData();\n    // eslint-disable-next-line react-hooks/exhaustive-deps\n  }, [rawPosts, user?.id]);\n"
EFF_NEW = EFF_OLD + """  // composer page: follow the visible area (it shrinks when the keyboard opens)
  useEffect(() => {
    if (!composerOpen) return;
    const w: any = window;
    const read = () => {
      const v = w.visualViewport;
      setVv({ h: Math.round(v ? v.height : w.innerHeight), top: Math.round(v ? v.offsetTop : 0) });
    };
    read();
    const v = w.visualViewport;
    if (v) {
      v.addEventListener('resize', read);
      v.addEventListener('scroll', read);
    }
    w.addEventListener('resize', read);
    return () => {
      if (v) {
        v.removeEventListener('resize', read);
        v.removeEventListener('scroll', read);
      }
      w.removeEventListener('resize', read);
    };
  }, [composerOpen]);
"""

SHEET_OLD = "'fixed inset-0 z-[60] max-w-2xl mx-auto my-0 overflow-y-auto bg-gray-900 p-4 pt-3 shadow-2xl'"
SHEET_NEW = "'fixed inset-x-0 top-0 z-[60] max-w-2xl mx-auto my-0 overflow-y-auto bg-gray-900 p-4 pt-3 shadow-2xl'"

CLOSE_OLD = "                    : 'bg-gray-900 border border-gray-800 rounded-2xl p-4 shadow-lg'\n                }\n              >\n"
CLOSE_NEW = "                    : 'bg-gray-900 border border-gray-800 rounded-2xl p-4 shadow-lg'\n                }\n                style={composerOpen ? { height: vv.h, top: vv.top } : undefined}\n              >\n"

TA_OLD = "                      className={`w-full bg-transparent text-white placeholder-gray-500 focus:outline-none resize-none mt-1 text-base leading-relaxed ${composerOpen ? 'min-h-[38vh] max-h-none' : 'min-h-[56px] max-h-56'}`}"
TA_NEW = """                      style={
                        composerOpen
                          ? { minHeight: Math.max(120, Math.min(Math.round(vv.h * 0.45), vv.h - 300)) }
                          : undefined
                      }
                      className={`w-full bg-transparent text-white placeholder-gray-500 focus:outline-none resize-none mt-1 text-base leading-relaxed ${composerOpen ? 'max-h-none' : 'min-h-[56px] max-h-56'}`}"""

def find_page():
    for c in ("app/page.tsx", "Rupel/app/page.tsx"):
        if pathlib.Path(c).exists(): return pathlib.Path(c)
    fail("app/page.tsx not found.")

def main():
    page = find_page(); bak = page.with_name(page.name + ".kb.bak")
    if "--undo" in sys.argv:
        if not bak.exists(): fail("No backup found.")
        shutil.copy(bak, page); bak.unlink(); print("Restored", page); return
    raw = open(page, encoding="utf-8", newline="").read()
    crlf = "\r\n" in raw; p = raw.replace("\r\n", "\n")
    if "setVv" in p: fail("Already installed.")
    p = rep_once(p, STATE_OLD, STATE_NEW, "state")
    p = rep_once(p, EFF_OLD, EFF_NEW, "effect")
    p = rep_once(p, SHEET_OLD, SHEET_NEW, "sheet class")
    p = rep_once(p, CLOSE_OLD, CLOSE_NEW, "form style")
    p = rep_once(p, TA_OLD, TA_NEW, "textarea")
    shutil.copy(page, bak)
    open(page, "w", encoding="utf-8", newline="").write(p.replace("\n", "\r\n") if crlf else p)
    print("Done. Backup:", bak.name)

if __name__ == "__main__":
    main()
