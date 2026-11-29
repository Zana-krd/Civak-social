#!/usr/bin/env python3
"""Rupel: stop long unbroken text (links) from widening the page on phones.
Usage: python3 install_mobilefix.py [app/page.tsx]   |   --undo
"""
import pathlib, shutil, sys

OLD = "whitespace-pre-wrap"
NEW = "whitespace-pre-wrap break-words [overflow-wrap:anywhere]"

def fail(m):
    print("\n[STOP] " + m + "\nNothing was changed."); sys.exit(1)

args = [a for a in sys.argv[1:] if not a.startswith("--")]
page = pathlib.Path(args[0]) if args else None
if page is None:
    for p in pathlib.Path(".").rglob("page.tsx"):
        if "node_modules" in p.parts or ".next" in p.parts: continue
        try:
            if "rupel_lang" in p.read_text(encoding="utf-8"): page = p; break
        except Exception: pass
if not page or not page.exists():
    fail("Could not find page.tsx. Pass its path.")
bak = pathlib.Path(str(page) + ".mf.bak")
if "--undo" in sys.argv:
    if not bak.exists(): fail("No backup found.")
    shutil.copy(bak, page); bak.unlink(); print("Restored", page); sys.exit(0)
t = page.read_text(encoding="utf-8")
if NEW in t: fail("Already installed.")
n = t.count(OLD)
if n == 0: fail("No post-text elements found.")
shutil.copy(page, bak)
page.write_text(t.replace(OLD, NEW), encoding="utf-8")
print(f"Done. Updated {n} text blocks. Backup: {bak}\nUndo: python3 install_mobilefix.py --undo")
