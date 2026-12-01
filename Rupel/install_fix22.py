#!/usr/bin/env python3
"""Rupel composer page: divider under the title, and a taller text area so the toolbar sits lower (mid-screen).
Usage: python3 install_fix22.py   |   python3 install_fix22.py --undo
All-or-nothing."""
import pathlib, shutil, sys

def fail(m):
    print("[STOP]", m, "Nothing was changed."); sys.exit(1)

def rep_once(t, old, new, label, count=1):
    if t.count(old) != count:
        fail(f"Anchor '{label}' found {t.count(old)} times (expected {count}).")
    return t.replace(old, new)

HEAD_OLD = '                  <div className="flex items-center justify-between mb-3">\n                    <button\n                      type="button"\n                      onClick={closeComposer}'
HEAD_NEW = '                  <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-800">\n                    <button\n                      type="button"\n                      onClick={closeComposer}'

TA_OLD = 'className="w-full bg-transparent text-white placeholder-gray-500 focus:outline-none resize-none min-h-[56px] max-h-56 mt-1 text-base leading-relaxed"'
TA_NEW = 'className={`w-full bg-transparent text-white placeholder-gray-500 focus:outline-none resize-none mt-1 text-base leading-relaxed ${composerOpen ? \'min-h-[38vh] max-h-none\' : \'min-h-[56px] max-h-56\'}`}'

CAP_OLD = "el.style.height = `${Math.min(el.scrollHeight, 220)}px`;"
CAP_NEW = "el.style.height = `${Math.min(el.scrollHeight, composerOpen ? 600 : 220)}px`;"

SHEET_OLD = "'fixed inset-0 z-[60] max-w-2xl mx-auto overflow-y-auto bg-gray-900 p-4 pt-3 shadow-2xl'"
SHEET_NEW = "'fixed inset-0 z-[60] max-w-2xl mx-auto my-0 overflow-y-auto bg-gray-900 p-4 pt-3 shadow-2xl'"

def find_page():
    for c in ("app/page.tsx", "Rupel/app/page.tsx"):
        if pathlib.Path(c).exists(): return pathlib.Path(c)
    fail("app/page.tsx not found.")

def main():
    page = find_page(); bak = page.with_name(page.name + ".fix22.bak")
    if "--undo" in sys.argv:
        if not bak.exists(): fail("No backup found.")
        shutil.copy(bak, page); bak.unlink(); print("Restored", page); return
    raw = open(page, encoding="utf-8", newline="").read()
    crlf = "\r\n" in raw; p = raw.replace("\r\n", "\n")
    if "min-h-[38vh]" in p: fail("Already installed.")
    p = rep_once(p, HEAD_OLD, HEAD_NEW, "header divider")
    p = rep_once(p, TA_OLD, TA_NEW, "textarea height")
    p = rep_once(p, CAP_OLD, CAP_NEW, "auto-grow cap")
    p = rep_once(p, SHEET_OLD, SHEET_NEW, "sheet margins")
    shutil.copy(page, bak)
    open(page, "w", encoding="utf-8", newline="").write(p.replace("\n", "\r\n") if crlf else p)
    print("Done. Backup:", bak.name)

if __name__ == "__main__":
    main()
