#!/usr/bin/env python3
"""Rupel fix 1:
  - profile: cover no longer hides the avatar
  - profile: big mute/block/report buttons removed (they stay in the top (⋮) menu)
  - suggested users: new carousel-card design (profile + feed); the "Keşf" window keeps the list

Usage (project folder):  python3 install_fix1.py     |   python3 install_fix1.py --undo
Then:  python3 install_light_mode.py --regen
All-or-nothing: if anything is not found exactly, NOTHING is changed.
"""
import hashlib
import pathlib
import shutil
import sys

OLD_HASH = "5efcc3195363c7abab11e1007a35ff515ec80686f5d08c4f5a759d5e8cfa28b0"

NEW_TAIL = r'''  if (shown.length === 0) return null;

  const asList = limit > 10; // the big "browse" window keeps the compact list

  const tierOf = (p: ProfileRow): string =>
    getTier ? getTier(p.id, `@${norm(p.username)}`) : 'active';

  const TierPill = ({ tier }: { tier: string }) => {
    if (tier === 'influencer') {
      return (
        <span
          className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
          style={{ background: 'rgba(168,85,247,0.15)', color: '#a855f7' }}
        >
          👑 {dict.pcTierInfluencer || 'Bandor'}
        </span>
      );
    }
    if (tier === 'new') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-gray-800 text-gray-300">
          ✦ {dict.pcTierNew || 'Nûhatî'}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400">
        ⚡ {dict.pcTierActive || 'Çalak'}
      </span>
    );
  };

  if (asList) {
    return (
      <section className="bg-gray-900 border border-gray-800 rounded-2xl p-4 shadow-sm space-y-1">
        <h3 className="text-sm font-semibold text-amber-400 pb-1">
          {dict.suggestedTitle}
        </h3>
        <div className="divide-y divide-gray-800/70">
          {shown.map((p) => {
            const handle = `@${norm(p.username)}`;
            const name = p.full_name || norm(p.username);
            const following =
              followedIds.has(p.id) || followedHandles.has(norm(p.username));
            const mutual = mutualCounts.get(p.id) || 0;
            const sub =
              mutual > 0
                ? dict.suggestedMutual.replace('{count}', String(mutual))
                : p.location || '';
            return (
              <div key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                <button
                  type="button"
                  onClick={() => onOpenProfile(handle, name)}
                  className="flex items-center gap-3 min-w-0 text-start"
                >
                  <div className="w-10 h-10 bg-amber-500/15 border border-amber-500/40 rounded-full flex items-center justify-center text-sm font-bold text-amber-400 overflow-hidden shrink-0">
                    {p.avatar_url ? (
                      <img src={p.avatar_url} alt="" loading="lazy" className="w-full h-full object-cover" />
                    ) : (
                      <span>{name.charAt(0).toUpperCase()}</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p dir="auto" className="text-sm font-semibold text-white truncate">{name}</p>
                    <p dir="auto" className="text-xs text-amber-400 truncate">{handle}</p>
                    {sub && (
                      <p dir="auto" className="text-[11px] text-gray-500 truncate">{sub}</p>
                    )}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onFollow(handle, p.id)}
                  aria-pressed={following}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition shrink-0 ${
                    following
                      ? 'bg-gray-800 text-amber-400 border border-amber-500/40 hover:bg-gray-700'
                      : 'bg-amber-500 text-gray-950 hover:bg-amber-400'
                  }`}
                >
                  {following ? dict.followingBtn : dict.followBtn}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <span aria-hidden="true">✨</span>
        <h3 className="text-base font-extrabold text-white">{dict.suggestedTitle}</h3>
      </div>
      <div
        className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 snap-x"
        style={{ scrollbarWidth: 'none' }}
      >
        {shown.map((p) => {
          const handle = `@${norm(p.username)}`;
          const name = p.full_name || norm(p.username);
          const following =
            followedIds.has(p.id) || followedHandles.has(norm(p.username));
          const mutual = mutualCounts.get(p.id) || 0;
          const sub =
            mutual > 0
              ? dict.suggestedMutual.replace('{count}', String(mutual))
              : '';
          return (
            <div
              key={p.id}
              className="snap-start shrink-0 w-44 rounded-3xl border border-gray-800 bg-gray-900 p-4 flex flex-col items-center text-center gap-2"
            >
              <button
                type="button"
                onClick={() => onOpenProfile(handle, name)}
                className="flex flex-col items-center gap-1.5 w-full min-w-0"
              >
                <div className="w-16 h-16 bg-amber-500/15 border border-amber-500/40 rounded-full flex items-center justify-center text-xl font-bold text-amber-400 overflow-hidden shrink-0">
                  {p.avatar_url ? (
                    <img src={p.avatar_url} alt="" loading="lazy" className="w-full h-full object-cover" />
                  ) : (
                    <span>{name.charAt(0).toUpperCase()}</span>
                  )}
                </div>
                <p dir="auto" className="text-base font-bold text-white truncate w-full">{name}</p>
                <p dir="auto" className="text-sm text-gray-400 truncate w-full">{handle}</p>
              </button>
              <TierPill tier={tierOf(p)} />
              {sub && (
                <p dir="auto" className="text-[11px] text-gray-500 truncate w-full">{sub}</p>
              )}
              <button
                type="button"
                onClick={() => onFollow(handle, p.id)}
                aria-pressed={following}
                className={`w-full mt-1 py-2 rounded-full text-sm font-semibold transition ${
                  following
                    ? 'bg-gray-800 text-amber-400 border border-amber-500/40 hover:bg-gray-700'
                    : 'bg-amber-500 text-gray-950 hover:bg-amber-400'
                }`}
              >
                {following ? dict.followingBtn : dict.followBtn}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
'''

REMOVE_BTNS = '''                          <button type="button" disabled className={`${roundBtn} opacity-50 cursor-not-allowed`} aria-label={dict.pcMute}>
                            <VolumeX className="w-5 h-5" />
                          </button>
                          <button type="button" disabled className={`${roundBtn} opacity-50 cursor-not-allowed`} aria-label={dict.pcBlock}>
                            <Ban className="w-5 h-5" />
                          </button>
                          <button type="button" disabled className={`${roundBtn} opacity-50 cursor-not-allowed`} aria-label={dict.pcReport}>
                            <Flag className="w-5 h-5" />
                          </button>
'''


def fail(msg):
    print("\n[STOP] " + msg)
    print("Nothing was changed.")
    sys.exit(1)


def norm_text(s):
    return "\n".join(l.rstrip() for l in s.replace("\r\n", "\n").split("\n")).strip() + "\n"


def rep_once(text, old, new, label):
    n = text.count(old)
    if n != 1:
        fail(f"{label}: expected exactly 1 match, found {n}.")
    return text.replace(old, new, 1)


def find_page():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if args:
        return pathlib.Path(args[0])
    for p in pathlib.Path(".").rglob("page.tsx"):
        if "node_modules" in p.parts or ".next" in p.parts:
            continue
        try:
            if "rupel_lang" in p.read_text(encoding="utf-8"):
                return p
        except Exception:
            pass
    return None


def main():
    page = find_page()
    if not page or not page.exists():
        fail("Could not find page.tsx. Pass its path.")
    comp = page.parent / "SuggestedUsersCard.tsx"
    bak_p = pathlib.Path(str(page) + ".fix1.bak")
    bak_c = pathlib.Path(str(comp) + ".fix1.bak")

    if "--undo" in sys.argv:
        if not (bak_p.exists() and bak_c.exists()):
            fail("No backups found.")
        shutil.copy(bak_p, page)
        shutil.copy(bak_c, comp)
        bak_p.unlink()
        bak_c.unlink()
        print("Restored", page, "and", comp)
        return

    if not comp.exists():
        fail(f"{comp} not found.")
    ptxt = page.read_text(encoding="utf-8")
    ctxt = comp.read_text(encoding="utf-8")
    if "getTier" in ctxt or "snap-x" in ctxt:
        fail("Already installed.")
    if "pcFormatTimeAgo" not in ptxt:
        fail("install_cards.py is not installed yet.")
    if hashlib.sha256(norm_text(ctxt).encode()).hexdigest() != OLD_HASH:
        fail("SuggestedUsersCard.tsx is not the expected original version (you may have edited it).\n"
             "Send it to me and I will adapt the installer.")

    # ---- component
    c = ctxt.replace("\r\n", "\n")
    c = rep_once(c, "  followingBtn: string;\n};",
                 "  followingBtn: string;\n  pcTierNew?: string;\n  pcTierActive?: string;\n  pcTierInfluencer?: string;\n};",
                 "dict type")
    c = rep_once(c, "  onOpenProfile: (handle: string, name: string) => void;\n};",
                 "  onOpenProfile: (handle: string, name: string) => void;\n"
                 "  getTier?: (userId: string, handle: string) => string;\n};", "props type")
    c = rep_once(c, "  onOpenProfile,\n}: Props) {", "  onOpenProfile,\n  getTier,\n}: Props) {", "props destructuring")
    i = c.index("  if (shown.length === 0) return null;")
    if c.count("  if (shown.length === 0) return null;") != 1:
        fail("component tail marker not unique.")
    c = c[:i] + NEW_TAIL

    # ---- page
    p = ptxt
    p = rep_once(p, '<div className="px-4 -mt-12 flex items-end justify-between gap-3">',
                 '<div className="relative z-10 px-4 -mt-12 flex items-end justify-between gap-3">', "avatar row")
    p = rep_once(p, REMOVE_BTNS, "", "mute/block/report buttons")
    n = p.count("<SuggestedUsersCard\n")
    if n < 2:
        fail(f"SuggestedUsersCard usages: expected at least 2, found {n}.")
    p = p.replace("<SuggestedUsersCard\n",
                  "<SuggestedUsersCard\n                getTier={(id: string, h: string) => getTierInfo(id, h).tier}\n")

    shutil.copy(page, bak_p)
    shutil.copy(comp, bak_c)
    page.write_text(p, encoding="utf-8")
    comp.write_text(c, encoding="utf-8")
    print("Done.")
    print(f"  updated : {page}, {comp}   (backups: *.fix1.bak)")
    print("Next: python3 install_light_mode.py --regen   then   npx tsc --noEmit")
    print("Undo any time: python3 install_fix1.py --undo")


if __name__ == "__main__":
    main()
