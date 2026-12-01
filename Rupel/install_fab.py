#!/usr/bin/env python3
"""Rupel floating write button: Kurdish sun (21 rays) with a pen, bottom-right.
Usage: python3 install_fab.py   |   python3 install_fab.py --undo
All-or-nothing."""
import pathlib, shutil, sys

def fail(m):
    print("[STOP]", m, "Nothing was changed."); sys.exit(1)

def rep_once(t, old, new, label):
    if t.count(old) != 1:
        fail(f"Anchor '{label}' found {t.count(old)} times (expected 1).")
    return t.replace(old, new)

COMP_OLD = "const PcPinIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (\n"
COMP_NEW = """// Kurdish sun: 21 rays around a disc, with a pen in the middle (floating write button)
const PcSunPen = ({ className = 'w-16 h-16' }: { className?: string }) => {
  const rays = Array.from({ length: 21 }, (_, i) => {
    const a = (i * 360) / 21 - 90;
    const half = 4.2;
    const pt = (r: number, d: number) => {
      const t = ((a + d) * Math.PI) / 180;
      return `${(50 + r * Math.cos(t)).toFixed(2)},${(50 + r * Math.sin(t)).toFixed(2)}`;
    };
    return `${pt(34, -half)} ${pt(49, 0)} ${pt(34, half)}`;
  });
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {rays.map((p, i) => (
        <polygon key={i} points={p} fill="#F59E0B" />
      ))}
      <circle cx="50" cy="50" r="31" fill="#FBBF24" stroke="#D97706" strokeWidth="2.5" />
      <g fill="none" stroke="#1F2937" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M37 64l2.2-9.4L58 36.2a4.2 4.2 0 0 1 6 0l1.8 1.8a4.2 4.2 0 0 1 0 6L47 62.8z" />
        <path d="M54.2 40l5.8 5.8" />
      </g>
    </svg>
  );
};
""" + COMP_OLD

NAV_OLD = "      {/* Fixed Bottom Navigation Bar */}\n"
NAV_NEW = """      {['feed', 'profile', 'bookmarks'].includes(activeSection) && !showAuthModal && !isSidebarOpen && (
        <button
          type="button"
          onClick={handleNewPostShortcut}
          aria-label="Write"
          title={dict.publish}
          className="fixed z-30 right-3 transition active:scale-95 hover:scale-105 drop-shadow-lg"
          style={{ bottom: 'calc(env(safe-area-inset-bottom) + 68px)' }}
        >
          <PcSunPen className="w-14 h-14" />
        </button>
      )}

""" + NAV_OLD

def find_page():
    for c in ("app/page.tsx", "Rupel/app/page.tsx"):
        if pathlib.Path(c).exists(): return pathlib.Path(c)
    fail("app/page.tsx not found.")

def main():
    page = find_page(); bak = page.with_name(page.name + ".fab.bak")
    if "--undo" in sys.argv:
        if not bak.exists(): fail("No backup found.")
        shutil.copy(bak, page); bak.unlink(); print("Restored", page); return
    raw = open(page, encoding="utf-8", newline="").read()
    crlf = "\r\n" in raw; p = raw.replace("\r\n", "\n")
    if "PcSunPen" in p: fail("Already installed.")
    p = rep_once(p, COMP_OLD, COMP_NEW, "icon")
    p = rep_once(p, NAV_OLD, NAV_NEW, "button")
    shutil.copy(page, bak)
    open(page, "w", encoding="utf-8", newline="").write(p.replace("\n", "\r\n") if crlf else p)
    print("Done. Backup:", bak.name)

if __name__ == "__main__":
    main()
