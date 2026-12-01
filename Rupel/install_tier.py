#!/usr/bin/env python3
"""Rupel exact tiers: getTierInfo uses exact counts from the DB function public.profile_stats()
(run tier_stats.sql first). Falls back to the loaded-data estimate if the function is missing.
Usage: python3 install_tier.py   |   python3 install_tier.py --undo
All-or-nothing: if any anchor is not found exactly once, NOTHING is changed."""
import pathlib, shutil, sys

def fail(m):
    print("[STOP]", m, "Nothing was changed."); sys.exit(1)

def rep_once(t, old, new, label):
    if t.count(old) != 1:
        fail(f"Anchor '{label}' found {t.count(old)} times (expected 1).")
    return t.replace(old, new, 1)

A_STATE = "  const [allProfiles, setAllProfiles] = useState<any[]>([]);\n"
N_STATE = A_STATE + "  const [tierStats, setTierStats] = useState<Record<string, { posts: number; recent: number; followers: number }> | null>(null);\n"

A_EFF = "  useEffect(() => {\n    fetchFavorites();\n  }, [user?.id]);\n"
N_EFF = A_EFF + """
  // Exact tier counts from the database (public.profile_stats); silently skipped if the function is missing
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await supabase.rpc('profile_stats');
        if (error || !Array.isArray(data) || cancelled) return;
        const m: Record<string, { posts: number; recent: number; followers: number }> = {};
        for (const r of data as any[]) {
          m[String(r.user_id)] = {
            posts: Number(r.posts_total) || 0,
            recent: Number(r.posts_30d) || 0,
            followers: Number(r.followers) || 0,
          };
        }
        setTierStats(m);
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id, posts.length, follows.length]);
"""

A_TIER = """    let tier = 'active';
    if (ageDays < 30 && mine.length < 20) tier = 'new';
    else if (ageDays >= 180 && mine.length > 100 && followers >= 5000 && recent >= 10) tier = 'influencer';
    return { tier, postsCount: mine.length, followers };
"""
N_TIER = """    const ex = tierStats && (uid ? tierStats[uid] : prof?.id ? tierStats[String(prof.id)] : undefined);
    const nPosts = ex ? ex.posts : mine.length;
    const nRecent = ex ? ex.recent : recent;
    const nFollowers = ex ? ex.followers : followers;
    let tier = 'active';
    if (ageDays < 30 && nPosts < 20) tier = 'new';
    else if (ageDays >= 180 && nPosts > 100 && nFollowers >= 5000 && nRecent >= 10) tier = 'influencer';
    return { tier, postsCount: nPosts, followers: nFollowers };
"""

def find_page():
    for c in ("app/page.tsx", "Rupel/app/page.tsx"):
        if pathlib.Path(c).exists(): return pathlib.Path(c)
    fail("app/page.tsx not found.")

def main():
    page = find_page(); bak = page.with_name(page.name + ".tier.bak")
    if "--undo" in sys.argv:
        if not bak.exists(): fail("No backup found.")
        shutil.copy(bak, page); bak.unlink(); print("Restored", page); return
    raw = open(page, encoding="utf-8", newline="").read()
    crlf = "\r\n" in raw; p = raw.replace("\r\n", "\n")
    if "profile_stats" in p: fail("Already installed.")
    p = rep_once(p, A_STATE, N_STATE, "state")
    p = rep_once(p, A_EFF, N_EFF, "effect")
    p = rep_once(p, A_TIER, N_TIER, "tier")
    shutil.copy(page, bak)
    open(page, "w", encoding="utf-8", newline="").write(p.replace("\n", "\r\n") if crlf else p)
    print("Done. Backup:", bak.name)
    print("Next: run tier_stats.sql in Supabase, then python3 install_light_mode.py --regen && npx tsc --noEmit")

if __name__ == "__main__":
    main()
