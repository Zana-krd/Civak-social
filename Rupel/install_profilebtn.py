#!/usr/bin/env python3
"""Rupel own-profile buttons:
  - "Edit profile" button now has the same size and position as the Follow button on other people's profiles
    (smaller, same height, same distance from the cover).
  - The extra Share button on your own profile is removed (copy link is in the top-bar menu).

Usage (project folder that contains app/):
    python3 install_profilebtn.py            install
    python3 install_profilebtn.py --undo     restore the backup
Then:  python3 install_light_mode.py --regen     and     npx tsc --noEmit

All-or-nothing: if any anchor is not found exactly once, NOTHING is changed.
"""
import pathlib
import shutil
import sys

WRAP_OLD = "<div className={`flex items-center gap-2 ${isOther ? 'pb-0 translate-y-1.5' : 'pb-1'}`}>"
WRAP_NEW = '<div className="flex items-center gap-2 pb-0 translate-y-1.5">'

OWN_OLD = r'''                          <>
                            <button
                              type="button"
                              onClick={() => setIsEditingProfile(true)}
                              className="px-5 h-11 rounded-full border border-gray-700 text-sm font-semibold text-gray-100 hover:bg-gray-800 transition"
                            >
                              {dict.pcEditProfile}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleShareProfile(pfHandle, pfName)}
                              className={`${roundBtn} hover:bg-gray-800 transition`}
                              aria-label={dict.pcShare}
                              title={dict.pcShare}
                            >
                              <Share2 className="w-5 h-5" />
                            </button>
                          </>
'''
OWN_NEW = r'''                          <button
                            type="button"
                            onClick={() => setIsEditingProfile(true)}
                            className="px-4 h-9 rounded-full border border-gray-700 text-xs font-semibold text-gray-100 hover:bg-gray-800 transition"
                          >
                            {dict.pcEditProfile}
                          </button>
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
    bak = page.with_name(page.name + ".profilebtn.bak")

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

    if WRAP_OLD not in p:
        fail("Already installed, or the profile buttons are not the expected version.")

    p = rep_once(p, WRAP_OLD, WRAP_NEW, "actions wrapper")
    p = rep_once(p, OWN_OLD, OWN_NEW, "own profile buttons")

    shutil.copy(page, bak)
    out = p.replace("\n", "\r\n") if crlf else p
    with open(page, "w", encoding="utf-8", newline="") as fh:
        fh.write(out)
    print("Done.")
    print(f"  updated : {page}   (backup: {bak.name})")
    print("Next: python3 install_light_mode.py --regen   then   npx tsc --noEmit")
    print("Undo any time: python3 install_profilebtn.py --undo")


if __name__ == "__main__":
    main()
