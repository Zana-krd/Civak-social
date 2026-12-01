#!/usr/bin/env python3
"""Rupel block / mute / report (settings phase 1). Run blocks_mutes_reports.sql in Supabase first.
Usage: python3 install_moderation.py   |   python3 install_moderation.py --undo
All-or-nothing: if any anchor is not found exactly once, NOTHING is changed."""
import pathlib, shutil, sys

def fail(m):
    print("[STOP]", m, "Nothing was changed."); sys.exit(1)

def rep_once(t, old, new, label, count=1):
    if t.count(old) != count:
        fail(f"Anchor '{label}' found {t.count(old)} times (expected {count}).")
    return t.replace(old, new)

KU = """    modBack: 'Vegere',
    modCancel: 'Betal bike',
    modBlockConfirm: 'Tu dixwazî vî hesabî asteng bikî? Dê êdî nivîsên wî nebînî û ew jî nikaribe bi te re têkildar bibe.',
    modUnblock: 'Astengiyê rake',
    modUnmute: 'Bêdengiyê rake',
    modBlockedTitle: 'Lîsteya Astengkirinê',
    modMutedTitle: 'Hesabên bêdengkirî',
    modNoBlocked: 'Te kes asteng nekiriye.',
    modNoMuted: 'Te kes bêdeng nekiriye.',
    modYouBlocked: 'Te ev hesab asteng kiriye.',
    modUnavailable: 'Ev hesab ne berdest e.',
    modReportPost: 'Vê nivîsê gilî bike',
    modReportComment: 'Vê şîroveyê gilî bike',
    modReportAccount: 'Vî hesabî gilî bike',
    modReportTitle: 'Gilî bike',
    modReportWhy: 'Sedem çi ye?',
    modReportPlaceholder: 'Hûrgulî (ne mecbûrî)...',
    modReportSend: 'Bişîne',
    modReportSent: 'Spas. Gilîya te hat standin û ya wê were nirxandin.',
    modRsAbuse: 'Heqaret an tacîz',
    modRsSpam: 'Spam an reklam',
    modRsImpersonation: 'Xwe wekî kesekî din nîşan dan',
    modRsInappropriate: 'Naveroka nguncav nîne',
    modRsChild: 'Ewlehiya zarokan',
    modRsViolence: 'Tundî an gef',
    modRsOther: 'Yên din',
"""
SO = """    modBack: 'گەڕانەوە',
    modCancel: 'هەڵوەشاندنەوە',
    modBlockConfirm: 'دەتەوێت ئەم هەژمارە بلۆک بکەیت؟ چیتر پۆستەکانی نابینیت و ئەویش ناتوانێت لەگەڵت کارلێک بکات.',
    modUnblock: 'لابردنی بلۆک',
    modUnmute: 'لابردنی بێدەنگکردن',
    modBlockedTitle: 'لیستی بلۆککراوەکان',
    modMutedTitle: 'هەژمارە بێدەنگکراوەکان',
    modNoBlocked: 'هیچ کەسێکت بلۆک نەکردووە.',
    modNoMuted: 'هیچ کەسێکت بێدەنگ نەکردووە.',
    modYouBlocked: 'تۆ ئەم هەژمارەت بلۆک کردووە.',
    modUnavailable: 'ئەم هەژمارە بەردەست نییە.',
    modReportPost: 'ڕاپۆرتکردنی ئەم پۆستە',
    modReportComment: 'ڕاپۆرتکردنی ئەم کۆمێنتە',
    modReportAccount: 'ڕاپۆرتکردنی ئەم هەژمارە',
    modReportTitle: 'ڕاپۆرتکردن',
    modReportWhy: 'هۆکارەکە چییە؟',
    modReportPlaceholder: 'وردەکاری (ئارەزوومەندانە)...',
    modReportSend: 'ناردن',
    modReportSent: 'سوپاس. ڕاپۆرتەکەت وەرگیرا و پێداچوونەوەی بۆ دەکرێت.',
    modRsAbuse: 'جنێودان یان ئازاردان',
    modRsSpam: 'سپام یان ڕیکلام',
    modRsImpersonation: 'خۆ وەک کەسێکی تر نیشاندان',
    modRsInappropriate: 'ناوەڕۆکی نەguncav',
    modRsChild: 'پاراستنی منداڵان',
    modRsViolence: 'توندوتیژی یان هەڕەشە',
    modRsOther: 'هۆکاری تر',
"""
SO = SO.replace("نەguncav", "نەگونجاو")

STATE = """  const [rawPosts, setPosts] = useState<any[]>([]);
  // moderation (block / mute / report)
  const [blockedIds, setBlockedIds] = useState<string[]>([]);
  const [blockedMeIds, setBlockedMeIds] = useState<string[]>([]);
  const [mutedIds, setMutedIds] = useState<string[]>([]);
  const [myReports, setMyReports] = useState<string[]>([]);
  const [hiddenContent, setHiddenContent] = useState<{ type: string; id: string; since: number }[]>([]);
  const [reportTarget, setReportTarget] = useState<{ type: 'post' | 'comment' | 'account'; id: string; userId: string } | null>(null);
  const [reportReason, setReportReason] = useState('abuse');
  const [reportDetails, setReportDetails] = useState('');
  const [reportBusy, setReportBusy] = useState(false);
  const [reportDone, setReportDone] = useState(false);
  const [postMenuId, setPostMenuId] = useState<string | number | null>(null);
  const modUserHidden = (uid: any) => {
    const s = String(uid || '');
    return Boolean(s) && (blockedIds.includes(s) || blockedMeIds.includes(s) || mutedIds.includes(s));
  };
  const modHiddenByReports = (type: string, id: any) =>
    myReports.includes(`${type}:${id}`) || hiddenContent.some((h) => h.type === type && h.id === String(id));
  const posts = useMemo(
    () =>
      rawPosts.filter((p: any) => {
        if (modUserHidden(p.user_id)) return false;
        if (modHiddenByReports('post', p.id)) return false;
        const flag = hiddenContent.find((h) => h.type === 'account' && h.id === String(p.user_id || ''));
        if (flag && Date.parse(String(p.created_at || '')) > flag.since) return false;
        return true;
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rawPosts, blockedIds, blockedMeIds, mutedIds, myReports, hiddenContent]
  );
"""

PROF = """  const [allProfiles, setAllProfiles] = useState<any[]>([]);
  const visibleProfiles = useMemo(
    () => allProfiles.filter((p: any) => !blockedIds.includes(String(p.id)) && !blockedMeIds.includes(String(p.id))),
    [allProfiles, blockedIds, blockedMeIds]
  );
"""

NOTIF = """  const [rawNotifications, setNotifications] = useState<NotificationItem[]>([]);
  const notifications = useMemo(
    () =>
      rawNotifications.filter((n: any) => {
        const a = n.actorId ? String(n.actorId) : '';
        return !(a && (blockedIds.includes(a) || blockedMeIds.includes(a)));
      }),
    [rawNotifications, blockedIds, blockedMeIds]
  );
"""

EFFECT_ANCHOR = "  useEffect(() => {\n    fetchFavorites();\n  }, [user?.id]);\n"
ACTIONS = EFFECT_ANCHOR + """
  // ---- block / mute / report ----
  const loadModeration = async () => {
    try {
      const hc = await supabase.rpc('hidden_content');
      if (!hc.error && Array.isArray(hc.data)) {
        setHiddenContent(
          (hc.data as any[]).map((r) => ({
            type: String(r.target_type),
            id: String(r.target_id),
            since: Date.parse(String(r.since_at)) || 0,
          }))
        );
      }
    } catch {}
    if (!user?.id) {
      setBlockedIds([]);
      setBlockedMeIds([]);
      setMutedIds([]);
      setMyReports([]);
      return;
    }
    try {
      const rel = await supabase.rpc('my_block_relations');
      if (!rel.error && Array.isArray(rel.data)) {
        setBlockedIds((rel.data as any[]).filter((r) => r.direction === 'by_me').map((r) => String(r.user_id)));
        setBlockedMeIds((rel.data as any[]).filter((r) => r.direction === 'blocked_me').map((r) => String(r.user_id)));
      }
      const mu = await supabase.from('mutes').select('muted_id');
      if (!mu.error && Array.isArray(mu.data)) setMutedIds(mu.data.map((r: any) => String(r.muted_id)));
      const rp = await supabase.from('reports').select('target_type,target_id');
      if (!rp.error && Array.isArray(rp.data)) {
        setMyReports(rp.data.map((r: any) => `${r.target_type}:${r.target_id}`));
      }
    } catch {}
  };
  useEffect(() => {
    loadModeration();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const handleBlock = async (uid: string) => {
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    if (!uid || uid === String(user.id)) return;
    if (!window.confirm(dict.modBlockConfirm)) return;
    const { error } = await supabase.from('blocks').insert([{ blocker_id: user.id, blocked_id: uid }]);
    if (error && error.code !== '23505') {
      console.error('Block failed:', error.message);
      return;
    }
    setBlockedIds((p) => (p.includes(uid) ? p : [...p, uid]));
    const me = String(user.id);
    setFollows((prev) =>
      prev.filter(
        (f: any) =>
          !(
            (String(f.follower_id) === me && String(f.following_id) === uid) ||
            (String(f.follower_id) === uid && String(f.following_id) === me)
          )
      )
    );
    setProfileMenuOpen(false);
    setPostMenuId(null);
  };
  const handleUnblock = async (uid: string) => {
    if (!user || !uid) return;
    const { error } = await supabase.from('blocks').delete().eq('blocker_id', user.id).eq('blocked_id', uid);
    if (error) {
      console.error('Unblock failed:', error.message);
      return;
    }
    setBlockedIds((p) => p.filter((x) => x !== uid));
    setProfileMenuOpen(false);
  };
  const handleMute = async (uid: string) => {
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    if (!uid || uid === String(user.id)) return;
    const { error } = await supabase.from('mutes').insert([{ muter_id: user.id, muted_id: uid }]);
    if (error && error.code !== '23505') {
      console.error('Mute failed:', error.message);
      return;
    }
    setMutedIds((p) => (p.includes(uid) ? p : [...p, uid]));
    setProfileMenuOpen(false);
    setPostMenuId(null);
  };
  const handleUnmute = async (uid: string) => {
    if (!user || !uid) return;
    const { error } = await supabase.from('mutes').delete().eq('muter_id', user.id).eq('muted_id', uid);
    if (error) {
      console.error('Unmute failed:', error.message);
      return;
    }
    setMutedIds((p) => p.filter((x) => x !== uid));
    setProfileMenuOpen(false);
  };
  const openReport = (type: 'post' | 'comment' | 'account', id: any, userId: any) => {
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    setReportTarget({ type, id: String(id), userId: String(userId || '') });
    setReportReason('abuse');
    setReportDetails('');
    setReportDone(false);
    setPostMenuId(null);
    setProfileMenuOpen(false);
  };
  const submitReport = async () => {
    if (!user || !reportTarget || reportBusy) return;
    setReportBusy(true);
    const { error } = await supabase.from('reports').insert([
      {
        reporter_id: user.id,
        target_type: reportTarget.type,
        target_id: reportTarget.id,
        target_user_id: reportTarget.userId || null,
        reason: reportReason,
        details: reportDetails.trim() || null,
      },
    ]);
    setReportBusy(false);
    if (error && error.code !== '23505') {
      console.error('Report failed:', error.message);
      return;
    }
    setMyReports((p) => [...p, `${reportTarget.type}:${reportTarget.id}`]);
    if (reportTarget.type === 'account' && reportTarget.userId) {
      await supabase.from('mutes').insert([{ muter_id: user.id, muted_id: reportTarget.userId }]);
      setMutedIds((p) => (p.includes(reportTarget.userId) ? p : [...p, reportTarget.userId]));
    }
    setReportDone(true);
  };
"""

MENU_BTN = "w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium text-start hover:bg-gray-800 transition"

PROFILE_OLD = """                                <button type="button" disabled className={`${disabledItem} text-gray-100`}>
                                  <VolumeX className="w-5 h-5" />
                                  <span>{dict.pcMute} ({pfHandle})</span>
                                </button>
                                <button type="button" disabled className={`${disabledItem} text-red-500`}>
                                  <Ban className="w-5 h-5" />
                                  <span>{dict.pcBlock} ({pfHandle})</span>
                                </button>
                                <button type="button" disabled className={`${disabledItem} text-amber-500`}>
                                  <Flag className="w-5 h-5" />
                                  <span>{dict.pcReport}</span>
                                </button>
"""
PROFILE_NEW = """                                <button
                                  type="button"
                                  disabled={!pfUserId}
                                  onClick={() => (mutedIds.includes(pfUserId) ? handleUnmute(pfUserId) : handleMute(pfUserId))}
                                  className={`""" + MENU_BTN + """ text-gray-100 disabled:opacity-50`}
                                >
                                  <VolumeX className="w-5 h-5" />
                                  <span>{mutedIds.includes(pfUserId) ? dict.modUnmute : dict.pcMute} ({pfHandle})</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={!pfUserId}
                                  onClick={() => (blockedIds.includes(pfUserId) ? handleUnblock(pfUserId) : handleBlock(pfUserId))}
                                  className={`""" + MENU_BTN + """ text-red-500 disabled:opacity-50`}
                                >
                                  <Ban className="w-5 h-5" />
                                  <span>{blockedIds.includes(pfUserId) ? dict.modUnblock : dict.pcBlock} ({pfHandle})</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={!pfUserId}
                                  onClick={() => openReport('account', pfUserId, pfUserId)}
                                  className={`""" + MENU_BTN + """ text-amber-500 disabled:opacity-50`}
                                >
                                  <Flag className="w-5 h-5" />
                                  <span>{dict.pcReport}</span>
                                </button>
"""

BANNER_OLD = "                  {/* Tabs */}\n"
BANNER_NEW = """                  {isOther && pfUserId && (blockedIds.includes(pfUserId) || blockedMeIds.includes(pfUserId)) && (
                    <div className="mx-4 mt-4 rounded-2xl border border-gray-800 bg-gray-950 p-4 text-sm text-gray-300 space-y-3">
                      <p>{blockedIds.includes(pfUserId) ? dict.modYouBlocked : dict.modUnavailable}</p>
                      {blockedIds.includes(pfUserId) && (
                        <button
                          type="button"
                          onClick={() => handleUnblock(pfUserId)}
                          className="px-4 h-9 rounded-full bg-amber-500 text-gray-950 text-xs font-semibold hover:bg-amber-400 transition"
                        >
                          {dict.modUnblock}
                        </button>
                      )}
                    </div>
                  )}
""" + BANNER_OLD

FOLLOW_OLD = """  const handleToggleFollow = async (targetHandleRaw: string, targetUserId?: string) => {
    if (!user) {
      setShowAuthModal(true);
      return;
    }
"""
FOLLOW_NEW = FOLLOW_OLD + """    if (targetUserId && (blockedIds.includes(String(targetUserId)) || blockedMeIds.includes(String(targetUserId)))) return;
"""

POST_OLD = """                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
"""
POST_NEW = POST_OLD + """                {!ownedByMe && post.user_id && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setPostMenuId(postMenuId === post.id ? null : post.id)}
                      className="p-1 text-gray-400 hover:text-amber-400 rounded-lg hover:bg-gray-800 transition"
                      aria-label="Menu"
                    >
                      <PcDotsIcon className="w-4 h-4" />
                    </button>
                    {postMenuId === post.id && (
                      <>
                        <button
                          type="button"
                          aria-label="close"
                          onClick={() => setPostMenuId(null)}
                          className="fixed inset-0 z-30 cursor-default"
                        />
                        <div className="absolute end-0 top-full mt-1 z-40 w-60 max-w-[80vw] rounded-2xl border border-gray-800 bg-gray-900 shadow-2xl p-1.5">
                          <button
                            type="button"
                            onClick={() => openReport('post', post.id, post.user_id)}
                            className={`""" + MENU_BTN + """ text-amber-500`}
                          >
                            <Flag className="w-5 h-5" />
                            <span>{dict.modReportPost}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMute(String(post.user_id))}
                            className={`""" + MENU_BTN + """ text-gray-100`}
                          >
                            <VolumeX className="w-5 h-5" />
                            <span>{dict.pcMute}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleBlock(String(post.user_id))}
                            className={`""" + MENU_BTN + """ text-red-500`}
                          >
                            <Ban className="w-5 h-5" />
                            <span>{dict.pcBlock}</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}
"""

COMMENT_OLD = """                      <p className="text-gray-200 whitespace-pre-wrap break-words [overflow-wrap:anywhere]" dir="auto">
                        {c.content}
                      </p>
"""
COMMENT_NEW = COMMENT_OLD + """                      {c.user_id && String(c.user_id) !== String(user?.id || '') && (
                        <button
                          type="button"
                          onClick={() => openReport('comment', c.id, c.user_id)}
                          className="mt-1 inline-flex items-center gap-1 text-[10px] text-gray-500 hover:text-amber-400 transition"
                        >
                          <Flag className="w-3 h-3" />
                          <span>{dict.pcReport}</span>
                        </button>
                      )}
"""

SB_OLD = """                      {/* Design only for now */}
                      <button type="button" className={sbSub}>
                        <Ban className="w-5 h-5" style={{ color: '#ef4444' }} />
                        <span className="flex-1 truncate">{dict.sbBlocked}</span>
                      </button>
"""
SB_NEW = """                      <button
                        type="button"
                        onClick={() => {
                          if (!user) {
                            setShowAuthModal(true);
                            return;
                          }
                          sbClose();
                          setViewedAuthor(null);
                          setActiveSection('blocked');
                        }}
                        className={`${sbSub} ${activeSection === 'blocked' ? 'bg-amber-500/15' : ''}`}
                      >
                        <Ban className="w-5 h-5" style={{ color: '#ef4444' }} />
                        <span className="flex-1 truncate">{dict.sbBlocked}</span>
                      </button>
"""

SECTION_OLD = "        {activeSection === 'settings' && (\n"
SECTION_NEW = """        {activeSection === 'blocked' && (
          <section className="bg-gray-900 border border-gray-800 rounded-2xl p-5 space-y-5 shadow-lg">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveSection('feed')}
                className="p-2 rounded-full bg-gray-800 text-gray-200 hover:bg-gray-700 transition"
                aria-label={dict.modBack}
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <h2 className="text-base font-bold text-amber-400">{dict.modBlockedTitle}</h2>
            </div>
            {[
              { ids: blockedIds, empty: dict.modNoBlocked, act: dict.modUnblock, run: handleUnblock, title: '' },
              { ids: mutedIds, empty: dict.modNoMuted, act: dict.modUnmute, run: handleUnmute, title: dict.modMutedTitle },
            ].map((grp, gi) => (
              <div key={gi} className="space-y-2">
                {grp.title && <h3 className="text-sm font-semibold text-gray-300 pt-2 border-t border-gray-800">{grp.title}</h3>}
                {grp.ids.length === 0 ? (
                  <p className="text-xs text-gray-500">{grp.empty}</p>
                ) : (
                  grp.ids.map((id) => {
                    const pr: any = (allProfiles || []).find((p: any) => String(p.id) === id);
                    return (
                      <div key={id} className="flex items-center justify-between gap-3 py-1.5">
                        <div className="min-w-0">
                          <p dir="auto" className="text-sm font-medium text-white truncate">
                            {pr?.full_name || pr?.username || id.slice(0, 8)}
                          </p>
                          {pr?.username && <p className="text-xs text-gray-400 truncate">@{String(pr.username).replace(/^@+/, '')}</p>}
                        </div>
                        <button
                          type="button"
                          onClick={() => grp.run(id)}
                          className="shrink-0 px-3.5 h-9 rounded-full bg-gray-800 border border-gray-700 text-xs font-semibold text-amber-400 hover:bg-gray-700 transition"
                        >
                          {grp.act}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            ))}
          </section>
        )}
""" + SECTION_OLD

MODAL_OLD = "      {/* Fixed Bottom Navigation Bar */}\n"
MODAL_NEW = """      {reportTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
          onClick={() => setReportTarget(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-gray-800 bg-gray-900 p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-amber-400">
              {reportTarget.type === 'post'
                ? dict.modReportPost
                : reportTarget.type === 'comment'
                ? dict.modReportComment
                : dict.modReportAccount}
            </h3>
            {reportDone ? (
              <>
                <p className="text-sm text-gray-200">{dict.modReportSent}</p>
                <button
                  type="button"
                  onClick={() => setReportTarget(null)}
                  className="w-full h-10 rounded-full bg-amber-500 text-gray-950 text-sm font-semibold hover:bg-amber-400 transition"
                >
                  {dict.modBack}
                </button>
              </>
            ) : (
              <>
                <p className="text-sm text-gray-300">{dict.modReportWhy}</p>
                <div className="space-y-1">
                  {[
                    ['abuse', dict.modRsAbuse],
                    ['spam', dict.modRsSpam],
                    ['impersonation', dict.modRsImpersonation],
                    ['inappropriate', dict.modRsInappropriate],
                    ['child_safety', dict.modRsChild],
                    ['violence', dict.modRsViolence],
                    ['other', dict.modRsOther],
                  ].map(([val, label]) => (
                    <label key={val} className="flex items-center gap-2.5 py-1.5 text-sm text-gray-100 cursor-pointer">
                      <input
                        type="radio"
                        name="report-reason"
                        checked={reportReason === val}
                        onChange={() => setReportReason(val)}
                        className="accent-amber-500"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
                <textarea
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  maxLength={500}
                  rows={3}
                  placeholder={dict.modReportPlaceholder}
                  className="w-full bg-gray-950 border border-gray-700 rounded-xl p-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                  dir="auto"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setReportTarget(null)}
                    className="px-4 h-10 rounded-full bg-gray-800 border border-gray-700 text-sm text-gray-200 hover:bg-gray-700 transition"
                  >
                    {dict.modCancel}
                  </button>
                  <button
                    type="button"
                    disabled={reportBusy}
                    onClick={submitReport}
                    className="px-5 h-10 rounded-full bg-amber-500 text-gray-950 text-sm font-semibold hover:bg-amber-400 disabled:opacity-60 transition"
                  >
                    {dict.modReportSend}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

""" + MODAL_OLD

def find_page():
    for c in ("app/page.tsx", "Rupel/app/page.tsx"):
        if pathlib.Path(c).exists(): return pathlib.Path(c)
    fail("app/page.tsx not found.")

def main():
    page = find_page(); bak = page.with_name(page.name + ".moderation.bak")
    if "--undo" in sys.argv:
        if not bak.exists(): fail("No backup found.")
        shutil.copy(bak, page); bak.unlink(); print("Restored", page); return
    raw = open(page, encoding="utf-8", newline="").read()
    crlf = "\r\n" in raw; p = raw.replace("\r\n", "\n")
    if "handleBlock" in p: fail("Already installed.")
    p = rep_once(p, "import { Fragment, useState, useEffect, useRef } from 'react';",
                 "import { Fragment, useState, useEffect, useRef, useMemo } from 'react';", "react import")
    p = rep_once(p, "    pcReport: 'Gilî bike',\n", "    pcReport: 'Gilî bike',\n" + KU, "ku dict")
    p = rep_once(p, "    pcReport: 'ڕاپۆرتکردن',\n", "    pcReport: 'ڕاپۆرتکردن',\n" + SO, "so dict")
    p = rep_once(p, "  const [posts, setPosts] = useState<any[]>([]);\n", STATE, "posts state")
    p = rep_once(p, "  const [allProfiles, setAllProfiles] = useState<any[]>([]);\n", PROF, "profiles state")
    p = rep_once(p, "  const [notifications, setNotifications] = useState<NotificationItem[]>([]);\n", NOTIF, "notif state")
    p = rep_once(p, "    'feed' | 'bookmarks' | 'profile' | 'settings'\n", "    'feed' | 'bookmarks' | 'profile' | 'settings' | 'blocked'\n", "section type")
    p = rep_once(p, EFFECT_ANCHOR, ACTIONS, "effect anchor")
    p = rep_once(p, FOLLOW_OLD, FOLLOW_NEW, "follow guard")
    p = rep_once(p, "    const postComments = commentsByPost[post.id] || [];\n",
                 "    const postComments = (commentsByPost[post.id] || []).filter(\n      (c: any) => !modUserHidden(c.user_id) && !modHiddenByReports('comment', c.id)\n    );\n", "comments")
    p = rep_once(p, POST_OLD, POST_NEW, "post menu")
    p = rep_once(p, COMMENT_OLD, COMMENT_NEW, "comment report")
    p = rep_once(p, PROFILE_OLD, PROFILE_NEW, "profile menu")
    p = rep_once(p, BANNER_OLD, BANNER_NEW, "profile banner")
    p = rep_once(p, SB_OLD, SB_NEW, "sidebar blocked")
    p = rep_once(p, SECTION_OLD, SECTION_NEW, "blocked section")
    p = rep_once(p, MODAL_OLD, MODAL_NEW, "report modal")
    p = rep_once(p, "profiles={allProfiles}", "profiles={visibleProfiles}", "suggested profiles", count=3)
    shutil.copy(page, bak)
    open(page, "w", encoding="utf-8", newline="").write(p.replace("\n", "\r\n") if crlf else p)
    print("Done. Backup:", bak.name)
    print("Next: run blocks_mutes_reports.sql in Supabase, python3 install_light_mode.py --regen, npx tsc --noEmit")

if __name__ == "__main__":
    main()
