#!/usr/bin/env python3
"""Rupel: new post card (feed + profile + bookmarks share ONE design) and new profile page.

Usage (from the project folder):
    python3 install_cards.py              # install (auto-detects app/page.tsx)
    python3 install_cards.py --undo       # restore the backup
    python3 install_cards.py path/to/page.tsx
Then:  python3 install_light_mode.py --regen
Cover image needs one SQL line in Supabase (see cover_column.sql). Without it everything
works except saving a cover image.
All-or-nothing: if any anchor is not found exactly, NOTHING is changed.
"""
import pathlib
import re
import shutil
import sys

# --------------------------------------------------------------------------- dictionary
KU = """    pcAgoNow: 'niha',
    pcAgoMin: 'deqe berê',
    pcAgoHour: 'saet berê',
    pcAgoDay: 'roj berê',
    pcLangKu: 'Kurmancî',
    pcLangSo: 'Soranî',
    pcQuote: 'Jêgirtin',
    pcTranslateSo: 'Wergerîne Soranî',
    pcTranslateKu: 'Wergerîne Kurmancî',
    pcEditProfile: 'Profîlê biguherîne',
    pcChangeCover: 'Berge biguherîne',
    pcCoverLabel: 'Wêneyê berge',
    pcCopyLink: 'Lînka profîlê kopî bike',
    pcShowSuggested: 'Kesên Pêşniyarkirî nîşan bide',
    pcHideSuggested: 'Kesên Pêşniyarkirî veşêre',
    pcMute: 'Bêdeng bike',
    pcBlock: 'Asteng bike',
    pcReport: 'Gilî bike',
    pcTabPosts: 'Post',
    pcTabMedia: 'Mediya',
    pcTabReplies: 'Bersiv',
    pcTabSaved: 'Tomarkirî',
    pcTierNew: 'Nûhatî',
    pcTierActive: 'Çalak',
    pcTierInfluencer: 'Bandor',
    pcCoverSqlHint: 'Stûna cover_url di databasê de tune ye. SQL-ya cover_column.sql bimeşîne.',"""
SO = """    pcAgoNow: 'ئێستا',
    pcAgoMin: 'خولەک لەمەوبەر',
    pcAgoHour: 'کاتژمێر لەمەوبەر',
    pcAgoDay: 'ڕۆژ لەمەوبەر',
    pcLangKu: 'کرمانجی',
    pcLangSo: 'سۆرانی',
    pcQuote: 'وەرگیراو',
    pcTranslateSo: 'وەرگێڕان بۆ سۆرانی',
    pcTranslateKu: 'وەرگێڕان بۆ کرمانجی',
    pcEditProfile: 'دەستکاریکردنی پڕۆفایل',
    pcChangeCover: 'گۆڕینی وێنەی بەرگ',
    pcCoverLabel: 'وێنەی بەرگ',
    pcCopyLink: 'کۆپیکردنی بەستەری پڕۆفایل',
    pcShowSuggested: 'پیشاندانی کەسانی پێشنیارکراو',
    pcHideSuggested: 'شاردنەوەی کەسانی پێشنیارکراو',
    pcMute: 'بێدەنگکردن',
    pcBlock: 'بلۆککردن',
    pcReport: 'ڕاپۆرتکردن',
    pcTabPosts: 'پۆست',
    pcTabMedia: 'میدیا',
    pcTabReplies: 'وەڵام',
    pcTabSaved: 'پاشەکەوتکراو',
    pcTierNew: 'نوێ',
    pcTierActive: 'چالاک',
    pcTierInfluencer: 'کاریگەر',
    pcCoverSqlHint: 'ستوونی cover_url لە داتابەیس نییە. SQLـی cover_column.sql کار پێبکە.',"""

# --------------------------------------------------------------------------- module-level helpers
HELPERS = r'''
// ---- Rupel post/profile design helpers --------------------------------------------------
// Handles (without @) that show the verified check. Empty for now: nobody is verified yet.
const VERIFIED_HANDLES: string[] = [];

const pcFormatTimeAgo = (iso: any, d: any): string => {
  const ts = Date.parse(String(iso || ''));
  if (!Number.isFinite(ts)) return '';
  const min = Math.floor(Math.max(0, Date.now() - ts) / 60000);
  if (min < 1) return d.pcAgoNow;
  if (min < 60) return `${min} ${d.pcAgoMin}`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} ${d.pcAgoHour}`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day} ${d.pcAgoDay}`;
  return new Date(ts).toLocaleDateString();
};

const PcVerifiedIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={`${className} shrink-0`} aria-hidden="true">
    <circle cx="12" cy="12" r="10" fill="#FBBF24" />
    <path d="M7.5 12.5l3 3 6-6.5" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const PcDotsIcon = ({ className = 'w-5 h-5' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <circle cx="12" cy="5" r="1.8" />
    <circle cx="12" cy="12" r="1.8" />
    <circle cx="12" cy="19" r="1.8" />
  </svg>
);

const PcTierBadge = ({ tier, d, className = '' }: { tier: string; d: any; className?: string }) => {
  if (tier === 'influencer') {
    return (
      <span
        className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${className}`}
        style={{ background: 'rgba(168,85,247,0.15)', color: '#a855f7' }}
      >
        👑 {d.pcTierInfluencer}
      </span>
    );
  }
  if (tier === 'new') {
    return (
      <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-gray-800 text-gray-300 ${className}`}>
        ✦ {d.pcTierNew}
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 ${className}`}>
      ⚡ {d.pcTierActive}
    </span>
  );
};

'''

# --------------------------------------------------------------------------- tier function + cover upload
TIER_FN = r'''const getTierInfo = (userIdRaw?: string | null, handleRaw?: string | null) => {
    // Levels: new (Nûhatî) < 1 month AND < 20 posts; influencer (Bandor) > 6 months AND > 100 posts
    // AND >= 5000 followers AND >= 10 posts in the last 30 days; everything else = active (Çalak).
    // Counts use the posts loaded in the app.
    const uid = String(userIdRaw || '');
    const h = normHandle(handleRaw).replace(/^@+/, '');
    const sameHandle = (v: any) => Boolean(h) && normHandle(String(v || '')).replace(/^@+/, '') === h;
    const prof: any =
      (allProfiles || []).find(
        (p: any) => (uid && String(p.id) === uid) || sameHandle(p.username)
      ) ||
      (profile && ((uid && String(profile.id) === uid) || sameHandle(profile.username)) ? profile : null);
    const created = Date.parse(String(prof?.created_at || ''));
    const DAY = 24 * 60 * 60 * 1000;
    const now = Date.now();
    const ageDays = Number.isFinite(created) ? (now - created) / DAY : NaN;
    const mine = posts.filter(
      (p: any) =>
        (uid && String(p.user_id || '') === uid) ||
        sameHandle(p.author_handle || (p.author ? `@${p.author}` : ''))
    );
    const recent = mine.filter((p: any) => {
      const ts = Date.parse(String(p.created_at || ''));
      return Number.isFinite(ts) && ts >= now - 30 * DAY;
    }).length;
    const followers = follows.filter(
      (f: any) => (uid && String(f.following_id || '') === uid) || sameHandle(f.following_handle)
    ).length;
    let tier = 'active';
    if (ageDays < 30 && mine.length < 20) tier = 'new';
    else if (ageDays >= 180 && mine.length > 100 && followers >= 5000 && recent >= 10) tier = 'influencer';
    return { tier, postsCount: mine.length, followers };
  };

  '''

COVER_FN = r'''const dict = t[lang];

  const handleCoverUpload = async (f: File) => {
    if (!user) return;
    try {
      setUploadingCover(true);
      const url = await uploadImageToBucket(f, 'covers');
      const { error } = await supabase
        .from('profiles')
        .upsert({ id: user.id, cover_url: url }, { onConflict: 'id' });
      if (error) throw error;
      await fetchProfile();
    } catch (err: any) {
      const msg = String(err?.message || err);
      alert(msg.includes('cover_url') ? dict.pcCoverSqlHint : (dict.error || 'Error: ') + msg);
    } finally {
      setUploadingCover(false);
    }
  };
'''

# --------------------------------------------------------------------------- post card pieces
CARD_HEAD = r'''<article key={post.id} className="flex gap-3 py-4 border-b border-gray-800/70">
        {(() => {
          const cleanH = String(displayHandle || '').replace(/^@+/, '').toLowerCase();
          const profEntry = Object.values(((typeof allProfiles !== 'undefined' ? allProfiles : {}) as Record<string, any>)).find(
            (pr: any) =>
              String(pr?.handle || pr?.username || '').replace(/^@+/, '').toLowerCase() === cleanH
          );
          const candidates = [
            ownedByMe ? (typeof profile !== 'undefined' ? profile?.avatar_url : null) : null,
            ownedByMe ? (typeof profile !== 'undefined' ? profile?.avatar : null) : null,
            ownedByMe ? (typeof profile !== 'undefined' ? profile?.photo_url : null) : null,
            post?.author_avatar,
            post?.avatar_url,
            post?.avatar,
            post?.author_avatar_url,
            profEntry?.avatar_url,
            profEntry?.avatar,
            profEntry?.photo_url,
          ];
          const avatarSrc = String(
            candidates.find((v) => typeof v === 'string' && v.trim().length > 0) || ''
          );
          const initial = String(displayName || cleanH || '?').trim().charAt(0).toUpperCase() || '?';
          return (
            <button type="button" onClick={() => openAuthorProfile(post)} className="shrink-0 self-start" aria-label={String(displayName)}>
              {avatarSrc ? (
                <img src={avatarSrc} alt={displayName} className="w-11 h-11 rounded-full object-cover border border-amber-400/40" />
              ) : (
                <span className="w-11 h-11 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-400 text-base font-bold flex items-center justify-center">
                  {initial}
                </span>
              )}
            </button>
          );
        })()}

        <div className="flex-1 min-w-0 space-y-2.5">
        {(() => {
          const plainBody = String(cleanPostBody || postBody || '');
          const isSoranPost = /[؀-ۿ]/.test(plainBody);
          const isQuotePost = Boolean(renderEmbeddedPostCard(String(cleanPostBody || '').trim()));
          const handleNoAt = String(displayHandle || '').replace(/^@+/, '').toLowerCase();
          const isVerifiedAuthor = VERIFIED_HANDLES.includes(handleNoAt);
          const agoText = pcFormatTimeAgo(post.created_at, dict);
          return (
            <div className="flex items-start justify-between gap-2">
              <button
                type="button"
                onClick={() => openAuthorProfile(post)}
                className="min-w-0 text-start group"
              >
                <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  <span className="text-sm font-bold text-gray-100 group-hover:underline max-w-full truncate">
                    {displayName}
                  </span>
                  {isVerifiedAuthor && <PcVerifiedIcon className="w-4 h-4" />}
                  {displayHandle && (
                    <span className="text-xs text-gray-400">{displayHandle}</span>
                  )}
                  {agoText && <span className="text-xs text-gray-500">• {agoText}</span>}
                </span>
              </button>

              <div className="flex items-center gap-1.5 shrink-0">
                {isQuotePost && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400">
                    {dict.pcQuote}
                  </span>
                )}
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-800 text-gray-300">
                  {isSoranPost ? dict.pcLangSo : dict.pcLangKu}
                </span>
                {ownedByMe && editingPostId !== post.id && (
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPostId(post.id);
                        setEditingPostContent(splitEditableQuote(postBody).comment);
                      }}
                      className="p-1 text-gray-400 hover:text-amber-400 rounded-lg hover:bg-gray-800 transition"
                      aria-label="Edit"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePost(post.id)}
                      className="p-1 text-gray-400 hover:text-red-400 rounded-lg hover:bg-gray-800 transition"
                      aria-label="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })()}
'''

CARD_ACTIONS = r'''{editingPostId !== post.id && String(cleanPostBody || '').trim() && (
          <button
            type="button"
            disabled
            title="soon"
            className="inline-flex items-center gap-1.5 text-xs font-semibold opacity-70 cursor-not-allowed"
            style={{ color: '#6366f1' }}
          >
            <Languages className="w-4 h-4" />
            <span>{/[؀-ۿ]/.test(String(cleanPostBody || '')) ? dict.pcTranslateKu : dict.pcTranslateSo}</span>
          </button>
        )}

        <div className="flex items-center justify-between gap-2 text-xs text-gray-400 pt-1">
          <button
            type="button"
            onClick={() => setOpenCommentsPostId(commentsOpen ? null : post.id)}
            className={`flex items-center gap-1.5 transition ${
              commentsOpen ? 'text-amber-400' : 'hover:text-amber-400'
            }`}
          >
            <MessageCircle className="w-[18px] h-[18px]" />
            <span>{postComments.length}</span>
          </button>

          {(() => {
            const normalizedMyHandle = String(myHandle || '').trim().toLowerCase();
            const isRepostedByMe =
              Array.isArray(repostHandles) &&
              repostHandles.some((h) => String(h || '').trim().toLowerCase() === normalizedMyHandle) ||
              (Array.isArray(posts) &&
                posts.some(
                  (other: any) =>
                    String(other?.author_handle || '').trim().toLowerCase() === normalizedMyHandle &&
                    String(other?.content_ku || other?.content || '').includes(
                      String(post?.author_handle || '').trim()
                    ) &&
                    String(other?.content_ku || other?.content || '').includes(
                      String(post?.content_ku || post?.content || '').slice(0, 40)
                    )
                ));
            const needle = String(post?.content_ku || post?.content || '').slice(0, 40);
            const authorTag = String(post?.author_handle || '').trim();
            const repostCount =
              needle && authorTag
                ? posts.filter(
                    (other: any) =>
                      other?.id !== post.id &&
                      String(other?.content_ku || other?.content || '').includes(authorTag) &&
                      String(other?.content_ku || other?.content || '').includes(needle)
                  ).length
                : 0;
            return (
              <div className="relative" data-no-open="true">
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); setRepostMenuPostId((prev) => (prev === post.id ? null : post.id)); }}
                  className={`flex items-center gap-1.5 transition ${
                    isRepostedByMe ? 'font-semibold' : 'hover:text-amber-400'
                  }`}
                  style={isRepostedByMe ? { color: '#10b981' } : undefined}
                >
                  <Repeat2 className="w-[18px] h-[18px]" />
                  <span>{repostCount}</span>
                </button>
                {repostMenuPostId === post.id && (
                  <div className="absolute bottom-full mb-2 start-0 z-30 w-52 rounded-xl border border-gray-700 bg-gray-900/95 p-1.5 shadow-xl space-y-1">
                    <button
                      type="button"
                      className="w-full rounded-lg px-3 py-2 text-start text-xs font-medium text-gray-100 hover:bg-gray-800 transition"
                      onClick={(e) => { e.stopPropagation(); setRepostMenuPostId(null); handleRepost(post); }}>
                      {dict.repostBtn}
                    </button>
                    <button
                      type="button"
                      className="w-full rounded-lg px-3 py-2 text-start text-xs font-medium text-amber-300 hover:bg-gray-800 transition"
                      onClick={(e) => { e.stopPropagation(); handleQuote(post); }}>
                      {lang === 'so' ? 'دووبارە بڵاوکردنەوە بە وەرگرتنی دەق' : 'Ji nû ve biweşîne bi jêgirtin'}
                    </button>
                    {isRepostedByMe && (
                      <button
                        type="button"
                        className="w-full rounded-lg px-3 py-2 text-start text-xs font-medium text-red-300 hover:bg-gray-800 transition"
                        onClick={(e) => { e.stopPropagation(); setRepostMenuPostId(null); handleRepost(post); }}>
                        {lang === 'so' ? 'هەڵوەشاندنەوەی دووبارە بڵاوکردنەوە' : 'Betalkirina ji nû ve weşandinê'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          <button
            type="button"
            onClick={() => handleLike(post)}
            className={`flex items-center gap-1.5 transition ${isLiked ? 'font-semibold' : 'hover:text-red-400'}`}
            style={isLiked ? { color: '#ef4444' } : undefined}
          >
            <Heart className="w-[18px] h-[18px]" fill={isLiked ? '#ef4444' : 'none'} />
            <span>{post.likes || 0}</span>
          </button>

          <button
            type="button"
            onClick={() => toggleBookmark(Number(post.id))}
            className="flex items-center gap-1 transition hover:opacity-80"
            style={isSaved ? { color: '#14b8a6' } : undefined}
            aria-label="Bookmark"
          >
            <Bookmark className="w-[18px] h-[18px]" fill={isSaved ? '#14b8a6' : 'none'} />
          </button>
        </div>

'''

# --------------------------------------------------------------------------- profile page
PROFILE = r'''{activeSection === 'profile' && (
          <div className="-mx-4 -mt-2">
            {(() => {
              const va: any = viewedAuthor;
              const isOther = Boolean(va);
              const cleanTargetHandle = String(va?.handle || '').replace(/^@/, '').toLowerCase();
              const targetId = String(va?.userId || va?.user_id || va?.id || '');
              const matchedProfile: any = isOther
                ? (allProfiles || []).find(
                    (p: any) =>
                      (targetId &&
                        (String(p.id) === targetId ||
                          String(p.user_id || p.userId || '') === targetId)) ||
                      (cleanTargetHandle &&
                        String(p.username || p.handle || '').replace(/^@/, '').toLowerCase() === cleanTargetHandle)
                  )
                : null;

              const pfName: string = isOther
                ? matchedProfile?.full_name || matchedProfile?.fullName || va.name || va.full_name || ''
                : profile?.full_name || getUsername(user);
              const pfHandle: string = isOther
                ? String(va.handle || '')
                : `@${profile?.username || getUsername(user)}`;
              const pfAvatar: string = isOther
                ? va.avatar_url || va.avatarUrl || matchedProfile?.avatar_url || matchedProfile?.avatarUrl || ''
                : profile?.avatar_url || (profile?.id === user?.id ? avatarUrl : '');
              const pfBio: string = isOther
                ? va.bio || matchedProfile?.bio || ''
                : profile?.bio || dict.defaultBio;
              const pfLocation: string = isOther
                ? va.location || matchedProfile?.location || ''
                : profile?.location || '';
              const pfCover: string = isOther ? matchedProfile?.cover_url || '' : profile?.cover_url || '';
              const rawJoined = isOther ? matchedProfile?.created_at || va.created_at || '' : profile?.created_at || '';
              let pfJoined = '';
              try {
                pfJoined = rawJoined
                  ? new Date(rawJoined).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
                  : '';
              } catch {
                pfJoined = rawJoined ? new Date(rawJoined).toLocaleDateString() : '';
              }

              const pfUserId = isOther ? String(matchedProfile?.id || targetId || '') : String(user?.id || '');
              const pfFollowers = isOther
                ? pfUserId
                  ? (follows || []).filter((f: any) => String(f.following_id || '') === pfUserId).length
                  : 0
                : followersCount;
              const pfFollowing = isOther
                ? pfUserId
                  ? (follows || []).filter((f: any) => String(f.follower_id || '') === pfUserId).length
                  : 0
                : followingCount;
              const tierInfo = getTierInfo(pfUserId, pfHandle);
              const isVerifiedProfile = VERIFIED_HANDLES.includes(pfHandle.replace(/^@+/, '').toLowerCase());

              const tab = !isOther || profileTab !== 'saved' ? profileTab : 'posts';
              const listPosts =
                tab === 'saved'
                  ? bookmarkedPosts
                  : tab === 'media'
                    ? profilePosts.filter((p: any) => p.image_url)
                    : profilePosts;

              const disabledItem =
                'w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium text-start opacity-50 cursor-not-allowed';
              const roundBtn =
                'w-11 h-11 rounded-full border border-gray-700 flex items-center justify-center text-gray-300 shrink-0';

              return (
                <>
                  {/* Top bar */}
                  <div className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          setViewedAuthor(null);
                          setActiveSection('feed');
                        }}
                        className="p-1.5 -ms-1.5 rounded-full text-gray-200 hover:bg-gray-800 transition"
                        aria-label={dict.backToFeed}
                      >
                        <ArrowLeft className="w-5 h-5" />
                      </button>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span dir="auto" className="font-bold text-gray-100 truncate">{pfName}</span>
                          {isVerifiedProfile && <PcVerifiedIcon className="w-4 h-4" />}
                        </div>
                        <p className="text-xs text-gray-400">
                          {profilePosts.length} {dict.postsCountLabel}
                        </p>
                      </div>
                    </div>

                    <div className="relative shrink-0">
                      <button
                        type="button"
                        onClick={() => setProfileMenuOpen((v) => !v)}
                        className="p-2 rounded-full bg-gray-800 text-gray-200 hover:bg-gray-700 transition"
                        aria-label="Menu"
                      >
                        <PcDotsIcon className="w-5 h-5" />
                      </button>
                      {profileMenuOpen && (
                        <>
                          <button
                            type="button"
                            aria-label="close"
                            onClick={() => setProfileMenuOpen(false)}
                            className="fixed inset-0 z-30 cursor-default"
                          />
                          <div className="absolute end-0 top-full mt-2 z-40 w-72 max-w-[85vw] rounded-2xl border border-gray-800 bg-gray-900 shadow-2xl p-1.5">
                            <button type="button" disabled className={`${disabledItem} text-gray-100`}>
                              <Copy className="w-5 h-5" />
                              <span>{dict.pcCopyLink}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setProfileShowSuggested((v) => !v);
                                setProfileMenuOpen(false);
                              }}
                              className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium text-start text-gray-100 hover:bg-gray-800 transition"
                            >
                              <Users className="w-5 h-5 text-amber-500" />
                              <span>{profileShowSuggested ? dict.pcHideSuggested : dict.pcShowSuggested}</span>
                            </button>
                            {isOther && (
                              <>
                                <div className="my-1 border-t border-gray-800" />
                                <button type="button" disabled className={`${disabledItem} text-gray-100`}>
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
                              </>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Cover */}
                  <div
                    className="relative h-40 w-full overflow-hidden"
                    style={{ background: 'linear-gradient(135deg,#FDE68A 0%,#FBBF24 100%)' }}
                  >
                    {pfCover && <img src={pfCover} alt="" className="w-full h-full object-cover" />}
                    {!isOther && user && (
                      <label
                        className="absolute bottom-3 end-3 cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-white"
                        style={{ background: 'rgba(0,0,0,0.55)' }}
                      >
                        <Camera className="w-4 h-4" />
                        <span>{uploadingCover ? '...' : dict.pcChangeCover}</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingCover}
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (f) await handleCoverUpload(f);
                          }}
                        />
                      </label>
                    )}
                  </div>

                  {/* Avatar + actions */}
                  <div className="px-4 -mt-12 flex items-end justify-between gap-3">
                    <div className="w-24 h-24 rounded-full border-4 border-gray-950 overflow-hidden shrink-0 flex items-center justify-center text-3xl font-bold text-white"
                      style={{ background: 'linear-gradient(135deg,#F59E0B,#EA580C)' }}>
                      {pfAvatar ? (
                        <img src={pfAvatar} alt="Avatar" className="w-full h-full object-cover" />
                      ) : (
                        <span>{String(pfName || 'U').charAt(0).toUpperCase()}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 pb-1">
                      {isOther ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleToggleFollow(va.handle, pfUserId || undefined)}
                            className={`flex items-center gap-1.5 px-5 h-11 rounded-full text-sm font-semibold transition ${
                              isFollowingViewed
                                ? 'bg-gray-800 text-amber-400 border border-amber-500/40 hover:bg-gray-700'
                                : 'bg-amber-500 text-gray-950 hover:bg-amber-400'
                            }`}
                          >
                            {isFollowingViewed ? (
                              <>
                                <UserCheck className="w-4 h-4" />
                                <span>{dict.followingBtn}</span>
                              </>
                            ) : (
                              <>
                                <UserPlus2 className="w-4 h-4" />
                                <span>{dict.followBtn}</span>
                              </>
                            )}
                          </button>
                          <button type="button" disabled className={`${roundBtn} opacity-50 cursor-not-allowed`} aria-label={dict.pcMute}>
                            <VolumeX className="w-5 h-5" />
                          </button>
                          <button type="button" disabled className={`${roundBtn} opacity-50 cursor-not-allowed`} aria-label={dict.pcBlock}>
                            <Ban className="w-5 h-5" />
                          </button>
                          <button type="button" disabled className={`${roundBtn} opacity-50 cursor-not-allowed`} aria-label={dict.pcReport}>
                            <Flag className="w-5 h-5" />
                          </button>
                        </>
                      ) : (
                        user && (
                          <>
                            <button
                              type="button"
                              onClick={() => setIsEditingProfile(true)}
                              className="px-5 h-11 rounded-full border border-gray-700 text-sm font-semibold text-gray-100 hover:bg-gray-800 transition"
                            >
                              {dict.pcEditProfile}
                            </button>
                            <button type="button" disabled className={`${roundBtn} opacity-50 cursor-not-allowed`} aria-label="Share">
                              <Share2 className="w-5 h-5" />
                            </button>
                          </>
                        )
                      )}
                    </div>
                  </div>

                  {/* Info */}
                  <div className="px-4 mt-3 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 dir="auto" className="text-2xl font-extrabold text-gray-100 break-words [overflow-wrap:anywhere]">{pfName}</h2>
                      {isVerifiedProfile && <PcVerifiedIcon className="w-6 h-6" />}
                      <PcTierBadge tier={tierInfo.tier} d={dict} />
                    </div>
                    <p className="text-base font-semibold text-amber-500">{pfHandle}</p>
                    {pfBio && (
                      <p dir="auto" className="text-base text-gray-200 leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                        {pfBio}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-400">
                      {pfLocation && <span>📍 {pfLocation}</span>}
                      {pfJoined && <span>📅 {pfJoined}</span>}
                    </div>
                    <div className="flex items-center gap-5 pt-1 text-base">
                      <button type="button" onClick={() => setFollowModalType('followers')} className="hover:underline">
                        <span className="font-bold text-gray-100">{pfFollowers}</span>{' '}
                        <span className="text-gray-400">{dict.followersLabel}</span>
                      </button>
                      <button type="button" onClick={() => setFollowModalType('following')} className="hover:underline">
                        <span className="font-bold text-gray-100">{pfFollowing}</span>{' '}
                        <span className="text-gray-400">{dict.followingLabel}</span>
                      </button>
                    </div>
                  </div>

                  {/* Suggested users */}
                  {user && profileShowSuggested &&
                    (() => {
                      const vaHandle = viewedAuthor
                        ? normHandle(viewedAuthor.handle).replace(/^@/, '')
                        : '';
                      const vaId = viewedAuthor
                        ? String(
                            viewedAuthor.userId ||
                              (allProfiles || []).find(
                                (p: any) => normHandle(p.username).replace(/^@/, '') === vaHandle
                              )?.id ||
                              ''
                          )
                        : '';
                      return (
                        <div className="px-4 mt-5">
                          <SuggestedUsersCard
                            key={vaId || 'me'}
                            dict={dict}
                            profiles={allProfiles}
                            follows={follows}
                            currentUserId={user.id}
                            myHandle={myHandle}
                            excludeIds={vaId ? [vaId] : []}
                            onFollow={(handle, id) => handleToggleFollow(handle, id)}
                            onOpenProfile={(handle, name) => openHandleProfile(handle, name)}
                            limit={SUGGESTED_LIMITS.profile}
                          />
                        </div>
                      );
                    })()}

                  {/* Tabs */}
                  <div className="mt-5 flex border-b border-gray-800">
                    {[
                      { id: 'posts', label: dict.pcTabPosts, enabled: true },
                      { id: 'media', label: dict.pcTabMedia, enabled: true },
                      { id: 'replies', label: dict.pcTabReplies, enabled: false },
                      ...(!isOther ? [{ id: 'saved', label: dict.pcTabSaved, enabled: true }] : []),
                    ].map((tb) => (
                      <button
                        key={tb.id}
                        type="button"
                        disabled={!tb.enabled}
                        onClick={() => setProfileTab(tb.id as 'posts' | 'media' | 'saved')}
                        className={`flex-1 py-3 text-sm font-semibold text-center border-b-2 transition ${
                          tab === tb.id
                            ? 'text-amber-500 border-amber-500'
                            : 'text-gray-400 border-transparent'
                        } ${tb.enabled ? 'hover:text-amber-500' : 'opacity-50 cursor-not-allowed'}`}
                      >
                        {tb.label}
                        {tb.id === 'saved' && bookmarkedPosts.length > 0 && (
                          <span className="ms-1.5 text-[11px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400">
                            {bookmarkedPosts.length}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>

                  {/* Posts list (same card as the feed) */}
                  <div className="px-4">
                    {listPosts.length === 0 ? (
                      <div className="py-10 text-center text-sm text-gray-400">{dict.noUserPosts}</div>
                    ) : (
                      listPosts.map((post: any) => renderPostCard(post))
                    )}
                  </div>

                  {/* Edit profile (bottom sheet) */}
                  {!isOther && user && isEditingProfile && (
                    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60">
                      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-gray-900 border border-gray-800 rounded-t-3xl p-6 space-y-5 shadow-2xl">
                        <div className="flex items-center justify-between">
                          <h2 className="text-xl font-bold text-gray-100">{dict.pcEditProfile}</h2>
                          <button
                            type="button"
                            onClick={() => setIsEditingProfile(false)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition"
                            aria-label={dict.cancel}
                          >
                            <X className="w-5 h-5" />
                          </button>
                        </div>

                        <div>
                          <label className="text-sm font-semibold text-gray-400 block mb-2">{dict.pcCoverLabel}</label>
                          <div
                            className="relative h-24 w-full rounded-xl overflow-hidden"
                            style={{ background: 'linear-gradient(135deg,#FDE68A 0%,#FBBF24 100%)' }}
                          >
                            {pfCover && <img src={pfCover} alt="" className="w-full h-full object-cover" />}
                            <label
                              className="absolute bottom-2 end-2 cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-white"
                              style={{ background: 'rgba(0,0,0,0.55)' }}
                            >
                              <Camera className="w-4 h-4" />
                              <span>{uploadingCover ? '...' : dict.pcChangeCover}</span>
                              <input
                                type="file"
                                accept="image/*"
                                disabled={uploadingCover}
                                className="hidden"
                                onChange={async (e) => {
                                  const f = e.target.files?.[0];
                                  e.target.value = '';
                                  if (f) await handleCoverUpload(f);
                                }}
                              />
                            </label>
                          </div>
                        </div>

                        <div>
                          <label className="text-sm font-semibold text-gray-400 block mb-2">{dict.avatarLabel}</label>
                          <div className="flex items-center gap-3">
                            {avatarUrl && (
                              <img src={avatarUrl} alt="Avatar preview" className="w-12 h-12 rounded-full object-cover border border-gray-700" />
                            )}
                            <label className="cursor-pointer inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-gray-800 hover:bg-gray-700 border border-gray-700 text-xs text-amber-400 transition">
                              <span>{uploadingAvatar ? (dict.uploadingLabel || '...') : (dict.uploadAvatarImage || 'Upload avatar from device')}</span>
                              <input
                                type="file"
                                accept="image/*"
                                disabled={uploadingAvatar}
                                className="hidden"
                                onChange={async (e) => {
                                  const f = e.target.files?.[0];
                                  e.target.value = '';
                                  if (!f) return;
                                  try {
                                    setUploadingAvatar(true);
                                    const url = await uploadImageToBucket(f, 'avatars');
                                    setAvatarUrl(url);
                                  } catch (err: any) {
                                    alert((dict.error || 'Error: ') + (err?.message || String(err)));
                                  } finally {
                                    setUploadingAvatar(false);
                                  }
                                }}
                              />
                            </label>
                          </div>
                        </div>

                        <div>
                          <label className="text-sm font-semibold text-gray-400 block mb-2">{dict.fullNameLabel}</label>
                          <input
                            type="text"
                            value={editFullName}
                            onChange={(e) => setEditFullName(e.target.value)}
                            className="w-full bg-gray-950 border border-gray-800 rounded-2xl px-4 py-3 text-gray-100 text-base focus:outline-none focus:border-amber-500"
                          />
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <label className="text-sm font-semibold text-gray-400">{dict.bioLabel}</label>
                            <span className="text-xs text-gray-500">{bio.length}/160</span>
                          </div>
                          <textarea
                            value={bio}
                            maxLength={160}
                            onChange={(e) => setBio(e.target.value)}
                            rows={3}
                            className="w-full bg-gray-950 border border-gray-800 rounded-2xl px-4 py-3 text-gray-100 text-base focus:outline-none focus:border-amber-500"
                          />
                        </div>

                        <div>
                          <label className="text-sm font-semibold text-gray-400 block mb-2">{dict.locationLabel}</label>
                          <input
                            type="text"
                            value={location}
                            onChange={(e) => setLocation(e.target.value)}
                            className="w-full bg-gray-950 border border-gray-800 rounded-2xl px-4 py-3 text-gray-100 text-base focus:outline-none focus:border-amber-500"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-3 pt-1">
                          <button
                            type="button"
                            onClick={() => setIsEditingProfile(false)}
                            className="py-3 rounded-full border border-gray-700 text-sm font-semibold text-gray-200 hover:bg-gray-800 transition"
                          >
                            {dict.cancel}
                          </button>
                          <button
                            type="button"
                            onClick={handleSaveProfile}
                            className="py-3 rounded-full bg-amber-500 hover:bg-amber-400 text-sm font-semibold text-gray-950 transition"
                          >
                            {dict.save}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        )}

        '''

SIDEBAR_BADGE_OLD = '''<span className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400">
                              ✦ {sbIsNew ? dict.sbBadgeNew : dict.sbBadgeActive}
                            </span>'''
SIDEBAR_BADGE_NEW = '''<PcTierBadge tier={getTierInfo(user?.id, myHandle).tier} d={dict} className="shrink-0 !text-[10px] !px-2" />'''

QUOTE_OLD = 'rounded-xl border border-gray-700/80 bg-gray-900/75 p-3 space-y-1.5 select-none">'
QUOTE_NEW = ('rounded-xl border border-gray-700/80 bg-gray-900/75 p-3 space-y-1.5 select-none" '
             'style={{ borderInlineStartWidth: 4, borderInlineStartColor: \'#f59e0b\' }}>')


def fail(msg):
    print("\n[STOP] " + msg)
    print("Nothing was changed.")
    sys.exit(1)


def one(text, needle, label):
    n = text.count(needle)
    if n != 1:
        fail(f"{label}: expected exactly 1 match, found {n}.")


def rep_once(text, old, new, label):
    one(text, old, label)
    return text.replace(old, new, 1)


def insert_after_line(text, anchor, new, label):
    one(text, anchor, label)
    i = text.index(anchor)
    j = text.index("\n", i)
    return text[:j] + "\n" + new + text[j:]


def patch(text):
    if "pcFormatTimeAgo" in text:
        fail("Already installed.")
    if "sbProfile" not in text:
        fail("The new sidebar is not installed yet (run install_sidebar.py first).")

    # lucide icons
    m = re.search(r"import \{([^}]*)\} from 'lucide-react';", text)
    if not m:
        fail("lucide-react import not found.")
    have = {s.strip().split(" as ")[-1] for s in m.group(1).split(",") if s.strip()}
    for needed in ("Heart", "MessageCircle", "Repeat2", "Bookmark", "Languages", "Pencil", "Trash2", "ArrowLeft",
                   "UserCheck", "UserPlus2", "X", "Users", "Ban"):
        if needed not in have:
            fail(f"lucide icon '{needed}' is not imported (unexpected file).")
    add = [i for i in ("Camera", "Share2", "VolumeX", "Flag", "Copy") if i not in have]
    if add:
        body = m.group(1).rstrip()
        if not body.endswith(","):
            body += ","
        body += "".join(f"\n  {i}," for i in add) + "\n"
        text = text[:m.start(1)] + body + text[m.end(1):]

    # dictionary
    text = insert_after_line(text, "    sbLogout: 'Derkeve',", KU, "ku dict")
    text = insert_after_line(text, "    sbLogout: 'دەرچوون',", SO, "so dict")

    # module helpers
    text = rep_once(text, "export default function Home() {",
                    HELPERS.lstrip("\n") + "export default function Home() {", "Home component")

    # state (declared with the other hooks, before the early return)
    text = rep_once(
        text, "  const [editFullName, setEditFullName] = useState('');",
        "  const [editFullName, setEditFullName] = useState('');\n"
        "  const [uploadingCover, setUploadingCover] = useState(false);\n"
        "  const [profileTab, setProfileTab] = useState<'posts' | 'media' | 'saved'>('posts');\n"
        "  const [profileMenuOpen, setProfileMenuOpen] = useState(false);\n"
        "  const [profileShowSuggested, setProfileShowSuggested] = useState(true);",
        "profile states")

    # upload folder type
    text = rep_once(text, 'folder: "posts" | "avatars"', 'folder: "posts" | "avatars" | "covers"', "upload folder type")

    # profiles select -> '*' (works with or without cover_url column)
    old_sel = 'select("id, username, full_name, avatar_url, bio, location, created_at")'
    if text.count(old_sel) != 2:
        fail(f"profiles select: expected 2 matches, found {text.count(old_sel)}.")
    text = text.replace(old_sel, 'select("*")')

    # cover upload handler (after dict is defined)
    text = rep_once(text, "const dict = t[lang];", COVER_FN.rstrip("\n"), "dict definition")

    # tier function (before renderPostCard)
    text = rep_once(text, "const renderPostCard = (post: any) => {",
                    TIER_FN + "const renderPostCard = (post: any) => {", "renderPostCard")

    # post card header
    a = text.index("<article\n        key={post.id}\n        className=\"bg-gray-900 border border-gray-800 rounded-2xl p-4 shadow-sm space-y-3\"\n      >")
    one(text, "<article\n        key={post.id}\n        className=\"bg-gray-900 border border-gray-800 rounded-2xl p-4 shadow-sm space-y-3\"\n      >", "article open")
    marker = "\n        {editingPostId === post.id ? (\n          <div className=\"space-y-2\">"
    one(text, marker, "edit-mode marker")
    b = text.index(marker, a)
    text = text[:a] + CARD_HEAD.rstrip("\n") + "\n" + text[b:]

    # action bar
    s_marker = '<div className="flex items-center justify-between gap-2 text-xs text-gray-400 pt-2.5 border-t border-gray-800/70">'
    one(text, s_marker, "action bar start")
    a = text.index(s_marker)
    e_marker = "\n        {commentsOpen && ("
    one(text, e_marker, "comments marker")
    b = text.index(e_marker, a)
    text = text[:a] + CARD_ACTIONS.rstrip("\n") + "\n" + text[b:]

    # article close -> also close the content column
    text = rep_once(text, "      </article>", "        </div>\n      </article>", "article close")

    # quote boxes: amber start border
    if text.count(QUOTE_OLD) < 3:
        fail(f"quote boxes: expected at least 3, found {text.count(QUOTE_OLD)}.")
    text = text.replace(QUOTE_OLD, QUOTE_NEW)

    # lists: flat posts (no gaps between)
    text = rep_once(text, '<div className="space-y-4">\n                {filteredPosts.map((post, index) => (',
                    '<div>\n                {filteredPosts.map((post, index) => (', "feed list container")
    text = rep_once(text, '<div className="space-y-4">\n                {bookmarkedPosts.map((post) => renderPostCard(post))}',
                    '<div>\n                {bookmarkedPosts.map((post) => renderPostCard(post))}', "bookmarks container")

    # profile page
    p_start = "        {activeSection === 'profile' && (\n          <div className=\"space-y-6\">\n"
    p_end = "        {activeSection === 'settings' && ("
    one(text, p_start, "profile start")
    one(text, p_end, "profile end / settings start")
    a = text.index(p_start)
    b = text.index(p_end)
    if b <= a:
        fail("profile markers in unexpected order.")
    old_block = text[a:b]
    for must in ("renderPostCard(post)", "SuggestedUsersCard", "handleSaveProfile"):
        if must not in old_block:
            fail(f"Old profile block does not look as expected (missing {must}).")
    text = text[:a] + "        " + PROFILE.rstrip() + "\n\n" + text[b:]

    # sidebar badge: same 3 levels
    text = rep_once(text, SIDEBAR_BADGE_OLD, SIDEBAR_BADGE_NEW, "sidebar badge")
    return text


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
        fail("Could not find page.tsx. Pass its path: python3 install_cards.py app/page.tsx")
    bak = pathlib.Path(str(page) + ".cards.bak")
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
    print("Next: python3 install_light_mode.py --regen   then   npx tsc --noEmit")
    print("Cover image: run cover_column.sql once in Supabase (SQL Editor).")
    print("Undo any time: python3 install_cards.py --undo")


if __name__ == "__main__":
    main()
