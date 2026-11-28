#!/usr/bin/env python3
"""Rupel: new sidebar drawer (profile header, collapsible Settings, light-mode switch, logout).

Usage (from the project folder, e.g. Rupel/):
    python3 install_sidebar.py              # install (auto-detects app/page.tsx)
    python3 install_sidebar.py --undo       # restore the backup
    python3 install_sidebar.py path/to/page.tsx
Then, if you use the light theme:  python3 install_light_mode.py --regen

If anything is not found exactly as expected, NOTHING is changed.
"""
import pathlib
import re
import shutil
import sys

KU = ("    sbBadgeActive: 'Çalak',\n    sbBadgeNew: 'Nûhatî',\n    sbProfile: 'Rûpela min / Profîl',\n"
      "    sbAccount: 'Hesab',\n    sbLangTranslate: 'Ziman û Werger',\n    sbFeedPrefs: 'Tercîhên Feedê',\n"
      "    sbBlocked: 'Lîsteya Astengkirinê',\n    sbLightMode: 'Moda Ronî',\n    sbPrivacy: 'Parastina Nehêniyê',\n"
      "    sbHelp: 'Navenda Alîkariyê',\n    sbTerms: 'Şertên Xizmetê',\n    sbCookies: 'Cookies',\n    sbLogout: 'Derkeve',")
SO = ("    sbBadgeActive: 'چالاک',\n    sbBadgeNew: 'نوێ',\n    sbProfile: 'پەڕەی من / پڕۆفایل',\n"
      "    sbAccount: 'هەژمار',\n    sbLangTranslate: 'زمان و وەرگێڕان',\n    sbFeedPrefs: 'ڕێکخستنی فید',\n"
      "    sbBlocked: 'لیستی بلۆککراوەکان',\n    sbLightMode: 'دۆخی ڕووناک',\n    sbPrivacy: 'پاراستنی تایبەتمەندی',\n"
      "    sbHelp: 'ناوەندی یارمەتی',\n    sbTerms: 'مەرجەکانی خزمەتگوزاری',\n    sbCookies: 'کووکیز',\n    sbLogout: 'دەرچوون',")

ICONS = r'''
// Small inline icons for the sidebar (no extra icon-library version risk)
const SbAccountIcon = ({ className = 'w-5 h-5' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="10" r="3" />
    <path d="M6.2 18.2a6 6 0 0 1 11.6 0" />
  </svg>
);
const SbSlidersIcon = ({ className = 'w-5 h-5' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3" />
    <path d="M1 14h6M9 8h6M17 16h6" />
  </svg>
);
const SbHelpIcon = ({ className = 'w-5 h-5' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4" />
    <path d="M12 17.5h.01" />
  </svg>
);

'''

DRAWER = r'''{/* Lîsteya Alî (Sidebar Drawer) */}
      {isSidebarOpen &&
        (() => {
          const sbName = profile?.full_name || (user ? getUsername(user) : dict.title);
          const sbHandle = user ? `@${profile?.username || getUsername(user)}` : '';
          const sbAvatar = profile?.avatar_url || (profile?.id === user?.id ? avatarUrl : '');
          const sbCreated = Date.parse(String(profile?.created_at || user?.created_at || ''));
          const sbMyPosts = user ? posts.filter((p: any) => isPostOwnedByCurrentUser(p)).length : 0;
          const sbIsNew =
            Number.isFinite(sbCreated) &&
            Date.now() - sbCreated < 30 * 24 * 60 * 60 * 1000 &&
            sbMyPosts < 20;
          const sbClose = () => setIsSidebarOpen(false);
          const sbRow =
            'w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold text-gray-200 hover:bg-gray-900 transition text-start';
          const sbSub =
            'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-gray-300 hover:bg-gray-900 transition text-start';
          return (
            <div className="fixed inset-0 z-50 flex">
              <div onClick={sbClose} className="fixed inset-0 bg-black/60 backdrop-blur-xs" />

              <aside className="relative w-80 max-w-[88vw] bg-gray-950 border-e border-gray-800 h-full flex flex-col z-10 shadow-2xl">
                {/* Header (fixed) */}
                <div className="shrink-0 p-5 pb-3 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-14 h-14 bg-amber-500/15 border border-amber-500/40 rounded-full flex items-center justify-center text-xl font-bold text-amber-400 overflow-hidden shrink-0">
                        {sbAvatar ? (
                          <img src={sbAvatar} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <span>{String(sbName || 'R').charAt(0).toUpperCase()}</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <p dir="auto" className="font-bold text-white text-base truncate">
                            {sbName}
                          </p>
                          {user && (
                            <span className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400">
                              ✦ {sbIsNew ? dict.sbBadgeNew : dict.sbBadgeActive}
                            </span>
                          )}
                        </div>
                        {sbHandle && (
                          <p dir="auto" className="text-sm text-amber-400 truncate">
                            {sbHandle}
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={sbClose}
                      aria-label={dict.cancel}
                      className="shrink-0 p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {user && (
                    <div className="flex items-center gap-5 text-sm px-1">
                      <button
                        type="button"
                        onClick={() => {
                          setViewedAuthor(null);
                          setActiveSection('profile');
                          setFollowModalType('followers');
                          sbClose();
                        }}
                        className="hover:underline"
                      >
                        <span className="font-bold text-amber-400">{sidebarFollowersCount}</span>{' '}
                        <span className="text-gray-400">{dict.followersLabel}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setViewedAuthor(null);
                          setActiveSection('profile');
                          setFollowModalType('following');
                          sbClose();
                        }}
                        className="hover:underline"
                      >
                        <span className="font-bold text-amber-400">{sidebarFollowingCount}</span>{' '}
                        <span className="text-gray-400">{dict.followingLabel}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Scrollable middle */}
                <div className="flex-1 overflow-y-auto px-5 pb-4 border-t border-gray-800">
                  <nav className="pt-3 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setViewedAuthor(null);
                        setActiveSection('profile');
                        sbClose();
                      }}
                      className={`${sbRow} ${
                        activeSection === 'profile' && !viewedAuthor ? 'bg-amber-500/15' : ''
                      }`}
                    >
                      <User className="w-5 h-5" style={{ color: '#0ea5e9' }} />
                      <span className="flex-1 truncate">{dict.sbProfile}</span>
                    </button>

                    <button type="button" onClick={handleNewPostShortcut} className={sbRow}>
                      <SquarePen className="w-5 h-5" style={{ color: '#f59e0b' }} />
                      <span className="flex-1 truncate">{dict.newPostNav}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setViewedAuthor(null);
                        setActiveSection('bookmarks');
                        sbClose();
                      }}
                      className={`${sbRow} ${activeSection === 'bookmarks' ? 'bg-amber-500/15' : ''}`}
                    >
                      <Bookmark className="w-5 h-5" style={{ color: '#14b8a6' }} />
                      <span className="flex-1 truncate">{dict.bookmarksNav}</span>
                      <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400">
                        {bookmarkedPosts.length}
                      </span>
                    </button>
                  </nav>

                  <div className="my-3 border-t border-gray-800" />

                  {/* Settings (collapsible) */}
                  <button
                    type="button"
                    onClick={() => setSidebarSettingsOpen((v) => !v)}
                    aria-expanded={sidebarSettingsOpen}
                    className={sbRow}
                  >
                    <Settings className="w-5 h-5 text-gray-400" />
                    <span className="flex-1 truncate">{dict.settingsNav}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-gray-400 transition-transform ${
                        sidebarSettingsOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {sidebarSettingsOpen && (
                    <div className="ms-6 mt-1 ps-3 border-s-2 border-amber-400/40 space-y-0.5">
                      {/* Design only for now */}
                      <button type="button" className={sbSub}>
                        <SbAccountIcon className="w-5 h-5 text-gray-400" />
                        <span className="flex-1 truncate">{dict.sbAccount}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => changeLanguage(lang === 'ku' ? 'so' : 'ku')}
                        className={sbSub}
                      >
                        <Languages className="w-5 h-5" style={{ color: '#6366f1' }} />
                        <span className="flex-1 truncate">{dict.sbLangTranslate}</span>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-gray-800 text-gray-300">
                          {lang.toUpperCase()}
                        </span>
                      </button>

                      {/* Design only for now */}
                      <button type="button" className={sbSub}>
                        <SbSlidersIcon className="w-5 h-5" />
                        <span className="flex-1 truncate">{dict.sbFeedPrefs}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          sbClose();
                          document.querySelector<HTMLButtonElement>('[data-rupel-bell]')?.click();
                        }}
                        className={sbSub}
                      >
                        <Bell className="w-5 h-5" style={{ color: '#ef4444' }} />
                        <span className="flex-1 truncate">{dict.notificationsTitle}</span>
                      </button>

                      {/* Design only for now */}
                      <button type="button" className={sbSub}>
                        <Ban className="w-5 h-5" style={{ color: '#ef4444' }} />
                        <span className="flex-1 truncate">{dict.sbBlocked}</span>
                      </button>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={theme === 'light'}
                        onClick={() => applyTheme(theme === 'dark' ? 'light' : 'dark')}
                        className={sbSub}
                      >
                        {theme === 'light' ? (
                          <Sun className="w-5 h-5" style={{ color: '#f59e0b' }} />
                        ) : (
                          <Moon className="w-5 h-5" style={{ color: '#f59e0b' }} />
                        )}
                        <span className="flex-1 truncate">{dict.sbLightMode}</span>
                        <span
                          className={`inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                            theme === 'light' ? 'bg-amber-500/40' : 'bg-gray-700'
                          }`}
                        >
                          <span
                            className={`inline-block h-5 w-5 rounded-full bg-amber-500 shadow transition-all ${
                              theme === 'light' ? 'ms-[22px]' : 'ms-0.5'
                            }`}
                          />
                        </span>
                      </button>
                    </div>
                  )}

                  <div className="my-3 border-t border-gray-800" />

                  {/* Design only for now */}
                  <button type="button" className={sbRow}>
                    <ShieldCheck className="w-5 h-5" style={{ color: '#14b8a6' }} />
                    <span className="flex-1 truncate">{dict.sbPrivacy}</span>
                  </button>
                  <button type="button" className={sbRow}>
                    <SbHelpIcon className="w-5 h-5" />
                    <span className="flex-1 truncate">{dict.sbHelp}</span>
                  </button>

                  <div className="flex items-center gap-2 px-3.5 pt-2 text-xs text-gray-500">
                    <button type="button" className="hover:underline">
                      {dict.sbTerms}
                    </button>
                    <span>·</span>
                    <button type="button" className="hover:underline">
                      {dict.sbCookies}
                    </button>
                  </div>
                </div>

                {/* Footer (fixed) */}
                <div className="shrink-0 border-t border-gray-800 p-4">
                  {user ? (
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center justify-center gap-2 bg-red-950/40 hover:bg-red-950/60 border border-red-500/30 text-sm font-semibold text-red-400 px-3.5 py-3 rounded-xl transition"
                    >
                      <LogOut className="w-5 h-5" />
                      <span>{dict.sbLogout}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        sbClose();
                        setIsRegisterMode(false);
                        setShowAuthModal(true);
                      }}
                      className="w-full flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-400 text-sm font-semibold text-gray-950 px-3.5 py-3 rounded-xl transition"
                    >
                      <LogIn className="w-5 h-5" />
                      <span>{dict.loginBtn}</span>
                    </button>
                  )}
                </div>
              </aside>
            </div>
          );
        })()}

      '''

NEED_ICONS = ["Settings", "User", "ChevronDown", "Ban", "ShieldCheck"]


def fail(msg):
    print("\n[STOP] " + msg)
    print("Nothing was changed.")
    sys.exit(1)


def one(text, needle, label):
    n = text.count(needle)
    if n != 1:
        fail(f"{label}: expected exactly 1 match, found {n}.")


def insert_after_line(text, anchor, new, label):
    one(text, anchor, label)
    i = text.index(anchor)
    j = text.index("\n", i)
    return text[:j] + "\n" + new + text[j:]


def patch(text):
    if "sbProfile" in text:
        fail("page.tsx already has the new sidebar (already installed?).")

    # lucide imports: add only names that are not imported yet
    m = re.search(r"import \{([^}]*)\} from 'lucide-react';", text)
    if not m:
        fail("lucide-react import not found.")
    have = {s.strip().split(" as ")[-1] for s in m.group(1).split(",") if s.strip()}
    for needed in ("SquarePen", "Bookmark", "Languages", "Bell", "Sun", "Moon", "LogOut", "LogIn", "X"):
        if needed not in have:
            fail(f"lucide icon '{needed}' is not imported in page.tsx (unexpected).")
    add = [i for i in NEED_ICONS if i not in have]
    if add:
        body = m.group(1).rstrip()
        if not body.endswith(","):
            body += ","
        body += "".join(f"\n  {i}," for i in add) + "\n"
        text = text[:m.start(1)] + body + text[m.end(1):]

    one(text, "export default function Home() {", "Home component")
    text = text.replace("export default function Home() {", ICONS.lstrip("\n") + "export default function Home() {", 1)

    text = insert_after_line(text, "noFollowList: 'Hîn ti kes tune.',", KU, "ku dict")
    text = insert_after_line(text, "noFollowList: 'هیچ کەسێک نییە.',", SO, "so dict")
    text = insert_after_line(text, "const [isSidebarOpen, setIsSidebarOpen] = useState(false);",
                             "  const [sidebarSettingsOpen, setSidebarSettingsOpen] = useState(true);", "sidebar state")

    for needed in ("const applyTheme", "const changeLanguage", "const handleNewPostShortcut", "const handleLogout",
                   "const bookmarkedPosts", "const isPostOwnedByCurrentUser", "const sidebarFollowersCount"):
        one(text, needed, needed)

    bell = 'className="relative flex flex-col w-full items-center justify-center gap-0.5 py-1 text-gray-400 hover:text-amber-400 transition"'
    one(text, bell, "bottom-bar bell button")
    text = text.replace(bell, 'data-rupel-bell="1"\n            ' + bell, 1)

    s, e = "{/* Lîsteya Alî (Sidebar Drawer) */}", "{/* Modal Agahdarî (Notifications) */}"
    one(text, s, "drawer start")
    one(text, e, "drawer end")
    i, j = text.index(s), text.index(e)
    if j <= i:
        fail("drawer markers in unexpected order.")
    return text[:i] + DRAWER + text[j:]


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
        fail("Could not find page.tsx. Pass its path: python3 install_sidebar.py app/page.tsx")
    bak = pathlib.Path(str(page) + ".sb.bak")
    if "--undo" in sys.argv:
        if not bak.exists():
            fail(f"No backup found ({bak}).")
        shutil.copy(bak, page)
        bak.unlink()
        print("Restored", page)
        return
    text = page.read_text(encoding="utf-8")
    new_text = patch(text)
    shutil.copy(page, bak)
    page.write_text(new_text, encoding="utf-8")
    print("Done.")
    print(f"  updated : {page}   (backup: {bak})")
    if (page.parent / "rupel-theme.css").exists():
        print("Light mode detected -> now run:  python3 install_light_mode.py --regen")
    print("Next: npx tsc --noEmit   then reload the site")
    print("Undo any time: python3 install_sidebar.py --undo")


if __name__ == "__main__":
    main()
