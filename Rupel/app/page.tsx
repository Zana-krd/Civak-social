'use client';

import { Fragment, useState, useEffect, useRef, useMemo, type ReactNode } from 'react';
import PostImageCarousel from './PostImageCarousel';
import { SocialVideoCard, VideoIcon, pcSocialVideo } from './SocialVideo';
import { createClient } from '@supabase/supabase-js';
import './rupel-theme.css';
import SuggestedUsersCard from './SuggestedUsersCard';
import Landing from './Landing';
import { StickerPicker, StickerIcon, StickerStrip, renderWithStickers } from './StickerParts';
import { stickerToken, stripStickers, stickerTokensOf, textWithoutStickers, joinStickers, removeStickerAt } from '../lib/stickers';
import { convertScript, hasArabicScript } from '../lib/kurdishScript';
import { readClientInfo } from '../lib/clientInfo';
import { VoiceCard, VoiceRecorderPanel, MicIcon, voiceOf, voiceToken, voiceT, type Recorded } from './VoiceParts';
import { SongCard, SongPicker, SongResults, YouTubeInline, NoteIcon, songIdOf, stripSong, mediaTokensOf, songToken, makeRef, SONG_REF_RE, type PickedSong } from './SongParts';
import {
  Heart,
  Send,
  LogIn,
  LogOut,
  UserPlus,
  X,
  Languages,
  ArrowLeft,
  Search,
  Pencil,
  Trash2,
  Check,
  UserCheck,
  UserPlus2,
  Repeat2,
  MessageCircle,
  Bell,
  Bookmark,
  Image as ImageIcon,
  Users,
  SquarePen,
  Compass,
  Sun,
  Moon,
  Settings,
  Smartphone,
  User,
  ChevronDown,
  Ban,
  ShieldCheck,
  Camera,
  Share2,
  VolumeX,
  Flag,
  Copy,
  Star,
} from 'lucide-react';
import { RIcon } from './RupelIcon';

// Captured before the Supabase client starts and strips the URL hash (password-recovery links arrive as #access_token=...&type=recovery)
const BOOT_HASH = typeof window !== 'undefined' ? window.location.hash || '' : '';
const BOOT_SEARCH = typeof window !== 'undefined' ? window.location.search || '' : '';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
);

const MAX_POST_LENGTH = 300;
const MAX_FAVORITES = 50;
const INTERESTS: { id: string; ku: string; so: string }[] = [
  { id: 'sport', ku: 'Werziş', so: 'وەرزش' },
  { id: 'news', ku: 'Nûçe', so: 'هەواڵ' },
  { id: 'tech', ku: 'Teknolojî', so: 'تەکنەلۆژیا' },
  { id: 'cinema', ku: 'Sînema û Rêzefîlm', so: 'سینەما و زنجیرە' },
  { id: 'music', ku: 'Muzîk', so: 'مۆسیقا' },
  { id: 'culture', ku: 'Çand û Wêje', so: 'کولتوور و وێژە' },
  { id: 'politics', ku: 'Dîrok û Siyaset', so: 'مێژوو و سیاسەت' },
  { id: 'science', ku: 'Zanist', so: 'زانست' },
  { id: 'travel', ku: 'Gerr û Xweza', so: 'گەشت و سروشت' },
  { id: 'games', ku: 'Lîstik', so: 'یاری' },
  { id: 'food', ku: 'Xwarin û Pêjge', so: 'خواردن و چێشتلێنان' },
  { id: 'art', ku: 'Huner û Sêwiran', so: 'هونەر و دیزاین' },
  { id: 'business', ku: 'Aborî û Karsazî', so: 'ئابووری و بازرگانی' },
  { id: 'health', ku: 'Tenduristî', so: 'تەندروستی' },
  { id: 'cars', ku: 'Otomobîl', so: 'ئۆتۆمبێل' },
  { id: 'fun', ku: 'Tinaz û Şahî', so: 'کۆمیدیا و کاتبەسەر' },
];
const PRIO_MAX_VIEWS = 3;
type Prefs = {
  interests: string[];
  dialect: 'all' | 'ku' | 'so';
  hideLinks: boolean;
  hideBots: boolean;
  mutedWords: string[];
  homeTab: 'all' | 'following';
  fontSize: 'sm' | 'md' | 'lg';
  showTranslate: boolean;
  script: 'off' | 'latin' | 'arabic';
  nLike: boolean;
  nComment: boolean;
  nRepost: boolean;
  nFollow: boolean;
  nMention: boolean;
  nSound: boolean;
};
const DEFAULT_PREFS: Prefs = {
  interests: [],
  dialect: 'all',
  hideLinks: false,
  hideBots: false,
  mutedWords: [],
  homeTab: 'all',
  fontSize: 'md',
  showTranslate: true,
  script: 'off',
  nLike: true,
  nComment: true,
  nRepost: true,
  nFollow: true,
  nMention: true,
  nSound: true,
};
// one-time "what's new" popup: bump WHATS_NEW_ID to show it again after the next release
const WHATS_NEW_ID = '2026-12-12';
const WHATS_NEW_RELEASE = Date.parse('2026-12-12T19:30:00Z'); // accounts created after this already see the new things
// one-time popup for a single new feature (song / video search); accounts created after FEAT_RELEASE already know it
const FEAT_ID = '2026-12-23-song';
const FEAT_RELEASE = Date.parse('2026-12-23T19:30:00Z');
const WHATS_NEW_ITEMS: { icon: string; t: string; b: string }[] = [
  { icon: 'alphabet', t: 'wn1T', b: 'wn1B' },
  { icon: 'newpost', t: 'wn2T', b: 'wn2B' },
  { icon: 'repost', t: 'wn3T', b: 'wn3B' },
  { icon: 'friend', t: 'wn4T', b: 'wn4B' },
];
const MENTION_TAIL = /(^|\s)@([A-Za-z0-9_.-]{0,30})$/;
// "@..." autocomplete: people you follow come first
const MentionList = ({
  text,
  profiles,
  follows,
  myHandle,
  onPick,
}: {
  text: string;
  profiles: any[];
  follows: any[];
  myHandle: string;
  onPick: (username: string) => void;
}) => {
  const m = MENTION_TAIL.exec(text || '');
  if (!m) return null;
  const q = m[2].toLowerCase();
  const me = String(myHandle || '').replace(/^@/, '').toLowerCase();
  const followed = new Set<string>();
  (follows || []).forEach((f: any) => {
    if (String(f.follower_handle || '').replace(/^@/, '').toLowerCase() === me) {
      followed.add(String(f.following_handle || '').replace(/^@/, '').toLowerCase());
    }
  });
  const list = (profiles || [])
    .filter((p: any) => p?.username && String(p.username).toLowerCase() !== me)
    .map((p: any) => {
      const u = String(p.username).toLowerCase();
      const n = String(p.full_name || '').toLowerCase();
      const hit = q === '' ? (followed.has(u) ? 1 : 0) : u.startsWith(q) ? 2 : u.includes(q) || n.includes(q) ? 1 : 0;
      return { p, hit, score: hit + (followed.has(u) ? 3 : 0) };
    })
    .filter((x) => x.hit > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);
  if (list.length === 0) return null;
  return (
    <ul className="mt-2 w-full bg-gray-900 border border-gray-800 rounded-xl overflow-hidden divide-y divide-gray-800 shadow-lg">
      {list.map(({ p }) => {
        const u = String(p.username).toLowerCase();
        const nm = p.full_name || u;
        return (
          <li key={p.id}>
            <button
              type="button"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => onPick(u)}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-start hover:bg-gray-800 transition"
            >
              <span className="w-8 h-8 rounded-full bg-amber-500/15 border border-amber-500/40 overflow-hidden flex items-center justify-center text-xs font-bold text-amber-400 shrink-0">
                {p.avatar_url ? (
                  <img src={p.avatar_url} alt="" loading="lazy" className="w-full h-full object-cover" />
                ) : (
                  String(nm).charAt(0).toUpperCase()
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span dir="auto" className="block text-sm font-semibold text-white truncate">{nm}</span>
                <span dir="ltr" className="block text-xs text-gray-400 truncate">@{u}</span>
              </span>
              {followed.has(u) && <span className="text-[10px] text-amber-400 shrink-0">✓</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
};
const PcToggle = ({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    aria-label={label}
    onClick={() => onChange(!on)}
    className={`inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${on ? 'bg-amber-500/40' : 'bg-gray-700'}`}
  >
    <span className={`inline-block h-5 w-5 rounded-full bg-amber-500 shadow transition-all ${on ? 'ms-[22px]' : 'ms-0.5'}`} />
  </button>
);
const PromoWrap = ({ promoId, label, children }: { promoId: number; label: string; children: any }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (es) => {
        if (!es.some((e) => e.isIntersecting)) return;
        io.disconnect();
        try {
          const k = 'rupel_promo_v_' + promoId;
          if (!sessionStorage.getItem(k)) {
            sessionStorage.setItem(k, '1');
            supabase.rpc('promo_view', { p_id: promoId }).then(() => {});
          }
        } catch {}
      },
      { threshold: 0.5 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [promoId]);
  return (
    <div ref={ref}>
      <div className="px-1 pt-3">
        <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-md bg-amber-400/15 text-amber-400">{label}</span>
      </div>
      {children}
    </div>
  );
};

/** Calls onHit when it comes near the screen: used to append more posts to the feed. */
const FeedSentinel = ({ onHit, round }: { onHit: () => void; round: number }) => {
  const ref = useRef<HTMLDivElement>(null);
  const hit = useRef(onHit);
  useEffect(() => { hit.current = onHit; }, [onHit]);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) hit.current(); }, { rootMargin: '900px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [round]);
  return <div ref={ref} className="h-px" aria-hidden="true" />;
};

/** Small seeded random, so a round of recycled posts keeps its order between renders. */
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const AdCard = ({ ad, label }: { ad: any; label: string }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (es) => {
        if (!es.some((e) => e.isIntersecting)) return;
        io.disconnect();
        try {
          const k = 'rupel_ad_v_' + ad.id;
          if (!sessionStorage.getItem(k)) {
            sessionStorage.setItem(k, '1');
            supabase.rpc('ad_event', { p_id: ad.id, p_kind: 'view' }).then(() => {});
          }
        } catch {}
      },
      { threshold: 0.5 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ad.id]);
  return (
    <div ref={ref} className="border-b border-gray-800 px-1 py-4">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-md bg-gray-800 text-gray-400">{label}</span>
        <span className="text-xs text-gray-400" dir="auto">{ad.advertiser}</span>
      </div>
      <a
        href={ad.link_url}
        target="_blank"
        rel="noopener noreferrer sponsored"
        onClick={() => {
          try {
            supabase.rpc('ad_event', { p_id: ad.id, p_kind: 'click' }).then(() => {});
          } catch {}
        }}
        className="block rounded-2xl overflow-hidden border border-gray-800 bg-gray-900 hover:border-amber-500/50 transition"
      >
        {ad.image_url && <img src={ad.image_url} alt="" className="w-full max-h-64 object-cover" />}
        <div className="p-3">
          <p className="font-semibold text-white" dir="auto">{ad.title}</p>
          {ad.body && <p className="text-sm text-gray-400 mt-1" dir="auto">{ad.body}</p>}
        </div>
      </a>
    </div>
  );
};

const PcSeg = ({
  value,
  options,
  onChange,
}: {
  value: string;
  options: { v: string; label: string }[];
  onChange: (v: string) => void;
}) => (
  <div className="inline-flex rounded-full border border-gray-700 bg-gray-950 p-0.5">
    {options.map((o) => (
      <button
        key={o.v}
        type="button"
        onClick={() => onChange(o.v)}
        className={`px-3 h-8 rounded-full text-xs font-semibold transition ${
          value === o.v ? 'bg-amber-500 text-gray-950' : 'text-gray-300 hover:text-amber-400'
        }`}
      >
        {o.label}
      </button>
    ))}
  </div>
);
const LANG_STORAGE_KEY = 'rupel_lang';
const BOOKMARKS_STORAGE_KEY = 'rupel_bookmarks';

interface CommentItem {
  id: number | string;
  post_id: number;
  user_id?: string;
  author_name: string;
  author_handle: string;
  content: string;
  created_at?: string;
  parent_id?: number | string | null;
}

interface NotificationItem {
  id: string;
  type: 'like' | 'comment' | 'repost' | 'follow' | 'mention' | 'reply' | 'comment_like';
  actorHandle: string;
  targetHandle: string;
  postId?: number;
  preview?: string;
  createdAt: string;
  isRead?: boolean;
}

const t = {
  ku: {
    title: 'Rûpel',
    switchLang: 'Soranî',
    mainFeed: 'Rûpela Sereke',
    newPostNav: 'Posta Nû',
    exploreNav: 'Keşf / Etîket',
    bookmarksNav: 'Tomarkirî',
    profileNav: 'Profîl',
    settingsNav: 'Mîheng',
    allTab: 'Hemû',
    followingTab: 'Şopandî',
    placeholder: 'Çi di mejiyê te de ye? Li vir binivîse... (mînak: #werzîş @rupel)',
    imagePlaceholder: 'Lînka wêneyî (Image URL - opsiyonel)...',
    searchPlaceholder: 'Li post, @nav an #etîketan bigere...',
    searchTabAll: 'Hemû',
    searchTabPeople: 'Mirov',
    searchTabPosts: 'Post',
    searchTabTags: 'Etîket',
    searchPeopleTitle: 'Mirov',
    searchTagsTitle: 'Etîket',
    searchPostsTitle: 'Post',
    searchTrending: 'Etîketên di rojevê de',
    searchPostWord: 'post',
    searchNoResults: 'Tiştek nehat dîtin.',
    searchHint: 'Nav, @bikarhêner an #etîket binivîse',
    searchMore: 'Bêtir',
    publish: 'Weşandin',
    loginBtn: 'Têkeve',
    logoutBtn: 'Derketin',
    registerBtn: 'Tomar bibe',
    registerTitle: 'Hesabekî Nû Veke',
    loginTitle: 'Têkeve Hesabê Xwe',
    fullNameLabel: 'Navê te',
    usernameLabel: 'Navê bikarhêner (@username)',
    emailLabel: 'E-Mail',
    passwordLabel: 'Şîfre',
    emailPlaceholder: 'E-Mail...',
    passPlaceholder: 'Şîfre (Password - herî kêm 8 tîp)...',
    loginPrompt: 'Ji bo weşandinê pêwîst e tu têkevî hesabê xwe.',
    hasAccount: 'Gelo hesabê te heye? Têkeviyê',
    noAccount: 'Hesabê te nîne? Xwe tomar bike',
    noPosts: 'Hîn ti post nehatine weşandin.',
    noFollowingPosts: 'Kesên tu dişopînî hîn ti post neweşandine.',
    noTagPosts: 'Ji bo vê lêgerînê ti post nehatin dîtin.',
    noUserPosts: 'Vî bikarhênerî hîn ti post neweşandiye.',
    noSavedPosts: 'Hîn ti post nehatine tomarkirin.',
    editProfile: 'Biguherîne',
    editProfileTitle: 'Profîla Xwe Biguherîne',
    bioLabel: 'Jînenîgarî (Bio)',
    locationLabel: 'Cih',
    avatarLabel: 'Lînka Wêneyê Profîlê (Avatar URL)',
    uploadPostImage: 'Wêneyî ji cîhazê bar bike',
    uploadAvatarImage: 'Wêneyê profîlê ji cîhazê bar bike',
    uploadingLabel: 'Tê barkirin...',
    cancel: 'Betal bike',
    save: 'Tomar bike',
    deleteConfirm: 'Tu dixwazî vê postê jê bibî?',
    deleteCommentConfirm: 'Tu dixwazî vê şîroveyê jê bibî?',
    defaultBio: 'Hîn jînenîgarî nehatiye nivîsandin.',
    userPostsTitle: 'Postên Profîlê',
    savedPostsTitle: 'Postên Tomarkirî',
    backToFeed: 'Vegere Rûpela Sereke',
    settingsTitle: 'Mîheng',
    interfaceLangLabel: 'Zaravayê Rûpelê',
    interfaceLangDesc: 'Kurmancî (Sereke) / Soranî (Tê tomarkirin)',
    themeLabel: 'Dîmen',
    themeDesc: 'Moda tarî / ronî',
    themeLight: 'Moda ronî',
    themeDark: 'Moda tarî',
    defaultUser: 'Bikarhêner',
    followBtn: 'Bişopîne',
    followingBtn: 'Tê şopandin',
    followersLabel: 'Şopîner',
    followingLabel: 'Şopandî',
    postsCountLabel: 'Post',
    repostBtn: 'Ji nû ve biweşîne',
    repostedBadge: 'Ji nû ve hat weşandin ji',
    commentPlaceholder: 'Şîroveyekê binivîse...',
    commentSend: 'Bişîne',
    noComments: 'Hîn ti şîrove nehatine nivîsandin.',
    notificationsTitle: 'Agahdarî',
    noNotifications: 'Hîn ti agahdarî nînin.',
    notifMore: 'Bêtir nîşan bide',
    notifNew: 'Nû',
    likersTitle: 'Kî eciband',
    likersEmpty: 'Hîn kes bi nav neciband.',
    likersOlder: 'Like-yên berê (bê nav)',
    notifLike: 'postek eciband',
    notifComment: 'şîrove li ser postê kir',
    notifRepost: 'postek ji nû ve weşand',
    notifFollow: 'dest bi şopandina te kir',
    noFollowList: 'Hîn ti kes tune.',
    flSearch: 'Bigere...',
    flNewest: 'Nûtirîn',
    flOldest: 'Kevintirîn',
    flNoMatch: 'Tiştek nehat dîtin.',
    sbBadgeActive: 'Çalak',
    sbBadgeNew: 'Nûhatî',
    sbProfile: 'Rûpela min',
    sbAccount: 'Hesab',
    sbLangTranslate: 'Zarave û Alfabe',
    stLangSub: 'Zaraveya pergalê û alfabeya nivîsan',
    stSysDialect: 'Zaraveya pergalê',
    stSysDialectHint: 'Menû û bişkok bi vê zaravê xuya dibin.',
    stScriptHint: 'Post û şîrove bi alfabeya te xuya dibin. Nivîsa eslî di bin her nivîsê de dimîne.',
    sbFeedPrefs: 'Tercîhên Feedê',
    sbBlocked: 'Lîsteya Astengkirinê',
    sbLightMode: 'Moda Ronî',
    sbPrivacy: 'Parastina Nehêniyê',
    sbHelp: 'Navenda Alîkariyê',
    sbTerms: 'Şertên Xizmetê',
    sbCookies: 'Cookies',
    sbLogout: 'Derkeve',
    pcAgoNow: 'niha',
    pcAgoMin: 'deqe berê',
    pcAgoHour: 'saet berê',
    pcAgoDay: 'roj berê',
    pcLangKu: 'Kurmancî',
    pcLangSo: 'Soranî',
    pcQuote: 'Jêgirtin',
    pcTranslateSo: 'Bi alfabeya Erebî bixwîne',
    pcTranslateKu: 'Bi alfabeya Latînî bixwîne',
    pcScriptBack: 'Nivîsa eslî',
    pcScriptNote: 'Veguhastina alfabeyê ye, ne werger e. Nêzîk e.',
    pcShareImage: 'Wekî wêne parve bike',
    pcShareImageFail: 'Wêne nehat çêkirin.',
    pcDownload: 'Wêneyê daxe',
    pcDownloadFail: 'Wêne nehat daxistin.',
    pcShareLink: 'Girêdanê parve bike',
    pcShareFeed: 'Wêne · Feed',
    pcShareStory: 'Wêne · Story',
    pcStreakDays: 'roj li pey hev',
    wfBlocked: 'Ev nivîs peyvek dihewîne ku li vir nayê pejirandin. Ji kerema xwe wê biguherîne.',
    comNav: 'Komele',
    comTitle: 'Komele',
    comHint: 'Beşdarî komeleyekê bibe, bi vê navê post binivîse û heval bibîne. Bitikîne ser komeleyê da ku postên wê bibînî.',
    comKindCity: 'Bajar û parêzgeh',
    comKindAbroad: 'Welatên din',
    comSearch: 'Li komeleyê bigere…',
    comKindTopic: 'Mijar',
    comJoin: 'Beşdar bibe',
    comLeave: 'Derkeve',
    comMembers: 'endam',
    comPostIn: 'Biweşîne li:',
    pcEditProfile: 'Profîlê biguherîne',
    pcChangeCover: 'Berge biguherîne',
    pcCoverLabel: 'Wêneyê berge',
    cropZoom: 'Nêzîk bike',
    cropHint: 'Wêneyê bikişîne da ku cih bigire, û bi slider an du tilî mezin bike.',
    pcCopyLink: 'Lînka profîlê kopî bike',
    pcShowSuggested: 'Kesên Pêşniyarkirî nîşan bide',
    pcHideSuggested: 'Kesên Pêşniyarkirî veşêre',
    pcMute: 'Bêdeng bike',
    pcBlock: 'Asteng bike',
    pcReport: 'Gilî bike',
    modBack: 'Vegere',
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
    modReportSent: 'Spas. Giliyê te hat standin û wê were nirxandin.',
    modRsAbuse: 'Zordarî an bêrêzî',
    modRsSpam: 'Spam, xapandin an agahiya şaş',
    modRsImpersonation: 'Xwe wekî kesekî din nîşan dan, an hejmara (Hesab) sexte',
    modRsInappropriate: 'Naveroka ne guncav',
    modRsChild: 'Pirsgirêk bi kesekî bin 18 salî ve',
    modRsViolence: 'Tundî, naveroka tirsnak an gef',
    modRsOther: 'Sedemek din',
    modRsHate: 'Gotara kîn û cudakarî',
    modRsSelfHarm: 'Xwekujî an xwe birîndarkirin',
    modRsIllegal: 'Firotin an reklamkirina tiştên qedexe, an çalakiya ne yasayî',
    modReportDanger: 'Ger kesek di xetereyeke zû de be, bangî alîkariya acîl bike û li benda ragihandinê nemîne.',
    modReadMore: 'Bêtir bixwîne...',
    modShowLess: 'Kêmtir',
    cmSortNew: 'Nûtirîn',
    cmSortOld: 'Kevintirîn',
    cmReply: 'Bersiv bide',
    cmReplyShort: 'Bersiv',
    pcReportShort: 'Gilî',
    cmReplyTo: 'Bersiv ji bo',
    cmReplyCancel: 'Betal bike',
    cmRepliesWord: 'bersiv',
    cmHideReplies: 'Bersivan veşêre',
    ppTitle: 'Nivîs',
    ppNotFound: 'Ev nivîs nehat dîtin an nayê nîşandan.',
    ppShare: 'Lînkê kopî bike',
    cpImage: 'Wêne',
    cpAspOrig: 'Resen',
    cpTooBig: 'Wêne pir mezin e (herî zêde 5MB piştî pêçandinê).',
    cpQuote: 'Jêgirtin',
    cpQuotePick: 'Ji nivîsên tomarkirî hilbijêre',
    cpNoSaved: 'Nivîsa te ya tomarkirî tune ye.',
    cpPlace: 'Cih',
    cpPlacePick: 'Cihek hilbijêre',
    cpPlaceSearch: 'Li bajar an gundek bigere...',
    cpPlaceUse: 'Bi kar bîne',
    cpPlaceMine: 'Cihê min yê niha',
    cpPlaceFail: 'Nikarî cih nas bike.',
    cpPlaceDenied: 'Destûra cih nehat dayîn.',
    cpPoll: 'Dengdan',
    stkTitle: 'Stîker',
    cpPollOpt: 'Vebijêrk',
    cpPollAdd: 'Vebijêrkek zêde bike',
    cpDay: 'roj',
    cpPollVotes: 'deng',
    cpPollEnded: 'Dengdan qediya',
    cpPollLeft: 'maye',
    cpPollNeed: 'Herî kêm du vebijêrkan binivîse.',
    rzTitle: 'Rêz',
    rzAdd: 'Beşek zêde bike',
    rzPlaceholder: 'Beşa din binivîse...',
    rzPart: 'Beş',
    pmEdit: 'Sererast bike',
    pmDelete: 'Jê bibe',
    stAccount: 'Hejmara min',
    stContent: 'Hilbijartina Naverokê',
    stNotif: 'Agahdarî',
    stBijare: 'Hesabên Bijare',
    stAccSub: 'Agahî û ewlehiya hejmara te',
    stContentSub: 'Tu çi dibînî, te diyar bike',
    stNotifSub: 'Kîjan agahdarî ji te re werin',
    stIdentity: 'Nasname',
    stEditProfile: 'Profîlê sererast bike',
    stLogin: 'Têkeve',
    stEmail: 'E-Mail',
    stProvider: 'Awayê têketinê',
    stPassword: 'Şîfreyê biguhere',
    stPass1: 'Şîfreya nû',
    stPass2: 'Şîfreyê dubare bike',
    stPassShort: 'Şîfre herî kêm 8 tîp be.',
    stPassMismatch: 'Şîfre li hev nakin.',
    stPassDone: 'Şîfre hate guhertin.',
    stEmailChange: 'Biguherîne',
    stEmailNew: 'E-Maila nû',
    stEmailHint: 'Girêdanek ji bo pejirandinê tê şandin. Heta tu pê nekî, E-Mail nayê guhertin.',
    stEmailSent: 'Girêdana pejirandinê hat şandin. E-Mailên xwe kontrol bike.',
    stEmailInvalid: 'E-Mail nederbasdar e.',
    stEmailSame: 'Ev E-Mail ya te ya heyî ye.',
    stEmailTaken: 'Ev E-Mail jixwe tê bikaranîn.',
    stSignOutAll: 'Ji hemû amûran derkeve',
    stSignOutAllHint: 'Eger te amûrek winda kir.',
    stSignOutAllConfirm: 'Tu dixwazî ji hemû amûran derkevî?',
    stMyData: 'Datayên min',
    stDownload: 'Datayê xwe daxe',
    stDaxe: 'Daxe',
    stDownloadHint: 'Post, bersiv û lîsteyên te di pelek JSON de.',
    stDialect: 'Zaravayê postan',
    stAll: 'Hemû',
    stHideLinks: 'Postên bi lînk veşêre',
    stHideBots: 'Postên botan veşêre 🤖',
    botChip: 'Bot',
    feedCaughtUp: 'Te hemû postên nû dîtin',
    feedPopular: 'Postên ku herî zêde bal kişandin',
    feedHiddenByPrefs: '{n} post ji ber mîhengên naverokê veşartî ne',
    feedChangePrefs: 'Mîhengan biguherîne',
    stMuted: 'Peyvên bêdeng',
    stMutedHint: 'Postên ku van peyvan tê de hene nayên nîşandan.',
    stMutedAdd: 'Peyvek an #etîket',
    stHomeTab: 'Rûpela destpêkê',
    stFontSize: 'Mezinahiya nivîsê',
    stSmall: 'Biçûk',
    stMid: 'Navîn',
    stLarge: 'Mezin',
    stShowTranslate: 'Bişkoka alfabeyê nîşan bide',
    stScript: 'Alfabeya nivîsan',
    stScriptOff: 'Wekî nivîsî',
    stScriptLatin: 'Latînî',
    stScriptArabic: 'Erebî',
    wnRow: 'Nûjenî li Rûpelê',
    wnTitle: 'Nûjenî li Rûpelê',
    wnSub: 'Me çend tiştên nû zêde kirin',
    wnOk: 'Baş e',
    ftTitle: 'Stranekê bi lêgerîna navê wê zêde bike',
    ftSub: 'Taybetmendiyeke nû li Rûpelê',
    ftS1: 'Îkona vîdyoyê bitikîne',
    ftC1: 'Di qutiya nivîsandina postê de îkona vîdyoyê bitikîne.',
    ftS2: 'Navê stranê binivîse',
    ftC2: 'Navê stranê binivîse, an lînkekê bixe. Encam li jêr xuya dibin.',
    ftS3: 'Berî weşandinê guhdarî bike',
    ftC3: 'Bi tikandina bişkoka zer, stran lê dide.',
    ftS4: 'Biweşîne',
    ftC4: 'Piştî weşandinê, stran wekî vîdyoyê di postê de lê dide.',
    ftNote: 'Lînkên TikTok, Instagram, Facebook û YouTube jî dixebitin.',
    ftNext: 'Pêş',
    ftBack: 'Paş',
    wn1T: 'Alfabeya xwe hilbijêre',
    wn1B: 'Di Mîhengan de hilbijêre ku nivîs bi Latînî an bi Erebî xuya bibin.',
    wn2T: 'Postên xweşiktir',
    wn2B: 'Nivîs û şîrove li ser tevahiya rûpelê, û serê hemû postan yeksan e.',
    wn3T: 'Ji nû ve weşandin di çarçoveyê de',
    wn3B: 'Post bi wêne û navê xwediyê wê tê dîtin, û jimara ji nû ve weşandinê xuya dibe.',
    wn4T: 'Lîsteya şopîneran',
    wn4B: 'Wêne û nav, lêgerîn, û rêzkirina nûtirîn an kevintirîn.',
    stBijareHint: 'Postên wan di serê feedê de têne nîşandan.',
    stBijareUnit: 'hesab',
    stBijareEmpty: 'Hîn hesabek bijare tune.',
    stBijareSearch: 'Bi nav an @nav bigere',
    stBijareSug: 'Pêşniyar',
    stBijareMax: 'Tu dikarî herî zêde 50 hesab bijare bikî.',
    stRemove: 'Rake',
    stAdd: 'Zêde bike',
    stNHint: 'Tenê ew agahdarî tên ku tu hilbijêrî.',
    stNLike: 'Hezkirin',
    stNComment: 'Bersiv',
    stNRepost: 'Nivîsa dubare',
    stNFollow: 'Şopînerên nû',
    stNPush: 'Agahdariya li ser amûrê',
    stSoon: 'Zû tê',
    pushBannerTitle: 'Dixwazî dema kesek hez dike, bersiv dide an te dişopîne agahdarî were?',
    pushBannerYes: 'Çalak bike',
    noticeMore: 'Zêdetir',
    banMsg: 'Hesabê te hatiye sekinandin; tu tenê dikarî bixwînî.',
    banUntil: 'Heta {date}',
    banForever: 'Bi domdarî',
    adLabel: 'Sponsor',
    promoLabel: 'Pêşxistî',
    reportFailed: 'Ragihandin neçû. Ji kerema xwe dûbare biceribîne.',
    modTitle: 'Peyama rêveberiyê',
    modPostRemoved: 'Nivîsa te ji ber binpêkirina rêbazên civakê hat rakirin.',
    modCommentRemoved: 'Şîroveya te ji ber binpêkirina rêbazên civakê hat rakirin.',
    modReportedPost: 'Nivîsa te hat ragihandin. Ji kerema xwe rêbazên civakê bişopîne; ger binpêkirin hebe dê were rakirin.',
    modReportedComment: 'Şîroveya te hat ragihandin. Ji kerema xwe rêbazên civakê bişopîne; ger binpêkirin hebe dê were rakirin.',
    modReportedAccount: 'Ajimêra te hat ragihandin. Ji kerema xwe rêbazên civakê bişopîne.',
    modVerifiedGranted: 'Pîroz be! Hejmara te hat piştrastkirin û nîşana zêrîn wergirt.',
    modVerifiedRevoked: 'Nîşana piştrastkirinê ji hejmara te hat standin.',
    officialChip: 'Fermî',
    verInfoVerified: 'Ev hejmar ji aliyê Rûpelê ve hatiye piştrastkirin.',
    verInfoOfficial: 'Ev hejmara fermî ya Rûpelê ye.',
    verInfoFounder: 'Ev hejmara damezrînerê Rûpelê ye.',
    founderTag: 'Damezrîner',
    friendTag: 'Hevalê Rûpelê',
    verInfoClose: 'Baş e',
    modReason: 'Sedem',
    modR_abuse: 'Zordarî an bêrêzî',
    modR_spam: 'Spam, xapandin an agahiya şaş',
    modR_impersonation: 'Xwe wekî kesekî din nîşan dan, an hejmara sexte',
    modR_inappropriate: 'Naveroka ne guncav',
    modR_child_safety: 'Pirsgirêk bi kesekî bin 18 salî ve',
    modR_violence: 'Tundî, naveroka tirsnak an gef',
    modR_other: 'Sedemek din',
    modR_hate: 'Gotara kîn û cudakarî',
    modR_self_harm: 'Xwekujî an xwe birîndarkirin',
    modR_illegal: 'Firotin an reklamkirina tiştên qedexe, an çalakiya ne yasayî',
    adminReportsChip: 'Ragihandinên nû: {n} — panelê veke',
    signupsClosed: 'Tomarkirina hesabên nû demkî girtî ye.',
    signupFail: 'Tomarkirin nehat kirin. Ji kerema xwe piştî demekê dîsa biceribîne.',
    appBannerTitle: 'Rûpelê wekî Application li ser Android dakêşîne: zûtir e û bêyî geroker dixebite.',
    appBannerYes: 'Dakêşe',
    pushBannerLater: 'Ne niha',
    onbTitle: 'Dest pê bike: 4 gav di Rûpelê de',
    onbS0: 'Wêne û navê xwe temam bike',
    onbS1: 'Silavekê bide: yekê bi dil bike, bersiv bide an xwe bide nasîn',
    onbS1Btn: 'Xwe bide nasîn',
    onbHello: 'Silav, ez nû me li Rûpelê 🌿',
    wzProfileTitle: 'Profîla xwe saz bike',
    wzProfileSub: 'Wêne û nav alîkar in ku kesên din te nas bikin.',
    wzPhoto: 'Wêne hilbijêre',
    wzFollowTitle: 'Kesan bişopîne',
    wzFollowSub: 'Herî kêm 3 kesan hilbijêre ku rûpela te tijî bibe.',
    wzPostTitle: 'Silavekê bide',
    wzPostSub: 'Bijarte ye. Tu dikarî nivîsê biguherînî.',
    wzPostBtn: 'Biweşîne',
    wzNotifTitle: 'Agahdarî',
    wzNotifSub: 'Bizanibe gava kesek bersiv dide an te dişopîne.',
    wzDone: 'Biqede',
    wzVerifySub: 'Me lînkek şand E-Maila te. Li ser lînka di E-Mailê de bitikîne, paşê vegere vir. Eger nehat, peldanka Spam jî binêre.',
    onbS2: 'Herî kêm 3 kesan bişopîne',
    onbS3: 'Agahdariyan çalak bike',
    onbS3Btn: 'Çalak bike',
    onbIos: 'Li ser iPhone: Safari → Share ⎙ → Add to Home Screen',
    onbHide: 'Veşêre',
    regAgree1: 'Ez',
    regTermsLink: 'Şertan',
    regAnd: 'û',
    regPrivacyLink: 'Parastina Nehêniyê',
    regAgree2: 'qebûl dikim û temenê min 14 sal an jortir e.',
    regTermsReq: 'Ji bo berdewamiyê divê tu Şert û Parastina Nehêniyê qebûl bikî.',
    regDigest: 'Dixwazim kurteya hefteyî bi E-Mail bistînim (bijarte; her gav dikarî betal bikî).',
    iosHintTitle: 'Ji bo agahdariyan, Rûpelê wekî Application saz bike: Safari → Share ⎙ → Add to Home Screen',
    iosHintSteps: '',
    stPushBlocked: 'Hatiye astengkirin',
    stPushDenied: 'Di mîhengên geroka xwe de destûra agahdariyan veke.',
    stNWhat: 'Kîjan agahdarî',
    stNHow: 'Çawa',
    stDanger: 'Cihê metirsîdar',
    stApp: 'Application',
    stAppHint: 'Rûpelê wekî Application saz bike',
    stAppOpen: 'Veke',
    stHelp: 'Alîkarî',
    stHelpHint: 'Pirsên pir tên pirsîn û pêwendî',
    stDeactivate: 'Hejmara min demkî veşêre',
    stDeactivateHint: 'Post û rûpela te ji kesî re nayên nîşandan. Dema vegerî, her tişt wekî xwe ye.',
    stDuration: 'Ji bo çend roj?',
    st7days: '7 roj',
    st30days: '30 roj',
    stPickDate: 'Dîrokek hilbijêre',
    stHideUntil: 'Heta',
    stHideConfirm: 'Veşêre',
    stHiddenDone: 'Hejmara te hate veşartin.',
    stDelete: 'Hejmara min jê bibe',
    stDeleteHint: 'Hejmara te 14 rojan tê veşartin. Eger di nav wê demê de venegerî, hejmar û hemû datayên te bi her tim têne jêbirin. Vegera te di vê demê de jêbirinê betal dike.',
    stDeleteType: 'Ji bo erêkirinê navê bikarhêner binivîse:',
    drTitle: 'Berî ku tu biçî',
    drSub: 'Ev bijarte ye. Bersiva te alîkariya me dike ku em Rûpelê baştir bikin.',
    drNothing: 'Min tiştekî balkêş nedît',
    drNoone: 'Li vir kesî nas nakim',
    drUnclear: 'Min fêm nekir ka ew çawa dixebite',
    drEmail: 'Piştrastkirina E-Mailê zehmet bû',
    drPrivacy: 'Li ser parastina Taybetmediya xwe nîgeran im',
    drMistake: 'Min ew bi şaşî vekir / hesabekî min ê din heye',
    drBreak: 'Tenê bêhnvedanê dixwazim',
    drTech: 'Pirsgirêkeke teknîkî',
    drOther: 'Sedemeke din',
    drOtherPh: 'Bi kurtî binivîse (bijarte)',
    drPause: 'Tenê bêhnvedan dixwazî? Hejmara xwe demkî veşêre û paşê vegere.',
    stDeleteConfirm: 'Jê bibe',
    stUserMismatch: 'Navê bikarhêner rast nîne.',
    stWelcomeBack: 'Bi xêr hatî vegerê!',
    stNotReady: 'Ev taybetî hîn nehatiye çalak kirin.',
    inviteFriends: 'Hevalên xwe vexwîne',
    inviteLimit: 'Hemû vexwendinên te hatine bikaranîn.',
    inviteMsg: 'Were Rûpelê — tora civakî ya kurdî!',
    inviteCopied: 'Lînk hat kopîkirin',
    inviteEmpty: 'Bi vexwendina hevalan dest pê bike',
    inviteStepHint: 'Rûpel bi hevalan xweştir e. Lînka xwe parve bike.',
    inviteShare: 'Parve bike',
    inviteSkip: 'Derbas bike',
    invitedBy: '{name} tu vexwendî Rûpelê',
    notifMention: 'behsa te kir',
    notifReply: 'bersiv da şîroveya te',
    notifCommentLike: 'şîroveya te hez kir',
    stNMention: 'Behskirin (@)',
    stNSound: 'Dengê agahdariyê (dema Rûpel vekirî ye)',
    stUsername: 'Navê bikarhêner',
    stUsernameHint: 'Tu dikarî her 30 rojan carekê biguherînî.',
    stUsernameNew: 'Navê nû',
    stUsernameRules: 'Tenê tîpên latînî, jimar, _ û . (3 heta 20)',
    stUsernameTaken: 'Ev nav hatiye girtin.',
    stUsernameInvalid: 'Nav ne derbasdar e.',
    stUsernameSame: 'Ev navê te yê heyî ye.',
    stUsernameSoon: 'Tu dikarî di {date} de dîsa biguherînî.',
    stUsernameDone: 'Navê bikarhêner hat guhertin.',
    stUsernameChange: 'Biguherîne',
    stPassCur: 'Şîfreya heyî',
    cfTitle: 'E-Maila xwe piştrast bike',
    cfBody: 'Hesabê te hat çêkirin. Me lînkek piştrastkirinê şand vir:',
    cfNeed: 'Heta tu E-Mailê piştrast nekî nikarî têkevî. Lînkê di E-Mailê de bitikîne, paşê vegere vir û têkeve.',
    cfSpam: 'E-Mail nehat? Peldanka Spam jî binêre.',
    cfResend: 'Lînkê dîsa bişîne',
    cfResent: 'Lînk dîsa hat şandin.',
    cfClose: 'Baş e',
    cfExists: 'Bi vê E-Mailê hesabek heye. Têkeviyê an jî şîfreyê ji bîr kir bitikîne.',
    evTitle: 'E-Maila xwe piştrast bike',
    evBody: 'Tu dikarî bixwînî, bigerî, hez bikî û kesan bişopînî. Ji bo nivîsandin û şîrovekirinê pêşî E-Maila xwe piştrast bike. Eger nekî, hesab di nav {d} rojan de tê jêbirin.',
    evBodyLate: 'Ji bo nivîsandin û bersivdanê, pêşî E-Maila xwe piştrast bike.',
    evBodyHours: 'Tu dikarî bixwînî, bigerî, hez bikî û kesan bişopînî. Ji bo nivîsandin û şîrovekirinê pêşî E-Maila xwe piştrast bike. Eger nekî, hesab di nav {h} saetan de tê jêbirin.',
    evBodyExpired: 'Tu dikarî bixwînî, bigerî, hez bikî û kesan bişopînî. Ji bo nivîsandin û şîrovekirinê pêşî E-Maila xwe piştrast bike. Mohleta te qediya, hesab di demek nêzîk de tê jêbirin.',
    evCodePh: 'Koda 6-hejmarî',
    evCheck: 'Piştrast bike',
    evSend: 'Lînkê bişîne',
    evResend: 'Dîsa bişîne',
    evSent: 'Lînk hat şandin. E-Mailê û peldanka Spam binêre, paşê lînkê bitikîne.',
    evBad: 'Kod şaş e.',
    evWait: 'Hinekî li bendê be, paşê dîsa biceribîne.',
    evDone: 'E-Mail hat piştrastkirin. Spas!',
    evLocked: 'Ji bo nivîsandin û şîrovekirinê pêşî E-Maila xwe piştrast bike.',
    rcCodeTitle: 'Koda ji E-Maila xwe binivîse',
    rcCodeHint: 'Me kodek 6-hejmarî şand E-Maila te. Wê li vir binivîse.',
    rcCodeBtn: 'Bidomîne',
    rcCodeBad: 'Kod şaş e an jî qediya. Ji nû ve bixwaze.',
    rcExpired: 'Lînka şîfreyê qediya an jî berê hatiye bikaranîn. Ji kerema xwe dîsa bixwaze (Şîfreyê ji bîr kir) û lînka nû di heman geroka ku tê de vedikî veke.',
    pwShow: 'Şîfreyê nîşan bide',
    pwHide: 'Şîfreyê veşêre',
    unRule: '3–20 tîp: a–z, 0–9, _ û .',
    unTaken: 'Ev nav hatiye girtin',
    unFree: 'Ev nav vala ye',
    stPassWrong: 'Şîfreya heyî şaş e.',
    stForgot: 'Şîfre ji bîr kir?',
    stResetSent: 'Lînk hat şandin. E-Maila xwe kontrol bike.',
    stEnterEmail: 'Pêşî E-Mailê binivîse.',
    stRecoverTitle: 'Şîfreya nû diyar bike',
    stInterests: 'Mijarên min',
    stInterestsHint: 'Mijarên ku ji te re xweş in hilbijêre.',
    stNext: 'Pêşve',
    stSkip: 'Niha derbas bike',
    stFinish: 'Tomar bibe',
    rzCount: 'beş',
    rzOpen: 'Rêzê bixwîne',
    rzNeed: 'Divê her beşê rêzê nivîs hebe.',
    rzMoreImg: 'Wêneyên din',
    cpNewPost: 'Nivîsa nû',
    pcFavAdd: 'Bijare',
    pcFavOn: 'Di bijareyan de ye',
    pcFavSqlHint: 'Tabloya favorite_accounts di databasê de tune ye. SQL-ya favorites.sql bimeşîne.',
    pcLinkCopied: 'Lînk hat kopîkirin',
    sdTitle: 'Hesabê te hat çêkirin',
    accountGone: 'Hesabê te nehat dîtin',
    sdBody: 'Me E-Mailek ji te re şand. Li ser lînka di wê de bitikîne da ku E-Maila xwe piştrast bikî. Heta wê demê tu dikarî bixwînî, hez bikî û kesan bişopînî, lê nikarî binivîsî an şîrove bikî. Eger tu E-Mailê nabînî, peldanka spam binêre.',
    sdBtn: 'Baş e',
    pcLinkCopiedPaste: 'Girêdan hat kopîkirin. Di nivîsa postê de bixe.',
    pcShare: 'Parve bike',
    pcTabPosts: 'Post',
    pcTabMedia: 'Mediya',
    pcTabReplies: 'Bersiv',
    pcReplyingTo: 'Bersiv ji bo',
    pcNoReplies: 'Vî bikarhênerî hîn bersiv nedaye.',
    pcTabSaved: 'Tomarkirî',
    pcTierNew: 'Nûhatî',
    pcTierActive: 'Çalak',
    pcTierInfluencer: 'Bandor',
    pcCoverSqlHint: 'Stûna cover_url di databasê de tune ye. SQL-ya cover_column.sql bimeşîne.',
    suggestedTitle: 'Kesên ku dibe ku tu bişopînî',
    suggestedMutual: '{count} şopînerên hevpar',
    error: 'Çewtiyek çêbû: ',
  },
  so: {
    title: 'Rûpel',
    switchLang: 'Kurmancî',
    mainFeed: 'پەڕەی سەرەکی',
    newPostNav: 'بابەتی نوێ',
    exploreNav: 'گەڕان و هاشتاگ',
    bookmarksNav: 'پاشەکەوتکراوەکان',
    profileNav: 'پڕۆفایل',
    settingsNav: 'ڕێکخستنەکان',
    allTab: 'هەمووی',
    followingTab: 'شوێنکەوتووەکان',
    placeholder: 'چی لە مێشکتدایە؟ لێرە بنووسە... (بۆ نموونە: #وەرزش @rupel)',
    imagePlaceholder: 'بەستەری وێنە (Image URL - ئارەزوومەندانە)...',
    searchPlaceholder: 'گەڕان لە بابەت، @ناو یان #هاشتاگەکان...',
    searchTabAll: 'هەموو',
    searchTabPeople: 'کەسەکان',
    searchTabPosts: 'بابەتەکان',
    searchTabTags: 'هاشتاگەکان',
    searchPeopleTitle: 'کەسەکان',
    searchTagsTitle: 'هاشتاگەکان',
    searchPostsTitle: 'بابەتەکان',
    searchTrending: 'هاشتاگە باوەکان',
    searchPostWord: 'بابەت',
    searchNoResults: 'هیچ شتێک نەدۆزرایەوە.',
    searchHint: 'ناو، @بەکارهێنەر یان #هاشتاگ بنووسە',
    searchMore: 'زیاتر',
    publish: 'بڵاوکردنەوە',
    loginBtn: 'چوونەژوورەوە',
    logoutBtn: 'دەرچوون',
    registerBtn: 'خۆتۆمارکردن',
    registerTitle: 'دروستکردنی هەژماری نوێ',
    loginTitle: 'چوونەژوورەوە بۆ هەژمارەکەت',
    fullNameLabel: 'ناوی تەواو',
    usernameLabel: 'ناوی بەکارهێنەر (@username)',
    emailLabel: 'ئیمەیڵ',
    passwordLabel: 'وشەی نهێنی',
    emailPlaceholder: 'ئیمەیڵ (E-Mail)...',
    passPlaceholder: 'وشەی نهێنی (لایکەم ٨ پیت)...',
    loginPrompt: 'بۆ بڵاوکردنەوەی بابەت پێویستە سەرەتا بچیتە ژوورەوە.',
    hasAccount: 'هەژمارت هەیە؟ بچۆ ژوورەوە',
    noAccount: 'هەژمارت نییە؟ خۆت تۆمار بکە',
    noPosts: 'هێشتا هیچ بابەتێک بڵاونەکراوەتەوە.',
    noFollowingPosts: 'ئەوانەی شوێنیان کەوتوویت هێشتا بابەتیان بڵاونەکردووەتەوە.',
    noTagPosts: 'هیچ بابەتێک بۆ ئەم گەڕانە نەدۆزرایەوە.',
    noUserPosts: 'ئەم بەکارهێنەرە هێشتا هیچ بابەتێکی بڵاونەکردووەتەوە.',
    noSavedPosts: 'هێشتا هیچ بابەتێک پاشەکەوت نەکراوە.',
    editProfile: 'دەستکاری',
    editProfileTitle: 'دەستکاریکردنی پڕۆفایل',
    bioLabel: 'ژیاننامە (Bio)',
    locationLabel: 'شوێن',
    avatarLabel: 'بەستەری وێنەی پڕۆفایل (Avatar URL)',
    uploadPostImage: 'وێنە لە ئامێرەکەوە بار بکە',
    uploadAvatarImage: 'وێنەی پڕۆفایل لە ئامێرەکەوە بار بکە',
    uploadingLabel: 'بار دەکرێت...',
    cancel: 'هەڵوەشاندنەوە',
    save: 'پاشەکەوتکردن',
    deleteConfirm: 'دڵنیایت دەتەوێت ئەم بابەتە بسڕیتەوە؟',
    deleteCommentConfirm: 'دڵنیایت دەتەوێت ئەم کۆمێنتە بسڕیتەوە؟',
    defaultBio: 'هێشتا ژیاننامە نەنووسراوە.',
    userPostsTitle: 'بابەتەکانی پڕۆفایل',
    savedPostsTitle: 'بابەتە پاشەکەوتکراوەکان',
    backToFeed: 'گەڕانەوە بۆ پەڕەی سەرەکی',
    settingsTitle: 'ڕێکخستنەکان',
    interfaceLangLabel: 'شێوەزاری ڕووکار',
    interfaceLangDesc: 'کورمانجی (سەرەکی) / سۆرانی (پاشەکەوت دەکرێت)',
    themeLabel: 'ڕەنگی ڕووکار',
    themeDesc: 'تاریک / ڕووناک',
    themeLight: 'ڕووناک',
    themeDark: 'تاریک',
    defaultUser: 'بەکارهێنەر',
    followBtn: 'شوێنکەوتن',
    followingBtn: 'شوێنکەوتوو',
    followersLabel: 'شوێنکەوتووان',
    followingLabel: 'شوێنکەوتووەکان',
    postsCountLabel: 'بابەت',
    repostBtn: 'دووبارە بڵاوکردنەوە',
    repostedBadge: 'دووبارە بڵاوکرایەوە لە',
    commentPlaceholder: 'کۆمێنتێک بنووسە...',
    commentSend: 'ناردن',
    noComments: 'هێشتا هیچ کۆمێنتێک نەنووسراوە.',
    notificationsTitle: 'ئاگادارکردنەوەکان',
    noNotifications: 'هیچ ئاگادارکردنەوەیەک نییە.',
    notifMore: 'زیاتر پیشان بدە',
    notifNew: 'نوێ',
    likersTitle: 'کێ بەدڵی بوو',
    likersEmpty: 'هێشتا کەس بە ناو بەدڵی نەبووە.',
    likersOlder: 'بەدڵکردنە کۆنەکان (بێ ناو)',
    notifLike: 'بابەتێکی بەدڵ بوو',
    notifComment: 'کۆمێنتی لەسەر بابەتێک نووسی',
    notifRepost: 'بابەتێکی دووبارە بڵاوکردەوە',
    notifFollow: 'دەستی کرد بە شوێنکەوتنت',
    noFollowList: 'هیچ کەسێک نییە.',
    flSearch: 'بگەڕێ...',
    flNewest: 'نوێترین',
    flOldest: 'کۆنترین',
    flNoMatch: 'هیچ شتێک نەدۆزرایەوە.',
    sbBadgeActive: 'چالاک',
    sbBadgeNew: 'نوێ',
    sbProfile: 'ڕووپەلی من',
    sbAccount: 'هەژمار',
    sbLangTranslate: 'شێوەزار و ئەلفوبێ',
    stLangSub: 'شێوەزاری سیستەم و ئەلفوبێی نووسین',
    stSysDialect: 'شێوەزاری سیستەم',
    stSysDialectHint: 'مینیو و دوگمەکان بەم شێوەزارە دەردەکەون.',
    stScriptHint: 'پۆست و کۆمێنتەکان بە ئەلفوبێی تۆ دەردەکەون. نووسینی ڕەسەن لە ژێر هەر نووسینێک دەمێنێتەوە.',
    sbFeedPrefs: 'ڕێکخستنی فید',
    sbBlocked: 'لیستی بلۆککراوەکان',
    sbLightMode: 'دۆخی ڕووناک',
    sbPrivacy: 'پاراستنی تایبەتمەندی',
    sbHelp: 'ناوەندی یارمەتی',
    sbTerms: 'مەرجەکانی خزمەتگوزاری',
    sbCookies: 'کووکیز',
    sbLogout: 'دەرچوون',
    pcAgoNow: 'ئێستا',
    pcAgoMin: 'خولەک لەمەوبەر',
    pcAgoHour: 'کاتژمێر لەمەوبەر',
    pcAgoDay: 'ڕۆژ لەمەوبەر',
    pcLangKu: 'کرمانجی',
    pcLangSo: 'سۆرانی',
    pcQuote: 'وەرگیراو',
    pcTranslateSo: 'بە ئەلفوبێی عەرەبی بیخوێنەرەوە',
    pcTranslateKu: 'بە ئەلفوبێی لاتینی بیخوێنەرەوە',
    pcScriptBack: 'دەقی ڕەسەن',
    pcScriptNote: 'گۆڕینی ئەلفوبێیە، وەرگێڕان نییە. نزیکەیی دروستە.',
    pcShareImage: 'وەک وێنە هاوبەشی بکە',
    pcShareImageFail: 'نەتوانرا وێنە دروست بکرێت.',
    pcDownload: 'وێنە دابگرە',
    pcDownloadFail: 'نەتوانرا وێنە دابگیرێت.',
    pcShareLink: 'بەستەر هاوبەش بکە',
    pcShareFeed: 'وێنە · Feed',
    pcShareStory: 'وێنە · Story',
    pcStreakDays: 'ڕۆژ لەسەر یەک',
    wfBlocked: 'ئەم نووسینە وشەیەکی تێدایە کە لێرە ڕێگەپێنەدراوە. تکایە بیگۆڕە.',
    comNav: 'کۆمەڵەکان',
    comTitle: 'کۆمەڵەکان',
    comHint: 'بەشداری کۆمەڵەیەک بکە، بە ناوی ئەو کۆمەڵەیەوە پۆست بنووسە و هاوڕێ بدۆزەرەوە. لەسەر کۆمەڵەکە دابگرە بۆ بینینی پۆستەکانی.',
    comKindCity: 'شار و پارێزگاکان',
    comKindAbroad: 'وڵاتانی تر',
    comSearch: 'بگەڕێ بۆ کۆمەڵە…',
    comKindTopic: 'بابەت',
    comJoin: 'بەشداربە',
    comLeave: 'دەرچوون',
    comMembers: 'ئەندام',
    comPostIn: 'بڵاوی بکەرەوە لە:',
    pcEditProfile: 'دەستکاریکردنی پڕۆفایل',
    pcChangeCover: 'گۆڕینی وێنەی بەرگ',
    pcCoverLabel: 'وێنەی بەرگ',
    cropZoom: 'گەورەکردن',
    cropHint: 'وێنەکە ڕابکێشە بۆ شوێنگرتن، و بە سلایدەر یان دوو پەنجە گەورەی بکە.',
    pcCopyLink: 'کۆپیکردنی بەستەری پڕۆفایل',
    pcShowSuggested: 'پیشاندانی کەسانی پێشنیارکراو',
    pcHideSuggested: 'شاردنەوەی کەسانی پێشنیارکراو',
    pcMute: 'بێدەنگکردن',
    pcBlock: 'بلۆککردن',
    pcReport: 'ڕاپۆرتکردن',
    modBack: 'گەڕانەوە',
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
    modRsAbuse: 'ئازاردان، جنێودان یان سووکایەتیکردن',
    modRsSpam: 'سپام، فێڵ یان زانیاری هەڵە',
    modRsImpersonation: 'خۆکردن بە کەسێکی تر، یان هەژماری ساختە',
    modRsInappropriate: 'ناوەڕۆکی نەگونجاو',
    modRsChild: 'کێشە لەگەڵ کەسێکی خوار ١٨ ساڵ',
    modRsViolence: 'توندوتیژی، ناوەڕۆکی ترسناک یان هەڕەشە',
    modRsOther: 'هۆکارێکی تر',
    modRsHate: 'قسەی ڕق و جیاکاری',
    modRsSelfHarm: 'خۆکوشتن یان زیانگەیاندن بە خۆ',
    modRsIllegal: 'فرۆشتن یان ڕیکلامی شتی ڕێگەپێنەدراو، یان چالاکی نایاسایی',
    modReportDanger: 'ئەگەر کەسێک لە مەترسی یەکسەردایە، پەیوەندی بە فریاکەوتنی لەپێشەوە بکە و چاوەڕێی ڕاپۆرتەکە مەکە.',
    modReadMore: 'زیاتر بخوێنەوە...',
    modShowLess: 'کەمتر',
    cmSortNew: 'نوێترین',
    cmSortOld: 'کۆنترین',
    cmReply: 'وەڵام بدەوە',
    cmReplyShort: 'وەڵام',
    pcReportShort: 'ڕاپۆرت',
    cmReplyTo: 'وەڵام بۆ',
    cmReplyCancel: 'هەڵوەشاندنەوە',
    cmRepliesWord: 'وەڵام',
    cmHideReplies: 'شاردنەوەی وەڵامەکان',
    ppTitle: 'پۆست',
    ppNotFound: 'ئەم پۆستە نەدۆزرایەوە یان نیشان نادرێت.',
    ppShare: 'کۆپیکردنی بەستەر',
    cpImage: 'وێنە',
    cpAspOrig: 'ئەسڵی',
    cpTooBig: 'وێنەکە زۆر گەورەیە (زۆرترین ٥ مێگابایت دوای کەمکردنەوە).',
    cpQuote: 'وەرگرتن',
    cpQuotePick: 'لە پۆستە پاشەکەوتکراوەکان هەڵبژێرە',
    cpNoSaved: 'هیچ پۆستێکی پاشەکەوتکراوت نییە.',
    cpPlace: 'شوێن',
    cpPlacePick: 'شوێنێک هەڵبژێرە',
    cpPlaceSearch: 'بگەڕێ بۆ شار یان گوند...',
    cpPlaceUse: 'بەکاریبهێنە',
    cpPlaceMine: 'شوێنی ئێستای من',
    cpPlaceFail: 'نەتوانرا شوێن دیاری بکرێت.',
    cpPlaceDenied: 'ڕێگەپێدانی شوێن نەدرا.',
    cpPoll: 'دەنگدان',
    stkTitle: 'ستیکەر',
    cpPollOpt: 'هەڵبژاردە',
    cpPollAdd: 'هەڵبژاردەیەک زیاد بکە',
    cpDay: 'ڕۆژ',
    cpPollVotes: 'دەنگ',
    cpPollEnded: 'دەنگدان کۆتایی هات',
    cpPollLeft: 'ماوە',
    cpPollNeed: 'لانی کەم دوو هەڵبژاردە بنووسە.',
    rzTitle: 'ڕیز',
    rzAdd: 'بەشێک زیاد بکە',
    rzPlaceholder: 'بەشی داهاتوو بنووسە...',
    rzPart: 'بەش',
    pmEdit: 'دەستکاری',
    pmDelete: 'سڕینەوە',
    stAccount: 'هەژماری من',
    stContent: 'هەڵبژاردنی ناوەڕۆک',
    stNotif: 'ئاگادارکردنەوە',
    stBijare: 'هەژمارە بژاردەکان',
    stAccSub: 'زانیاری و پاراستنی هەژمارەکەت',
    stContentSub: 'خۆت دیاری بکە چی ببینیت',
    stNotifSub: 'کام ئاگادارکردنەوە بۆت بێت',
    stIdentity: 'ناسنامە',
    stEditProfile: 'دەستکاریکردنی پرۆفایل',
    stLogin: 'چوونەژوورەوە',
    stEmail: 'ئیمەیڵ',
    stProvider: 'شێوازی چوونەژوورەوە',
    stPassword: 'گۆڕینی وشەی نهێنی',
    stPass1: 'وشەی نهێنیی نوێ',
    stPass2: 'وشەی نهێنی دووبارە بکەرەوە',
    stPassShort: 'وشەی نهێنی دەبێت لانیکەم ٨ پیت بێت.',
    stPassMismatch: 'وشە نهێنییەکان یەک ناگرنەوە.',
    stPassDone: 'وشەی نهێنی گۆڕدرا.',
    stEmailChange: 'بیگۆڕە',
    stEmailNew: 'ئیمەیڵی نوێ',
    stEmailHint: 'بەستەرێک بۆ دووپاتکردنەوە دەنێردرێت. تا دایبگریت، ئیمەیڵەکە ناگۆڕدرێت.',
    stEmailSent: 'بەستەری دووپاتکردنەوە نێردرا. ئیمەیڵەکانت بپشکنە.',
    stEmailInvalid: 'ئیمەیڵەکە دروست نییە.',
    stEmailSame: 'ئەمە ئیمەیڵی ئێستای خۆتە.',
    stEmailTaken: 'ئەم ئیمەیڵە پێشتر بەکارهاتووە.',
    stSignOutAll: 'دەرچوون لە هەموو ئامێرەکان',
    stSignOutAllHint: 'ئەگەر ئامێرێکت ونکرد.',
    stSignOutAllConfirm: 'دەتەوێت لە هەموو ئامێرەکان بچیتە دەرەوە؟',
    stMyData: 'داتاکانم',
    stDownload: 'داتاکانم دابەزێنە',
    stDaxe: 'دابەزاندن',
    stDownloadHint: 'پۆست و وەڵام و لیستەکانت لە یەک فایلی JSON.',
    stDialect: 'شێوەزاری پۆستەکان',
    stAll: 'هەموو',
    stHideLinks: 'پۆستەکانی بەستەر بشارەوە',
    stHideBots: 'پۆستی بۆتەکان بشارەوە 🤖',
    botChip: 'بۆت',
    feedCaughtUp: 'هەموو پۆستە نوێکانت بینی',
    feedPopular: 'ئەو پۆستانەی زۆرترین سەرنجیان ڕاکێشا',
    feedHiddenByPrefs: '{n} پۆست بەهۆی ڕێکخستنەکانی ناوەڕۆکەوە شاراونەتەوە',
    feedChangePrefs: 'گۆڕینی ڕێکخستنەکان',
    stMuted: 'وشە بێدەنگکراوەکان',
    stMutedHint: 'ئەو پۆستانەی ئەم وشانەیان تێدایە نیشان نادرێن.',
    stMutedAdd: 'وشە یان #هاشتاگ',
    stHomeTab: 'پەڕەی سەرەتا',
    stFontSize: 'قەبارەی نووسین',
    stSmall: 'بچووک',
    stMid: 'ناوەند',
    stLarge: 'گەورە',
    stShowTranslate: 'دوگمەی ئەلفوبێ نیشان بدە',
    stScript: 'ئەلفوبێی نووسین',
    stScriptOff: 'وەک نووسراوە',
    stScriptLatin: 'لاتینی',
    stScriptArabic: 'عەرەبی',
    wnRow: 'نوێکارییەکان لە رووپەل',
    wnTitle: 'نوێکارییەکان لە رووپەل',
    wnSub: 'چەند شتێکی نوێمان زیاد کرد',
    wnOk: 'باشە',
    ftTitle: 'گۆرانییەک بە گەڕانی ناوەکەی زیاد بکە',
    ftSub: 'تایبەتمەندییەکی نوێ لە رووپەل',
    ftS1: 'لەسەر ئایکۆنی ڤیدیۆ دابگرە',
    ftC1: 'لە بەشی نووسینی بابەت، ئایکۆنی ڤیدیۆ دابگرە.',
    ftS2: 'ناوی گۆرانییەکە بنووسە',
    ftC2: 'ناوی گۆرانییەکە بنووسە یان لینکێک دابنێ. ئەنجامەکان لە خوارەوە دەردەکەون.',
    ftS3: 'پێش بڵاوکردنەوە گوێی لێ بگرە',
    ftC3: 'بە دابگرتنی دوگمەی زەرد، گۆرانییەکە دەست پێ دەکات.',
    ftS4: 'بڵاوی بکەرەوە',
    ftC4: 'دوای بڵاوکردنەوە، گۆرانییەکە وەک ڤیدیۆ لەناو بابەتەکەدا کار دەکات.',
    ftNote: 'لینکی TikTok، Instagram، Facebook و YouTube یش کار دەکەن.',
    ftNext: 'دواتر',
    ftBack: 'پێشوو',
    wn1T: 'ئەلفوبێی خۆت هەڵبژێرە',
    wn1B: 'لە ڕێکخستنەکان هەڵیبژێرە نووسینەکان بە لاتینی یان بە عەرەبی پیشان بدرێن.',
    wn2T: 'پۆستی جوانتر',
    wn2B: 'نووسین و کۆمێنتەکان لەسەر هەموو پانایی لاپەڕەکە دەردەکەون، و سەرەوەی هەموو پۆستەکان یەکسانە.',
    wn3T: 'دووبارە بڵاوکردنەوە لە چوارچێوەدا',
    wn3B: 'پۆستەکە بە وێنە و ناوی خاوەنەکەی دەبینرێت، و ژمارەی دووبارە بڵاوکردنەوەکان دیارە.',
    wn4T: 'لیستی شوێنکەوتووان',
    wn4B: 'وێنە و ناو، گەڕان، و ڕیزکردن بە نوێترین یان کۆنترین.',
    stBijareHint: 'پۆستەکانیان لە سەرەوەی فید نیشان دەدرێن.',
    stBijareUnit: 'هەژمار',
    stBijareEmpty: 'هێشتا هیچ هەژمارێکی بژاردە نییە.',
    stBijareSearch: 'بە ناو یان @ناو بگەڕێ',
    stBijareSug: 'پێشنیار',
    stBijareMax: 'دەتوانیت زۆرترین ٥٠ هەژمار بژێریت.',
    stRemove: 'لابردن',
    stAdd: 'زیادکردن',
    stNHint: 'تەنها ئەو ئاگادارکردنەوانە دێن کە تۆ هەڵیدەبژێریت.',
    stNLike: 'لایک',
    stNComment: 'وەڵام',
    stNRepost: 'دووبارەنووسینەوە',
    stNFollow: 'شوێنکەوتووی نوێ',
    stNPush: 'ئاگادارکردنەوە لەسەر ئامێر',
    stSoon: 'بەم زووانە',
    pushBannerTitle: 'دەتەوێت کاتێک کەسێک بەدڵی بوو، وەڵامی دایتەوە یان شوێنت کەوت ئاگادارت بکەینەوە؟',
    pushBannerYes: 'چالاک بکە',
    noticeMore: 'زیاتر',
    banMsg: 'هەژمارەکەت ڕاگیراوە؛ تەنها دەتوانیت بخوێنیتەوە.',
    banUntil: 'تا {date}',
    banForever: 'بە هەمیشەیی',
    adLabel: 'پاڵپشتکراو',
    promoLabel: 'پێشخراو',
    reportFailed: 'ڕاپۆرتەکە نەنێردرا. تکایە دووبارە هەوڵ بدەرەوە.',
    modTitle: 'پەیامی بەڕێوەبەرایەتی',
    modPostRemoved: 'پۆستەکەت لەبەر پێشێلکردنی یاساکانی کۆمەڵگا لابرا.',
    modCommentRemoved: 'کۆمێنتەکەت لەبەر پێشێلکردنی یاساکانی کۆمەڵگا لابرا.',
    modReportedPost: 'پۆستەکەت ڕاپۆرت کرا. تکایە یاساکانی کۆمەڵگا ڕەچاو بکە؛ ئەگەر پێشێلکاری هەبێت لادەبرێت.',
    modReportedComment: 'کۆمێنتەکەت ڕاپۆرت کرا. تکایە یاساکانی کۆمەڵگا ڕەچاو بکە؛ ئەگەر پێشێلکاری هەبێت لادەبرێت.',
    modReportedAccount: 'هەژمارەکەت ڕاپۆرت کرا. تکایە یاساکانی کۆمەڵگا ڕەچاو بکە.',
    modVerifiedGranted: 'پیرۆز بێت! هەژمارەکەت پشتڕاستکرایەوە و نیشانەی زێڕینی وەرگرت.',
    modVerifiedRevoked: 'نیشانەی پشتڕاستکردنەوە لە هەژمارەکەت لابرا.',
    officialChip: 'فەرمی',
    verInfoVerified: 'ئەم هەژمارە لەلایەن Rûpel ەوە پشتڕاستکراوەتەوە.',
    verInfoOfficial: 'ئەمە هەژماری فەرمیی Rûpel ە.',
    verInfoFounder: 'ئەمە هەژماری دامەزرێنەری Rûpel ە.',
    founderTag: 'دامەزرێنەر',
    friendTag: 'Hevalê Rûpelê',
    verInfoClose: 'باشە',
    modReason: 'هۆکار',
    modR_abuse: 'ئازاردان، جنێودان یان سووکایەتیکردن',
    modR_spam: 'سپام، فێڵ یان زانیاری هەڵە',
    modR_impersonation: 'خۆکردن بە کەسێکی تر، یان هەژماری ساختە',
    modR_inappropriate: 'ناوەڕۆکی نەگونجاو',
    modR_child_safety: 'کێشە لەگەڵ کەسێکی خوار ١٨ ساڵ',
    modR_violence: 'توندوتیژی، ناوەڕۆکی ترسناک یان هەڕەشە',
    modR_other: 'هۆکارێکی تر',
    modR_hate: 'قسەی ڕق و جیاکاری',
    modR_self_harm: 'خۆکوشتن یان زیانگەیاندن بە خۆ',
    modR_illegal: 'فرۆشتن یان ڕیکلامی شتی ڕێگەپێنەدراو، یان چالاکی نایاسایی',
    adminReportsChip: 'ڕاپۆرتی نوێ: {n} — پانێڵ بکەرەوە',
    signupsClosed: 'تۆمارکردنی هەژماری نوێ بە شێوەی کاتی داخراوە.',
    signupFail: 'تۆمارکردن سەرکەوتوو نەبوو. تکایە دوای ماوەیەک دیسان هەوڵبدەرەوە.',
    appBannerTitle: 'رووپەل وەک Application بۆ ئەندرۆید دابگرە: خێراترە و بەبێ وێبگەڕ کار دەکات.',
    appBannerYes: 'دایبگرە',
    pushBannerLater: 'ئێستا نا',
    onbTitle: 'دەستپێبکە: ٤ هەنگاو لە رووپەلدا',
    onbS0: 'وێنە و ناوی خۆت تەواو بکە',
    onbS1: 'سڵاو بکە: لایکێک بکە، وەڵام بدەرەوە یان خۆت بناسێنە',
    onbS1Btn: 'خۆت بناسێنە',
    onbHello: 'سڵاو، من نوێم لە رووپەل 🌿',
    wzProfileTitle: 'پڕۆفایلەکەت ڕێکبخە',
    wzProfileSub: 'وێنە و ناو یارمەتی خەڵک دەدات تۆ بناسنەوە.',
    wzPhoto: 'وێنە هەڵبژێرە',
    wzFollowTitle: 'کەسان بەدوابکەوە',
    wzFollowSub: 'لانی کەم ٣ کەس هەڵبژێرە تا لاپەڕەکەت پڕ ببێت.',
    wzPostTitle: 'سڵاوێک بکە',
    wzPostSub: 'ئارەزوومەندانەیە. دەتوانیت دەقەکە بگۆڕیت.',
    wzPostBtn: 'بڵاوی بکەرەوە',
    wzNotifTitle: 'ئاگادارکردنەوە',
    wzNotifSub: 'بزانە کاتێک کەسێک وەڵام دەداتەوە یان شوێنت دەکەوێت.',
    wzDone: 'تەواو',
    wzVerifySub: 'بەستەرێکمان بۆ ئیمەیڵەکەت نارد. کلیک لەسەر بەستەرەکەی ناو ئیمەیڵەکە بکە، پاشان بگەڕێوە ئێرە. ئەگەر نەگەیشت، فۆڵدەری Spam ببینە.',
    onbS2: 'لانی کەم ٣ کەس بەدوابکەوە',
    onbS3: 'ئاگادارکردنەوە چالاک بکە',
    onbS3Btn: 'چالاک بکە',
    onbIos: 'لە iPhone: Safari ← Share ⎙ ← Add to Home Screen',
    onbHide: 'بیشارەوە',
    regAgree1: 'ڕەزامەندم لەسەر',
    regTermsLink: 'مەرجەکان',
    regAnd: 'و',
    regPrivacyLink: 'تایبەتمەندی',
    regAgree2: '، و تەمەنم ١٤ ساڵ یان زیاترە.',
    regTermsReq: 'بۆ بەردەوامبوون دەبێت ڕەزامەندی لەسەر مەرج و تایبەتمەندی بدەیت.',
    regDigest: 'دەمەوێت پوختەی هەفتانە بە E-Mail وەربگرم (ئارەزوومەندانە؛ هەمیشە دەتوانم هەڵیبوەشێنمەوە).',
    iosHintTitle: 'بۆ ئاگادارکردنەوە، رووپەل وەک Application دابمەزرێنە: Safari ← Share ⎙ ← Add to Home Screen',
    iosHintSteps: '',
    stPushBlocked: 'ڕێگەپێنەدراوە',
    stPushDenied: 'لە ڕێکخستنی وێبگەڕەکەت مۆڵەتی ئاگادارکردنەوە بدە.',
    stNWhat: 'کام ئاگادارکردنەوە',
    stNHow: 'چۆن',
    stDanger: 'ناوچەی مەترسیدار',
    stApp: 'Application',
    stAppHint: 'رووپەل وەک Application دابمەزرێنە',
    stAppOpen: 'بیکەرەوە',
    stHelp: 'یارمەتی',
    stHelpHint: 'پرسیارە باوەکان و پەیوەندی',
    stDeactivate: 'هەژمارەکەم بۆ ماوەیەک بشارەوە',
    stDeactivateHint: 'پۆست و رووپەلەکەت بۆ کەس نیشان نادرێت. کاتێک دەگەڕێیتەوە هەموو شتێک وەک خۆیەتی.',
    stDuration: 'بۆ چەند ڕۆژ؟',
    st7days: '٧ ڕۆژ',
    st30days: '٣٠ ڕۆژ',
    stPickDate: 'ڕێکەوتێک هەڵبژێرە',
    stHideUntil: 'تا',
    stHideConfirm: 'بیشارەوە',
    stHiddenDone: 'هەژمارەکەت شاردرایەوە.',
    stDelete: 'سڕینەوەی هەژمارەکەم',
    stDeleteHint: 'هەژمارەکەت ١٤ ڕۆژ دەشاردرێتەوە. ئەگەر لەو ماوەیەدا نەگەڕایتەوە، هەژمار و هەموو داتاکانت بۆ هەمیشە دەسڕدرێنەوە. گەڕانەوەت لەو ماوەیەدا سڕینەوەکە هەڵدەوەشێنێتەوە.',
    stDeleteType: 'بۆ دڵنیابوونەوە ناوی بەکارهێنەر بنووسە:',
    drTitle: 'پێش ئەوەی بڕۆیت',
    drSub: 'ئەمە ئارەزوومەندانەیە. وەڵامەکەت یارمەتیمان دەدات رووپەل باشتر بکەین.',
    drNothing: 'هیچ شتێکی بەدڵم نەدۆزیەوە',
    drNoone: 'لێرە کەسێک ناناسم',
    drUnclear: 'تێنەگەیشتم چۆن کار دەکات',
    drEmail: 'پشتڕاستکردنەوەی ئیمەیڵ ئاڵۆز بوو',
    drPrivacy: 'لەسەر پاراستنی نهێنییەکانم نیگەرانم',
    drMistake: 'بە هەڵە دروستم کرد / هەژمارێکی ترم هەیە',
    drBreak: 'تەنها پشوویەکم دەوێت',
    drTech: 'کێشەیەکی تەکنیکی',
    drOther: 'هۆکارێکی تر',
    drOtherPh: 'بە کورتی بنووسە (ئارەزوومەندانە)',
    drPause: 'تەنها پشوو دەدەیت؟ هەژمارەکەت بۆ ماوەیەک بشارەوە و دواتر بگەڕێوە.',
    stDeleteConfirm: 'بیسڕەوە',
    stUserMismatch: 'ناوی بەکارهێنەر ڕاست نییە.',
    stWelcomeBack: 'بەخێربێیتەوە!',
    stNotReady: 'ئەم تایبەتمەندییە هێشتا چالاک نەکراوە.',
    inviteFriends: 'هاوڕێیانت بانگهێشت بکە',
    inviteLimit: 'هەموو بانگهێشتنامەکانت بەکارهێنراون.',
    inviteMsg: 'وەرە رووپەل — تۆڕی کۆمەڵایەتیی کوردی!',
    inviteCopied: 'بەستەر کۆپی کرا',
    inviteEmpty: 'بە بانگهێشتکردنی هاوڕێیان دەست پێ بکە',
    inviteStepHint: 'رووپەل لەگەڵ هاوڕێیان خۆشترە. بەستەرەکەت بەش بکە.',
    inviteShare: 'بەشی بکە',
    inviteSkip: 'تێپەڕە',
    invitedBy: '{name} بانگهێشتی کردوویت بۆ رووپەل',
    notifMention: 'ئاماژەی بۆ کردیت',
    notifReply: 'وەڵامی کۆمێنتەکەی تۆی دایەوە',
    notifCommentLike: 'کۆمێنتەکەتی بەدڵ بوو',
    stNMention: 'ئاماژەپێکردن (@)',
    stNSound: 'دەنگی ئاگادارکردنەوە (کاتێک رووپەل کراوەیە)',
    stUsername: 'ناوی بەکارهێنەر',
    stUsernameHint: 'دەتوانیت هەر ٣٠ ڕۆژ جارێک بیگۆڕیت.',
    stUsernameNew: 'ناوی نوێ',
    stUsernameRules: 'تەنها پیتی لاتینی، ژمارە، _ و . (٣ تا ٢٠)',
    stUsernameTaken: 'ئەم ناوە گیراوە.',
    stUsernameInvalid: 'ناوەکە دروست نییە.',
    stUsernameSame: 'ئەمە ناوی ئێستای خۆتە.',
    stUsernameSoon: 'دەتوانیت لە {date} دووبارە بیگۆڕیت.',
    stUsernameDone: 'ناوی بەکارهێنەر گۆڕدرا.',
    stUsernameChange: 'بیگۆڕە',
    stPassCur: 'وشەی نهێنیی ئێستا',
    cfTitle: 'ئیمەیڵەکەت پشتڕاست بکەرەوە',
    cfBody: 'هەژمارەکەت دروست کرا. بەستەری پشتڕاستکردنەوەمان نارد بۆ:',
    cfNeed: 'تا ئیمەیڵەکەت پشتڕاست نەکەیتەوە ناتوانیت بچیتە ژوورەوە. بەستەرەکە لە ئیمەیڵەکەدا بکەرەوە، پاشان بگەڕێوە و بچۆ ژوورەوە.',
    cfSpam: 'ئیمەیڵەکە نەهات؟ بوخچەی Spam ـیش بپشکنە.',
    cfResend: 'بەستەرەکە دووبارە بنێرە',
    cfResent: 'بەستەرەکە دووبارە نێردرایەوە.',
    cfClose: 'باشە',
    cfExists: 'بەم ئیمەیڵە هەژمارێک هەیە. بچۆ ژوورەوە یان «وشەی نهێنیم بیرچووە» دابگرە.',
    evTitle: 'ئیمەیڵەکەت پشتڕاست بکەرەوە',
    evBody: 'دەتوانیت بخوێنیتەوە، بگەڕێیت، لایک بکەیت و شوێنی کەسان بکەویت. بەڵام بۆ نووسین و کۆمێنت سەرەتا ئیمەیڵەکەت پشتڕاست بکەرەوە. ئەگەر نەیکەیت، هەژمارەکە لە ماوەی {d} ڕۆژدا دەسڕدرێتەوە.',
    evBodyLate: 'بۆ نووسین و وەڵامدانەوە، سەرەتا ئیمەیڵەکەت پشتڕاست بکەرەوە.',
    evBodyHours: 'دەتوانیت بخوێنیتەوە، بگەڕێیت، لایک بکەیت و شوێنی کەسان بکەویت. بەڵام بۆ نووسین و کۆمێنت سەرەتا ئیمەیڵەکەت پشتڕاست بکەرەوە. ئەگەر نەیکەیت، هەژمارەکە لە ماوەی {h} کاتژمێردا دەسڕدرێتەوە.',
    evBodyExpired: 'دەتوانیت بخوێنیتەوە، بگەڕێیت، لایک بکەیت و شوێنی کەسان بکەویت. بەڵام بۆ نووسین و کۆمێنت سەرەتا ئیمەیڵەکەت پشتڕاست بکەرەوە. ماوەکەت تەواو بوو، هەژمارەکە بەم زووانە دەسڕدرێتەوە.',
    evCodePh: 'کۆدی 6 ژمارەیی',
    evCheck: 'پشتڕاستی بکەرەوە',
    evSend: 'بەستەرەکە بنێرە',
    evResend: 'دووبارە بنێرە',
    evSent: 'بەستەر نێردرا. ئیمەیڵ و Spam ببینە، پاشان بەستەرەکە دابگرە.',
    evBad: 'کۆدەکە هەڵەیە.',
    evWait: 'کەمێک چاوەڕێ بکە و دووبارە هەوڵ بدەرەوە.',
    evDone: 'ئیمەیڵەکەت پشتڕاست کرایەوە. سوپاس!',
    evLocked: 'بۆ نووسین و کۆمێنت سەرەتا ئیمەیڵەکەت پشتڕاست بکەرەوە.',
    rcCodeTitle: 'کۆدی ئیمەیڵەکەت بنووسە',
    rcCodeHint: 'کۆدێکی ٦ ژمارەییمان بۆ ئیمەیڵەکەت نارد. لێرە بینووسە.',
    rcCodeBtn: 'بەردەوام بە',
    rcCodeBad: 'کۆدەکە هەڵەیە یان بەسەرچووە. دووبارە داوای بکە.',
    rcExpired: 'بەستەری وشەی نهێنی بەسەرچووە یان پێشتر بەکارهێنراوە. تکایە دووبارە داوای بکە (وشەی نهێنیم بیرچووە) و بەستەری نوێ بکەرەوە.',
    pwShow: 'پیشاندانی وشەی نهێنی',
    pwHide: 'شاردنەوەی وشەی نهێنی',
    unRule: '٣–٢٠ پیت: a–z، 0–9، _ و .',
    unTaken: 'ئەم ناوە گیراوە',
    unFree: 'ئەم ناوە بەتاڵە',
    stPassWrong: 'وشەی نهێنیی ئێستا هەڵەیە.',
    stForgot: 'وشەی نهێنیت لەبیرچووە؟',
    stResetSent: 'بەستەرەکە نێردرا. ئیمەیڵەکەت بپشکنە.',
    stEnterEmail: 'سەرەتا ئیمەیڵەکەت بنووسە.',
    stRecoverTitle: 'وشەی نهێنیی نوێ دیاری بکە',
    stInterests: 'ئارەزووەکانی من',
    stInterestsHint: 'ئەو بابەتانە هەڵبژێرە کە بەدڵتن.',
    stNext: 'دواتر',
    stSkip: 'ئێستا تێپەڕێنە',
    stFinish: 'تۆمار ببە',
    rzCount: 'بەش',
    rzOpen: 'ڕیزەکە بخوێنەوە',
    rzNeed: 'دەبێت هەر بەشێکی ڕیز نووسینی هەبێت.',
    rzMoreImg: 'وێنەی زیاتر',
    cpNewPost: 'پۆستی نوێ',
    pcFavAdd: 'دڵخواز',
    pcFavOn: 'لە دڵخوازەکانە',
    pcFavSqlHint: 'خشتەی favorite_accounts لە داتابەیس نییە. SQLـی favorites.sql کار پێبکە.',
    pcLinkCopied: 'بەستەر کۆپی کرا',
    sdTitle: 'هەژمارەکەت دروست کرا',
    accountGone: 'هەژمارەکەت نەدۆزرایەوە',
    sdBody: 'E-Mailێکمان بۆ ناردیت. کلیک لەسەر بەستەرەکەی ناویدا بکە بۆ پشتڕاستکردنەوەی E-Mailەکەت. تا ئەو کاتە دەتوانیت بخوێنیتەوە، لایک بکەیت و شوێنی کەسان بکەویت، بەڵام ناتوانیت بنووسیت یان کۆمێنت بکەیت. ئەگەر E-Mailەکەت نەدیت، بوخچەی spam ببینە.',
    sdBtn: 'باشە',
    pcLinkCopiedPaste: 'بەستەر کۆپی کرا. لە نووسینی پۆستەکەدا دایبنێ.',
    pcShare: 'هاوبەشپێکردن',
    pcTabPosts: 'پۆست',
    pcTabMedia: 'میدیا',
    pcTabReplies: 'وەڵام',
    pcReplyingTo: 'وەڵام بۆ',
    pcNoReplies: 'ئەم بەکارهێنەرە هێشتا وەڵامی نەداوەتەوە.',
    pcTabSaved: 'پاشەکەوتکراو',
    pcTierNew: 'نوێ',
    pcTierActive: 'چالاک',
    pcTierInfluencer: 'کاریگەر',
    pcCoverSqlHint: 'ستوونی cover_url لە داتابەیس نییە. SQLـی cover_column.sql کار پێبکە.',
    suggestedTitle: 'کەسانی پێشنیارکراو',
    suggestedMutual: '{count} شوێنکەوتووی هاوبەش',
    error: 'هەڵەیەک ڕوویدا: ',
  },
};

const SUGGESTED_LIMITS = {
  profile: 3,
  feed: 6,
  modal: 50,
} as const;

const renderBrandLogo = (label: string) => {
  if (!label) return null;
  const first = label.charAt(0);
  const rest = label.slice(1);
  if (first.toUpperCase() === "R") {
    return (
      <>
        <span className="text-amber-400">{first}</span>
        <span>{rest}</span>
      </>
    );
  }
  return <>{label}</>;
};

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

// ---- Rupel post/profile design helpers --------------------------------------------------
// The verified check now comes from the database (profiles.verified / profiles.official), set by admins.

// Kurdish place names (local Kurdish names): [Kurmancî, Soranî]
const PC_PLACES: [string, string][] = [
  // Başûr (Iraqi Kurdistan)
  ['Hewlêr', 'هەولێر'], ['Silêmanî', 'سلێمانی'], ['Dihok', 'دهۆک'], ['Kerkûk', 'کەرکووک'], ['Helebce', 'هەڵەبجە'],
  ['Zaxo', 'زاخۆ'], ['Akrê', 'ئاکرێ'], ['Amêdî', 'ئامێدی'], ['Rewandiz', 'ڕەواندز'], ['Koye', 'کۆیە'],
  ['Çemçemal', 'چەمچەماڵ'], ['Ranya', 'ڕانیە'], ['Xaneqîn', 'خانەقین'], ['Şengal', 'شنگال'], ['Mexmûr', 'مەخموور'],
  ['Dûkan', 'دووکان'], ['Şeqlawe', 'شەقڵاوە'], ['Soran', 'سۆران'], ['Zaxo', 'زاخۆ'], ['Duhok', 'دهۆک'],
  // Bakur (Turkey)
  ['Amed', 'ئامەد'], ['Mêrdîn', 'ماردین'], ['Wan', 'وان'], ['Colemêrg', 'جۆلەمێرگ'], ['Şirnex', 'شرناخ'],
  ['Êlih', 'ئێلێح'], ['Mûş', 'مووش'], ['Bidlîs', 'بدلیس'], ['Dêrsim', 'دێرسم'], ['Xarpêt', 'خاڕپێت'],
  ['Riha', 'ڕوها'], ['Dîlok', 'دیلۆک'], ['Agirî', 'ئاگری'], ['Qers', 'قەرس'], ['Erzirom', 'ئەرزرۆم'],
  ['Çewlîg', 'چەولیگ'], ['Sêrt', 'سێرت'], ['Semsûr', 'سەمسوور'], ['Meletî', 'مەلەتیە'], ['Mereş', 'مەرەش'],
  ['Cizîr', 'جزیر'], ['Nisêbîn', 'نسێبین'], ['Farqîn', 'فارقین'], ['Licê', 'لیجە'], ['Gimgim', 'گمگم'],
  // Rojava (Syrian Kurdistan)
  ['Qamişlo', 'قامیشلۆ'], ['Kobanê', 'کۆبانی'], ['Efrîn', 'عەفرین'], ['Hesekê', 'حەسەکە'], ['Dêrik', 'دێریک'],
  ['Amûdê', 'عامودا'], ['Serêkaniyê', 'سەرێکانی'], ['Girê Spî', 'گرێسپی'], ['Tirbespî', 'تربەسپی'], ['Cindirês', 'جندیرەس'],
  // Rojhilat (Iranian Kurdistan)
  ['Sine', 'سنە'], ['Mehabad', 'مەهاباد'], ['Kirmaşan', 'کرماشان'], ['Urmiye', 'ورمێ'], ['Bane', 'بانە'],
  ['Seqiz', 'سەقز'], ['Merîwan', 'مەریوان'], ['Bokan', 'بۆکان'], ['Pîranşar', 'پیرانشار'], ['Îlam', 'ئیلام'],
  ['Xoy', 'خۆی'], ['Silmas', 'سەلماس'], ['Kamyaran', 'کامیاران'], ['Dîwandere', 'دیواندەرە'], ['Sehne', 'سەحنە'],
  // Diaspora
  ['Stenbol', 'ئیستانبوڵ'], ['Îzmîr', 'ئیزمیر'], ['Enqere', 'ئەنقەرە'], ['Viyana', 'ڤییەنا'], ['Berlîn', 'بەرلین'],
  ['Stockholm', 'ستۆکهۆڵم'], ['Londra', 'لەندەن'], ['Parîs', 'پاریس'], ['Amsterdam', 'ئەمستێردام'], ['Brukselê', 'بروکسل'],
  ['Zurîx', 'زووریخ'], ['Hamburg', 'هامبورگ'], ['Kolna', 'کۆلن'], ['Torontoyê', 'تۆرۆنتۆ'], ['Nashville', 'ناشڤیڵ'],
];
// Kurdish sun: 21 rays around a disc, with a pen in the middle (floating write button)
const PcSunPen = ({ className = 'w-16 h-16' }: { className?: string }) => {
  const rays = Array.from({ length: 21 }, (_, i) => {
    const a = (i * 360) / 21 - 90;
    const half = 3.4;
    const pt = (r: number, d: number) => {
      const t = ((a + d) * Math.PI) / 180;
      return `${(50 + r * Math.cos(t)).toFixed(2)},${(50 + r * Math.sin(t)).toFixed(2)}`;
    };
    return `${pt(40, -half)} ${pt(49, 0)} ${pt(40, half)}`;
  });
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {rays.map((p, i) => (
        <polygon key={i} points={p} fill="#F59E0B" />
      ))}
      <circle cx="50" cy="50" r="34" fill="#FBBF24" />
      <g fill="none" stroke="#1F2937" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M37 64l2.2-9.4L58 36.2a4.2 4.2 0 0 1 6 0l1.8 1.8a4.2 4.2 0 0 1 0 6L47 62.8z" />
        <path d="M54.2 40l5.8 5.8" />
      </g>
    </svg>
  );
};
// small thumbnail of a picked image file with a remove button
function PcFileThumb({ file, onRemove, className = 'w-20 h-20' }: { file: File; onRemove: () => void; className?: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    const u = URL.createObjectURL(file);
    setSrc(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return (
    <div className={`relative ${className} rounded-lg overflow-hidden border border-gray-800 bg-gray-950 shrink-0`}>
      {src && <img src={src} alt="" className="w-full h-full object-cover" />}
      <button
        type="button"
        onClick={onRemove}
        className="absolute top-1 end-1 w-5 h-5 rounded-full flex items-center justify-center text-white"
        style={{ background: 'rgba(0,0,0,0.6)' }}
        aria-label="Remove"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  );
}
const PcThreadIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="7" cy="6" r="2.5" />
    <circle cx="7" cy="18" r="2.5" />
    <path d="M7 8.5v7M13 12h8M17 8v8" />
  </svg>
);
const PcPinIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </svg>
);
const PcPollIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
  </svg>
);

// Shrinks a photo before upload: max side 1600px, JPEG 82%. GIF / SVG are kept as they are.
const pcCompressImage = async (file: File, maxSide = 1600, quality = 0.82): Promise<File> => {
  if (!file.type.startsWith('image/') || file.type === 'image/gif' || file.type === 'image/svg+xml') return file;
  try {
    const url = URL.createObjectURL(file);
    const img: HTMLImageElement = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    URL.revokeObjectURL(url);
    const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    if (k === 1 && file.size <= 400 * 1024 && file.type === 'image/jpeg') return file;
    const w = Math.max(1, Math.round(img.naturalWidth * k));
    const h = Math.max(1, Math.round(img.naturalHeight * k));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) return file;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const blob: Blob | null = await new Promise((r) => c.toBlob(r, 'image/jpeg', quality));
    if (!blob || (k === 1 && blob.size >= file.size)) return file;
    return new File([blob], (file.name.replace(/\.[^.]+$/, '') || 'image') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file;
  }
};

// Turns a raw (English) error from Supabase or the browser into a short Kurdish sentence; never shows the raw English text.
const KU_ERRORS: [RegExp, string, string][] = [
  [/email_not_verified/i, 'Pêşî E-Maila xwe piştrast bike.', 'سەرەتا ئیمەیڵەکەت پشتڕاست بکەرەوە.'],
  [/invalid login credentials|invalid credentials/i, 'E-Mail an şîfre şaş e.', 'ئیمەیڵ یان وشەی نهێنی هەڵەیە.'],
  [/email not confirmed/i, 'E-Maila te hê nehatiye piştrastkirin.', 'ئیمەیڵەکەت هێشتا پشتڕاست نەکراوەتەوە.'],
  [/already (registered|exists)|user already|duplicate key|unique/i, 'Ev jixwe heye.', 'ئەمە پێشتر هەیە.'],
  [/different from the old|same.?password|should be different/i, 'Şîfreya nû divê ji ya berê cuda be.', 'وشەی نهێنی نوێ دەبێت جیاواز بێت لە کۆنەکە.'],
  [/password.*(short|least|characters|weak)|weak password/i, 'Şîfre herî kêm 8 tîp be.', 'وشەی نهێنی دەبێت لانیکەم ٨ پیت بێت.'],
  [/rate limit|too many|security purposes|over_.*_limit/i, 'Gelek hewl hatin dayîn. Piştî demekê dîsa biceribîne.', 'هەوڵی زۆر دراوە. دوای ماوەیەک دیسان هەوڵبدەرەوە.'],
  [/statement timeout|canceling statement|deadlock|too many connections|server is busy/i, 'Server nuha mijûl e. Piştî çend çirkeyan dîsa biceribîne.', 'سێرڤەر ئێستا سەرقاڵە. دوای چەند چرکەیەک دیسان هەوڵبدەرەوە.'],
  [/failed to fetch|networkerror|network request|load failed|fetch failed|offline|timeout|timed out/i, 'Girêdana înternetê tune ye. Dîsa biceribîne.', 'پەیوەندی ئینتەرنێت نییە. دیسان هەوڵبدەرەوە.'],
  [/jwt|not authenticated|unauthorized|session.*(expired|missing|not found)|refresh token/i, 'Danişîna te qediya. Dîsa têkeve.', 'ماوەی چوونەژوورەوەت تەواو بوو. دیسان بچۆ ژوورەوە.'],
  [/row-level security|permission denied|policy|forbidden|no matching row|not allowed/i, 'Destûra te tune ye.', 'مۆڵەتت نییە.'],
  [/too long|value too long|exceeds/i, 'Nivîs pir dirêj e.', 'نووسینەکە زۆر درێژە.'],
];
// Tells the server (anonymously, via /api/client-error) which step of publishing failed, so a "no connection" message can be traced.
const reportPostFail = (stage: string, err: any) => {
  try {
    fetch('/api/client-error', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: ('post:' + stage).slice(0, 12), message: String((err && (err.message || err.error_description)) || err || '').slice(0, 280), path: 'compose', lang: '', ua: navigator.userAgent, offline: navigator.onLine === false }),
    }).catch(() => {});
  } catch {}
};
const kuErr = (raw: any, lang: string): string => {
  const m = String(raw ?? '');
  const hit = KU_ERRORS.find(([re]) => re.test(m));
  if (!hit) {
    try { console.error('error:', m); } catch {}
    return lang === 'so' ? 'هەڵەیەک ڕوویدا. دیسان هەوڵبدەرەوە.' : 'Çewtiyek çêbû. Dîsa biceribîne.';
  }
  return lang === 'so' ? hit[2] : hit[1];
};

const PwField = ({ value, onChange, placeholder, autoComplete, className, showLabel, hideLabel }: { value: string; onChange: (v: string) => void; placeholder?: string; autoComplete?: string; className?: string; showLabel: string; hideLabel: string }) => {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        className={`${className || ''} pe-11`}
      />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        aria-label={show ? hideLabel : showLabel}
        title={show ? hideLabel : showLabel}
        className="absolute inset-y-0 end-0 px-3 flex items-center text-gray-400 hover:text-amber-400"
      >
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z" />
          <circle cx="12" cy="12" r="3" />
          {show && <path d="M3 3l18 18" />}
        </svg>
      </button>
    </div>
  );
};

// the ready-made greeting of the welcome steps; it must never stay behind as a draft
/** Push notifications belong to the device: drop this device's subscription (used before signing out). */
async function dropDevicePush() {
  try {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const reg = await navigator.serviceWorker.getRegistration('/sw.js');
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
    await sub.unsubscribe();
  } catch {}
}
/** If another account enabled notifications on this device earlier, release them (returns true when something was released). */
async function releaseOthersPush(): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return false;
    const reg = await navigator.serviceWorker.getRegistration('/sw.js');
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return false;
    const { data } = await supabase.auth.getSession();
    const tk = data.session?.access_token;
    if (!tk) return false;
    const r = await fetch('/api/push-device', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tk}` },
      body: JSON.stringify({ endpoint: sub.endpoint }),
    });
    const j = await r.json().catch(() => ({}));
    return Number(j?.released || 0) > 0;
  } catch { return false; }
}
const isOnbHello = (v: string) => { const x = String(v || '').trim(); return x === t.ku.onbHello || x === t.so.onbHello; };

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
  <svg viewBox="0 0 24 24" className={`${className} shrink-0 relative z-10`} aria-hidden="true">
    <defs>
      <linearGradient id="pcSeal" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#FCD34D" />
        <stop offset="1" stopColor="#F59E0B" />
      </linearGradient>
    </defs>
    <path d="M12.00 2.40 L12.25 2.44 L12.50 2.54 L12.73 2.71 L12.95 2.92 L13.17 3.15 L13.36 3.39 L13.56 3.61 L13.74 3.80 L13.94 3.94 L14.14 4.02 L14.35 4.05 L14.59 4.02 L14.85 3.96 L15.13 3.86 L15.42 3.75 L15.72 3.65 L16.01 3.59 L16.30 3.56 L16.56 3.59 L16.80 3.69 L17.00 3.84 L17.16 4.06 L17.28 4.32 L17.37 4.61 L17.44 4.92 L17.49 5.22 L17.54 5.51 L17.61 5.77 L17.71 5.99 L17.84 6.16 L18.01 6.29 L18.23 6.39 L18.49 6.46 L18.78 6.51 L19.08 6.56 L19.39 6.63 L19.68 6.72 L19.94 6.84 L20.16 7.00 L20.31 7.20 L20.41 7.44 L20.44 7.70 L20.41 7.99 L20.35 8.28 L20.25 8.58 L20.14 8.87 L20.04 9.15 L19.98 9.41 L19.95 9.65 L19.98 9.86 L20.06 10.06 L20.20 10.26 L20.39 10.44 L20.61 10.64 L20.85 10.83 L21.08 11.05 L21.29 11.27 L21.46 11.50 L21.56 11.75 L21.60 12.00 L21.56 12.25 L21.46 12.50 L21.29 12.73 L21.08 12.95 L20.85 13.17 L20.61 13.36 L20.39 13.56 L20.20 13.74 L20.06 13.94 L19.98 14.14 L19.95 14.35 L19.98 14.59 L20.04 14.85 L20.14 15.13 L20.25 15.42 L20.35 15.72 L20.41 16.01 L20.44 16.30 L20.41 16.56 L20.31 16.80 L20.16 17.00 L19.94 17.16 L19.68 17.28 L19.39 17.37 L19.08 17.44 L18.78 17.49 L18.49 17.54 L18.23 17.61 L18.01 17.71 L17.84 17.84 L17.71 18.01 L17.61 18.23 L17.54 18.49 L17.49 18.78 L17.44 19.08 L17.37 19.39 L17.28 19.68 L17.16 19.94 L17.00 20.16 L16.80 20.31 L16.56 20.41 L16.30 20.44 L16.01 20.41 L15.72 20.35 L15.42 20.25 L15.13 20.14 L14.85 20.04 L14.59 19.98 L14.35 19.95 L14.14 19.98 L13.94 20.06 L13.74 20.20 L13.56 20.39 L13.36 20.61 L13.17 20.85 L12.95 21.08 L12.73 21.29 L12.50 21.46 L12.25 21.56 L12.00 21.60 L11.75 21.56 L11.50 21.46 L11.27 21.29 L11.05 21.08 L10.83 20.85 L10.64 20.61 L10.44 20.39 L10.26 20.20 L10.06 20.06 L9.86 19.98 L9.65 19.95 L9.41 19.98 L9.15 20.04 L8.87 20.14 L8.58 20.25 L8.28 20.35 L7.99 20.41 L7.70 20.44 L7.44 20.41 L7.20 20.31 L7.00 20.16 L6.84 19.94 L6.72 19.68 L6.63 19.39 L6.56 19.08 L6.51 18.78 L6.46 18.49 L6.39 18.23 L6.29 18.01 L6.16 17.84 L5.99 17.71 L5.77 17.61 L5.51 17.54 L5.22 17.49 L4.92 17.44 L4.61 17.37 L4.32 17.28 L4.06 17.16 L3.84 17.00 L3.69 16.80 L3.59 16.56 L3.56 16.30 L3.59 16.01 L3.65 15.72 L3.75 15.42 L3.86 15.13 L3.96 14.85 L4.02 14.59 L4.05 14.35 L4.02 14.14 L3.94 13.94 L3.80 13.74 L3.61 13.56 L3.39 13.36 L3.15 13.17 L2.92 12.95 L2.71 12.73 L2.54 12.50 L2.44 12.25 L2.40 12.00 L2.44 11.75 L2.54 11.50 L2.71 11.27 L2.92 11.05 L3.15 10.83 L3.39 10.64 L3.61 10.44 L3.80 10.26 L3.94 10.06 L4.02 9.86 L4.05 9.65 L4.02 9.41 L3.96 9.15 L3.86 8.87 L3.75 8.58 L3.65 8.28 L3.59 7.99 L3.56 7.70 L3.59 7.44 L3.69 7.20 L3.84 7.00 L4.06 6.84 L4.32 6.72 L4.61 6.63 L4.92 6.56 L5.22 6.51 L5.51 6.46 L5.77 6.39 L5.99 6.29 L6.16 6.16 L6.29 5.99 L6.39 5.77 L6.46 5.51 L6.51 5.22 L6.56 4.92 L6.63 4.61 L6.72 4.32 L6.84 4.06 L7.00 3.84 L7.20 3.69 L7.44 3.59 L7.70 3.56 L7.99 3.59 L8.28 3.65 L8.58 3.75 L8.87 3.86 L9.15 3.96 L9.41 4.02 L9.65 4.05 L9.86 4.02 L10.06 3.94 L10.26 3.80 L10.44 3.61 L10.64 3.39 L10.83 3.15 L11.05 2.92 L11.27 2.71 L11.50 2.54 L11.75 2.44Z" fill="url(#pcSeal)" />
    <path d="M7.6 12.4l3 3 5.8-6.2" fill="none" stroke="#ffffff" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const PcFounderTag = ({ label, size = 'md' }: { label: string; size?: 'sm' | 'md' }) => {
  const sm = size === 'sm';
  return (
    <span
      className="relative inline-flex items-center rounded-full select-none"
      style={{
        height: sm ? 17 : 22,
        marginInlineStart: sm ? -9 : -12,
        paddingInlineStart: sm ? 12 : 17,
        paddingInlineEnd: sm ? 8 : 11,
        fontSize: sm ? 10 : 11.5,
        fontWeight: 600,
        letterSpacing: '0.3px',
        lineHeight: 1,
        background: '#17130f',
        color: '#F5C451',
        border: '1px solid rgba(245,196,81,0.38)',
      }}
    >
      {label}
    </span>
  );
};

const PcDotsIcon = ({ className = 'w-5 h-5' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <circle cx="12" cy="5" r="1.8" />
    <circle cx="12" cy="12" r="1.8" />
    <circle cx="12" cy="19" r="1.8" />
  </svg>
);

const PcTierBadge = ({ tier, d, className = '' }: { tier: string; d: any; className?: string }) => {
  if (tier === 'none') return null;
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

// ---- Links inside posts: clickable links + simple previews -----------------------------------
type PcTextPart = { type: 'text' | 'url'; value: string };

const PC_URL_RE = /(https?:\/\/[^\s<>"'`]+)/gi;

const pcTrimUrl = (raw: string): { url: string; tail: string } => {
  let url = raw;
  let tail = '';
  while (url.length > 0) {
    const ch = url[url.length - 1];
    if (!'.,;:!?)]}»”’…،؛؟'.includes(ch)) break;
    if (ch === ')' && url.includes('(')) break;
    tail = ch + tail;
    url = url.slice(0, -1);
  }
  return { url, tail };
};

const pcIsHttpUrl = (u: string): boolean => {
  try {
    const x = new URL(u);
    return (x.protocol === 'http:' || x.protocol === 'https:') && x.hostname.includes('.');
  } catch {
    return false;
  }
};

const pcSplitUrls = (text: string): PcTextPart[] => {
  const out: PcTextPart[] = [];
  String(text || '')
    .split(PC_URL_RE)
    .forEach((chunk, i) => {
      if (!chunk) return;
      if (i % 2 === 1) {
        const { url, tail } = pcTrimUrl(chunk);
        if (pcIsHttpUrl(url)) {
          out.push({ type: 'url', value: url });
          if (tail) out.push({ type: 'text', value: tail });
          return;
        }
      }
      out.push({ type: 'text', value: chunk });
    });
  return out;
};

const pcFirstUrl = (text: string): string => {
  const hit = pcSplitUrls(text).find((x) => x.type === 'url');
  return hit ? hit.value : '';
};

const pcLinkLabel = (url: string): string => {
  const s = url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
  return s.length > 42 ? s.slice(0, 41) + '…' : s;
};

const pcYouTubeId = (url: string): string => {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    let id = '';
    if (host === 'youtu.be') {
      id = u.pathname.split('/').filter(Boolean)[0] || '';
    } else if (host === 'youtube.com' || host === 'music.youtube.com' || host === 'youtube-nocookie.com') {
      const parts = u.pathname.split('/').filter(Boolean);
      if (parts[0] === 'watch') id = u.searchParams.get('v') || '';
      else if (['shorts', 'embed', 'live', 'v'].includes(parts[0])) id = parts[1] || '';
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : '';
  } catch {
    return '';
  }
};

// A link that turns into a video card (YouTube, TikTok, Instagram, Facebook) is shown only as the card: its text is hidden.
// Only the display changes. The stored text keeps the link, so reposts and quotes carry the video along.
const pcIsVideoUrl = (url: string): boolean => Boolean(url) && (Boolean(pcYouTubeId(url)) || Boolean(pcSocialVideo(url)));
const pcVideoUrlOf = (text: string): string => {
  const u = pcFirstUrl(text);
  return u && pcIsVideoUrl(u) ? u : '';
};
const pcHideUrl = (text: string, url: string): string => {
  const i = url ? text.indexOf(url) : -1;
  if (i < 0) return text;
  const before = text.slice(0, i);
  const after = text.slice(i + url.length);
  const mid = /[ \t]$/.test(before) && /^[ \t]/.test(after) ? ' ' : '';
  return (before.replace(/[ \t]+$/, '') + mid + after.replace(/^[ \t]+/, '')).replace(/\n{3,}/g, '\n\n').trim();
};
const pcIsShort = (url: string): boolean => /\/shorts\//i.test(url);
// the video's own proportions (best known per platform), used by the media slider so a video is never cropped
const pcVideoRatio = (url: string): string => {
  if (pcYouTubeId(url)) return pcIsShort(url) ? '9 / 16' : '16 / 9';
  const sv = pcSocialVideo(url);
  return sv ? sv.ratio : '16 / 9';
};
const pcVideoCard = (url: string, fill = false) => {
  const y = pcYouTubeId(url);
  if (y) return <YouTubeInline id={y} url={url} fill={fill} portrait={pcIsShort(url)} />;
  const sv = pcSocialVideo(url);
  return sv ? <SocialVideoCard v={sv} url={url} fill={fill} /> : null;
};

// bump when the terms/privacy texts change materially
const TERMS_VERSION = '2026-12';
const pcIsImageUrl = (url: string): boolean => {
  try {
    return /\.(jpe?g|png|gif|webp|avif)$/i.test(new URL(url).pathname);
  } catch {
    return false;
  }
};

// ---- Search helpers ---------------------------------------------------------------------------
const rsNorm = (s: any): string =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ًͯ-ٰٟـ]/g, '')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .toLowerCase();

const rsTagsOf = (text: string): string[] => {
  // links are removed first, so '#part' inside a URL is not a hashtag
  const noUrls = String(text || '').replace(/https?:\/\/[^\s<>"'`]+/gi, ' ');
  const found = noUrls.match(/(?:^|[\s(])#[^\s#]+/g) || [];
  const out: string[] = [];
  found.forEach((raw) => {
    const clean = raw.trim().replace(/^\(/, '').slice(1).replace(/[.,;:!?)\]}»”’…،؛؟]+$/, '').toLowerCase();
    if (clean && !out.includes(clean)) out.push(clean);
  });
  return out;
};

const rsHandle = (h: any): string => String(h || '').trim().replace(/^@+/, '');

const rsSnippet = (text: string, qn: string, max = 160): string => {
  const clean = stripStickers(String(text || '')).replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  let at = 0;
  if (qn) {
    const nc = rsNorm(clean);
    const i = nc.indexOf(qn);
    if (i > 40 && nc.length === clean.length) at = i - 40;
  }
  return (at > 0 ? '…' : '') + clean.slice(at, at + max) + (at + max < clean.length ? '…' : '');
};

// ---- Writing streak chip (consecutive days with a post), see writing_streak.sql ----------------
const pcStreakCache = new Map<string, number>();
function PcStreakChip({ userId, label }: { userId: string; label: string }) {
  const [n, setN] = useState<number>(pcStreakCache.get(userId) ?? 0);
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    (async () => {
      try {
        const r = await supabase.rpc('user_streak', { p_user: userId });
        const v = !r.error && typeof r.data === 'number' ? r.data : 0;
        pcStreakCache.set(userId, v);
        if (alive) setN(v);
      } catch {}
    })();
    return () => {
      alive = false;
    };
  }, [userId]);
  if (n < 2) return null;
  return (
    <span className="inline-flex items-center gap-1 text-sm font-semibold text-amber-400" title={label}>
      <RIcon name="flame" className="w-4 h-4" active /> {n} {label}
    </span>
  );
}

// ---- Link preview card (any link) ---------------------------------------------------------------
const pcPreviewCache = new Map<string, any>();

function PcLinkCard({ url }: { url: string }) {
  const [data, setData] = useState<any>(() => {
    const c = pcPreviewCache.get(url);
    return c ? c : null;
  });
  const [failed, setFailed] = useState<boolean>(() => pcPreviewCache.get(url) === false);
  const [imgOk, setImgOk] = useState(true);

  useEffect(() => {
    const cached = pcPreviewCache.get(url);
    if (cached !== undefined) {
      setData(cached || null);
      setFailed(cached === false);
      return;
    }
    let cancelled = false;
    fetch('/api/link-preview?url=' + encodeURIComponent(url))
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('no preview'))))
      .then((j) => {
        if (j && (j.title || j.image)) {
          pcPreviewCache.set(url, j);
          if (!cancelled) setData(j);
        } else {
          pcPreviewCache.set(url, false);
          if (!cancelled) setFailed(true);
        }
      })
      .catch(() => {
        pcPreviewCache.set(url, false);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  if (failed || !data) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer nofollow ugc"
      onClick={(e) => e.stopPropagation()}
      data-link-card="1"
      className="block overflow-hidden rounded-xl border border-gray-800 bg-gray-950 hover:border-amber-400/40 transition"
    >
      {data.image && imgOk && (
        <img
          src={data.image}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          className="w-full max-h-56 object-cover"
          onError={() => setImgOk(false)}
        />
      )}
      <span className="block px-3 py-2.5 space-y-0.5">
        <span className="block text-[11px] text-gray-500 truncate" dir="ltr">
          {data.siteName || data.domain}
        </span>
        {data.title && (
          <span className="block text-sm font-semibold text-white line-clamp-2 break-words">{data.title}</span>
        )}
        {data.description && (
          <span className="block text-xs text-gray-400 line-clamp-2 break-words">{data.description}</span>
        )}
      </span>
    </a>
  );
}

// ---- Image cropper (cover / avatar) --------------------------------------------------------------
type PcCropProps = {
  file: File;
  aspect: number;
  outW: number;
  round?: boolean;
  title: string;
  saveLabel: string;
  cancelLabel: string;
  zoomLabel: string;
  hint: string;
  onCancel: () => void;
  onDone: (f: File) => void;
};

function PcCropModal({ file, aspect, outW, round, title, saveLabel, cancelLabel, zoomLabel, hint, onCancel, onDone }: PcCropProps) {
  const [src, setSrc] = useState('');
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const [fw, setFw] = useState(300);
  const [zoom, setZoom] = useState(1);
  const [ctr, setCtr] = useState({ x: 0.5, y: 0.5 });
  const [err, setErr] = useState('');
  const frameRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const dragStart = useRef<{ px: number; py: number; cx: number; cy: number } | null>(null);
  const lastDist = useRef(0);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const measure = () => setFw(el.clientWidth || 300);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fh = fw / aspect;
  const minScale = nat ? Math.max(fw / nat.w, fh / nat.h) : 1;
  const scale = minScale * zoom;
  const iw = nat ? nat.w * scale : fw;
  const ih = nat ? nat.h * scale : fh;
  const clampC = (cx: number, cy: number) => {
    const hx = fw / 2 / iw;
    const hy = fh / 2 / ih;
    return {
      x: Math.min(1 - hx, Math.max(hx, cx)),
      y: Math.min(1 - hy, Math.max(hy, cy)),
    };
  };
  const eff = clampC(ctr.x, ctr.y);
  const left = fw / 2 - eff.x * iw;
  const top = fh / 2 - eff.y * ih;

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 1) {
      dragStart.current = { px: e.clientX, py: e.clientY, cx: eff.x, cy: eff.y };
    } else if (pts.current.size === 2) {
      const [a, b] = Array.from(pts.current.values());
      lastDist.current = Math.hypot(a.x - b.x, a.y - b.y);
    }
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pts.current.has(e.pointerId)) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size >= 2) {
      const [a, b] = Array.from(pts.current.values());
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (lastDist.current > 0 && d > 0) {
        const ratio = d / lastDist.current;
        setZoom((z) => Math.min(4, Math.max(1, z * ratio)));
      }
      lastDist.current = d;
      return;
    }
    const s = dragStart.current;
    if (!s || !nat) return;
    const next = clampC(s.cx - (e.clientX - s.px) / iw, s.cy - (e.clientY - s.py) / ih);
    setCtr(next);
  };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pts.current.delete(e.pointerId);
    lastDist.current = 0;
    const rest = Array.from(pts.current.values());
    if (rest.length === 1) {
      dragStart.current = { px: rest[0].x, py: rest[0].y, cx: eff.x, cy: eff.y };
    } else {
      dragStart.current = null;
      setCtr(eff);
    }
  };

  const save = () => {
    const img = imgRef.current;
    if (!img || !nat) return;
    const sw = fw / scale;
    const sh = fh / scale;
    const sx = Math.max(0, -left / scale);
    const sy = Math.max(0, -top / scale);
    const w = Math.max(300, Math.min(outW, Math.round(sw)));
    const h = Math.round(w / aspect);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx2 = canvas.getContext('2d');
    if (!ctx2) {
      setErr('Canvas is not available.');
      return;
    }
    ctx2.fillStyle = '#ffffff';
    ctx2.fillRect(0, 0, w, h);
    ctx2.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setErr('Could not create the image.');
          return;
        }
        onDone(new File([blob], (round ? 'avatar' : 'cover') + '.jpg', { type: 'image/jpeg' }));
      },
      'image/jpeg',
      0.88
    );
  };

  return (
    <div className="fixed inset-0 z-[70] bg-black/85 flex items-center justify-center p-4" dir="ltr">
      <div className="w-full max-w-xl bg-gray-900 border border-gray-800 rounded-2xl p-4 space-y-4">
        <h2 className="text-base font-bold text-amber-400">{title}</h2>
        <div
          ref={frameRef}
          data-crop-frame="1"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="relative w-full overflow-hidden rounded-xl bg-gray-950 touch-none select-none cursor-grab"
          style={{ aspectRatio: String(aspect), maxWidth: round ? 320 : undefined, marginInline: round ? 'auto' : undefined }}
        >
          {src && (
            <img
              ref={imgRef}
              src={src}
              alt=""
              draggable={false}
              onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
              onError={() => setErr('This image cannot be read. Please choose a JPG or PNG.')}
              style={{
                position: 'absolute',
                left,
                top,
                width: iw,
                height: ih,
                maxWidth: 'none',
                pointerEvents: 'none',
                userSelect: 'none',
              }}
            />
          )}
          {round && (
            <div
              className="absolute inset-0 pointer-events-none"
              style={{ borderRadius: '50%', boxShadow: '0 0 0 999px rgba(0,0,0,0.55)', border: '2px solid #FBBF24' }}
            />
          )}
        </div>
        <div className="space-y-1">
          <label className="text-xs text-gray-400 flex items-center justify-between">
            <span>{zoomLabel}</span>
            <span>{Math.round(zoom * 100)}%</span>
          </label>
          <input
            type="range"
            min={1}
            max={4}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="w-full accent-amber-400"
            aria-label={zoomLabel}
          />
        </div>
        <p className="text-[11px] text-gray-500">{hint}</p>
        {err && <p className="text-xs text-red-400">{err}</p>}
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-gray-300 bg-gray-800 hover:bg-gray-700"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={save}
            disabled={!nat}
            className="px-4 py-2 rounded-xl text-sm font-bold bg-amber-400 text-gray-950 disabled:opacity-50"
          >
            {saveLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  const [mounted, setMounted] = useState(false);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [quoteDraft, setQuoteDraft] = useState("");
  const [quoteSubmitting, setQuoteSubmitting] = useState(false);
  const [lang, setLang] = useState<'ku' | 'so'>('ku');
  const [theme, setTheme] = useState<'dark' | 'light'>('light');
  const getNotifClearKey = (u: any) => {
    const id = u?.id || u?.handle || u?.username || u?.email || "guest";
    return "rupel_cleared_notif_" + String(id);
  };
  const [clearedNotifCount, setClearedNotifCount] = useState<number>(() => {
    if (typeof window === "undefined") return 0;
    try {
      const keys = Object.keys(window.localStorage).filter((k) => k.startsWith("rupel_cleared_notif_"));
      if (keys.length === 0) return 0;
      const val = Number(window.localStorage.getItem(keys[0]));
      return Number.isFinite(val) && val >= 0 ? val : 0;
    } catch {
      return 0;
    }
  });
useEffect(() => {
    let saved: string | null = null;
    try {
      saved = window.localStorage.getItem('rupel_theme');
    } catch {
      // Ignore storage access issues
    }
    const initial = saved === 'dark' ? 'dark' : 'light';
    setTheme(initial);
    document.documentElement.setAttribute('data-theme', initial);
  }, []);

  const applyTheme = (next: 'dark' | 'light') => {
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    try {
      window.localStorage.setItem('rupel_theme', next);
    } catch {
      // Ignore storage errors
    }
  };
  const [user, setUser] = useState<any>(null);

  const postTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const composerFormRef = useRef<HTMLFormElement | null>(null);
  const [composerActive, setComposerActive] = useState(false); // the compact box is expanded while it has focus or the user is working in it
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [showAuthPass, setShowAuthPass] = useState(false);
  const [unState, setUnState] = useState<'idle' | 'checking' | 'free' | 'taken'>('idle');
  const [authLoading, setAuthLoading] = useState(false);

  const [rawPosts, setPosts] = useState<any[]>([]);
  // moderation (block / mute / report)
  const [blockedIds, setBlockedIds] = useState<string[]>([]);
  const [hiddenAccountIds, setHiddenAccountIds] = useState<string[]>([]);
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
  const [expandedPosts, setExpandedPosts] = useState<string[]>([]);
  const [postPageId, setPostPageId] = useState<string | number | null>(null);
  const [commentSort, setCommentSort] = useState<'new' | 'old'>('new');
  // owner id of a post; old posts without user_id are matched to a profile by @handle
  const modAuthorId = (post: any): string => {
    if (post?.user_id) return String(post.user_id);
    const h = String(post?.author_handle || (post?.author ? `@${post.author}` : ''))
      .toLowerCase()
      .replace(/^@+/, '');
    if (!h) return '';
    const pr: any = (allProfiles || []).find(
      (p: any) => String(p.username || '').toLowerCase().replace(/^@+/, '') === h
    );
    return pr?.id ? String(pr.id) : '';
  };
  const modUserHidden = (uid: any) => {
    const s = String(uid || '');
    return Boolean(s) && (blockedIds.includes(s) || blockedMeIds.includes(s) || mutedIds.includes(s) || hiddenAccountIds.includes(s));
  };
  const modHiddenByReports = (type: string, id: any) =>
    myReports.includes(`${type}:${id}`) || hiddenContent.some((h) => h.type === type && h.id === String(id));
  const posts = useMemo(
    () =>
      rawPosts.filter((p: any) => {
        if (Number(p.thread_pos) > 0) return false; // Rêz continuation parts show inside their series
        if (modUserHidden(p.user_id)) return false;
        if (modHiddenByReports('post', p.id)) return false;
        const flag = hiddenContent.find((h) => h.type === 'account' && h.id === String(p.user_id || ''));
        if (flag && Date.parse(String(p.created_at || '')) > flag.since) return false;
        return true;
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rawPosts, blockedIds, blockedMeIds, mutedIds, myReports, hiddenContent, hiddenAccountIds]
  );
  const [feedMode, setFeedMode] = useState<'all' | 'following'>('all');
  const [recycleRounds, setRecycleRounds] = useState(0); // rounds of already-seen popular posts shown after the new ones
  useEffect(() => { setRecycleRounds(0); }, [feedMode]);
  const [content, setContent] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingPostImage, setUploadingPostImage] = useState(false);
  const [postImageFile, setPostImageFile] = useState<File | null>(null);
  const [postImageOrig, setPostImageOrig] = useState<File | null>(null);
  const [postImagePreview, setPostImagePreview] = useState('');
  const [postAspect, setPostAspect] = useState(0);
  const [postCrop, setPostCrop] = useState<{ file: File; aspect: number } | null>(null);
  const [posting, setPosting] = useState(false);
  const [composerQuote, setComposerQuote] = useState<any | null>(null);
  const [showQuotePicker, setShowQuotePicker] = useState(false);
  const [composerPlace, setComposerPlace] = useState('');
  const [composerSong, setComposerSong] = useState<PickedSong | null>(null);
  const [composerSongPlay, setComposerSongPlay] = useState(false);
  const [composerVoice, setComposerVoice] = useState<Recorded | null>(null);
  const [voiceRecording, setVoiceRecording] = useState(false);
  const [composerMore, setComposerMore] = useState(false);
  const [composerMoreUp, setComposerMoreUp] = useState(false); // open the "..." menu upward when the button is near the bottom of the screen
  const [showSongPicker, setShowSongPicker] = useState(false);
  const [showVideoDlg, setShowVideoDlg] = useState(false);
  const [videoDlgUrl, setVideoDlgUrl] = useState('');
  // sticker picker: opened for the post composer or for the comment box of one post
  const [stkTarget, setStkTarget] = useState<{ kind: 'post' } | { kind: 'comment'; id: any } | null>(null);
  const [profileSongId, setProfileSongId] = useState('');
  const [profileSongDirty, setProfileSongDirty] = useState(false);
  const [showProfileSongPicker, setShowProfileSongPicker] = useState(false);
  const [threadParts, setThreadParts] = useState<{ text: string; file: File | null }[]>([]);
  const [extraImages, setExtraImages] = useState<File[]>([]);
  const [lightbox, setLightbox] = useState<{ urls: string[]; idx: number; postId?: string | number | null } | null>(null);
  const lbTouch = useRef<{ x: number; y: number } | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [vv, setVv] = useState<{ h: number; top: number }>({ h: 800, top: 0 });
  const composerReturnRef = useRef<{ section: any; viewed: any } | null>(null);
  const [showPlacePicker, setShowPlacePicker] = useState(false);
  const [placeQuery, setPlaceQuery] = useState('');
  const [placeBusy, setPlaceBusy] = useState(false);
  const [composerPoll, setComposerPoll] = useState<{ options: string[]; days: number } | null>(null);
  // compact composer: one line while idle (empty, nothing attached, not focused); it opens as soon as it is used
  const composerBusy = Boolean(content.trim() || postImagePreview || composerSong || composerVoice || voiceRecording || composerPoll || composerQuote || composerPlace || threadParts.length || extraImages.length);
  const composerCompact = !composerOpen && !composerActive && !composerBusy;
  useEffect(() => {
    if (!composerActive) return;
    const onDown = (e: Event) => {
      const f = composerFormRef.current;
      if (f && e.target instanceof Node && !f.contains(e.target)) setComposerActive(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [composerActive]);
  useEffect(() => {
    if (composerCompact && postTextareaRef.current) postTextareaRef.current.style.height = '';
  }, [composerCompact]);
  const [pollData, setPollData] = useState<Record<string, { counts: number[]; mine: number | null }>>({});
  const postFileRef = useRef<HTMLInputElement | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [cropRequest, setCropRequest] = useState<{ file: File; kind: 'cover' | 'avatar' } | null>(null);

  const uploadImageToBucket = async (fileObj: File, folder: "posts" | "avatars" | "covers"): Promise<string> => {
    if (!fileObj.type.startsWith("image/")) {
      throw new Error("Please select a valid image file.");
    }
    const maxBytes = 5 * 1024 * 1024;
    if (fileObj.size > maxBytes) {
      throw new Error("Image size must be 5MB or less.");
    }
    const ext = (fileObj.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
    const uidPart = user?.id || "anon";
    const filePath = `${folder}/${uidPart}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext || "jpg"}`;
    let { error: uploadError } = await supabase.storage
      .from("media")
      .upload(filePath, fileObj, { cacheControl: "3600", upsert: false });
    if (uploadError && /failed to fetch|network|load failed|fetch failed/i.test(String(uploadError.message || uploadError))) {
      // mobile networks drop requests now and then: wait a moment and try once more (same path; nothing was stored)
      await new Promise((r) => setTimeout(r, 1500));
      const again = await supabase.storage.from("media").upload(filePath, fileObj, { cacheControl: "3600", upsert: false });
      // "already exists" means the first try did arrive: that is fine
      uploadError = again.error && /already exists|duplicate/i.test(String(again.error.message || '')) ? null : again.error;
    }
    if (uploadError) {
      reportPostFail('upload', uploadError);
      throw uploadError;
    }
    const { data: pubData } = supabase.storage.from("media").getPublicUrl(filePath);
    if (!pubData?.publicUrl) {
      throw new Error("Could not get public image URL.");
    }
    return pubData.publicUrl;
  };
  const [showImageInput, setShowImageInput] = useState(false);
  const [selectedTag, setSelectedTag] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [searchViewPostId, setSearchViewPostId] = useState<number | string | null>(null);
  const [searchTab, setSearchTab] = useState<'all' | 'posts' | 'people' | 'tags'>('all');
  const [showSuggestedModal, setShowSuggestedModal] = useState(false);
  // communities (curated hashtags people can join), see communities.sql
  const [showCommunities, setShowCommunities] = useState(false);
  const [communities, setCommunities] = useState<any[]>([]);
  const [comQuery, setComQuery] = useState('');
  const loadCommunities = async () => {
    try {
      const r = await supabase.rpc('communities_list');
      if (!r.error && Array.isArray(r.data)) setCommunities(r.data as any[]);
    } catch {}
  };
  useEffect(() => {
    loadCommunities();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);
  const toggleCommunity = async (slug: string, joined: boolean) => {
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    setCommunities((prev) => prev.map((c) => (c.slug === slug ? { ...c, joined: !joined, members: Math.max(0, Number(c.members) + (joined ? -1 : 1)) } : c)));
    await supabase.rpc(joined ? 'community_leave' : 'community_join', { p_slug: slug });
  };
  const openCommunity = (slug: string) => {
    setShowCommunities(false);
    setSelectedTag(slug);
    setSearchQuery('#' + slug);
    setSearchTab('all');
    setShowSearchModal(true);
  };
const [likedPostIds, setLikedPostIds] = useState<number[]>([]);
  const [likersPostId, setLikersPostId] = useState<number | null>(null);
  const [likersList, setLikersList] = useState<any[]>([]);
  const [likersLoading, setLikersLoading] = useState(false);
  useEffect(() => {
    const uid = user?.id ? String(user.id) : '';
    if (!uid) {
      setLikedPostIds([]);
      return;
    }
    let cancelled = false;
    supabase
      .from('post_likes')
      .select('post_id')
      .eq('user_id', uid)
      .then(({ data }: any) => {
        if (!cancelled && Array.isArray(data)) setLikedPostIds(data.map((r: any) => Number(r.post_id)));
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);
  const [savedPostIds, setSavedPostIds] = useState<number[]>([]);

  const [commentsByPost, setCommentsByPost] = useState<Record<number, CommentItem[]>>({});
  const [commentLikes, setCommentLikes] = useState<Record<string, string[]>>({});
  const [replyTo, setReplyTo] = useState<Record<number, { id: number | string; handle: string } | null>>({});
  const [openReplies, setOpenReplies] = useState<Record<string, boolean>>({});
  const [openCommentsPostId, setOpenCommentsPostId] = useState<number | null>(null);
  const [commentInputs, setCommentInputs] = useState<Record<number, string>>({});
  const [commentImgs, setCommentImgs] = useState<Record<number, File | null>>({});
  const [commentSending, setCommentSending] = useState(false);

  const [follows, setFollows] = useState<
    { follower_handle: string; following_handle: string; follower_id?: string; following_id?: string }[]
  >([]);
  const [repostMenuPostId, setRepostMenuPostId] = useState<string | number | null>(null);

  useEffect(() => {
    if (repostMenuPostId === null) return;
    const onOutside = (e: MouseEvent | TouchEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && el.closest('[data-no-open="true"]')) return;
      setRepostMenuPostId(null);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("touchstart", onOutside, { passive: true });
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("touchstart", onOutside);
    };
  }, [repostMenuPostId]);
  const [followModalType, setFollowModalType] = useState<'followers' | 'following' | null>(
    null
  );
  const [flQuery, setFlQuery] = useState('');
  const [flSort, setFlSort] = useState<'new' | 'old'>('new');
  const [flTimes, setFlTimes] = useState<Record<string, number>>({});
  const [wnOpen, setWnOpen] = useState(false);
  const [featOpen, setFeatOpen] = useState(false);
  const [featStep, setFeatStep] = useState(0);
  const closeFeat = () => {
    setFeatOpen(false);
    try { localStorage.setItem('rupel_feat_seen_' + String(user?.id || ''), FEAT_ID); } catch {}
    try { supabase.auth.updateUser({ data: { feat_seen: FEAT_ID } }); } catch {}
  };
  useEffect(() => {
    if (!user?.id) return;
    let seen = '';
    try { seen = localStorage.getItem('rupel_feat_seen_' + String(user.id)) || ''; } catch {}
    if (seen === FEAT_ID) return;
    if ((user as any).user_metadata?.feat_seen === FEAT_ID) {
      try { localStorage.setItem('rupel_feat_seen_' + String(user.id), FEAT_ID); } catch {}
      return;
    }
    const created = Date.parse(String(user.created_at || ''));
    if (created && created > FEAT_RELEASE) {
      try { localStorage.setItem('rupel_feat_seen_' + String(user.id), FEAT_ID); } catch {}
      return;
    }
    const t = setTimeout(() => setFeatOpen(true), 3200);
    return () => clearTimeout(t);
  }, [user?.id]);
  const closeWhatsNew = () => {
    setWnOpen(false);
    try { localStorage.setItem('rupel_wn_seen_' + String(user?.id || ''), WHATS_NEW_ID); } catch {}
    // also remember it on the account, so it does not come back on another device / browser / the installed app
    try { supabase.auth.updateUser({ data: { wn_seen: WHATS_NEW_ID } }); } catch {}
  };
  useEffect(() => {
    if (!user?.id) return;
    let seen = '';
    try { seen = localStorage.getItem('rupel_wn_seen_' + String(user.id)) || ''; } catch {}
    if (seen === WHATS_NEW_ID) return;
    if ((user as any).user_metadata?.wn_seen === WHATS_NEW_ID) {
      try { localStorage.setItem('rupel_wn_seen_' + String(user.id), WHATS_NEW_ID); } catch {}
      return;
    }
    const created = Date.parse(String(user.created_at || ''));
    if (created && created > WHATS_NEW_RELEASE) {
      try { localStorage.setItem('rupel_wn_seen_' + String(user.id), WHATS_NEW_ID); } catch {}
      return;
    }
    const t = setTimeout(() => setWnOpen(true), 1800);
    return () => clearTimeout(t);
  }, [user?.id]);


  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const prefsRef = useRef<Prefs>(DEFAULT_PREFS);
  prefsRef.current = prefs;
  const lastNotifSound = useRef(0);
  const [prefsPage, setPrefsPage] = useState<'account' | 'content' | 'bijare' | 'notifs' | 'lang'>('account');
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [pushState, setPushState] = useState<'unsupported' | 'off' | 'on' | 'denied' | 'busy'>('off');
  const VAPID_PUB = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '';
  const urlB64ToBytes = (b64: string) => {
    const pad = '='.repeat((4 - (b64.length % 4)) % 4);
    const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(raw, (c) => c.charCodeAt(0));
  };
  // coarse device/browser info for the admins (no IP): once per browser tab session
  useEffect(() => {
    if (!user?.id || typeof window === 'undefined') return;
    try {
      const k = 'rupel.client.' + user.id;
      if (sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, '1');
    } catch {}
    const ci = readClientInfo();
    supabase.rpc('log_client', { p_platform: ci.platform, p_os: ci.os, p_device: ci.device, p_browser: ci.browser, p_pwa: ci.pwa, p_lang: lang }).then(() => {}, () => {});
  }, [user?.id]);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!VAPID_PUB || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      setPushState('unsupported');
      return;
    }
    if (Notification.permission === 'denied') {
      setPushState('denied');
      return;
    }
    navigator.serviceWorker
      .getRegistration('/sw.js')
      .then((reg) => reg?.pushManager.getSubscription())
      .then(async (sub) => {
        if (sub && user?.id && (await releaseOthersPush())) {
          // somebody else had notifications on for this device: they stop here, this account starts clean
          try { await sub.unsubscribe(); } catch {}
          setPushState('off');
          return;
        }
        setPushState(sub && Notification.permission === 'granted' ? 'on' : 'off');
      })
      .catch(() => {});
  }, [VAPID_PUB, user?.id]);
  const [pushBanner, setPushBanner] = useState<'none' | 'enable' | 'ios'>('none');
  // the member has written at least one post: the right moment to ask for notifications / install
  const hasPosted = useMemo(
    () => Boolean(user?.id) && posts.some((p: any) => String(p.user_id || '') === String(user.id)),
    [posts, user?.id]
  );
  // the member came back on another day (counted per calendar day, kept locally)
  const [returning, setReturning] = useState(false);
  useEffect(() => {
    try {
      const today = new Date().toISOString().slice(0, 10);
      const days: string[] = JSON.parse(localStorage.getItem('rupel_visit_days') || '[]');
      if (!days.includes(today)) days.push(today);
      localStorage.setItem('rupel_visit_days', JSON.stringify(days.slice(-5)));
      setReturning(days.length >= 2);
    } catch {}
  }, []);
  const dismissPushBanner = (kind: 'enable' | 'ios') => {
    setPushBanner('none');
    try {
      const k = 'rupel_pushbanner_' + kind;
      const n = Number(localStorage.getItem(k + '_n') || '0') + 1;
      localStorage.setItem(k + '_n', String(n));
      localStorage.setItem(k + '_t', String(Date.now()));
    } catch {}
  };
  useEffect(() => {
    if (typeof window === 'undefined' || !user?.id || !(hasPosted || returning)) return;
    const ua = navigator.userAgent || '';
    const isIOS = /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
    const standalone = (navigator as any).standalone === true || window.matchMedia('(display-mode: standalone)').matches;
    let kind: 'enable' | 'ios' | null = null;
    if (isIOS && !standalone) kind = 'ios';
    else if (pushState === 'off') kind = 'enable';
    if (!kind) {
      setPushBanner('none');
      return;
    }
    try {
      const n = Number(localStorage.getItem('rupel_pushbanner_' + kind + '_n') || '0');
      const t = Number(localStorage.getItem('rupel_pushbanner_' + kind + '_t') || '0');
      // show at most twice in total, at least 7 days apart
      if (n >= 2 || (n >= 1 && Date.now() - t < 7 * 24 * 3600 * 1000)) return;
    } catch {}
    const k = kind;
    const timer = setTimeout(() => setPushBanner(k), 10000);
    return () => clearTimeout(timer);
  }, [user?.id, pushState, hasPosted, returning]);
  const [siteCfg, setSiteCfg] = useState<{ maintenance?: any; signups_open?: boolean; read_only?: boolean }>({});
  const [notices, setNotices] = useState<any[]>([]);
  const [ads, setAds] = useState<any[]>([]);
  const [modNotices, setModNotices] = useState<any[]>([]);
  const [modNewIds, setModNewIds] = useState<Set<number>>(new Set());
  const [adminNew, setAdminNew] = useState(0);
  const [promos, setPromos] = useState<{ id: number; post_id: string }[]>([]);
  const [myBan, setMyBan] = useState<{ until: string | null; reason: string | null; permanent: boolean } | null>(null);
  const [noticeHidden, setNoticeHidden] = useState<number[]>([]);
  const [modHidden, setModHidden] = useState<Array<number | string>>([]);
  useEffect(() => {
    try { setModHidden(JSON.parse(localStorage.getItem('rupel_modnotice_hidden') || '[]')); } catch {}
  }, []);
  const hideModNotice = (id: number | string) => {
    const next = [...modHidden, id];
    setModHidden(next);
    try { localStorage.setItem('rupel_modnotice_hidden', JSON.stringify(next.slice(-200))); } catch {}
  };
  const [appBanner, setAppBanner] = useState(false);
  const [siteCfgLoaded, setSiteCfgLoaded] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  useEffect(() => {
    (async () => {
      try {
        const r = await supabase.rpc('site_settings_public');
        if (!r.error && r.data) setSiteCfg(r.data as any);
      } catch {}
      setSiteCfgLoaded(true);
      try {
        const r = await supabase
          .from('announcements')
          .select('id,title_ku,title_so,body_ku,body_so,level,link_url')
          .order('created_at', { ascending: false })
          .limit(3);
        if (!r.error && Array.isArray(r.data)) setNotices(r.data);
      } catch {}
      try {
        const r = await supabase.rpc('active_ads');
        if (!r.error && Array.isArray(r.data)) setAds(r.data);
      } catch {}
      try {
        const r = await supabase.rpc('bot_accounts');
        if (!r.error && Array.isArray(r.data)) setBotHandles((r.data as any[]).map((x) => String(x.username || '').replace(/^@+/, '').toLowerCase()));
      } catch {}
      try {
        const r = await supabase.rpc('feed_priority');
        if (!r.error && Array.isArray(r.data)) setFeedPrio(r.data as any);
      } catch {}
      try {
        const r = await supabase.rpc('active_promotions');
        if (!r.error && Array.isArray(r.data)) setPromos(r.data as any);
      } catch {}
    })();
    try {
      setNoticeHidden(JSON.parse(localStorage.getItem('rupel_notice_hidden') || '[]'));
    } catch {}
    try {
      const views = JSON.parse(localStorage.getItem('rupel_prio_views') || '{}');
      if (views && typeof views === 'object') setSeenPrio(Object.keys(views).filter((k) => Number(views[k]) >= PRIO_MAX_VIEWS));
    } catch {}
  }, []);
  useEffect(() => {
    if (!user?.id) {
      setModNotices([]);
      setAdminNew(0);
      return;
    }
    let stop = false;
    const load = async () => {
      try {
        const r = await supabase
          .from('mod_notices')
          .select('id,kind,reason,preview,is_read,created_at')
          .order('created_at', { ascending: false })
          .limit(20);
        if (!stop && !r.error && Array.isArray(r.data)) setModNotices(r.data);
      } catch {}
    };
    load();
    const t = setInterval(load, 60000);
    (async () => {
      try {
        const a = await supabase.rpc('is_admin');
        if (a.error || a.data !== true) return;
        const st = await supabase.rpc('admin_stats');
        if (!stop && !st.error && st.data) setAdminNew(Number((st.data as any).reports_new) || 0);
      } catch {}
    })();
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [user?.id]);
  useEffect(() => {
    if (!user?.id) {
      setMyBan(null);
      return;
    }
    supabase.rpc('my_ban').then(({ data, error }) => {
      setMyBan(!error && Array.isArray(data) && data[0] ? (data[0] as any) : null);
    });
  }, [user?.id]);
  const hideNotice = (id: number) => {
    const next = [...noticeHidden, id];
    setNoticeHidden(next);
    try {
      localStorage.setItem('rupel_notice_hidden', JSON.stringify(next));
    } catch {}
  };
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!/Android/i.test(navigator.userAgent || '')) return;
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (document.referrer || '').startsWith('android-app://');
    if (standalone) return;
    try {
      const n = Number(localStorage.getItem('rupel_appbanner_n') || '0');
      const t = Number(localStorage.getItem('rupel_appbanner_t') || '0');
      if (n >= 2 || (n >= 1 && Date.now() - t < 7 * 24 * 3600 * 1000)) return;
    } catch {}
    const timer = setTimeout(() => setAppBanner(true), 6000);
    return () => clearTimeout(timer);
  }, []);
  const dismissAppBanner = () => {
    setAppBanner(false);
    try {
      localStorage.setItem('rupel_appbanner_n', String(Number(localStorage.getItem('rupel_appbanner_n') || '0') + 1));
      localStorage.setItem('rupel_appbanner_t', String(Date.now()));
    } catch {}
  };
  const togglePush = async (want: boolean) => {
    if (!user?.id || pushState === 'busy') return;
    setPushState('busy');
    try {
      const reg = (await navigator.serviceWorker.getRegistration('/sw.js')) || (await navigator.serviceWorker.register('/sw.js'));
      await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      if (!want) {
        if (existing) {
          await supabase.from('push_subscriptions').delete().eq('endpoint', existing.endpoint);
          await existing.unsubscribe();
        }
        setPushState('off');
        return;
      }
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        setPushState(perm === 'denied' ? 'denied' : 'off');
        return;
      }
      await releaseOthersPush();
      const sub = existing || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToBytes(VAPID_PUB) }));
      const j: any = sub.toJSON();
      const { error } = await supabase.from('push_subscriptions').upsert(
        { user_id: user.id, endpoint: sub.endpoint, p256dh: j.keys?.p256dh, auth: j.keys?.auth, lang },
        { onConflict: 'endpoint' }
      );
      setPushState(error ? 'off' : 'on');
    } catch {
      setPushState('off');
    }
  };
  const [regStep, setRegStep] = useState<1 | 2>(1);
  useEffect(() => {
    const u = username.trim().toLowerCase().replace(/^@+/, '');
    if (!/^[a-z0-9_.]{3,20}$/.test(u)) { setUnState('idle'); return; }
    setUnState('checking');
    let live = true;
    const t = setTimeout(async () => {
      const { data } = await supabase.from('profiles').select('id').ilike('username', u).limit(1);
      if (live) setUnState(data && data.length ? 'taken' : 'free');
    }, 400);
    return () => { live = false; clearTimeout(t); };
  }, [username]);
  const [regInterests, setRegInterests] = useState<string[]>([]);
  const [regTerms, setRegTerms] = useState(false);
  const [regDigest, setRegDigest] = useState(false);
  const [digestOn, setDigestOn] = useState(false);
  useEffect(() => {
    if (!user?.id) { setDigestOn(false); return; }
    supabase.from('user_consents').select('digest_optin').eq('user_id', user.id).maybeSingle()
      .then(({ data }) => setDigestOn(Boolean((data as any)?.digest_optin)));
  }, [user?.id]);
  const toggleDigest = async (v: boolean) => {
    setDigestOn(v);
    const { error } = await supabase.rpc('set_digest_optin', { p_on: v });
    if (error) setDigestOn(!v);
  };
  const [dzMode, setDzMode] = useState<'none' | 'deactivate' | 'delete'>('none');
  const [dzDays, setDzDays] = useState<'7' | '30' | 'date'>('7');
  const [dzDate, setDzDate] = useState('');
  const [dzPass, setDzPass] = useState('');
  const [dzUser, setDzUser] = useState('');
  const [dzBusy, setDzBusy] = useState(false);
  const [dzReasons, setDzReasons] = useState<string[]>([]);
  const [dzOther, setDzOther] = useState('');
  const [pwCur, setPwCur] = useState('');
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [recoveryPending, setRecoveryPending] = useState(false);
  // Email templates that link with ?token_hash=...&type=recovery (instead of the default #access_token=...)
  useEffect(() => {
    try {
      const q = new URLSearchParams(BOOT_SEARCH);
      const th = q.get('token_hash');
      if (!th || q.get('type') !== 'recovery') return;
      setRecoveryPending(true);
      window.history.replaceState(null, '', window.location.pathname);
      supabase.auth.verifyOtp({ token_hash: th, type: 'recovery' }).then(({ error }) => {
        setRecoveryPending(false);
        if (error) {
          alert(dict.rcExpired);
          setIsRegisterMode(false);
          setShowAuthModal(true);
        } else {
          setRecoveryMode(true);
        }
      });
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    try {
      const h = BOOT_HASH;
      if (!h.includes('type=recovery') && !h.includes('error_code=')) return;
      const q = new URLSearchParams(h.replace(/^#/, ''));
      if (q.get('error_code') || q.get('error')) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        setTimeout(() => { alert(dict.rcExpired); setIsRegisterMode(false); setShowAuthModal(true); }, 300);
        return;
      }
      setRecoveryPending(true);
      const t = setTimeout(() => setRecoveryPending(false), 8000);
      return () => clearTimeout(t);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [pwNew, setPwNew] = useState('');
  const [pwNew2, setPwNew2] = useState('');
  const [codeEmail, setCodeEmail] = useState('');
  const [codeVal, setCodeVal] = useState('');
  const [codeOpen, setCodeOpen] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null);
  const [confirmNote, setConfirmNote] = useState('');
  const [codeBusy, setCodeBusy] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [emOpen, setEmOpen] = useState(false);
  const [emNew, setEmNew] = useState('');
  const [emPass, setEmPass] = useState('');
  const [emBusy, setEmBusy] = useState(false);
  const [mutedInput, setMutedInput] = useState('');
  const [favQuery, setFavQuery] = useState('');
  const [rawNotifications, setNotifications] = useState<NotificationItem[]>([]);
  const notifications = useMemo(
    () =>
      rawNotifications.filter((n: any) => {
        const a = n.actorId ? String(n.actorId) : '';
        if (a && (blockedIds.includes(a) || blockedMeIds.includes(a))) return false;
        if ((n.type === 'like' || n.type === 'comment_like') && !prefs.nLike) return false;
        if ((n.type === 'comment' || n.type === 'reply') && !prefs.nComment) return false;
        if (n.type === 'repost' && !prefs.nRepost) return false;
        if (n.type === 'follow' && !prefs.nFollow) return false;
        if (n.type === 'mention' && !prefs.nMention) return false;
        return true;
      }),
    [rawNotifications, blockedIds, blockedMeIds, prefs.nLike, prefs.nComment, prefs.nRepost, prefs.nFollow, prefs.nMention]
  );
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [notifSeenAt, setNotifSeenAt] = useState<number>(0);
  const [notifNewIds, setNotifNewIds] = useState<Set<string>>(new Set());
  const [notifVisible, setNotifVisible] = useState<number>(20);
  const allProfilesRef = useRef<any[]>([]);

  const [editingPostId, setEditingPostId] = useState<number | null>(null);
  const [editingPostContent, setEditingPostContent] = useState('');

  const [profile, setProfile] = useState<any>(null);
  // ---- welcome wizard: full-screen steps for new members (profile -> follow -> hello post -> notifications) ----
  const [wizOpen, setWizOpen] = useState(false);
  const [wizStep, setWizStep] = useState(0);
  const [wizName, setWizName] = useState('');
  const [wizBusy, setWizBusy] = useState(false);
  const [wizVerifySkip, setWizVerifySkip] = useState(false);
  const wizFileRef = useRef<HTMLInputElement | null>(null);
  const wizDoneKey = user?.id ? 'rupel_wiz_done_' + user.id : '';
  // entering the hello step: put the ready-made greeting into the box (a placeholder alone would never be posted)
  useEffect(() => {
    if (wizOpen && wizStep === 2) setContent((prev) => (prev.trim() ? prev : dict.onbHello));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wizOpen, wizStep]);
  // one welcome e-mail for brand-new members (the server decides: confirmed, created in the last 3 days, never twice)
  useEffect(() => {
    if (!user?.id || !profile?.id) return;
    const k = 'rupel_welcome_mail_' + user.id;
    try { if (localStorage.getItem(k)) return; localStorage.setItem(k, '1'); } catch { return; }
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const tok = data.session?.access_token;
        if (!tok) return;
        await fetch('/api/welcome-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
          body: JSON.stringify({ lang, name: profile?.display_name || profile?.username || '' }),
        });
      } catch {}
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, profile?.id]);
  // ---- e-mail confirmation with a 3-day grace period (SQL: email_grace.sql) ----
  const [emailSt, setEmailSt] = useState<{ verified: boolean; deadline: string | null } | null>(null);
  const [evCode, setEvCode] = useState('');
  const [evBusy, setEvBusy] = useState(false);
  const [evOpen, setEvOpen] = useState(true);
  const evToken = async () => (await supabase.auth.getSession()).data.session?.access_token || '';
  const loadEmailStatus = async () => {
    try {
      const r = await supabase.rpc('my_email_status');
      if (!r.error && r.data) setEmailSt({ verified: !!(r.data as any).verified, deadline: (r.data as any).deadline || null });
    } catch {}
  };
  useEffect(() => {
    if (!user?.id) { setEmailSt(null); return; }
    loadEmailStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);
  // coming back from the mail app (link tapped there): ask again, so the lock disappears without a reload
  useEffect(() => {
    if (!user?.id || !emailSt || emailSt.verified) return;
    const onVis = () => { if (document.visibilityState === 'visible') loadEmailStatus(); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, emailSt?.verified]);
  const emailLeftMs = emailSt?.deadline ? Date.parse(emailSt.deadline) - Date.now() : 0;
  const emailLeftDays = Math.ceil(emailLeftMs / 86400000);
  const emailLocked = !!(emailSt && !emailSt.verified);
  const sendVerifyCode = async () => {
    if (evBusy) return;
    setEvBusy(true);
    try {
      const tok = await evToken();
      const r = await fetch('/api/email-verify', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` }, body: JSON.stringify({ action: 'send' }) });
      if (r.status === 429) setToastMsg(dict.evWait);
      else if (r.ok) { setEvOpen(true); setToastMsg(dict.evSent); }
      else setToastMsg(kuErr(String(r.status), lang));
    } catch {}
    setEvBusy(false);
  };
  const checkVerifyCode = async () => {
    if (evBusy || evCode.replace(/\D/g, '').length !== 6) return;
    setEvBusy(true);
    try {
      const tok = await evToken();
      const r = await fetch('/api/email-verify', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` }, body: JSON.stringify({ action: 'check', code: evCode }) });
      if (r.ok) { setEmailSt((p) => (p ? { ...p, verified: true } : p)); setEvCode(''); setEvOpen(false); setToastMsg(dict.evDone); }
      else setToastMsg(dict.evBad);
    } catch {}
    setEvBusy(false);
  };
  // the link in the e-mail brings people back with ?verified=1
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search);
      if (q.get('verified') === '1') { setToastMsg(dict.evDone); loadEmailStatus(); }
      if (q.has('verified')) { q.delete('verified'); const qs = q.toString(); window.history.replaceState(null, '', window.location.pathname + (qs ? '?' + qs : '')); }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // a brand-new unverified member gets the first code automatically (once per device)
  useEffect(() => {
    if (!user?.id || !emailSt || emailSt.verified) return;
    const k = 'rupel_verify_sent_' + user.id;
    try { if (localStorage.getItem(k)) return; localStorage.setItem(k, '1'); } catch { return; }
    const created = Date.parse(String(user.created_at || ''));
    if (!created || Date.now() - created > 24 * 3600 * 1000) return;
    sendVerifyCode();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, emailSt?.verified]);
  const closeWizard = () => {
    setWizOpen(false);
    setContent((prev) => (isOnbHello(prev) ? '' : prev));
    try { if (wizDoneKey) localStorage.setItem(wizDoneKey, '1'); } catch {}
    // remember it on the account too, so it never comes back on another device or after clearing the browser
    try { supabase.auth.updateUser({ data: { wiz_done: true } }); } catch {}
  };
  useEffect(() => {
    if (!user?.id || !profile?.id || wizOpen) return;
    if ((user as any).user_metadata?.wiz_done) return;
    try {
      if (localStorage.getItem(wizDoneKey)) return;
    } catch { return; }
    const created = Date.parse(String(user.created_at || ''));
    if (!created || Date.now() - created > 2 * 24 * 3600 * 1000) return; // only right after signup
    if (!emailSt) return; // wait until we know if the e-mail is confirmed (the first screen depends on it)
    setWizName(String(profile.full_name || ''));
    setWizStep(0);
    setWizOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, profile?.id, !!emailSt]);
  const [allProfiles, setAllProfiles] = useState<any[]>([]);
  // people search safety net: the member list is loaded once, so a brand-new member can be missing from it.
  // When the typed name finds nobody locally, ask the database directly and merge what it returns.
  useEffect(() => {
    const q = searchQuery.trim().replace(/^@+/, '').toLowerCase();
    if (q.length < 2 || q.startsWith('#')) return;
    const t = setTimeout(async () => {
      const esc = q.replace(/[%_\\,()]/g, '');
      if (!esc) return;
      const r = await supabase.from('profiles').select('*').or(`username.ilike.%${esc}%,full_name.ilike.%${esc}%`).limit(10);
      if (r.error || !r.data || r.data.length === 0) return;
      setAllProfiles((prev) => {
        const have = new Set(prev.map((x: any) => String(x.id)));
        const add = (r.data as any[]).filter((x) => !have.has(String(x.id)));
        return add.length ? [...prev, ...add] : prev;
      });
    }, 350);
    return () => clearTimeout(t);
  }, [searchQuery]);
  const visibleProfiles = useMemo(
    () => allProfiles.filter((p: any) => !blockedIds.includes(String(p.id)) && !blockedMeIds.includes(String(p.id))),
    [allProfiles, blockedIds, blockedMeIds]
  );
  const verifiedMap = useMemo(() => {
    const m = new Map<string, 'official' | 'founder' | 'verified'>();
    allProfiles.forEach((p: any) => {
      const h = String(p?.username || '').replace(/^@+/, '').toLowerCase();
      if (!h) return;
      if (p.official === true) m.set(h, 'official');
      else if (p.founder === true) m.set(h, 'founder');
      else if (p.verified === true) m.set(h, 'verified');
    });
    return m;
  }, [allProfiles]);
  const friendSet = useMemo(() => {
    const st = new Set<string>();
    allProfiles.forEach((p: any) => {
      const h = String(p?.username || '').replace(/^@+/, '').toLowerCase();
      if (h && p.friend === true) st.add(h);
    });
    return st;
  }, [allProfiles]);
  const isFriend = (handle: string) => friendSet.has(String(handle || '').replace(/^@+/, '').toLowerCase());
  const badgeOf = (handle: string) => verifiedMap.get(String(handle || '').replace(/^@+/, '').toLowerCase()) || null;
  const [verInfo, setVerInfo] = useState<'official' | 'founder' | 'verified' | null>(null);
  // Ranking hints for follow suggestions (ids + score only; never shown). Falls back to no boost if the SQL is not run.
  const [sugScores, setSugScores] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    if (!user?.id) return;
    let off = false;
    (async () => {
      try {
        const r = await supabase.rpc('suggestion_scores');
        if (off) return;
        if (r.error || !Array.isArray(r.data)) { setSugScores({}); return; }
        const m: Record<string, number> = {};
        (r.data as any[]).forEach((x) => { m[String(x.user_id)] = Number(x.score) || 0; });
        setSugScores(m);
      } catch { if (!off) setSugScores({}); }
    })();
    return () => { off = true; };
  }, [user?.id]);
  // Official-account posts get top priority only until the reader has seen them PRIO_MAX_VIEWS times (counted on this device).
  const [seenPrio, setSeenPrio] = useState<string[]>([]);
  const [botHandles, setBotHandles] = useState<string[]>([]);
  const isBot = (handle: string) => botHandles.includes(String(handle || '').replace(/^@+/, '').toLowerCase());
  const [feedPrio, setFeedPrio] = useState<{ post_id: string; kind: string }[]>([]);
  // each visit where the feed stays on screen for a few seconds counts as one view of the official posts in it;
  // after PRIO_MAX_VIEWS views they lose their top spot (on the next visit, so the feed never reorders under the reader's eyes)
  useEffect(() => {
    if (!feedPrio.length) return;
    const t = setTimeout(() => {
      try {
        const views: Record<string, number> = JSON.parse(localStorage.getItem('rupel_prio_views') || '{}') || {};
        feedPrio.filter((x) => x.kind !== 'pin').forEach((x) => { const k = String(x.post_id); views[k] = (Number(views[k]) || 0) + 1; });
        const keys = Object.keys(views);
        if (keys.length > 200) keys.slice(0, keys.length - 200).forEach((k) => delete views[k]);
        localStorage.setItem('rupel_prio_views', JSON.stringify(views));
      } catch {}
    }, 6000);
    return () => clearTimeout(t);
  }, [feedPrio]);
  const discoverProfiles = useMemo(() => visibleProfiles.filter((p: any) => p?.hidden !== true), [visibleProfiles]);
  const [tierStats, setTierStats] = useState<Record<string, { posts: number; recent: number; followers: number; orig?: number; inter?: number }> | null>(null);
  const [viewedAuthor, setViewedAuthorState] = useState<{
    name: string;
    handle: string;
    userId?: string;
  } | null>(null);

  const setViewedAuthor = (
    val: { name: string; handle: string; userId?: string } | null
  ) => {
    setViewedAuthorState(val);
    try {
      if (val) sessionStorage.setItem("rupel_viewed_author", JSON.stringify(val));
      else sessionStorage.removeItem("rupel_viewed_author");
    } catch {}
  };

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("rupel_viewed_author");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.handle) {
          setViewedAuthorState(parsed);
          setActiveSection("profile");
        }
      }
    } catch {}
  }, []);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [bio, setBio] = useState('');
  const [location, setLocation] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [editFullName, setEditFullName] = useState('');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [profileTab, setProfileTab] = useState<'posts' | 'media' | 'replies' | 'saved'>('posts');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [profileShowSuggested, setProfileShowSuggested] = useState(true);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [toastMsg, setToastMsg] = useState('');
  const [shareMenuId, setShareMenuId] = useState<string | null>(null);
  useEffect(() => {
    if (!shareMenuId) return;
    const close = () => setShareMenuId(null);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [shareMenuId]);
  const [scriptFlipped, setScriptFlipped] = useState<string[]>([]);
  // automatic alphabet switching (Settings > Alfabeya nivîsan): true when this text should be shown converted by default
  const autoFlip = (t: string): boolean => {
    const mode = prefs.script;
    if (mode !== 'latin' && mode !== 'arabic') return false;
    const txt = String(t || '').replace(/https?:\/\/\S+|www\.\S+|[@#][\w.-]+/gi, '');
    if (mode === 'latin') return hasArabicScript(txt) && /[\u0600-\u06FF]/.test(txt);
    return !hasArabicScript(txt) && /[A-Za-z\u00C0-\u024F]/.test(txt);
  };
  const [authReady, setAuthReady] = useState(false);
  const [deepLinkHandle, setDeepLinkHandle] = useState('');

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [sidebarSettingsOpen, setSidebarSettingsOpen] = useState(true);
  const [activeSection, setActiveSection] = useState<
    'feed' | 'bookmarks' | 'profile' | 'settings' | 'blocked' | 'post' | 'prefs'
  >('feed');

  useEffect(() => {
    setMounted(true);

    try {
      const savedLang = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (savedLang === 'ku' || savedLang === 'so') {
        setLang(savedLang);
      }
      const rawBookmarks = window.localStorage.getItem(BOOKMARKS_STORAGE_KEY);
      if (rawBookmarks) {
        const parsed = JSON.parse(rawBookmarks);
        if (Array.isArray(parsed)) setSavedPostIds(parsed.map(Number));
      }
    } catch {
      // Ignore storage access issues
    }

    fetchPosts();
    fetchProfile();
    fetchFollows();
    fetchComments();
    fetchCommentLikes();

    // An account deleted by an admin keeps working on the phone until its token runs out: ask the server and sign out locally if the user is gone
    let lastAliveCheck = 0;
    const checkAlive = async () => {
      const now = Date.now();
      if (now - lastAliveCheck < 30000) return;
      lastAliveCheck = now;
      try {
        const { data: s0 } = await supabase.auth.getSession();
        if (!s0.session) return;
        const { error } = await supabase.auth.getUser();
        const st = (error as any)?.status;
        if (error && (st === 401 || st === 403 || st === 404)) {
          await supabase.auth.signOut({ scope: 'local' });
          setUser(null);
          setAccountGone(true);
        }
      } catch {
        // offline or temporary error: keep the session
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') checkAlive();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', checkAlive);

    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setAuthReady(true);
      if (session) checkAlive();
      // The PASSWORD_RECOVERY event can fire before this component subscribes; fall back to the captured URL hash.
      if (session && BOOT_HASH.includes('type=recovery') && !BOOT_HASH.includes('error_code=')) {
        setRecoveryMode(true);
        setRecoveryPending(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (_event === 'PASSWORD_RECOVERY') { setRecoveryMode(true); setRecoveryPending(false); }
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile();
      }
    });

    return () => {
      subscription.unsubscribe();
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', checkAlive);
    };
  }, []);

  // Toast auto-hide
  useEffect(() => {
    if (!toastMsg) return;
    const id = setTimeout(() => setToastMsg(''), 2400);
    return () => clearTimeout(id);
  }, [toastMsg]);

  // Invite link: /join/CODE -> /?invite=CODE (opens registration when the code is valid and unused)
  useEffect(() => {
    (async () => {
      let code = '';
      try {
        code = (new URLSearchParams(window.location.search).get('invite') || window.localStorage.getItem('rupel_invite') || '')
          .replace(/[^A-Za-z0-9]/g, '')
          .toUpperCase();
      } catch {}
      if (!code) return;
      const r = await supabase.rpc('invite_valid', { p_code: code });
      if (r.error || r.data !== true) {
        try { window.localStorage.removeItem('rupel_invite'); } catch {}
        return;
      }
      try { window.localStorage.setItem('rupel_invite', code); } catch {}
      setInviteCode(code);
      setIsRegisterMode(true);
      setShowAuthModal(true);
    })();
  }, []);

  // The landing page is for guests on the bare home address; shared posts, profiles, invites and sign-up links skip it
  const [showLanding, setShowLanding] = useState(false);
  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const deep = ['p', 'u', 'reg'].some((k) => sp.get(k)) || window.location.pathname !== '/';
      setShowLanding(!deep);
    } catch {}
  }, []);

  // Link from the old waitlist acceptance e-mail: /?reg=<email> opens the sign-up with the address filled in
  useEffect(() => {
    if (!authReady || user) return;
    try {
      const em = (new URLSearchParams(window.location.search).get('reg') || '').trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return;
      setEmail(em);
      setIsRegisterMode(true);
      setRegStep(1);
      setShowAuthModal(true);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.id]);

  // Count guest visits (no personal data). Kept under the old 'coming_soon' key so the admin overview chart continues.
  useEffect(() => {
    if (!authReady || user) return;
    try {
      const today = new Date().toISOString().slice(0, 10);
      const isNewToday = window.localStorage.getItem('rupel_cs_day') !== today;
      window.localStorage.setItem('rupel_cs_day', today);
      supabase.rpc('track_visit', { p_page: 'coming_soon', p_unique: isNewToday }).then(() => {}, () => {});
      // where did this visitor come from? (?utm_source=meta) a short word only; the first source is kept for signup
      const raw = (new URLSearchParams(window.location.search).get('utm_source') || '').toLowerCase();
      if (/^[a-z0-9_-]{1,24}$/.test(raw) && !window.localStorage.getItem('rupel_src')) window.localStorage.setItem('rupel_src', raw);
      const src = /^[a-z0-9_-]{1,24}$/.test(raw) ? raw : '';
      if (src) {
        const seenKey = 'rupel_src_day_' + src;
        const newSrcToday = window.localStorage.getItem(seenKey) !== today;
        window.localStorage.setItem(seenKey, today);
        supabase.rpc('track_source_visit', { p_source: src, p_unique: newSrcToday }).then(() => {}, () => {});
      }
    } catch {
      supabase.rpc('track_visit', { p_page: 'coming_soon', p_unique: false }).then(() => {}, () => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.id]);

  // Deep link: ?u=handle opens that profile
  useEffect(() => {
    try {
      const u = new URLSearchParams(window.location.search).get('u');
      if (u && /^[A-Za-z0-9_.-]{1,40}$/.test(u)) setDeepLinkHandle(u.toLowerCase());
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!deepLinkHandle || !authReady) return;
    const mine = [
      profile?.username,
      user?.user_metadata?.username,
      user?.email ? String(user.email).split('@')[0] : '',
    ]
      .map((v: any) => String(v || '').toLowerCase().replace(/\s+/g, '').replace(/^@+/, ''))
      .filter(Boolean);
    if (user && mine.includes(deepLinkHandle)) {
      setViewedAuthor(null);
    } else {
      setViewedAuthor({ name: deepLinkHandle, handle: '@' + deepLinkHandle });
    }
    setIsEditingProfile(false);
    setActiveSection('profile');
    setDeepLinkHandle('');
    try {
      window.history.replaceState(null, '', window.location.pathname);
    } catch {
      // ignore
    }
  }, [deepLinkHandle, authReady]);

  const changeLanguage = (nextLang: 'ku' | 'so') => {
    setLang(nextLang);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, nextLang);
    } catch {
      // Ignore storage errors
    }
  };

  const toggleBookmark = (postId: number) => {
    setSavedPostIds((prev) => {
      const exists = prev.includes(postId);
      const next = exists ? prev.filter((id) => id !== postId) : [...prev, postId];
      try {
        window.localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const normHandle = (h?: string | null) => (h || "").trim().toLowerCase();

  const resolveUserIdByHandle = async (handle?: string | null): Promise<string | null> => {
    const clean = normHandle(handle).replace(/^@/, "");
    if (!clean) return null;
    // Exact match only (escape % and _ which are wildcards in ilike).
    const escaped = clean.replace(/[%_\\]/g, (m) => "\\" + m);

    const { data: profMatch } = await supabase
      .from("profiles")
      .select("id, username")
      .ilike("username", escaped)
      .limit(1)
      .maybeSingle();
    if (profMatch?.id) return String(profMatch.id);

    const { data: postMatch } = await supabase
      .from("posts")
      .select("user_id, author_handle")
      .ilike("author_handle", "@" + escaped)
      .not("user_id", "is", null)
      .limit(1)
      .maybeSingle();
    return postMatch?.user_id ? String(postMatch.user_id) : null;
  };

  const mapDbNotification = (
    row: any,
    idToHandle?: Map<string, string>
  ): NotificationItem & { recipientId?: string; actorId?: string } => {
    const actorId = row.actor_id ? String(row.actor_id) : undefined;
    const recipientId = row.recipient_id ? String(row.recipient_id) : undefined;
    const resolvedActor =
      normHandle(row.actorHandle) ||
      (actorId && idToHandle?.get(actorId)) ||
      actorId ||
      "";
    const resolvedTarget =
      normHandle(row.targetHandle) ||
      (recipientId && idToHandle?.get(recipientId)) ||
      recipientId ||
      "";
    return {
      id: String(row.id),
      type: row.type,
      actorHandle: resolvedActor,
      targetHandle: resolvedTarget,
      postId: row.post_id ?? undefined,
      preview: (row.type === 'reply' || row.type === 'comment_like') && row.message ? String(row.message) : undefined,
      createdAt: row.created_at ?? new Date().toISOString(),
      isRead: row.is_read === true,
      recipientId,
      actorId,
    };
  };

  const fetchNotifications = async () => {
    const [{ data, error }, { data: profilesRows }, { data: postsRows }] = await Promise.all([
      supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(100),
      supabase.from("profiles").select("*"),
      supabase.from("posts").select("user_id, author_handle").not("user_id", "is", null),
    ]);
    if (error || !data) return;

    const idToHandle = new Map<string, string>();
    setAllProfiles(profilesRows || []);
        setAllProfiles(profilesRows || []);
        setAllProfiles(profilesRows || []);
        (profilesRows || []).forEach((p: any) => {
      if (p?.id && p?.username) {
        idToHandle.set(String(p.id), `@${normHandle(p.username).replace(/^@/, "")}`);
      }
    });
    (postsRows || []).forEach((pt: any) => {
      if (pt?.user_id && pt?.author_handle) {
        const h = normHandle(pt.author_handle);
        if (h) idToHandle.set(String(pt.user_id), h.startsWith("@") ? h : `@${h}`);
      }
    });
    if (user?.id && myHandle) {
      idToHandle.set(String(user.id), normHandle(myHandle));
    }

    setNotifications(data.map((r: any) => mapDbNotification(r, idToHandle)));
  };

  const pushNotification = async (
    item: Omit<NotificationItem, "id" | "createdAt"> & {
      recipientId?: string | null;
      actorId?: string | null;
      message?: string;
    }
  ) => {
    const actor = normHandle(item.actorHandle || myHandle);
    const target = normHandle(item.targetHandle);
      const optimistic: NotificationItem & { recipientId?: string | null; actorId?: string | null } = {
      ...item,
        recipientId: item.recipientId ?? undefined,
        actorId: item.actorId ?? undefined,
      actorHandle: actor,
      targetHandle: target,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    setNotifications((prev) => [optimistic, ...prev]);

    const actorId = item.actorId ?? user?.id ?? null;
    const recipientId = item.recipientId ?? (await resolveUserIdByHandle(target));
    if (!actorId || !recipientId || actorId === recipientId) return;

    const msg =
      item.message ||
      (item.type === "follow"
        ? `${actor} started following you`
        : item.type === "like"
        ? `${actor} liked your post`
        : `${actor} interacted with your post`);

    const insertNotif = (type: string) =>
      supabase
        .from("notifications")
        .insert([{
          recipient_id: recipientId,
          actor_id: actorId,
          type,
          post_id: item.postId ?? null,
          message: msg,
          is_read: false,
        }])
        .select()
        .single();
    let { data, error } = await insertNotif(item.type);
    // if the database does not know the new types yet (notifications_types.sql not run), fall back to the old ones
    if (error && (item.type === 'reply' || item.type === 'comment_like')) {
      ({ data, error } = await insertNotif(item.type === 'reply' ? 'comment' : 'like'));
    }

    if (error) {
      console.error("Notification insert failed:", error.message);
      return;
    }
    if (data?.id) {
      supabase.auth.getSession().then(({ data: sess }) => {
        const tk = sess.session?.access_token;
        if (!tk) return;
        fetch('/api/push', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tk}` },
          body: JSON.stringify({ notificationId: data.id }),
        }).catch(() => {});
      });
    }
    if (data) {
      const saved = mapDbNotification({
        ...data,
        actorHandle: actor,
        targetHandle: target,
      });
      setNotifications((prev) => [saved, ...prev.filter((n) => n.id !== optimistic.id && n.id !== saved.id)]);
    }
  };
  const fetchPosts = async () => {
    const { data } = await supabase
      .from('posts')
      .select('*')
      .order('created_at', { ascending: false });
    if (data) setPosts(data);
  };

  const fetchComments = async () => {
    const { data, error } = await supabase
      .from('comments')
      .select('*')
      .order('created_at', { ascending: true });
    if (!error && data) {
      const grouped: Record<number, CommentItem[]> = {};
      data.forEach((c: any) => {
        const pid = Number(c.post_id);
        if (!grouped[pid]) grouped[pid] = [];
        grouped[pid].push(c);
      });
      setCommentsByPost(grouped);
    }
  };

  const fetchCommentLikes = async () => {
    const { data, error } = await supabase.from('comment_likes').select('comment_id, user_id');
    if (error || !data) return;
    const m: Record<string, string[]> = {};
    data.forEach((r: any) => {
      const k = String(r.comment_id);
      (m[k] = m[k] || []).push(String(r.user_id));
    });
    setCommentLikes(m);
  };

  const cmLikeNotified = useRef<Set<string>>(new Set());
  const toggleCommentLike = async (c: any) => {
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    if (!/^\d+$/.test(String(c.id))) return;
    const k = String(c.id);
    const uid = String(user.id);
    const had = (commentLikes[k] || []).includes(uid);
    setCommentLikes((prev) => ({
      ...prev,
      [k]: had ? (prev[k] || []).filter((x) => x !== uid) : [...(prev[k] || []), uid],
    }));
    const r = had
      ? await supabase.from('comment_likes').delete().eq('comment_id', c.id).eq('user_id', user.id)
      : await supabase.from('comment_likes').insert([{ comment_id: c.id, user_id: user.id }]);
    if (r.error) { fetchCommentLikes(); return; }
    if (!had && c.user_id && String(c.user_id) !== uid && c.author_handle) {
      const nk = 'cl:' + k;
      if (!cmLikeNotified.current.has(nk)) {
        cmLikeNotified.current.add(nk);
        pushNotification({
          type: 'comment_like',
          actorHandle: myHandle,
          targetHandle: String(c.author_handle).toLowerCase(),
          recipientId: String(c.user_id),
          postId: Number(c.post_id),
          preview: String(c.content || '').replace(/\[\[(?:stk|img):[^\]]*\]\]/g, ' ').trim().slice(0, 60),
          message: String(c.content || '').replace(/\[\[(?:stk|img):[^\]]*\]\]/g, ' ').trim().slice(0, 60),
        });
      }
    }
  };

  const startReply = (postId: number, c: any) => {
    const rootId = c.parent_id || c.id;
    const h = String(c.author_handle || '');
    setReplyTo((prev) => ({ ...prev, [postId]: { id: rootId, handle: h } }));
    if (c.parent_id && h) {
      setCommentInputs((prev) => ((prev[postId] || '').trim() ? prev : { ...prev, [postId]: h + ' ' }));
    }
    setTimeout(() => {
      try {
        (document.querySelector(`[data-cmt="${postId}"]`) as HTMLInputElement | null)?.focus();
      } catch {}
    }, 60);
  };

  const fetchFollows = async () => {
    const [{ data: followsRows, error }, { data: profilesRows }, { data: postsRows }] =
      await Promise.all([
        supabase.from("follows").select("follower_id, following_id"),
        supabase.from("profiles").select("*"),
        supabase.from("posts").select("user_id, author_handle").not("user_id", "is", null),
      ]);
    if (error || !followsRows) return;
    setAllProfiles(profilesRows || []);

    const idToHandle = new Map<string, string>();
    (profilesRows || []).forEach((p: any) => {
      if (p?.id && p?.username) {
        idToHandle.set(String(p.id), `@${normHandle(p.username).replace(/^@/, "")}`);
      }
    });
    (postsRows || []).forEach((pt: any) => {
      if (pt?.user_id && pt?.author_handle) {
        const h = normHandle(pt.author_handle);
        if (h) idToHandle.set(String(pt.user_id), h.startsWith("@") ? h : `@${h}`);
      }
    });
    if (user?.id && myHandle) {
      idToHandle.set(String(user.id), normHandle(myHandle));
    }

    const mapped = followsRows.map((row: any) => {
      const fId = String(row.follower_id || "");
      const tId = String(row.following_id || "");
      return {
        follower_handle: idToHandle.get(fId) || fId,
        following_handle: idToHandle.get(tId) || tId,
        follower_id: fId,
        following_id: tId,
      };
    });
    setFollows(mapped as any);
  };

  useEffect(() => {
    if (!followModalType) return;
    setFlQuery('');
    setFlSort('new');
    (async () => {
      try {
        const r: any = await supabase.from('follows').select('follower_id, following_id, created_at');
        if (r?.error || !Array.isArray(r?.data)) return;
        const m: Record<string, number> = {};
        r.data.forEach((row: any) => {
          const t = Date.parse(String(row?.created_at || ''));
          if (!Number.isNaN(t)) m[`${row.follower_id}>${row.following_id}`] = t;
        });
        setFlTimes(m);
      } catch {}
    })();
  }, [followModalType]);

  useEffect(() => {
    allProfilesRef.current = allProfiles as any[];
  }, [allProfiles]);

  useEffect(() => {
    const uid = user?.id ? String(user.id) : '';
    const seenKey = 'rupel_notif_seen_' + uid;
    try {
      const raw = uid ? window.localStorage.getItem(seenKey) : null;
      const n = raw ? Number(raw) : 0;
      setNotifSeenAt(Number.isFinite(n) ? n : 0);
    } catch {
      setNotifSeenAt(0);
    }
    fetchNotifications().catch(() => {});
    if (!uid) return;

    const idMap = () => {
      const m = new Map<string, string>();
      (allProfilesRef.current || []).forEach((p: any) => {
        if (p?.id && p?.username) m.set(String(p.id), '@' + normHandle(p.username).replace(/^@/, ''));
      });
      return m;
    };
    const merge = (rows: any[]) => {
      const map = idMap();
      setNotifications((prev) => {
        const readIds = new Set(rows.filter((r) => r.is_read === true).map((r) => String(r.id)));
        let changed = false;
        const next = prev.map((n) => {
          if (readIds.has(n.id) && !n.isRead) {
            changed = true;
            return { ...n, isRead: true };
          }
          return n;
        });
        const have = new Set(prev.map((n) => n.id));
        const add = rows.filter((r) => !have.has(String(r.id))).map((r) => mapDbNotification(r, map));
        // a member who joined after this page loaded is not in the cached profile list yet: reload profiles so the name shows instead of the id
        if (add.some((n: any) => n.actorId && String(n.actorId) !== uid && !map.has(String(n.actorId)))) {
          setTimeout(() => { fetchNotifications().catch(() => {}); }, 0);
        }
        if (add.length === 0) return changed ? next : prev;
        // a short soft sound for a fresh notification while the app is open (never for old ones caught up by polling)
        try {
          const pf = prefsRef.current;
          const fresh = add.some((n: any) => {
            if (n.isRead || (n.actorId && String(n.actorId) === uid)) return false;
            if (Date.now() - Date.parse(n.createdAt) > 90000) return false;
            if ((n.type === 'like' || n.type === 'comment_like') && !pf.nLike) return false;
            if ((n.type === 'comment' || n.type === 'reply') && !pf.nComment) return false;
            if (n.type === 'repost' && !pf.nRepost) return false;
            if (n.type === 'follow' && !pf.nFollow) return false;
            if (n.type === 'mention' && !pf.nMention) return false;
            return true;
          });
          if (fresh && pf.nSound !== false && document.visibilityState === 'visible' && Date.now() - lastNotifSound.current > 2500) {
            lastNotifSound.current = Date.now();
            const a = new Audio('/sounds/rupel-notify.mp3');
            a.volume = 0.6;
            a.play().catch(() => {});
          }
        } catch {}
        return [...add, ...next].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      });
    };
    const poll = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const { data } = await supabase
        .from('notifications')
        .select('*')
        .eq('recipient_id', uid)
        .order('created_at', { ascending: false })
        .limit(50);
      if (data) merge(data);
    };
    const timer = window.setInterval(poll, 30000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') poll();
    };
    document.addEventListener('visibilitychange', onVisible);
    // the service worker skips the device notification while the app is in front and asks us to refresh instead
    const onSw = (e: MessageEvent) => { if (e?.data?.type === 'rupel-push') poll(); };
    try { navigator.serviceWorker?.addEventListener('message', onSw); } catch {}

    const channel = supabase
      .channel('notifications-realtime-' + uid)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications' },
        (payload: any) => {
          if (payload?.new) merge([payload.new]);
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'notifications' },
        (payload: any) => {
          if (payload?.new) merge([payload.new]);
        }
      )
      .subscribe();

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      try { navigator.serviceWorker?.removeEventListener('message', onSw); } catch {}
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  async function fetchProfile() {
    const { data: authData } = await supabase.auth.getUser();
    const currentUser = authData?.user;
    if (!currentUser) return;

    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', currentUser.id)
      .single();

    if (data) {
      setProfile(data);
      setBio(data.bio || '');
      setProfileSongId(SONG_REF_RE.test(String(data.profile_song || '')) ? String(data.profile_song) : '');
      setProfileSongDirty(false);
      setLocation(data.location || '');
      setAvatarUrl(data.avatar_url || '');
      setEditFullName(data.full_name || '');
    } else if (currentUser.user_metadata) {
      const metaName = currentUser.user_metadata.fullname || '';
      const metaUser =
        currentUser.user_metadata.username || currentUser.email?.split('@')[0] || '';
      if (metaName || metaUser) {
        await supabase.from('profiles').upsert(
          {
            id: currentUser.id,
            full_name: metaName,
            username: metaUser,
          },
          { onConflict: 'id' }
        );
      }
    }
  }

  async function handleSaveProfile() {
    const { data: authData } = await supabase.auth.getUser();
    const currentUser = authData?.user;
    if (!currentUser) return;

    const { error } = await supabase.from('profiles').upsert(
      {
        id: currentUser.id,
        full_name: editFullName,
        bio,
        location,
        avatar_url: avatarUrl,
        // only sent when changed, so saving a profile keeps working even before the profile_song column exists
        ...(profileSongDirty ? { profile_song: profileSongId || null } : {}),
      },
      { onConflict: 'id' }
    );

    if (!error) {
      setIsEditingProfile(false);
      fetchProfile();
    }
  }

  async function fetchFavorites() {
    const { data: authData } = await supabase.auth.getUser();
    const currentUser = authData?.user;
    if (!currentUser) {
      setFavoriteIds([]);
      return;
    }
    const { data, error } = await supabase
      .from('favorite_accounts')
      .select('favorite_id')
      .eq('user_id', currentUser.id);
    if (error || !data) {
      setFavoriteIds([]);
      return;
    }
    setFavoriteIds(data.map((r: any) => String(r.favorite_id)));
  }

  useEffect(() => {
    fetchFavorites();
  }, [user?.id]);

  // ---- user preferences (local copy + optional sync to public.user_settings)
  useEffect(() => {
    const uid = user?.id;
    setPrefsLoaded(false);
    if (!uid) {
      setPrefs(DEFAULT_PREFS);
      return;
    }
    let cancelled = false;
    let merged: Prefs = DEFAULT_PREFS;
    try {
      const raw = localStorage.getItem('rupel_prefs_' + uid);
      if (raw) merged = { ...DEFAULT_PREFS, ...JSON.parse(raw) };
    } catch {}
    const metaInt: string[] = Array.isArray((user as any)?.user_metadata?.interests) ? (user as any).user_metadata.interests : [];
    const withMeta = (pr: Prefs): Prefs =>
      pr.interests && pr.interests.length ? pr : metaInt.length ? { ...pr, interests: metaInt } : pr;
    merged = withMeta(merged);
    setPrefs(merged);
    (async () => {
      try {
        const { data } = await supabase.from('user_settings').select('data').eq('user_id', uid).maybeSingle();
        if (!cancelled && data?.data && typeof data.data === 'object') {
          setPrefs(withMeta({ ...DEFAULT_PREFS, ...(data.data as any) }));
        }
      } catch {}
      if (!cancelled) setPrefsLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);
  useEffect(() => {
    const uid = user?.id;
    if (!uid || !prefsLoaded) return;
    try {
      localStorage.setItem('rupel_prefs_' + uid, JSON.stringify(prefs));
    } catch {}
    const t = window.setTimeout(async () => {
      try {
        await supabase.from('user_settings').upsert({ user_id: uid, data: prefs, updated_at: new Date().toISOString() });
      } catch {}
    }, 800);
    return () => window.clearTimeout(t);
  }, [prefs, prefsLoaded, user?.id]);
  useEffect(() => {
    const px = prefs.fontSize === 'sm' ? '15px' : prefs.fontSize === 'lg' ? '18px' : '16px';
    document.documentElement.style.fontSize = px;
  }, [prefs.fontSize]);
  const homeTabApplied = useRef(false);
  useEffect(() => {
    if (!prefsLoaded || homeTabApplied.current) return;
    homeTabApplied.current = true;
    if (prefs.homeTab === 'following') setFeedMode('following');
  }, [prefsLoaded, prefs.homeTab]);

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
    try {
      const ha = await supabase.rpc('hidden_accounts');
      if (!ha.error && Array.isArray(ha.data)) setHiddenAccountIds((ha.data as any[]).map((x) => String(x)));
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
  // signing in ends a deactivation / cancels a pending deletion; also clean up accounts whose 14 days are over
  useEffect(() => {
    const uid = user?.id;
    if (!uid) return;
    (async () => {
      try {
        const r = await supabase.rpc('reactivate_me');
        if (!r.error && r.data === true) {
          setToastMsg(dict.stWelcomeBack);
          loadModeration();
        }
      } catch {}
      try {
        await supabase.rpc('purge_expired_accounts');
      } catch {}
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // ---- standalone post page (?p=<id>) ----
  const postReturnRef = useRef<{ section: any; viewed: any } | null>(null);
  // opened from the daily-question notification (?p=<id>&reply=1): focus the answer box once the post is on screen
  const focusReplyRef = useRef<string | null>(null);
  const prevSectionRef = useRef<string>('feed');
  const showPostState = (s: string) => {
    setSearchViewPostId(null);
    setPostPageId(s);
    setOpenCommentsPostId(Number(s));
    setExpandedPosts((p) => (p.includes(s) ? p : [...p, s]));
    setActiveSection('post');
  };
  const openPostPage = (id: any) => {
    const s = String(id);
    postReturnRef.current = {
      section: activeSection === 'post' ? 'feed' : activeSection,
      viewed: activeSection === 'post' ? null : viewedAuthor,
    };
    showPostState(s);
    try {
      window.history.pushState({ rupelPost: 1 }, '', '?p=' + encodeURIComponent(s));
      window.scrollTo(0, 0);
    } catch {}
  };
  const restoreAfterPost = () => {
    const r = postReturnRef.current;
    setPostPageId(null);
    setViewedAuthor(r ? r.viewed : null);
    setActiveSection(r ? r.section : 'feed');
  };
  const closePostPage = () => {
    try {
      if (window.history.state && (window.history.state as any).rupelPost) {
        window.history.back();
        return;
      }
      window.history.replaceState(null, '', window.location.pathname);
    } catch {}
    restoreAfterPost();
  };
  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const p = sp.get('p');
      if (p && /^\d{1,15}$/.test(p)) {
        if (sp.get('reply') === '1') focusReplyRef.current = p;
        showPostState(p);
      }
    } catch {}
    const onPop = () => {
      try {
        const p = new URLSearchParams(window.location.search).get('p');
        if (p && /^\d{1,15}$/.test(p)) showPostState(p);
        else {
          restoreAfterPostIfOnPost();
        }
      } catch {}
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const id = focusReplyRef.current;
    if (!id || activeSection !== 'post') return;
    const t = window.setTimeout(() => {
      const el = document.querySelector(`input[data-cmt="${id}"]`) as HTMLInputElement | null;
      if (!el) return;
      focusReplyRef.current = null;
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      el.focus({ preventScroll: true });
    }, 350);
    return () => window.clearTimeout(t);
  }, [activeSection, postPageId, rawPosts.length, user?.id]);
  const activeSectionRef = useRef<string>('feed');
  activeSectionRef.current = activeSection;
  const restoreAfterPostIfOnPost = () => {
    if (activeSectionRef.current === 'post') restoreAfterPost();
  };
  useEffect(() => {
    // leaving the post page by any other navigation: drop ?p= from the address bar
    if (prevSectionRef.current === 'post' && activeSection !== 'post') {
      try {
        if (new URLSearchParams(window.location.search).get('p')) {
          window.history.replaceState(null, '', window.location.pathname);
        }
      } catch {}
    }
    prevSectionRef.current = activeSection;
  }, [activeSection]);

  // composer: image preview URL + draft auto-save
  useEffect(() => {
    if (!postImageFile) {
      setPostImagePreview('');
      return;
    }
    const url = URL.createObjectURL(postImageFile);
    setPostImagePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [postImageFile]);
  useEffect(() => {
    if (!user?.id) return;
    try {
      const d = localStorage.getItem('rupel_draft_' + user.id);
      if (d && !isOnbHello(d)) setContent(d.slice(0, MAX_POST_LENGTH));
      else if (d) localStorage.removeItem('rupel_draft_' + user.id);
    } catch {}
  }, [user?.id]);
  useEffect(() => {
    if (!user?.id) return;
    try {
      if (content) localStorage.setItem('rupel_draft_' + user.id, content);
      else localStorage.removeItem('rupel_draft_' + user.id);
    } catch {}
  }, [content, user?.id]);
  // poll results for the posts that have a poll
  const loadPollData = async () => {
    const ids = rawPosts.filter((p: any) => p.poll).map((p: any) => Number(p.id));
    if (!ids.length) return;
    try {
      const m: Record<string, { counts: number[]; mine: number | null }> = {};
      ids.forEach((id) => (m[String(id)] = { counts: [0, 0, 0, 0], mine: null }));
      const r = await supabase.rpc('poll_results', { p_ids: ids });
      if (!r.error && Array.isArray(r.data)) {
        (r.data as any[]).forEach((x) => {
          const e = m[String(x.post_id)];
          if (e) e.counts[Number(x.option_idx)] = Number(x.votes) || 0;
        });
      }
      if (user?.id) {
        const mv = await supabase.from('poll_votes').select('post_id,option_idx');
        if (!mv.error && Array.isArray(mv.data)) {
          mv.data.forEach((x: any) => {
            const e = m[String(x.post_id)];
            if (e) e.mine = Number(x.option_idx);
          });
        }
      }
      setPollData(m);
    } catch {}
  };
  useEffect(() => {
    loadPollData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawPosts, user?.id]);
  // composer page: follow the visible area (it shrinks when the keyboard opens)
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

  // hide the floating write button while any text field has focus (it covered the send buttons)
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const isField = (el: any) => !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && el.type !== 'file';
    const onIn = (e: any) => { if (isField(e.target)) setTyping(true); };
    const onOut = () => setTyping(false);
    document.addEventListener('focusin', onIn);
    document.addEventListener('focusout', onOut);
    return () => {
      document.removeEventListener('focusin', onIn);
      document.removeEventListener('focusout', onOut);
    };
  }, []);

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
    if (favoriteIds.includes(uid)) {
      setFavoriteIds((prev) => prev.filter((i) => i !== uid));
      supabase.from('favorite_accounts').delete().eq('user_id', user.id).eq('favorite_id', uid).then(() => {});
    }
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
    if (emailLocked) { setToastMsg(dict.evLocked); return; }
    if (!user || !reportTarget || reportBusy) return;
    setReportBusy(true);
    const { error } = await supabase.from('reports').insert([
      {
        reporter_id: user.id,
        target_type: reportTarget.type,
        target_id: reportTarget.id,
        target_user_id: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reportTarget.userId || '') ? reportTarget.userId : null,
        reason: reportReason,
        details: reportDetails.trim() || null,
      },
    ]);
    setReportBusy(false);
    if (error && error.code !== '23505') {
      console.error('Report failed:', error.message);
      setToastMsg(dict.reportFailed);
      return;
    }
    setMyReports((p) => [...p, `${reportTarget.type}:${reportTarget.id}`]);
    if (reportTarget.type === 'account' && reportTarget.userId) {
      await supabase.from('mutes').insert([{ muter_id: user.id, muted_id: reportTarget.userId }]);
      setMutedIds((p) => (p.includes(reportTarget.userId) ? p : [...p, reportTarget.userId]));
    }
    setReportDone(true);
  };

  // Exact tier counts from the database (public.profile_stats); silently skipped if the function is missing
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await supabase.rpc('profile_stats');
        if (error || !Array.isArray(data) || cancelled) return;
        const m: Record<string, { posts: number; recent: number; followers: number; orig?: number; inter?: number }> = {};
        for (const r of data as any[]) {
          m[String(r.user_id)] = {
            posts: Number(r.posts_total) || 0,
            recent: Number(r.posts_30d) || 0,
            followers: Number(r.followers) || 0,
            // only present after tier_stats_v2.sql has been run
            orig: r.orig_posts == null ? undefined : Number(r.orig_posts) || 0,
            inter: r.interactions == null ? undefined : Number(r.interactions) || 0,
          };
        }
        setTierStats(m);
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id, posts.length, follows.length]);

  // Close the search windows when a profile / another section opens (e.g. from the post view window)
  useEffect(() => {
    setSearchViewPostId(null);
    setShowSearchModal(false);
  }, [viewedAuthor, activeSection]);

  const [refHandle, setRefHandle] = useState('');
  const [refDismissed, setRefDismissed] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showSignupDone, setShowSignupDone] = useState(false);
  const [accountGone, setAccountGone] = useState(false);
  // the signed-in account no longer exists on the server: say so once (this hook must stay above the `if (!mounted) return null` line)
  useEffect(() => {
    if (!accountGone) return;
    setToastMsg(t[lang].accountGone);
    setAccountGone(false);
  }, [accountGone]);
  const [unOpen, setUnOpen] = useState(false);
  const [unNew, setUnNew] = useState('');
  const [unBusy, setUnBusy] = useState(false);
  const [unNext, setUnNext] = useState<string | null>(null);
  const [inviteModalHandle, setInviteModalHandle] = useState('');
  // remember who invited this visitor (?ref=username)
  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const r = (sp.get('ref') || '').trim().toLowerCase().replace(/^@+/, '');
      if (r && /^[a-z0-9_.-]{1,40}$/.test(r)) localStorage.setItem('rupel_ref', r);
      const saved = localStorage.getItem('rupel_ref') || '';
      if (saved) {
        setRefHandle(saved);
        if (localStorage.getItem('rupel_ref_dismissed') === saved) setRefDismissed(true);
      }
    } catch {}
  }, []);

  if (!mounted) return null;

  const dict = t[lang];
  const emailBodyText = !emailSt?.deadline
    ? dict.evBodyLate
    : emailLeftMs <= 0
      ? dict.evBodyExpired
      : emailLeftMs < 86400000
        ? dict.evBodyHours.replace('{h}', String(Math.max(1, Math.ceil(emailLeftMs / 3600000))))
        : dict.evBody.replace('{d}', String(emailLeftDays));

  const handleToggleFavorite = async (targetId: string) => {
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    if (!targetId || targetId === user.id) return;
    const isFav = favoriteIds.includes(targetId);
    if (!isFav && favoriteIds.length >= MAX_FAVORITES) {
      setToastMsg(dict.stBijareMax);
      return;
    }
    setFavoriteIds((prev) => (isFav ? prev.filter((i) => i !== targetId) : [...prev, targetId]));
    const res = isFav
      ? await supabase
          .from('favorite_accounts')
          .delete()
          .eq('user_id', user.id)
          .eq('favorite_id', targetId)
      : await supabase.from('favorite_accounts').insert([{ user_id: user.id, favorite_id: targetId }]);
    if (res.error && String((res.error as any).code || '') !== '23505') {
      setFavoriteIds((prev) => (isFav ? [...prev, targetId] : prev.filter((i) => i !== targetId)));
      const msg = String(res.error.message || '');
      setToastMsg(msg.includes('favorite_accounts') ? dict.pcFavSqlHint : kuErr(msg, lang));
    }
  };

  const copyTextToClipboard = async (text: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return ok;
      } catch {
        return false;
      }
    }
  };

  const buildProfileLink = (handleRaw: string): string => {
    const h = String(handleRaw || '').replace(/^@+/, '').trim().toLowerCase();
    if (!h) return '';
    return `${window.location.origin}/?u=${encodeURIComponent(h)}`;
  };

  const handleCopyProfileLink = async (handleRaw: string) => {
    const link = buildProfileLink(handleRaw);
    if (!link) return;
    const ok = await copyTextToClipboard(link);
    setToastMsg(ok ? dict.pcLinkCopied : link);
  };

  const handleShareProfile = async (handleRaw: string, nameRaw: string) => {
    const link = buildProfileLink(handleRaw);
    if (!link) return;
    try {
      if (typeof navigator !== 'undefined' && (navigator as any).share) {
        await (navigator as any).share({ title: nameRaw || dict.title, url: link });
        return;
      }
    } catch (err: any) {
      if (err && err.name === 'AbortError') return;
    }
    await handleCopyProfileLink(handleRaw);
  };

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
      alert(msg.includes('cover_url') ? dict.pcCoverSqlHint : kuErr(msg, lang));
    } finally {
      setUploadingCover(false);
    }
  };

  const handleAvatarCropped = async (f: File) => {
    try {
      setUploadingAvatar(true);
      const url = await uploadImageToBucket(f, 'avatars');
      setAvatarUrl(url);
    } catch (err: any) {
      alert(kuErr(err?.message || String(err), lang));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const getUsername = (userObj: any) => {
    if (profile?.username) return profile.username;
    if (userObj?.user_metadata?.username) return userObj.user_metadata.username;
    if (!userObj?.email) return 'zana2ibrahim';
    return userObj.email.split('@')[0];
  };

  const myHandle = user
    ? `@${getUsername(user).toLowerCase().replace(/\s+/g, '')}`
    : '';

  const emailHandle = user?.email
    ? `@${user.email.split('@')[0].toLowerCase().replace(/\s+/g, '')}`
    : '';

  const isPostOwnedByCurrentUser = (post: any) => {
    if (!user) return false;
    if (post.user_id && post.user_id === user.id) return true;
    const postHandle = (
      post.author_handle || (post.author ? `@${post.author}` : '')
    ).toLowerCase();
    return Boolean(
      postHandle && (postHandle === myHandle || postHandle === emailHandle)
    );
  };

  const openMyProfilePage = () => {
    setViewedAuthor(null);
    setIsEditingProfile(false);
    setActiveSection('profile');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  };
  const openHandleProfile = (handleRaw: string, fallbackName?: string) => {
    const normalized = handleRaw.startsWith('@')
      ? handleRaw.toLowerCase()
      : `@${handleRaw.toLowerCase()}`;
    if (!normalized || normalized === '@') return;

    if (user && (normalized === myHandle || normalized === emailHandle)) {
      setViewedAuthor(null);
    } else {
      const cleanName = fallbackName || normalized.replace(/^@/, '');
      setViewedAuthor({
        name: cleanName,
        handle: normalized,
      });
    }
    setIsEditingProfile(false);
    setActiveSection('profile');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  };

  const notifyMentions = (text: string, postId: any, exclude: string[] = []) => {
    try {
      const clean = String(text || '').replace(/\[\[img:[^\]]*\]\]/g, ' ');
      const found = Array.from(
        new Set(
          (clean.match(/@[A-Za-z0-9_.-]{2,30}/g) || []).map((x) => x.replace(/[.-]+$/, '').toLowerCase())
        )
      );
      const skip = new Set([String(myHandle || '').toLowerCase(), ...exclude.map((x) => String(x || '').toLowerCase())]);
      found
        .filter((h) => h.length > 2 && !skip.has(h))
        .slice(0, 5)
        .forEach((h) =>
          pushNotification({
            type: 'mention',
            actorHandle: myHandle,
            targetHandle: h,
            postId,
            preview: clean.trim().slice(0, 60),
            message: `${myHandle} mentioned you`,
          })
        );
    } catch {}
  };
  const openUsernameChange = async () => {
    setUnNew('');
    setUnNext(null);
    setUnOpen(true);
    try {
      const r = await supabase.rpc('username_next_change');
      if (!r.error && r.data && new Date(String(r.data)).getTime() > Date.now()) setUnNext(String(r.data));
    } catch {}
  };
  const submitUsernameChange = async () => {
    const want = unNew.trim().toLowerCase().replace(/^@+/, '');
    if (!/^[a-z0-9_.]{3,20}$/.test(want)) {
      setToastMsg(dict.stUsernameInvalid);
      return;
    }
    if ('@' + want === String(myHandle).toLowerCase()) {
      setToastMsg(dict.stUsernameSame);
      return;
    }
    setUnBusy(true);
    const r = await supabase.rpc('change_username', { p_new: want });
    setUnBusy(false);
    if (r.error) {
      const m = String(r.error.message || '');
      if (/too_soon:/.test(m)) {
        const d = (m.match(/too_soon:(\d{4}-\d{2}-\d{2})/) || [])[1] || '';
        setToastMsg(dict.stUsernameSoon.replace('{date}', d));
      } else if (/taken/.test(m)) setToastMsg(dict.stUsernameTaken);
      else if (/invalid/.test(m)) setToastMsg(dict.stUsernameInvalid);
      else if (/same/.test(m)) setToastMsg(dict.stUsernameSame);
      else if (/function|does not exist|schema cache/i.test(m)) setToastMsg(dict.stNotReady);
      else setToastMsg(kuErr(m, lang));
      return;
    }
    setUnOpen(false);
    setToastMsg(dict.stUsernameDone);
    setTimeout(() => window.location.reload(), 1200);
  };
  const buildInviteLink = (h?: string) => {
    const base = 'https://rupel.app';
    const c = String(h || '').replace(/^@+/, '');
    return c ? `${base}/?ref=${encodeURIComponent(c)}` : base;
  };
  // Saves a post picture; it always carries the Rûpel mark (band with the logo and the post link), there is no unmarked download.
  const downloadMarkedImage = async (url: string, postId?: string | number | null, n = 1) => {
    try {
      const { makeMarkedImage } = await import('../lib/imageMark');
      const id = postId !== null && postId !== undefined && String(postId) !== '' ? String(postId) : '';
      const blob = await makeMarkedImage(url, 'rupel.app', getComputedStyle(document.body).fontFamily || 'sans-serif');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `rupel-${id || 'wene'}-${n}.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch {
      alert(dict.pcDownloadFail);
    }
  };
  const sharePostLink = async (post: any, bodyText: string) => {
    const url = `https://rupel.app/p/${encodeURIComponent(String(post?.id ?? ''))}`;
    const snippet = stripStickers(stripSong(String(bodyText || ''))).replace(/https?:\/\/\S+/g, '').trim().slice(0, 120);
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Rûpel', text: snippet || 'Rûpel', url });
        return;
      }
    } catch (e: any) {
      if (e?.name === 'AbortError') return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setToastMsg(dict.pcLinkCopied);
    } catch {
      setToastMsg(url);
    }
  };
  const sharePostImage = async (post: any, bodyText: string, format: 'feed' | 'story' = 'feed') => {
    try {
      const { makePostImage } = await import('../lib/shareImage');
      const handle = String(post?.author_handle || (post?.author ? `@${post.author}` : ''));
      const text = stripStickers(stripSong(String(bodyText || ''))).replace(/https?:\/\/\S+/g, '').trim();
      const img = typeof post?.image_url === 'string' ? post.image_url : '';
      if (!text && !img) return;
      const hNo = handle.replace(/^@+/, '').toLowerCase();
      const profEntry: any = Object.values((allProfiles || {}) as Record<string, any>).find(
        (pr: any) => String(pr?.handle || pr?.username || '').replace(/^@+/, '').toLowerCase() === hNo
      );
      const avatarSrc = String(
        [post?.author_avatar, post?.avatar_url, post?.avatar, post?.author_avatar_url, profEntry?.avatar_url, profEntry?.avatar, profEntry?.photo_url].find(
          (v: any) => typeof v === 'string' && v.trim().length > 0
        ) || ''
      );
      const when = new Date(String(post?.created_at || ''));
      const two = (n: number) => String(n).padStart(2, '0');
      const dateText = Number.isFinite(when.getTime())
        ? `${two(when.getDate())}.${two(when.getMonth() + 1)}.${when.getFullYear()} ${two(when.getHours())}:${two(when.getMinutes())}`
        : '';
      const link = `https://rupel.app/p/${encodeURIComponent(String(post?.id ?? ''))}`;
      // Facebook and Instagram drop the text that comes with a shared picture, so the link is also put on the clipboard
      let copied = false;
      try {
        await navigator.clipboard.writeText(link);
        copied = true;
      } catch {}
      const arabic = hasArabicScript(text);
      const blob = await makePostImage({
        text,
        name: String(post?.author_name || post?.author || handle.replace(/^@+/, '')),
        handle,
        rtl: arabic,
        font: getComputedStyle(document.body).fontFamily || 'sans-serif',
        image: img || undefined,
        lang: arabic ? 'Soranî' : 'Kurmancî',
        footer: `rupel.app/p/${String(post?.id ?? '')}`,
        format,
        avatar: avatarSrc || undefined,
        badge: !!badgeOf(hNo),
        date: dateText || undefined,
      });
      const file = new File([blob], `rupel-${String(post?.id || 'post')}-${format}.png`, { type: 'image/png' });
      const nav: any = navigator;
      if (nav.canShare && nav.canShare({ files: [file] })) {
        try {
          await nav.share({ files: [file], title: 'Rûpel', text: link });
          if (copied) setToastMsg(dict.pcLinkCopiedPaste);
          return;
        } catch (e: any) {
          if (e?.name === 'AbortError') return;
        }
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      if (copied) setToastMsg(dict.pcLinkCopiedPaste);
    } catch {
      setToastMsg(dict.pcShareImageFail);
    }
  };
  const shareInvite = async (h?: string) => {
    let url = buildInviteLink(h);
    // signups closed: give this member a personal single-use invite code (max 3), see personal_invites.sql
    if (user && siteCfg.signups_open === false) {
      try {
        const r = await supabase.rpc('my_invite_create');
        const code = typeof r.data === 'string' ? r.data : '';
        if (!r.error && /^[A-Z0-9]{8,32}$/.test(code)) {
          const hh = String(h || '').replace(/^@+/, '').toLowerCase();
          url = `https://rupel.app/join/${code}${hh ? `?ref=${encodeURIComponent(hh)}` : ''}`;
        } else if (!r.error && code === 'limit') {
          setToastMsg(dict.inviteLimit);
          return;
        }
      } catch {}
    }
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Rûpel', text: dict.inviteMsg, url });
        return;
      }
    } catch (e: any) {
      if (e?.name === 'AbortError') return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setToastMsg(dict.inviteCopied);
    } catch {
      setToastMsg(url);
    }
  };
  const handleToggleFollow = async (targetHandleRaw: string, targetUserId?: string) => {
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    if (targetUserId && (blockedIds.includes(String(targetUserId)) || blockedMeIds.includes(String(targetUserId)))) return;

    const normalizedTarget = targetHandleRaw.startsWith('@')
      ? targetHandleRaw.toLowerCase()
      : `@${targetHandleRaw.toLowerCase()}`;

    if (!normalizedTarget || normalizedTarget === myHandle) return;

    const existing = follows.find(
      (f) =>
        (f.follower_id === user.id || f.follower_handle.toLowerCase() === myHandle) &&
        (f.following_handle.toLowerCase() === normalizedTarget ||
          (targetUserId ? f.following_id === targetUserId : false))
    );

    // Resolve the target's id: explicit id > existing follow row > handle lookup
    const followingId =
      targetUserId || existing?.following_id || (await resolveUserIdByHandle(normalizedTarget));
    if (!followingId || followingId === user.id) return;

    const isSame = (f: (typeof follows)[number]) =>
      (f.follower_id === user.id || f.follower_handle.toLowerCase() === myHandle) &&
      (f.following_id === followingId ||
        f.following_handle.toLowerCase() === normalizedTarget);

    if (existing) {
      setFollows((prev) => prev.filter((f) => !isSame(f)));
      const { error: unfollowErr } = await supabase
        .from('follows')
        .delete()
        .eq('follower_id', user.id)
        .eq('following_id', followingId);
      if (unfollowErr) {
        console.error('Unfollow failed:', unfollowErr.message);
        setFollows((prev) => [...prev, existing]);
      }
    } else {
      const nextItem = {
        follower_handle: myHandle,
        following_handle: normalizedTarget,
        follower_id: user.id as string,
        following_id: followingId,
      };
      setFollows((prev) => [...prev, nextItem]);
      const { error: followErr } = await supabase
        .from('follows')
        .upsert([{ follower_id: user.id, following_id: followingId }], {
          onConflict: 'follower_id,following_id',
        });
      if (followErr) {
        console.error('Follow insert failed:', followErr.message);
        setFollows((prev) => prev.filter((f) => !isSame(f)));
        return;
      }
      pushNotification({
        type: 'follow',
        actorHandle: myHandle,
        targetHandle: normalizedTarget,
        recipientId: followingId,
        actorId: user.id,
      });
    }
  };

  const handleAuth = async (e: React.FormEvent | React.MouseEvent, skipInterests = false) => {
    e.preventDefault();
    if (isRegisterMode && regStep === 1) {
      if (unState === 'taken') { alert(dict.unTaken); return; }
      if (!regTerms) { alert(dict.regTermsReq); return; }
      if (password.length < 8) { alert(dict.stPassShort); return; }
      setRegStep(2);
      return;
    }
    const pickedInterests = isRegisterMode && !skipInterests ? regInterests : [];
    setAuthLoading(true);

    if (isRegisterMode) {
      const cleanUsername = username.trim().toLowerCase().replace(/^@+/, '');
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: window.location.origin,
          data: {
            fullname: fullName.trim(),
            username: cleanUsername,
            interests: pickedInterests,
            terms_accepted: regTerms,
            terms_version: TERMS_VERSION,
            digest_optin: regDigest,
            ...(() => { try { const q = window.localStorage.getItem('rupel_src') || ''; return /^[a-z0-9_-]{1,24}$/.test(q) ? { signup_source: q } : {}; } catch { return {}; } })(),
            ...(inviteCode ? { invite: inviteCode } : {}),
          },
        },
      });
      if (error) {
        let msg = kuErr(error.message, lang);
        if (/database error|signup_closed/i.test(error.message)) {
          // Supabase hides the real cause behind "Database error": ask the server whether signups are really closed
          let closed = false;
          try {
            const cfg = await supabase.rpc('site_settings_public');
            closed = !cfg.error && !!cfg.data && (cfg.data as any).signups_open === false;
          } catch {}
          msg = closed && !inviteCode ? dict.signupsClosed : dict.signupFail;
        }
        alert(msg);
      } else {
        try { window.localStorage.removeItem('rupel_invite'); } catch {}
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          // Supabase hides "already registered" by returning a user without identities
          setAuthLoading(false);
          alert(dict.cfExists);
          return;
        }
        if (!data.session) {
          // Email confirmation is required: no session yet, so show a clear "check your email" screen
          setConfirmEmail(email.trim());
          setConfirmNote('');
          setShowAuthModal(false);
          setEmail('');
          setPassword('');
          setFullName('');
          setUsername('');
          setRegStep(1);
          setRegInterests([]);
          setRegTerms(false);
          setRegDigest(false);
          setAuthLoading(false);
          return;
        }
        if (data.user) {
          await supabase.from('profiles').upsert(
            {
              id: data.user.id,
              full_name: fullName.trim(),
              username: cleanUsername,
            },
            { onConflict: 'id' }
          );
        }
        setShowAuthModal(false);
        setEmail('');
        setPassword('');
        setFullName('');
        setUsername('');
        setRegStep(1);
        setRegInterests([]);
        setRegTerms(false);
        setRegDigest(false);
        setInviteModalHandle(cleanUsername);
        // first a clear message that the account exists and an e-mail is on its way, then the invite step
        setShowSignupDone(true);
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) {
        if (/not confirmed/i.test(error.message)) {
          setConfirmEmail(email.trim());
          setConfirmNote(dict.cfNeed);
          setShowAuthModal(false);
        } else {
          alert(kuErr(error.message, lang));
        }
      } else {
        setShowAuthModal(false);
        setEmail('');
        setPassword('');
      }
    }
    setAuthLoading(false);
  };

  const openLangPage = () => {
    setPrefsPage('lang');
    setViewedAuthor(null);
    setActiveSection('prefs');
    setIsSidebarOpen(false);
  };
  const openPrefs = (page: 'account' | 'content' | 'bijare' | 'notifs') => {
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    setPrefsPage(page);
    setViewedAuthor(null);
    setActiveSection('prefs');
    setIsSidebarOpen(false);
  };
  const sendResetEmail = async (addr: string) => {
    const e = String(addr || '').trim();
    if (!e) {
      setToastMsg(dict.stEnterEmail);
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(e, { redirectTo: window.location.origin });
    setToastMsg(error ? kuErr(error.message, lang) : dict.stResetSent);
    // The e-mail contains only a link (no code), so no code window is opened here.
  };
  const verifyCode = async () => {
    const token = codeVal.replace(/\D/g, '');
    if (token.length < 6 || codeBusy) return;
    setCodeBusy(true);
    const { error } = await supabase.auth.verifyOtp({ email: codeEmail, token, type: 'recovery' });
    setCodeBusy(false);
    if (error) {
      setToastMsg(dict.rcCodeBad);
      return;
    }
    setCodeOpen(false);
    setShowAuthModal(false);
    setRecoveryMode(true);
  };
  const resendConfirm = async () => {
    if (!confirmEmail) return;
    const { error } = await supabase.auth.resend({ type: 'signup', email: confirmEmail, options: { emailRedirectTo: window.location.origin } });
    setToastMsg(error ? kuErr(error.message, lang) : dict.cfResent);
  };
  const changeEmail = async () => {
    const next = emNew.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(next)) {
      setToastMsg(dict.stEmailInvalid);
      return;
    }
    if (next === String(user?.email || '').toLowerCase()) {
      setToastMsg(dict.stEmailSame);
      return;
    }
    if (!emPass) {
      setToastMsg(dict.stPassCur);
      return;
    }
    setEmBusy(true);
    // re-check the current password first, like for the password change
    const check = await supabase.auth.signInWithPassword({ email: String(user?.email || ''), password: emPass });
    if (check.error) {
      setEmBusy(false);
      setToastMsg(dict.stPassWrong);
      return;
    }
    const { error } = await supabase.auth.updateUser({ email: next }, { emailRedirectTo: 'https://rupel.app' });
    setEmBusy(false);
    if (error) {
      setToastMsg(/already|registered|exists/i.test(error.message) ? dict.stEmailTaken : kuErr(error.message, lang));
      return;
    }
    setEmPass('');
    setEmNew('');
    setEmOpen(false);
    setToastMsg(dict.stEmailSent);
  };
  const changePassword = async () => {
    if (!pwCur) {
      setToastMsg(dict.stPassCur);
      return;
    }
    if (pwNew.length < 8) {
      setToastMsg(dict.stPassShort);
      return;
    }
    if (pwNew !== pwNew2) {
      setToastMsg(dict.stPassMismatch);
      return;
    }
    setPwBusy(true);
    // re-check the current password first: someone holding an unlocked phone must not be able to change it
    const check = await supabase.auth.signInWithPassword({ email: String(user?.email || ''), password: pwCur });
    if (check.error) {
      setPwBusy(false);
      setToastMsg(dict.stPassWrong);
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: pwNew });
    setPwBusy(false);
    if (error) {
      setToastMsg(kuErr(error.message, lang));
      return;
    }
    setPwCur('');
    setPwNew('');
    setPwNew2('');
    setToastMsg(dict.stPassDone);
  };
  const finishRecovery = async () => {
    if (pwNew.length < 8) {
      setToastMsg(dict.stPassShort);
      return;
    }
    if (pwNew !== pwNew2) {
      setToastMsg(dict.stPassMismatch);
      return;
    }
    setPwBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pwNew });
    setPwBusy(false);
    if (error) {
      setToastMsg(kuErr(error.message, lang));
      return;
    }
    setPwNew('');
    setPwNew2('');
    setRecoveryMode(false);
    setToastMsg(dict.stPassDone);
  };
  const dzClose = () => {
    setDzMode('none');
    setDzPass('');
    setDzUser('');
    setDzDate('');
    setDzDays('7');
    setDzReasons([]);
    setDzOther('');
  };
  const dzVerify = async (): Promise<boolean> => {
    const prov = String((user as any)?.app_metadata?.provider || 'email');
    if (prov !== 'email') return true;
    if (!dzPass) {
      setToastMsg(dict.stPassCur);
      return false;
    }
    const chk = await supabase.auth.signInWithPassword({ email: String(user?.email || ''), password: dzPass });
    if (chk.error) {
      setToastMsg(dict.stPassWrong);
      return false;
    }
    return true;
  };
  const dzFinish = async (rpcName: string, args?: any, after?: () => Promise<void>) => {
    const res = await supabase.rpc(rpcName, args);
    if (res.error) {
      const m = String(res.error.message || '');
      setToastMsg(/function|does not exist|schema cache/i.test(m) ? dict.stNotReady : kuErr(m, lang));
      return;
    }
    if (after) { try { await after(); } catch {} }
    dzClose();
    await dropDevicePush();
    await supabase.auth.signOut();
    setProfile(null);
    setViewedAuthor(null);
    setIsEditingProfile(false);
    setActiveSection('feed');
    setToastMsg(dict.stHiddenDone);
  };
  const confirmDeactivate = async () => {
    let until: Date | null = null;
    if (dzDays === 'date') {
      if (!dzDate) return;
      until = new Date(dzDate + 'T23:59:59');
    } else {
      until = new Date(Date.now() + Number(dzDays) * 24 * 3600 * 1000);
    }
    if (!until || isNaN(until.getTime()) || until.getTime() <= Date.now()) return;
    setDzBusy(true);
    if (await dzVerify()) await dzFinish('deactivate_me', { p_until: until.toISOString() });
    setDzBusy(false);
  };
  const confirmDelete = async () => {
    const want = String(myHandle || '').replace(/^@+/, '').toLowerCase();
    if (dzUser.trim().replace(/^@+/, '').toLowerCase() !== want) {
      setToastMsg(dict.stUserMismatch);
      return;
    }
    setDzBusy(true);
    if (await dzVerify()) {
      await dzFinish('request_delete_me', undefined, async () => {
        if (dzReasons.length || dzOther.trim()) await supabase.rpc('log_delete_reasons', { p_reasons: dzReasons, p_other: dzReasons.includes('other') ? dzOther.trim() : null });
      });
    }
    setDzBusy(false);
  };
  const signOutEverywhere = async () => {
    if (!window.confirm(dict.stSignOutAllConfirm)) return;
    await dropDevicePush();
    await supabase.auth.signOut({ scope: 'global' });
    setProfile(null);
    setViewedAuthor(null);
    setIsEditingProfile(false);
    setActiveSection('feed');
  };
  const exportMyData = async () => {
    if (!user) return;
    const out: Record<string, any> = { exported_at: new Date().toISOString(), user: { id: user.id, email: user.email } };
    try {
      const r1 = await supabase.from('posts').select('*').eq('user_id', user.id);
      out.posts = r1.data || [];
      const r2 = await supabase.from('comments').select('*').eq('user_id', user.id);
      out.comments = r2.data || [];
      const r3 = await supabase.from('follows').select('*').eq('follower_id', user.id);
      out.following = r3.data || [];
      const r4 = await supabase.from('favorite_accounts').select('*').eq('user_id', user.id);
      out.favorite_accounts = r4.data || [];
    } catch {}
    out.saved_post_ids = savedPostIds;
    out.preferences = prefs;
    const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'rupel-data.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const handleLogout = async () => {
    await dropDevicePush();
    await supabase.auth.signOut();
    setProfile(null);
    setViewedAuthor(null);
    setIsEditingProfile(false);
    setIsSidebarOpen(false);
    if (activeSection === 'bookmarks') {
      setActiveSection('feed');
    }
  };

  const handleNewPostShortcut = () => {
    setViewedAuthor(null);
    setActiveSection('feed');
    setIsSidebarOpen(false);
    setTimeout(() => {
      if (user) {
        postTextareaRef.current?.focus();
        postTextareaRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      } else {
        setShowAuthModal(true);
      }
    }, 80);
  };

  const handleExploreShortcut = () => {
    setViewedAuthor(null);
    setActiveSection('feed');
    setIsSidebarOpen(false);
    setTimeout(() => {
      searchInputRef.current?.focus();
      searchInputRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 80);
  };

  // the floating button: open the composer as its own full-screen page, from any section
  const openComposer = () => {
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    composerReturnRef.current =
      activeSection === 'feed' ? null : { section: activeSection, viewed: viewedAuthor };
    setIsSidebarOpen(false);
    setViewedAuthor(null);
    setActiveSection('feed');
    setComposerOpen(true);
    setTimeout(() => postTextareaRef.current?.focus(), 120);
  };
  const closeComposer = () => {
    setComposerOpen(false);
    const r = composerReturnRef.current;
    composerReturnRef.current = null;
    if (r) {
      setViewedAuthor(r.viewed);
      setActiveSection(r.section);
    }
  };
  const votePoll = async (postId: any, idx: number) => {
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    if (emailLocked) { setToastMsg(dict.evLocked); return; }
    const { error } = await supabase.rpc('vote_poll', { p_post_id: Number(postId), p_option: idx });
    if (error) {
      alert(kuErr(error.message, lang));
      return;
    }
    await loadPollData();
  };
  const renderPoll = (post: any) => {
    const opts: string[] = Array.isArray(post?.poll?.options) ? post.poll.options : [];
    if (opts.length < 2) return null;
    const endsAt = Date.parse(String(post.poll.ends_at || ''));
    const ms = Number.isFinite(endsAt) ? endsAt - Date.now() : 0;
    const ended = ms <= 0;
    const pd = pollData[String(post.id)];
    const counts = opts.map((_, i) => pd?.counts?.[i] || 0);
    const total = counts.reduce((a, b) => a + b, 0);
    const mine = pd?.mine ?? null;
    const showResults = ended || mine !== null;
    const left = ms > 86400000 ? `${Math.ceil(ms / 86400000)} ${dict.cpDay}` : `${Math.max(1, Math.ceil(ms / 3600000))} h`;
    return (
      <div className="space-y-2 rounded-xl border border-gray-800 bg-gray-950 p-3" onClick={(e) => e.stopPropagation()}>
        {opts.map((o, i) => {
          const pct = total ? Math.round((counts[i] * 100) / total) : 0;
          return showResults ? (
            <div key={i} className={`relative overflow-hidden rounded-lg border ${mine === i ? 'border-amber-500/60' : 'border-gray-800'}`}>
              <div className="absolute inset-y-0 start-0 bg-amber-500/15" style={{ width: pct + '%' }} />
              <div className="relative flex items-center justify-between gap-3 px-3 py-2 text-sm text-gray-100">
                <span dir="auto" className="break-words min-w-0">{o}</span>
                <span className="shrink-0 text-xs font-semibold text-amber-400">{pct}%</span>
              </div>
            </div>
          ) : (
            <button
              key={i}
              type="button"
              onClick={() => votePoll(post.id, i)}
              className="w-full text-start px-3 py-2 rounded-lg border border-gray-700 bg-gray-900 text-sm text-gray-100 hover:border-amber-500/60 transition"
            >
              <span dir="auto">{o}</span>
            </button>
          );
        })}
        <div className="text-[11px] text-gray-500">
          {total} {dict.cpPollVotes} · {ended ? dict.cpPollEnded : `${left} ${dict.cpPollLeft}`}
        </div>
      </div>
    );
  };
  const useMyLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      alert(dict.cpPlaceFail);
      return;
    }
    setPlaceBusy(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const r = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&accept-language=${lang === 'so' ? 'ckb,ku,en' : 'ku,en'}&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`
          );
          const j = await r.json();
          const a = j?.address || {};
          const nm = String(a.city || a.town || a.village || a.county || a.state || '').trim();
          if (nm) {
            setComposerPlace(nm.slice(0, 80));
            setShowPlacePicker(false);
          } else alert(dict.cpPlaceFail);
        } catch {
          alert(dict.cpPlaceFail);
        } finally {
          setPlaceBusy(false);
        }
      },
      () => {
        setPlaceBusy(false);
        alert(dict.cpPlaceDenied);
      },
      { timeout: 10000 }
    );
  };

  // plain text + @handle of a post, used when quoting it from the composer
  const quotePartsOf = (post: any) => {
    const raw = stripSong(String(post?.content_ku || post?.content || '')).trim();
    const parsed = renderEmbeddedPostCard(raw);
    let body = (parsed ? parsed.quotedBody : raw)
      .split('\n')
      .filter((ln: string) => ln.trim() && !ln.trim().startsWith('🔁'))
      .join(' ')
      .replace(/[❝❞“”]/g, '')
      .replace(/@[A-Za-z0-9_.-]+\s*$/, '')
      .trim();
    if (body.length > 300) body = body.slice(0, 300).replace(/\s+\S*$/, '') + '…';
    const handle = String(
      parsed?.quotedHandle || post?.author_handle || (post?.author ? `@${post.author}` : '')
    )
      .replace(/^@+/, '')
      .trim();
    return { body, handle };
  };

  // blocked-words pre-check (see word_filter.sql); the database trigger is the real enforcement
  const wordBlocked = async (txt: string) => {
    try {
      const r = await supabase.rpc('content_blocked', { p_text: txt });
      return r.data === true;
    } catch {
      return false;
    }
  };

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!content.trim() && !composerSong && !composerVoice) || !user || content.length > MAX_POST_LENGTH) return;
    if (emailLocked) { setToastMsg(dict.evLocked); return; }

    const authorName =
      profile?.full_name || user?.user_metadata?.fullname || getUsername(user);
    const handleBase = getUsername(user).toLowerCase().replace(/\s+/g, '');
    let trimmedContent = content.trim();
    if (composerQuote) {
      const q = quotePartsOf(composerQuote);
      trimmedContent = `${trimmedContent} ❝${q.body}${q.handle ? ` @${q.handle}` : ''} ❞`.trim();
      if (trimmedContent.length > MAX_POST_LENGTH + 340) {
        alert(dict.error + `${trimmedContent.length}/${MAX_POST_LENGTH + 340}`);
        return;
      }
    }
    if (composerSong) trimmedContent = (trimmedContent + '\n' + songToken(makeRef(composerSong.src, composerSong.id, composerSong.s, composerSong.e))).trim();
    if (composerQuote && !composerSong && !composerVoice) {
      // keep the quoted post's song / voice
      const qm = mediaTokensOf(String(composerQuote.content_ku || composerQuote.content || ''));
      if (qm.length) trimmedContent = (trimmedContent + '\n' + qm[0]).trim();
    }
    let pollPayload: any = null;
    if (composerPoll) {
      const opts = composerPoll.options.map((o) => o.trim()).filter(Boolean);
      if (opts.length < 2) {
        alert(dict.cpPollNeed);
        return;
      }
      pollPayload = { options: opts, ends_at: new Date(Date.now() + composerPoll.days * 86400000).toISOString() };
    }
    if (threadParts.some((tp) => !tp.text.trim())) {
      alert(dict.rzNeed);
      return;
    }
    if (posting) return;
    setPosting(true);
    if (await wordBlocked([trimmedContent, ...threadParts.map((tp) => tp.text)].join('\n'))) {
      setPosting(false);
      alert(dict.wfBlocked);
      return;
    }
    let cleanedImage = imageUrl.trim();
    if (postImageFile) {
      try {
        cleanedImage = await uploadImageToBucket(postImageFile, 'posts');
      } catch (err: any) {
        setPosting(false);
        alert(kuErr(err?.message || String(err), lang));
        return;
      }
    }

    if (composerVoice) {
      try {
        const base = composerVoice.mime.split(';')[0] || 'audio/webm';
        const ext = base.includes('mp4') ? 'm4a' : base.includes('ogg') ? 'ogg' : 'webm';
        const vpath = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const up = await supabase.storage.from('voice').upload(vpath, composerVoice.blob, { contentType: base, cacheControl: '31536000', upsert: false });
        if (up.error) throw up.error;
        trimmedContent = (trimmedContent + '\n' + voiceToken(vpath, composerVoice.secs)).trim();
      } catch {
        setPosting(false);
        alert(voiceT[lang].fail);
        return;
      }
    }

    const extraUrls: string[] = [];
    for (const f of extraImages) {
      try {
        extraUrls.push(await uploadImageToBucket(f, 'posts'));
      } catch (err: any) {
        setPosting(false);
        alert(kuErr(err?.message || String(err), lang));
        return;
      }
    }
    if (composerQuote && !postImageFile && !imageUrl.trim() && composerQuote.image_url) {
      // keep the quoted post's image(s)
      cleanedImage = composerQuote.image_url;
      if (Array.isArray(composerQuote.image_urls)) extraUrls.push(...composerQuote.image_urls.slice(1, 4));
    }
    const threadId: string | null =
      threadParts.length > 0
        ? typeof crypto !== 'undefined' && (crypto as any).randomUUID
          ? (crypto as any).randomUUID()
          : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
              const r = (Math.random() * 16) | 0;
              return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
            })
        : null;

    const payloadWithImage: Record<string, any> = {
      user_id: user.id,
      author_name: authorName,
      author_handle: '@' + handleBase,
      content_ku: trimmedContent,
      category: 'Giştî',
      likes: 0,
    };
    if (cleanedImage) {
      payloadWithImage.image_url = cleanedImage;
    }
    if (composerPlace.trim()) payloadWithImage.location_name = composerPlace.trim().slice(0, 80);
    if (pollPayload) payloadWithImage.poll = pollPayload;
    if (cleanedImage && extraUrls.length > 0) payloadWithImage.image_urls = [cleanedImage, ...extraUrls];
    if (threadId) {
      payloadWithImage.thread_id = threadId;
      payloadWithImage.thread_pos = 0;
    }

    let { data: insData, error } = await supabase.from('posts').insert([payloadWithImage]).select('id');

    if (error && cleanedImage) {
      const { error: fallbackError } = await supabase.from('posts').insert([
        {
          user_id: user.id,
          author_name: authorName,
          author_handle: '@' + handleBase,
          content_ku: `${trimmedContent}\n\n🖼️ ${cleanedImage}`,
          category: 'Giştî',
          likes: 0,
        },
      ]);
      error = fallbackError;
    }
    if (!error) {
      const newId = Array.isArray(insData) && insData[0] ? (insData[0] as any).id : null;
      if (newId !== null && newId !== undefined) notifyMentions(trimmedContent, newId);
    }

    if (!error && threadId) {
      for (let i = 0; i < threadParts.length; i++) {
        const part = threadParts[i];
        let partImg = '';
        try {
          if (part.file) partImg = await uploadImageToBucket(part.file, 'posts');
        } catch (err: any) {
          error = { message: String(err?.message || err) } as any;
          break;
        }
        const pr: Record<string, any> = {
          user_id: user.id,
          author_name: authorName,
          author_handle: '@' + handleBase,
          content_ku: part.text.trim(),
          category: 'Giştî',
          likes: 0,
          thread_id: threadId,
          thread_pos: i + 1,
        };
        if (partImg) pr.image_url = partImg;
        const res = await supabase.from('posts').insert([pr]);
        if (res.error) {
          error = res.error;
          break;
        }
      }
    }
    setPosting(false);
    if (!error) {
      setThreadParts([]);
      setExtraImages([]);
      setContent('');
      if (composerOpen) closeComposer();
      setImageUrl('');
      setShowImageInput(false);
      setPostImageFile(null);
      setPostImageOrig(null);
      setPostAspect(0);
      setComposerQuote(null);
      setComposerPlace('');
      setComposerSong(null); setComposerSongPlay(false);
      setComposerVoice(null);
      setVoiceRecording(false);
      setComposerMore(false);
      setComposerPoll(null);
      fetchPosts();
    } else {
      reportPostFail('insert', error);
      alert(kuErr(error.message, lang));
    }
  };

  const renderEmbeddedPostCard = (rawText: string) => {
  if (!rawText) return null;
  const mQuote = rawText.match(/^([\s\S]*?)\s*[❝“]([\s\S]*?)[❞”]\s*$/);
  if (mQuote) {
    const userComment = mQuote[1].trim();
    const inner = mQuote[2].trim();
    const mHandle = inner.match(/^(.*?)\s*@([A-Za-z0-9_.-]+)\s*$/);
    const quotedHandle = mHandle ? mHandle[2].trim() : "";
    const quotedBody = (mHandle ? mHandle[1] : inner).replace(/["❝❞“”]/g, "").trim();
    if (quotedBody || quotedHandle) {
      return { quotedBody, quotedHandle, userComment };
    }
  }
  const match = rawText.match(/^\s*"([\s\S]*?)"\s*(?:@([A-Za-z0-9_.-]+))?\s*([\s\S]*)$/);
  if (!match) return null;
  const quotedBody = match[1].replace(/["]/g, "").trim();
  const quotedHandle = (match[2] || "").trim();
  const userComment = (match[3] || "").trim();
  return { quotedBody, quotedHandle, userComment };
};
const handleRepost = async (post: any) => {
    if (emailLocked) { setToastMsg(dict.evLocked); return; }
    if (!user) {
      setShowAuthModal(true);
      return;
    }

    const originalBody = stripSong(post.content_ku || post.content || '');
    const originalHandle =
      post.author_handle || (post.author ? `@${post.author}` : '');
    const mediaToks = mediaTokensOf(String(post.content_ku || post.content || ''));
    const repostedText =
      (originalHandle ? `${originalBody}\n\n🔁 ${originalHandle}` : originalBody) + (mediaToks.length ? '\n' + mediaToks.join('\n') : '');

    // the length limit is for what a person types; a repost may carry a full-length original
    if (repostedText.length > MAX_POST_LENGTH * 3) {
      alert(kuErr('too long', lang));
      return;
    }

    const authorName =
      profile?.full_name || user?.user_metadata?.fullname || getUsername(user);
    const handleBase = getUsername(user).toLowerCase().replace(/\s+/g, '');

    const { error } = await supabase.from('posts').insert([
      {
        user_id: user.id,
        author_name: authorName,
        author_handle: '@' + handleBase,
        content_ku: repostedText,
        category: 'Giştî',
        likes: 0,
        ...(post.image_url ? { image_url: post.image_url } : {}),
        ...(post.image_url && Array.isArray(post.image_urls) && post.image_urls.length > 1 ? { image_urls: post.image_urls.slice(0, 4) } : {}),
      },
    ]);

    if (!error) {
      if (originalHandle && originalHandle.toLowerCase() !== myHandle) {
        pushNotification({
          type: 'repost',
          actorHandle: myHandle,
          targetHandle: originalHandle.toLowerCase(),
          postId: post.id,
          preview: originalBody.slice(0, 60),
        });
      }
      fetchPosts();
    } else {
      alert(kuErr(error.message, lang));
    }
  }

  const handleQuote = (targetPost: any) => {
  if (!targetPost) return;
  setRepostMenuPostId(null);
  const raw = stripSong(String(targetPost.content_ku || targetPost.content || "")).trim();
  const withoutQuote = raw.replace(/^[\s\S]*?\s*(?:@[A-Za-z0-9_.-]+)?\s*/, "").trim();
  const clean = (withoutQuote || raw)
    .split("\n")
    .map((ln) => ln.trim())
    .filter((ln) => ln && !ln.startsWith("🔁") && ln !== "❝" && ln !== "❞")
    .join(" ")
    .replace(/[\u201c\u201d]/g, "")
    .trim();
  const hRaw = String(targetPost.author_handle || targetPost.handle || targetPost.username || "").replace(/^@/, "").trim();
  const formatted = `❝ ${clean} ${hRaw ? `@${hRaw}` : ""} ❞\n\n`;
  setQuoteDraft('');
  if (typeof window !== "undefined") { const cand: any = (typeof targetPost !== "undefined" ? targetPost : null)   || null; (window as any).__RUL_QUOTE_POST__ = cand; } setQuoteModalOpen(true);
};





  const handleAddComment = async (postId: number, e: React.FormEvent) => {
    e.preventDefault();
    let text = (commentInputs[postId] || '').trim();
    const cFile = commentImgs[postId] || null;
    if (!text && !cFile) return;
    if (commentSending) return;

    if (!user) {
      setShowAuthModal(true);
      return;
    }
    if (emailLocked) { setToastMsg(dict.evLocked); return; }
    if (text) {
      setCommentSending(true);
      const blocked = await wordBlocked(text);
      setCommentSending(false);
      if (blocked) {
        setToastMsg(dict.wfBlocked);
        return;
      }
    }
    if (cFile) {
      setCommentSending(true);
      try {
        const url = await uploadImageToBucket(cFile, 'posts');
        text = (text ? text + '\n' : '') + '[[img:' + url + ']]';
      } catch (err: any) {
        setCommentSending(false);
        alert(kuErr(err?.message || err, lang));
        return;
      }
      setCommentSending(false);
      setCommentImgs((prev) => ({ ...prev, [postId]: null }));
    }

    const authorName =
      profile?.full_name || user?.user_metadata?.fullname || getUsername(user);
    const handleStr = myHandle || `@${getUsername(user)}`;
    const rt = replyTo[postId] || null;

    const optimisticComment: CommentItem = {
      id: Date.now(),
      post_id: postId,
      user_id: user.id,
      author_name: authorName,
      author_handle: handleStr,
      content: text,
      created_at: new Date().toISOString(),
      ...(rt ? { parent_id: rt.id } : {}),
    };

    setCommentsByPost((prev) => ({
      ...prev,
      [postId]: [...(prev[postId] || []), optimisticComment],
    }));
    setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
    setReplyTo((prev) => ({ ...prev, [postId]: null }));

    const targetPost = posts.find((p) => p.id === postId);
    const targetHandle = (
      targetPost?.author_handle ||
      (targetPost?.author ? `@${targetPost.author}` : '')
    ).toLowerCase();
    const rtHandle = String(rt?.handle || '').toLowerCase();
    const cmPrev = text.replace(/\n?\[\[img:[^\]]*\]\]/, ' 🖼️').slice(0, 60);
    // the person replied to gets a "reply" notification; the post author gets a normal "comment" one (unless they are the same person)
    if (rtHandle && rtHandle !== myHandle) {
      pushNotification({ type: 'reply', actorHandle: handleStr, targetHandle: rtHandle, postId, preview: cmPrev, message: cmPrev });
    }
    if (targetHandle && targetHandle !== myHandle && targetHandle !== rtHandle) {
      pushNotification({ type: 'comment', actorHandle: handleStr, targetHandle, postId, preview: cmPrev });
    }
    notifyMentions(text, postId, [targetHandle, rtHandle]);

    const { error } = await supabase.from('comments').insert([
      {
        post_id: postId,
        user_id: user.id,
        author_name: authorName,
        author_handle: handleStr,
        content: text,
        ...(rt ? { parent_id: rt.id } : {}),
      },
    ]);

    if (!error) {
      fetchComments();
    }
  };

  const handleDeleteComment = async (postId: number, commentId: number | string) => {
    if (!window.confirm(dict.deleteCommentConfirm)) return;

    setCommentsByPost((prev) => ({
      ...prev,
      [postId]: (prev[postId] || []).filter((c) => c.id !== commentId && String(c.parent_id ?? '') !== String(commentId)),
    }));

    if (typeof commentId === 'number') {
      await supabase.from('comments').delete().eq('id', commentId);
    }
  };

  const handleDeletePost = async (id: number) => {
    if (!window.confirm(dict.deleteConfirm)) return;
    const { data: deletedRows, error } = await supabase
      .from('posts')
      .delete()
      .eq('id', id)
      .select('id');
    if (!error) {
      if (!deletedRows || deletedRows.length === 0) {
        alert(kuErr('no matching row', lang));
        if (typeof fetchPosts === 'function') {
          await fetchPosts();
        }
        return;
      }
      setPosts((prev) => prev.filter((p) => String(p.id) !== String(id)));
      if (typeof fetchPosts === 'function') {
        await fetchPosts();
      }
    } else {
      alert(kuErr(error.message, lang));
    }
  };

  const splitEditableQuote = (raw: string) => {
  const str = String(raw || "");
  const parsed = renderEmbeddedPostCard(str);
  if (parsed && (parsed.quotedBody || parsed.quotedHandle)) {
    return { isQuoted: true, comment: parsed.userComment || "", quotedHandle: parsed.quotedHandle || "", quotedBody: parsed.quotedBody || "" };
  }
  const m = str.match(/^([\s\S]*?)\s*[❝“]([\s\S]*?)@([A-Za-z0-9_.-]+)\s*[❞”]\s*$/);
  if (m) {
    return { isQuoted: true, comment: m[1].trim(), quotedHandle: m[3].trim(), quotedBody: m[2].replace(/["❝❞“”]/g, "").trim() };
  }
  return { isQuoted: false, comment: str, quotedHandle: "", quotedBody: "" };
};

const handleSaveEditedPost = async (id: number) => {
      const targetPost = posts.find((item: any) => String(item.id) === String(id));
      const rawOrigFull = String(targetPost?.content_ku || targetPost?.content || "");
      const origSongId = songIdOf(rawOrigFull);
      const rawOrig = stripSong(rawOrigFull);
      const qInfo = splitEditableQuote(rawOrig);
      let finalEditedContent = qInfo.isQuoted
        ? `${editingPostContent.trim()}❝${qInfo.quotedBody}${qInfo.quotedHandle ? ` @${qInfo.quotedHandle.replace(/^@/, "")}` : ""} ❞`.trim()
        : editingPostContent.trim();
      if (origSongId) finalEditedContent = (finalEditedContent + '\n' + songToken(origSongId)).trim(); // editing the text keeps the song
      const origVoice = voiceOf(rawOrigFull);
      if (origVoice) finalEditedContent = (finalEditedContent + '\n' + voiceToken(origVoice.path, origVoice.secs)).trim(); // ...and the voice message
      if (!finalEditedContent || finalEditedContent.length > MAX_POST_LENGTH) return;
      const { error } = await supabase
        .from('posts')
        .update({ content_ku: finalEditedContent })
        .eq('id', id);
      if (!error) {
        setEditingPostId(null);
        setEditingPostContent('');
        fetchPosts();
      } else {
        alert(kuErr(error.message, lang));
      }
    };

  const handleLike = async (post: any) => {
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    const id = Number(post.id);
    const alreadyLiked = likedPostIds.includes(id);
    const delta = alreadyLiked ? -1 : 1;

    // instant feedback, rolled back if the database says no
    setLikedPostIds((prev) => (alreadyLiked ? prev.filter((x) => x !== id) : [...prev, id]));
    setPosts((prev) =>
      prev.map((p: any) =>
        Number(p.id) === id
          ? {
              ...p,
              likes: Math.max(0, (p.likes || 0) + delta),
              likes_count: Math.max(0, (p.likes_count || 0) + delta),
            }
          : p
      )
    );

    const { data, error } = await supabase.rpc('toggle_like', { p_post_id: id });
    if (error) {
      setLikedPostIds((prev) => (alreadyLiked ? [...prev, id] : prev.filter((x) => x !== id)));
      setToastMsg(kuErr(error.message, lang));
      fetchPosts();
      return;
    }
    const row: any = Array.isArray(data) ? data[0] : data;
    if (row) {
      setLikedPostIds((prev) => {
        const without = prev.filter((x) => x !== id);
        return row.is_liked ? [...without, id] : without;
      });
      setPosts((prev) =>
        prev.map((p: any) =>
          Number(p.id) === id ? { ...p, likes: row.like_count, likes_count: row.like_count } : p
        )
      );
    }

    if (row?.is_liked) {
      const targetHandle = (
        post.author_handle ||
        (post.author ? `@${post.author}` : '')
      ).toLowerCase();
      if (targetHandle && targetHandle !== myHandle) {
        pushNotification({
          type: 'like',
          actorHandle: myHandle,
          targetHandle,
          postId: id,
          preview: stripSong(post.content_ku || post.content || '').slice(0, 60),
        });
      }
    }
  };

  const openLikers = async (post: any) => {
    const id = Number(post.id);
    setLikersPostId(id);
    setLikersList([]);
    setLikersLoading(true);
    const { data } = await supabase
      .from('post_likes')
      .select('user_id, created_at')
      .eq('post_id', id)
      .order('created_at', { ascending: false })
      .limit(100);
    setLikersList(Array.isArray(data) ? data : []);
    setLikersLoading(false);
  };

  const openAuthorProfile = (post: any) => {
    if (isPostOwnedByCurrentUser(post)) {
      setViewedAuthor(null);
    } else {
      const rawName = post.author_name || post.author || dict.defaultUser;
      const rawHandle =
        post.author_handle ||
        (post.author
          ? `@${post.author}`
          : `@${rawName.toLowerCase().replace(/\s+/g, '')}`);
      setViewedAuthor({
        name: rawName,
        handle: rawHandle,
        userId: post.user_id,
      });
    }
    setIsEditingProfile(false);
    setActiveSection('profile');
  };

  const renderTagsAndMentionsOnly = (text: string, keyPrefix: string) => {
    if (!text) return null;
    const parts = text.split(/(#[^\s#]+|@[A-Za-z0-9_.-]+)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('#') && part.length > 1) {
        const cleanTag = part.slice(1).toLowerCase();
        const isActive = selectedTag.toLowerCase() === cleanTag;
        return (
          <button
            key={`${keyPrefix}-${idx}`}
            type="button"
            onClick={() => {
              setViewedAuthor(null);
              setActiveSection('feed');
              setSelectedTag(isActive ? '' : cleanTag);
            }}
            className={`inline font-semibold mx-0.5 transition ${
              isActive
                ? 'text-amber-300 underline decoration-amber-400'
                : 'text-amber-400 hover:text-amber-300'
            }`}
          >
            {part}
          </button>
        );
      }

      if (part.startsWith('@') && part.length > 1) {
        return (
          <button
            key={`${keyPrefix}-${idx}`}
            type="button"
            onClick={() => openHandleProfile(part)}
            className="inline font-semibold text-amber-300 hover:underline mx-0.5 transition"
          >
            {part}
          </button>
        );
      }

      return <span key={`${keyPrefix}-${idx}`}>{part}</span>;
    });
  };

  const renderContentWithTagsAndMentions = (text: string): ReactNode => {
    if (!text) return null;
    const alone = /^\s*\[\[stk:[^\]]+\]\]\s*$/.test(text);
    return renderWithStickers(text, (s) => renderContentPlain(s), alone ? 160 : 96);
  };

  const renderContentPlain = (text: string) => {
    if (!text) return null;
    return pcSplitUrls(text).map((seg, si) => {
      if (seg.type === 'url') {
        return (
          <a
            key={`u${si}`}
            href={seg.value}
            target="_blank"
            rel="noopener noreferrer nofollow ugc"
            onClick={(e) => e.stopPropagation()}
            dir="ltr"
            className="text-amber-400 hover:text-amber-300 underline break-words [overflow-wrap:anywhere]"
            style={{ unicodeBidi: 'isolate' }}
          >
            {pcLinkLabel(seg.value)}
          </a>
        );
      }
      return <Fragment key={`t${si}`}>{renderTagsAndMentionsOnly(seg.value, `t${si}`)}</Fragment>;
    });
  };

  const tagCounts: Record<string, number> = {};
  posts.forEach((p) => {
    const body = p.content_ku || p.content || '';
    const matches = body.match(/#[^\s#]+/g) || [];
    matches.forEach((rawTag: string) => {
      const clean = rawTag.slice(1).toLowerCase();
      if (clean) tagCounts[clean] = (tagCounts[clean] || 0) + 1;
    });
  });

  const trendingTags = Object.entries(tagCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([tag]) => tag);

  // ---- Search results (search modal) ----
  const rsQ = searchQuery.trim();
  const rsIsTag = rsQ.startsWith('#');
  const rsIsMention = rsQ.startsWith('@');
  const rsQn = rsNorm(rsQ.replace(/^[@#]+/, '')).trim();
  const rsTagMap = new Map<string, number>();
  posts.forEach((pt: any) => {
    rsTagsOf(pt.content_ku || pt.content || '').forEach((tg) => {
      rsTagMap.set(tg, (rsTagMap.get(tg) || 0) + 1);
    });
  });
  const rsAllTags = Array.from(rsTagMap.entries()).sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
  );
  const rsTrending = rsAllTags.slice(0, 10);
  const rsTagResults = rsQn ? rsAllTags.filter(([tg]) => rsNorm(tg).includes(rsQn)) : [];
  const rsPeopleResults =
    rsQn && !rsIsTag
      ? ((allProfiles || []) as any[])
          .filter((pr: any) => {
            if (pr?.hidden === true) return false;
            const un = rsNorm(rsHandle(pr?.username));
            if (!un) return false;
            return un.includes(rsQn) || rsNorm(pr?.full_name).includes(rsQn);
          })
          .sort((a: any, b: any) => {
            const as = rsNorm(rsHandle(a.username)).startsWith(rsQn) ? 0 : 1;
            const bs = rsNorm(rsHandle(b.username)).startsWith(rsQn) ? 0 : 1;
            return as - bs;
          })
      : [];
  const rsPostResults = !rsQn
    ? []
    : posts.filter((pt: any) => {
        const body = pt.content_ku || pt.content || '';
        if (rsIsTag) {
          return rsTagsOf(body).some((tg) =>
            selectedTag ? rsNorm(tg) === rsQn : rsNorm(tg).startsWith(rsQn)
          );
        }
        const h = rsNorm(rsHandle(pt.author_handle));
        if (rsIsMention) return h.includes(rsQn) || rsNorm(body).includes('@' + rsQn);
        return (
          rsNorm(body).includes(rsQn) ||
          rsNorm(pt.author_name).includes(rsQn) ||
          h.includes(rsQn)
        );
      });
  const rsOnAll = searchTab === 'all';
  const rsPeopleShown = rsPeopleResults.slice(0, rsOnAll ? 3 : 30);
  const rsTagsShown = rsTagResults.slice(0, rsOnAll ? 5 : 30);
  const rsPostsShown = rsPostResults.slice(0, rsOnAll ? 6 : 40);
  const rsNothing =
    rsQn.length > 0 &&
    rsPeopleResults.length === 0 &&
    rsTagResults.length === 0 &&
    rsPostResults.length === 0;

  const myFollowingHandles = user
    ? follows
        .filter((f) => f.follower_handle.toLowerCase() === myHandle)
        .map((f) => f.following_handle.toLowerCase())
    : [];

  const filteredPostsBase = posts.filter((p) => {
    const body = (p.content_ku || p.content || '').toLowerCase();
    const author = (p.author_name || p.author_handle || '').toLowerCase();
    const postHandle = (
      p.author_handle || (p.author ? `@${p.author}` : '')
    ).toLowerCase();

    const matchesFeedMode =
      feedMode === 'following'
        ? Boolean(user && myFollowingHandles.includes(postHandle))
        : true;
    const matchesTag = selectedTag
      ? body.includes(`#${selectedTag.toLowerCase()}`)
      : true;
    const matchesSearch = searchQuery.trim()
      ? body.includes(searchQuery.trim().toLowerCase()) ||
        author.includes(searchQuery.trim().toLowerCase())
      : true;
    return matchesFeedMode && matchesTag && matchesSearch;
  });
  const filteredPosts = (() => {
    const hasUrl = /https?:\/\/|www\./i;
    const words = prefs.mutedWords.map((w) => w.toLowerCase());
    let list = filteredPostsBase.filter((p) => {
      const body = String(p.content_ku || p.content || '');
      if (prefs.dialect !== 'all') {
        // Language = the script of the post's own text (links and image tags do not count).
        const text = stripSong(body).replace(/https?:\/\/\S+|www\.\S+/gi, ' ').replace(/\[\[img:[^\]]*\]\]/g, ' ');
        const ar = (text.match(/[\u0600-\u06FF\u0750-\u077F]/g) || []).length;
        const lat = (text.match(/[A-Za-z\u00C0-\u024F]/g) || []).length;
        let lang: 'so' | 'ku' | null = ar + lat > 0 ? (ar > lat ? 'so' : 'ku') : null;
        // A link-only post (typical for the news accounts) takes the language of its author's name: "Rûpel هەواڵ" is Soranî, "Rûpel Nûçe" is Kurmancî.
        if (!lang && hasUrl.test(body)) {
          const nm = String(p.author_name || '');
          if (/[\u0600-\u06FF]/.test(nm)) lang = 'so';
          else if (/[A-Za-z]/.test(nm)) lang = 'ku';
        }
        if (lang && lang !== prefs.dialect) return false; // posts with no letters at all (image / emoji only) stay visible
      }
      if (prefs.hideBots && isBot(String(p.author_handle || (p.author ? `@${p.author}` : '')))) return false;
      if (prefs.hideLinks && hasUrl.test(body)) return false;
      if (words.length) {
        const low = body.toLowerCase();
        if (words.some((w) => low.includes(w))) return false;
      }
      return true;
    });
    if (favoriteIds.length) {
      const cutoff = Date.now() - 3 * 24 * 3600 * 1000;
      const isFavRecent = (p: any) =>
        favoriteIds.includes(modAuthorId(p)) && (Date.parse(String(p.created_at || '')) || 0) >= cutoff;
      list = [...list.filter(isFavRecent), ...list.filter((p) => !isFavRecent(p))];
    }
    let priN = 0; // how many posts at the very top are pinned / main-official priority posts
    if (feedPrio.length && feedMode !== 'following' && !selectedTag && !searchQuery.trim()) {
      // Priority goes to pinned posts and to the two main official accounts only; the news accounts post constantly and must not crowd out regular users.
      const MAIN_OFFICIAL = ['rupel_ku', 'rupel_so'];
      const handleOf = (p: any) => String(p.author_handle || (p.author ? `@${p.author}` : '')).replace(/^@+/, '').toLowerCase();
      const byId = new Map(list.map((p: any) => [String(p.id), p] as [string, any]));
      const prio = feedPrio.filter((x: any) => x.kind === 'pin' || (MAIN_OFFICIAL.includes(handleOf(byId.get(String(x.post_id)) || {})) && !seenPrio.includes(String(x.post_id))));
      const order = new Map(prio.map((x, i) => [x.post_id, i] as [string, number]));
      const pri = list
        .filter((p) => order.has(String(p.id)))
        .sort((a, b) => (order.get(String(a.id)) as number) - (order.get(String(b.id)) as number));
      list = [...pri, ...list.filter((p) => !order.has(String(p.id)))];
      priN = pri.length;
    }
    // Newest posts of real members first: right after the pinned/official ones, the 4 latest posts (from the last 3 days) written by
    // ordinary members come up, so a visitor sees people before news and bots. Nothing is removed, the others just follow. Main feed only.
    if (feedMode !== 'following' && !selectedTag && !searchQuery.trim()) {
      const NEWS_H = ['rupel_nuce', 'rupel_hawal'];
      const hOfM = (p: any) => String(p.author_handle || (p.author ? `@${p.author}` : '')).replace(/^@+/, '').toLowerCase();
      const since = Date.now() - 3 * 24 * 3600 * 1000;
      const isMember = (p: any) => {
        const h = hOfM(p);
        return Boolean(h) && !NEWS_H.includes(h) && !isBot(h) && verifiedMap.get(h) !== 'official';
      };
      const head = list.slice(0, priN);
      const rest = list.slice(priN);
      const ts = (p: any) => Date.parse(String(p.created_at || '')) || 0;
      const top = rest.filter((p) => isMember(p) && ts(p) >= since).sort((x, y) => ts(y) - ts(x)).slice(0, 4);
      if (top.length) {
        const ids = new Set(top.map((p) => String(p.id)));
        list = [...head, ...top, ...rest.filter((p) => !ids.has(String(p.id)))];
      }
    }
    // Spread bot and news-account posts: at most one of them in any 6 consecutive posts, so real users stay visible.
    // Extra ones are only delayed (placed later), never removed. Applies to the main feed only.
    if (feedMode !== 'following' && !selectedTag && !searchQuery.trim()) {
      const NEWS = ['rupel_nuce', 'rupel_hawal'];
      const hOf = (p: any) => String(p.author_handle || (p.author ? `@${p.author}` : '')).replace(/^@+/, '').toLowerCase();
      const capped = (p: any) => NEWS.includes(hOf(p)) || isBot(hOf(p));
      if (list.some(capped)) {
        const out: any[] = [];
        const held: any[] = [];
        const clean = () => !out.slice(-5).some(capped);
        for (const p of list) {
          if (capped(p) && !clean()) { held.push(p); continue; }
          out.push(p);
          while (held.length && clean()) out.push(held.shift());
        }
        list = [...out, ...held];
      }
    }
    return list;
  })();

  // After the last new post the feed keeps going: posts the reader has already passed come back,
  // the ones with the most likes, comments and reposts first, in a slightly different order each round.
  const hiddenByPrefs = filteredPostsBase.length - filteredPosts.length;
  const recycleOn = !selectedTag && !searchQuery.trim() && filteredPosts.length > 0;
  const engagementOf = (p: any) => {
    const body = String(p.content_ku || p.content || '');
    const reposts = body.split(/\r?\n/).filter((l) => l.trim().startsWith('🔁')).length;
    const likes = Number(p.likes_count ?? p.likes ?? 0) || 0;
    const comments = (commentsByPost[p.id] || []).length;
    return likes + comments * 2 + reposts * 2;
  };
  const recycledRounds: any[][] = [];
  if (recycleOn && recycleRounds > 0) {
    const pool = filteredPosts.map((p) => ({ p, e: engagementOf(p) }));
    const engaged = pool.filter((x) => x.e > 0);
    const base = engaged.length >= 3 ? engaged : pool; // too little interaction yet: bring everything back
    for (let r = 1; r <= recycleRounds; r++) {
      const rnd = seeded(r * 7919 + base.length);
      // popular posts stay near the top, but each round is shuffled a little so it does not feel like a copy
      let round = base
        .map((x) => ({ p: x.p, k: Math.log2(2 + x.e) + rnd() * 1.6 }))
        .sort((a, b) => b.k - a.k)
        .map((x) => x.p);
      const prev = recycledRounds[recycledRounds.length - 1];
      const lastShown = prev ? prev[prev.length - 1] : filteredPosts[filteredPosts.length - 1];
      if (round.length > 1 && lastShown && String(round[0].id) === String(lastShown.id)) round = [...round.slice(1), round[0]];
      recycledRounds.push(round);
    }
  }
  const MAX_RECYCLE_ROUNDS = 25;

  const targetHandle = viewedAuthor ? viewedAuthor.handle.toLowerCase() : myHandle;

  const profilePosts = posts.filter((p) => {
    if (viewedAuthor) {
      if (viewedAuthor.userId && p.user_id === viewedAuthor.userId) return true;
      const postHandle = (
        p.author_handle || (p.author ? `@${p.author}` : '')
      ).toLowerCase();
      return postHandle === targetHandle;
    }
    return isPostOwnedByCurrentUser(p);
  });

  const bookmarkedPosts = posts.filter((p) => savedPostIds.includes(Number(p.id)));

  const sidebarTargetHandle = myHandle || '@zana2ibrahim';
  const sidebarFollowersCount = follows.filter(
    (f) => f.following_handle.toLowerCase() === sidebarTargetHandle
  ).length;
  const sidebarFollowingCount = follows.filter(
    (f) => f.follower_handle.toLowerCase() === sidebarTargetHandle
  ).length;

  const followersList = follows
    .filter((f) => f.following_handle.toLowerCase() === targetHandle)
    .map((f) => f.follower_handle);

  const followingList = follows
    .filter((f) => f.follower_handle.toLowerCase() === targetHandle)
    .map((f) => f.following_handle);

  const followersCount = followersList.length;
  const followingCount = followingList.length;

  const isFollowingViewed = follows.some(
    (f) =>
      f.follower_handle.toLowerCase() === myHandle &&
      f.following_handle.toLowerCase() === targetHandle
  );

  const myNotifications = user
    ? notifications.filter((n) => {
        const mine =
          String((n as any).recipientId || '') === String(user.id) ||
          (!!myHandle && normHandle(n.targetHandle) === normHandle(myHandle));
        const self =
          String((n as any).actorId || '') === String(user.id) ||
          (!!myHandle && normHandle(n.actorHandle) === normHandle(myHandle));
        return mine && !self;
      })
    : [];
  const modUnread = modNotices.filter((m) => !m.is_read).length;
  const unreadNotifCount = myNotifications.filter((n) => !n.isRead && Date.parse(n.createdAt) > notifSeenAt).length + modUnread;
  const openNotifications = () => {
    if (myNotifications.some((n: any) => n.actorId && !allProfilesRef.current.some((p: any) => String(p?.id) === String(n.actorId)) && String(n.actorId) !== String(user?.id || ''))) {
      fetchNotifications().catch(() => {});
    }
    const unread = myNotifications.filter((n) => !n.isRead && Date.parse(n.createdAt) > notifSeenAt);
    setNotifNewIds(new Set(unread.map((n) => n.id)));
    setNotifVisible(20);
    const newest = myNotifications.reduce((m, n) => Math.max(m, Date.parse(n.createdAt) || 0), 0);
    if (newest > notifSeenAt) {
      setNotifSeenAt(newest);
      try {
        window.localStorage.setItem('rupel_notif_seen_' + String(user?.id || ''), String(newest));
      } catch {}
    }
    if (unread.length > 0 && user?.id) {
      const ids = new Set(unread.map((n) => n.id));
      setNotifications((prev) => prev.map((n) => (ids.has(n.id) ? { ...n, isRead: true } : n)));
      supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('recipient_id', user.id)
        .eq('is_read', false)
        .then(() => {});
    }
    if (modUnread > 0 && user?.id) {
      setModNewIds(new Set(modNotices.filter((m) => !m.is_read).map((m) => m.id)));
      setModNotices((prev) => prev.map((m) => ({ ...m, is_read: true })));
      supabase.from('mod_notices').update({ is_read: true }).eq('user_id', user.id).eq('is_read', false).then(() => {});
    } else {
      setModNewIds(new Set());
    }
    setShowNotificationsModal(true);
  };
const getTierInfo = (userIdRaw?: string | null, handleRaw?: string | null) => {
    // Levels (v2, needs tier_stats_v2.sql): active (Çalak) = >= 14 days AND >= 7 own posts AND >= 50 interactions;
    // influencer (Bandor) > 6 months AND > 100 posts AND >= 5000 followers AND >= 10 posts in the last 30 days;
    // everything else = new (Nûhatî). Before the SQL runs, the old rule applies (new < 1 month AND < 20 posts).
    // Counts use the posts loaded in the app.
    const uid = String(userIdRaw || '');
    const h = normHandle(handleRaw).replace(/^@+/, '');
    const sameHandle = (v: any) => Boolean(h) && normHandle(String(v || '')).replace(/^@+/, '') === h;
    const prof: any =
      (allProfiles || []).find(
        (p: any) => (uid && String(p.id) === uid) || sameHandle(p.username)
      ) ||
      (profile && ((uid && String(profile.id) === uid) || sameHandle(profile.username)) ? profile : null);
    if (prof && (prof.official === true || prof.no_tier === true)) return { tier: 'none', postsCount: 0, followers: 0 };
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
    const ex = tierStats && (uid ? tierStats[uid] : prof?.id ? tierStats[String(prof.id)] : undefined);
    const nPosts = ex ? ex.posts : mine.length;
    const nRecent = ex ? ex.recent : recent;
    const nFollowers = ex ? ex.followers : followers;
    let tier = 'active';
    if (ex && typeof ex.inter === 'number') {
      // v2 levels: Çalak = account >= 14 days AND >= 7 own posts (not reposts) AND >= 50 interactions made
      // (likes + comments + reposts); Bandor as before; everything else = Nûhatî
      tier = 'new';
      if (ageDays >= 180 && nPosts > 100 && nFollowers >= 5000 && nRecent >= 10) tier = 'influencer';
      else if ((!Number.isFinite(ageDays) || ageDays >= 14) && (ex.orig || 0) >= 7 && ex.inter >= 50) tier = 'active';
    } else if (ageDays < 30 && nPosts < 20) tier = 'new';
    else if (ageDays >= 180 && nPosts > 100 && nFollowers >= 5000 && nRecent >= 10) tier = 'influencer';
    return { tier, postsCount: nPosts, followers: nFollowers };
  };

  const renderPostCard = (post: any) => {
    const rawPostBody = post.content_ku || post.content || '';
    const postSongId = songIdOf(rawPostBody);
    const postVoice = voiceOf(rawPostBody);
    const postBody = stripSong(rawPostBody);
    const repostLines: string[] = [];
    const repostHandles: string[] = [];
    let trimmedBody = postBody;
    const lines = postBody.split(/\r?\n/);
    while (lines.length > 0) {
      const lastLine = lines[lines.length - 1].trim();
      if (!lastLine) {
        lines.pop();
        continue;
      }
      if (lastLine.startsWith("🔁")) {
        repostLines.unshift(lastLine);
        const handleMatches = lastLine.match(/@[A-Za-z0-9_.-]+/g) || [];
        for (const h of handleMatches) {
          if (!repostHandles.includes(h)) {
            repostHandles.push(h);
          }
        }
        lines.pop();
      } else {
        break;
      }
    }
    trimmedBody = lines.join("\n").trimEnd();
    const cleanPostBody = trimmedBody || (repostLines.length > 0 ? "" : postBody);
    const ownedByMe = isPostOwnedByCurrentUser(post);
    const displayName = ownedByMe
      ? profile?.full_name || post.author_name || post.author || dict.defaultUser
      : post.author_name || post.author || dict.defaultUser;
    const displayHandle = ownedByMe
      ? myHandle || post.author_handle || ''
      : post.author_handle || (post.author ? `@${post.author}` : '');
    const isLiked = likedPostIds.includes(post.id);
    const isSaved = savedPostIds.includes(Number(post.id));
    const postComments = (commentsByPost[post.id] || []).filter(
      (c: any) => !modUserHidden(c.user_id) && !modHiddenByReports('comment', c.id)
    );
    const commentsOpen = openCommentsPostId === post.id;
    const postImage = post.image_url || '';
    // plain repost: everything (header, text, image, link card) lives inside one frame
    const isRepostPost =
      (repostLines.length > 0 || repostHandles.length > 0) &&
      !renderEmbeddedPostCard(String(cleanPostBody || '').trim());
    const origHandle = isRepostPost
      ? '@' + (repostHandles[0] || (repostLines[0] || '').replace(/^🔁\s*/, '').trim()).replace(/^@/, '').trim()
      : String(post?.author_handle || '').trim();
    const origNeedle = String(isRepostPost ? cleanPostBody : post?.content_ku || post?.content || '').slice(0, 40);
    const frameWrap = (kids: React.ReactNode) =>
      isRepostPost ? (
        <div
          className="rounded-2xl border border-gray-700/80 bg-gray-900/75 p-3 space-y-2.5 overflow-hidden"
          style={{ borderInlineStartWidth: 4, borderInlineStartColor: '#f59e0b' }}
        >
          {kids}
        </div>
      ) : (
        <>{kids}</>
      );

    return (
      <article
        key={post.id}
        className={`pc-post ${post.thread_id && activeSection !== 'post' ? 'rounded-2xl border border-amber-500/40 bg-gray-900 px-3 py-4 my-4' : post.thread_id ? 'py-4 px-1.5' : 'py-5 px-1.5 border-b'} ${activeSection === 'post' ? '' : 'cursor-pointer'}`}
        style={
          post.thread_id && activeSection !== 'post'
            ? { boxShadow: '0 6px 0 -2px rgba(251,191,36,0.35), 0 12px 0 -4px rgba(251,191,36,0.18)', marginBottom: 18 }
            : { borderBottomColor: 'rgba(107,114,128,0.45)' }
        }
        onClick={(e) => {
          if (activeSection === 'post' || editingPostId === post.id) return;
          const el = e.target as HTMLElement;
          if (el.closest('button,a,input,textarea,label,select,video,[role=button]')) return;
          try {
            if (String(window.getSelection()?.toString() || '').length > 0) return;
          } catch {}
          openPostPage(post.id);
        }}
      >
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
            <button type="button" onClick={() => openAuthorProfile(post)} className="pc-av shrink-0 self-start" aria-label={String(displayName)}>
              {avatarSrc ? (
                <img src={avatarSrc} alt={displayName} className="w-9 h-9 rounded-full object-cover border border-amber-400/40" />
              ) : (
                <span className="w-9 h-9 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-400 text-sm font-bold flex items-center justify-center">
                  {initial}
                </span>
              )}
            </button>
          );
        })()}

        <div className="pc-body space-y-2.5">
        {(() => {
          const plainBody = String(cleanPostBody || postBody || '');
          const isSoranPost = /[؀-ۿ]/.test(plainBody);
          const isQuotePost = Boolean(renderEmbeddedPostCard(String(cleanPostBody || '').trim()));
          const handleNoAt = String(displayHandle || '').replace(/^@+/, '').toLowerCase();
          const authorBadge = badgeOf(handleNoAt);
          const agoText = pcFormatTimeAgo(post.created_at, dict);
          return (
            <div className="pc-hd flex items-start justify-between gap-2">
              <button
                type="button"
                onClick={() => openAuthorProfile(post)}
                className="min-w-0 text-start group"
              >
                <span className="block min-w-0">
                <span className="flex flex-nowrap items-center gap-x-1.5 min-w-0">
                  <span className="text-sm font-bold text-gray-100 group-hover:underline min-w-0 truncate">
                    {displayName}
                  </span>
                  {authorBadge && (
                    <span role="button" tabIndex={0} onClick={(e) => { e.stopPropagation(); setVerInfo(authorBadge); }} className="inline-flex items-center gap-1 cursor-pointer shrink-0">
                      <PcVerifiedIcon className="w-4 h-4" />
                      {authorBadge === 'official' && <span className="text-[10px] font-bold text-amber-400 border border-amber-400/50 rounded-full px-1.5 leading-4">{dict.officialChip}</span>}
                      {authorBadge === 'founder' && <PcFounderTag label={dict.founderTag} size="sm" />}
                    </span>
                  )}
                  {isBot(handleNoAt) && <span className="shrink-0 text-[10px] font-bold text-sky-300 border border-sky-300/50 rounded-full px-1.5 leading-4">🤖 {dict.botChip}</span>}
                  {favoriteIds.length > 0 && favoriteIds.includes(modAuthorId(post)) && (
                    <Star className="w-3.5 h-3.5 shrink-0 text-amber-500 fill-amber-500" aria-hidden="true" />
                  )}
                </span>
                {(displayHandle || agoText) && (
                  <span className="block text-xs text-gray-400 truncate mt-0.5">
                    {displayHandle}
                    {displayHandle && agoText ? ' · ' : ''}
                    {agoText && <span className="text-gray-500">{agoText}</span>}
                  </span>
                )}
                </span>
              </button>

              <div className="flex items-center gap-1.5 shrink-0">
                {isQuotePost && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400">
                    {dict.pcQuote}
                  </span>
                )}
                {post.thread_id && activeSection !== 'post' && (
                  <button
                    type="button"
                    onClick={() => openPostPage(post.id)}
                    className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-amber-500 text-gray-950 inline-flex items-center gap-1"
                  >
                    <span>{dict.rzTitle}</span>
                    <span aria-hidden="true">{lang === 'so' ? '‹' : '›'}</span>
                  </button>
                )}
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-800 text-gray-300">
                  {isSoranPost ? dict.pcLangSo : dict.pcLangKu}
                </span>
                {(!ownedByMe || editingPostId !== post.id) && (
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
                          {ownedByMe ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setPostMenuId(null);
                                  setEditingPostId(post.id);
                                  setEditingPostContent(splitEditableQuote(postBody).comment);
                                }}
                                className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium text-start hover:bg-gray-800 transition text-gray-100"
                              >
                                <Pencil className="w-5 h-5" />
                                <span>{dict.pmEdit}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => { setPostMenuId(null); handleDeletePost(post.id); }}
                                className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium text-start hover:bg-gray-800 transition text-red-500"
                              >
                                <Trash2 className="w-5 h-5" />
                                <span>{dict.pmDelete}</span>
                              </button>
                            </>
                          ) : (
                            <>
                          <button
                            type="button"
                            onClick={() => openReport('post', post.id, modAuthorId(post))}
                            className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium text-start hover:bg-gray-800 transition text-amber-500`}
                          >
                            <Flag className="w-5 h-5" />
                            <span>{dict.modReportPost}</span>
                          </button>
                          <button
                            type="button"
                            disabled={!modAuthorId(post)}
                            onClick={() => handleMute(modAuthorId(post))}
                            className={`disabled:opacity-40 w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium text-start hover:bg-gray-800 transition text-gray-100`}
                          >
                            <VolumeX className="w-5 h-5" />
                            <span>{dict.pcMute}</span>
                          </button>
                          <button
                            type="button"
                            disabled={!modAuthorId(post)}
                            onClick={() => handleBlock(modAuthorId(post))}
                            className={`disabled:opacity-40 w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium text-start hover:bg-gray-800 transition text-red-500`}
                          >
                            <Ban className="w-5 h-5" />
                            <span>{dict.pcBlock}</span>
                          </button>
                            </>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {editingPostId === post.id ? (
          <div className="space-y-2">
            <textarea
              value={(() => { const pt = textWithoutStickers(editingPostContent); const vu = pcVideoUrlOf(pt); return vu ? pcHideUrl(pt, vu).trim() : pt; })()}
              onChange={(e) => { const vu = pcVideoUrlOf(textWithoutStickers(editingPostContent)); const base = vu ? (e.target.value.trimEnd() + '\n' + vu).trim() : e.target.value; setEditingPostContent(joinStickers(base, stickerTokensOf(editingPostContent))); }}
              maxLength={MAX_POST_LENGTH}
              rows={3}
              className="w-full bg-gray-950 border border-gray-700 rounded-xl p-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
              dir="auto"
            />
            {(() => {
              const vu = pcVideoUrlOf(textWithoutStickers(editingPostContent));
              if (!vu) return null;
              const nm = pcSocialVideo(vu)?.name || 'YouTube';
              return (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-gray-950 ps-2.5 pe-1 py-1 text-xs font-semibold text-amber-400">
                  <VideoIcon className="w-3.5 h-3.5" />
                  <span>{lang === 'so' ? 'ڤیدیۆ' : 'Vîdyo'} {nm}</span>
                  <button
                    type="button"
                    aria-label="Remove video"
                    onClick={() => setEditingPostContent((prev) => { const u = pcVideoUrlOf(textWithoutStickers(prev)); return u ? pcHideUrl(prev, u).trim() : prev; })}
                    className="w-5 h-5 rounded-full bg-gray-800 text-gray-300 hover:bg-gray-700 leading-none"
                  >✕</button>
                </div>
              );
            })()}
            <StickerStrip value={editingPostContent} onRemove={(i) => setEditingPostContent((prev) => removeStickerAt(prev, i))} size={48} />
                      {(() => { const qInfo = splitEditableQuote(stripSong(String(post?.content_ku || post?.content || ""))); if (!qInfo.isQuoted) return null; return (<div className="rounded-xl border border-gray-700/80 bg-gray-900/75 p-3 space-y-1.5 select-none" style={{ borderInlineStartWidth: 4, borderInlineStartColor: '#f59e0b' }}>
                            <div className="text-sm text-gray-200 leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]" dir="auto">{qInfo.quotedBody}</div>
                            {qInfo.quotedHandle && (<div className="text-xs font-semibold text-amber-400">@{qInfo.quotedHandle}</div>)}
                          </div>); })()}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingPostId(null);
                  setEditingPostContent(splitEditableQuote('').comment);
                }}
                className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-xs text-gray-300 rounded-lg transition"
              >
                {dict.cancel}
              </button>
              <button
                type="button"
                onClick={() => handleSaveEditedPost(post.id)}
                className="flex items-center gap-1 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-xs text-gray-950 font-semibold rounded-lg transition"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{dict.save}</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {frameWrap(<>
            {(() => {
  const rawBody0 = String(cleanPostBody || "").trim();
  if (!rawBody0) return null;
  const parsed = renderEmbeddedPostCard(rawBody0);
  if (parsed) {
    // a quote shows the video of the quoted text inside its frame (and the video of the person's own comment under the comment)
    const cvu = pcVideoUrlOf(parsed.userComment);
    const qvu = pcVideoUrlOf(parsed.quotedBody);
    const cText = cvu ? pcHideUrl(parsed.userComment, cvu) : parsed.userComment;
    const qText = qvu ? pcHideUrl(parsed.quotedBody, qvu) : parsed.quotedBody;
    return (
      <div className="space-y-2.5">
        {cText && (
          <div className="text-base text-gray-100 leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]" dir="auto">
            {renderContentWithTagsAndMentions(cText)}
          </div>
        )}
        {cvu && pcVideoCard(cvu)}
        <div className="rounded-xl border border-gray-700/80 bg-gray-900/75 p-3 space-y-1.5 select-none" style={{ borderInlineStartWidth: 4, borderInlineStartColor: '#f59e0b' }}>
          {qText && (
          <div className="text-sm text-gray-200 leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]" dir="auto">
            {renderContentWithTagsAndMentions(qText)}
          </div>
          )}
          {qvu && pcVideoCard(qvu)}
              {parsed.quotedHandle && (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-400">
              <span>@{parsed.quotedHandle}</span>
            </div>
          )}
        </div>
      </div>
    );
  }
  const vu = pcVideoUrlOf(rawBody0);
  const rawBody = vu ? pcHideUrl(rawBody0, vu) : rawBody0;
  const hasRepost = repostHandles.length > 0 || repostLines.length > 0;
  if (!rawBody && !hasRepost) return null;
  if (hasRepost) {
    const rawHandle =
      repostHandles[0] ||
      (repostLines[0] || "").replace(/^🔁\s*/, "").trim() ||
      "";
    const cleanHandle = rawHandle.replace(/^@/, "").trim();
    return (
      <div className="space-y-1.5 select-none">
        {cleanHandle && (() => {
          const op: any = (allProfiles || []).find(
            (x: any) => String(x?.username || '').toLowerCase().replace(/^@+/, '') === cleanHandle.toLowerCase()
          );
          const opName = String(op?.full_name || '').trim();
          const opAv = op?.avatar_url || '';
          return (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openHandleProfile(cleanHandle, opName || undefined);
              }}
              className="flex items-center gap-2.5 text-start cursor-pointer group max-w-full"
            >
              {opAv ? (
                <img src={opAv} alt="" loading="lazy" className="w-8 h-8 rounded-full object-cover shrink-0" />
              ) : (
                <span className="w-8 h-8 rounded-full bg-amber-500/15 text-amber-500 flex items-center justify-center text-[13px] font-bold shrink-0">
                  {(opName || cleanHandle).charAt(0).toUpperCase()}
                </span>
              )}
              <span className="min-w-0 leading-tight">
                {opName && <span className="block text-sm font-bold text-gray-100 truncate group-hover:underline">{opName}</span>}
                <span className={`block text-xs text-gray-400 truncate ${opName ? '' : 'group-hover:underline'}`}>@{cleanHandle}</span>
              </span>
            </button>
          );
        })()}
        {rawBody && (
        <div className="text-sm text-gray-200 leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]" dir="auto">
          {renderContentWithTagsAndMentions(rawBody)}
        </div>
        )}
      </div>
    );
  }
  const flipped = scriptFlipped.includes(String(post.id)) !== autoFlip(rawBody);
  const baseBody = flipped ? convertScript(rawBody) : rawBody;
  const isLong = baseBody.length > 320 || baseBody.split('\n').length > 7;
  const expanded = expandedPosts.includes(String(post.id));
  let shown = baseBody;
  if (isLong && !expanded) {
    const firstLines = baseBody.split('\n').slice(0, 7).join('\n');
    let cut = firstLines.length > 320 ? firstLines.slice(0, 320) : firstLines;
    if (cut.length === 320) {
      const sp = cut.search(/\s\S*$/);
      if (sp > 200) cut = cut.slice(0, sp);
    }
    shown = cut.trimEnd() + '…';
  }
  return (
    <div>
      <div className="text-base text-gray-100 leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]" dir="auto">
        {renderContentWithTagsAndMentions(shown)}
      </div>
      {isLong && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setExpandedPosts((prev) =>
              expanded ? prev.filter((x) => x !== String(post.id)) : [...prev, String(post.id)]
            );
          }}
          className="mt-1 text-sm font-semibold text-amber-400 hover:underline"
        >
          {expanded ? dict.modShowLess : dict.modReadMore}
        </button>
      )}
    </div>
  );
})()}
      {(() => {
        if (postImage) return null;
        const firstUrl = pcFirstUrl(String(cleanPostBody || ''));
        if (!firstUrl) return null;
        if (pcIsVideoUrl(firstUrl) && Boolean(renderEmbeddedPostCard(String(cleanPostBody || '').trim()))) return null; // shown inside the quote
        const ytId = pcYouTubeId(firstUrl);
        if (ytId) return <YouTubeInline id={ytId} url={firstUrl} />;
        const sv = pcSocialVideo(firstUrl);
        if (sv) return <SocialVideoCard v={sv} url={firstUrl} />;
        if (pcIsImageUrl(firstUrl)) {
          return (
            <a
              href={firstUrl}
              target="_blank"
              rel="noopener noreferrer nofollow ugc"
              onClick={(e) => e.stopPropagation()}
              className="block overflow-hidden rounded-xl border border-gray-800 bg-gray-950"
            >
              <img
                src={firstUrl}
                alt=""
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-full max-h-80 object-cover"
                onError={(e) => {
                  const a = e.currentTarget.closest('a');
                  if (a) (a as HTMLElement).style.display = 'none';
                }}
              />
            </a>
          );
        }
        return <PcLinkCard url={firstUrl} />;
      })()}
            {(() => {
              const imgList: string[] = Array.isArray(post.image_urls) && post.image_urls.length > 1 ? post.image_urls.slice(0, 4) : postImage ? [postImage] : [];
              // a video link next to the pictures goes into the same slider (quotes show theirs inside the quote frame)
              const mv = imgList.length > 0 && !renderEmbeddedPostCard(String(cleanPostBody || '').trim()) ? pcVideoUrlOf(String(cleanPostBody || '')) : '';
              if (imgList.length > 1 || (imgList.length === 1 && mv)) {
                return (
                  <PostImageCarousel
                    urls={imgList}
                    onOpen={(i) => setLightbox({ urls: imgList, idx: i, postId: post.id })}
                    video={mv ? { ratio: pcVideoRatio(mv), render: () => pcVideoCard(mv, true) } : undefined}
                  />
                );
              }
              if (!postImage) return null;
              return (
                <div
                  className="overflow-hidden rounded-xl border border-gray-800 bg-gray-950 cursor-zoom-in"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightbox({ urls: [postImage], idx: 0, postId: post.id });
                  }}
                >
                  <img src={postImage} alt="Post attachment" className="w-full max-h-80 object-cover" />
                </div>
              );
            })()}
            {postSongId && <SongCard id={postSongId} lang={lang} />}
            {postVoice && (
              <VoiceCard url={supabase.storage.from('voice').getPublicUrl(postVoice.path).data.publicUrl} secs={postVoice.secs} lang={lang} />
            )}
            {post.location_name && (
              <div className="flex items-center gap-1 text-xs text-gray-400">
                <PcPinIcon className="w-3.5 h-3.5 text-amber-500" />
                <span dir="auto">{post.location_name}</span>
              </div>
            )}
            </>)}
            {post.poll && renderPoll(post)}
          </>
        )}

        {prefs.showTranslate && editingPostId !== post.id && String(cleanPostBody || '').trim() && (() => {
          const pid = String(post.id);
          const plainTxt = String(cleanPostBody || '').trim();
          const autoApplies = prefs.script !== 'off' && !isRepostPost && !renderEmbeddedPostCard(plainTxt);
          const af = autoApplies && autoFlip(plainTxt);
          // automatic mode: the button only exists where a text was converted ("show original")
          if (prefs.script !== 'off' && !af) return null;
          const flippedNow = scriptFlipped.includes(pid) !== af;
          const isAr = hasArabicScript(String(cleanPostBody || ''));
          return (
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setScriptFlipped((prev) => (prev.includes(pid) ? prev.filter((x) => x !== pid) : [...prev, pid]));
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold"
                style={{ color: '#6366f1' }}
              >
                <RIcon name="alphabet" className="w-4 h-4" />
                <span>{flippedNow ? dict.pcScriptBack : isAr ? dict.pcTranslateKu : dict.pcTranslateSo}</span>
              </button>
              {flippedNow && <span className="text-[11px] text-gray-500">{dict.pcScriptNote}</span>}
            </div>
          );
        })()}

        <div className="pc-acts items-center text-xs text-gray-400 pt-1">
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
                      origHandle
                    ) &&
                    String(other?.content_ku || other?.content || '').includes(origNeedle)
                ));
            const needle = origNeedle;
            const authorTag = origHandle;
            const repostCount =
              needle && authorTag
                ? posts.filter(
                    (other: any) =>
                      (isRepostPost || other?.id !== post.id) &&
                      String(other?.content_ku || other?.content || '').includes(authorTag) &&
                      String(other?.content_ku || other?.content || '').includes(needle) &&
                      (!isRepostPost || String(other?.content_ku || other?.content || '').includes('🔁'))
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

          <span
            className={`flex items-center gap-1.5 transition ${isLiked ? 'font-semibold' : ''}`}
            style={isLiked ? { color: '#ef4444' } : undefined}
          >
            <button
              type="button"
              onClick={() => handleLike(post)}
              aria-pressed={isLiked}
              className={`transition ${isLiked ? '' : 'hover:text-red-400'}`}
            >
              <Heart className="w-[18px] h-[18px]" fill={isLiked ? '#ef4444' : 'none'} />
            </button>
            <button
              type="button"
              onClick={() => openLikers(post)}
              className="hover:underline"
            >
              {post.likes || 0}
            </button>
          </span>

          <button
            type="button"
            onClick={() => toggleBookmark(Number(post.id))}
            className="flex items-center gap-1 transition hover:opacity-80"
            style={isSaved ? { color: '#14b8a6' } : undefined}
            aria-label="Bookmark"
          >
            <Bookmark className="w-[18px] h-[18px]" fill={isSaved ? '#14b8a6' : 'none'} />
          </button>

          {(String(cleanPostBody || '').trim() || postImage) && (
            <span className="relative">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShareMenuId((cur) => (cur === String(post.id) ? null : String(post.id)));
                }}
                className="flex items-center gap-1 transition hover:opacity-80"
                aria-label={dict.pcShare}
                title={dict.pcShare}
              >
                <Share2 className="w-[18px] h-[18px]" />
              </button>
              {shareMenuId === String(post.id) && (
                <div
                  className="absolute bottom-full end-0 mb-2 z-30 min-w-[190px] rounded-xl border border-gray-200 bg-white py-1 shadow-lg text-sm text-gray-800"
                  onClick={(e) => e.stopPropagation()}
                >
                  {([
                    ['link', dict.pcShareLink],
                    ['feed', dict.pcShareFeed],
                    ['story', dict.pcShareStory],
                    ...(postImage ? ([['download', dict.pcDownload]] as const) : []),
                  ] as const).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      className="block w-full px-4 py-2.5 text-start hover:bg-gray-100"
                      onClick={() => {
                        setShareMenuId(null);
                        const body = String(cleanPostBody || '');
                        if (k === 'link') sharePostLink(post, body);
                        else if (k === 'download') downloadMarkedImage(postImage, post.id, 1);
                        else sharePostImage(post, body, k);
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </span>
          )}
        </div>

        {commentsOpen && (
          <div className="pt-3 border-t border-gray-800/80 space-y-3">
            {postComments.length > 1 && (
              <div className="flex items-center gap-1.5">
                {(['new', 'old'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setCommentSort(k)}
                    className={`px-3 h-7 rounded-full text-[11px] font-semibold border transition ${
                      commentSort === k
                        ? 'bg-amber-500/15 text-amber-400 border-amber-500/40'
                        : 'bg-gray-800 text-gray-300 border-gray-700 hover:bg-gray-700'
                    }`}
                  >
                    {k === 'new' ? dict.cmSortNew : dict.cmSortOld}
                  </button>
                ))}
              </div>
            )}
            {postComments.length === 0 ? (
              <p className="text-xs text-gray-500">{dict.noComments}</p>
            ) : (
              <div className="space-y-2">
                {(() => {
                  const all: any[] = [...postComments];
                  const byAsc = (x: any, y: any) => (Date.parse(String(x.created_at || '')) || 0) - (Date.parse(String(y.created_at || '')) || 0);
                  const tops = all.filter((c: any) => !c.parent_id || !all.some((x: any) => String(x.id) === String(c.parent_id)));
                  const repliesOf = (id: any) => all.filter((c: any) => String(c.parent_id ?? '') === String(id)).sort(byAsc);
                  const renderOne = (c: any) => {
                    const canDeleteComment =
                    user &&
                    ((c.user_id && c.user_id === user.id) ||
                      (c.author_handle || '').toLowerCase() === myHandle);
                  return (
                    <div
                      key={c.id}
                      className="bg-gray-950 border border-gray-800/80 rounded-xl px-3 py-2 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {(() => {
                            const ch = String(c.author_handle || '').toLowerCase().replace(/^@+/, '');
                            const cp: any = (allProfiles || []).find(
                              (p: any) =>
                                (c.user_id && String(p.id) === String(c.user_id)) ||
                                (ch && String(p.username || '').toLowerCase().replace(/^@+/, '') === ch)
                            );
                            return cp?.avatar_url ? (
                              <img src={cp.avatar_url} alt="" className="w-7 h-7 rounded-full object-cover shrink-0" />
                            ) : (
                              <span
                                className="w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-[11px] font-bold text-white"
                                style={{ background: 'linear-gradient(135deg,#F59E0B,#EA580C)' }}
                              >
                                {String(c.author_name || 'U').charAt(0).toUpperCase()}
                              </span>
                            );
                          })()}
                          <button
                            type="button"
                            onClick={() => openHandleProfile(c.author_handle, c.author_name)}
                            className="font-semibold text-amber-400 hover:underline text-start truncate"
                          >
                            {c.author_name}{' '}
                            <span className="text-gray-500 font-normal">
                              {c.author_handle}
                            </span>
                          </button>
                          {(() => {
                            const cb = badgeOf(c.author_handle);
                            return cb ? (
                              <span role="button" tabIndex={0} onClick={() => setVerInfo(cb)} className="inline-flex items-center gap-1 cursor-pointer shrink-0">
                                <PcVerifiedIcon className="w-3.5 h-3.5" />
                                {cb === 'official' && <span className="text-[10px] font-bold text-amber-400 border border-amber-400/50 rounded-full px-1.5 leading-4">{dict.officialChip}</span>}
                                {cb === 'founder' && <PcFounderTag label={dict.founderTag} size="sm" />}
                              </span>
                            ) : null;
                          })()}
                          {c.created_at && (
                            <span className="text-[10px] text-gray-500 shrink-0">• {pcFormatTimeAgo(c.created_at, dict)}</span>
                          )}
                        </div>
                        {canDeleteComment && (
                          <button
                            type="button"
                            onClick={() => handleDeleteComment(post.id, c.id)}
                            className="text-gray-500 hover:text-red-400 transition"
                            aria-label="Delete comment"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      {(() => {
                        const raw = String(c.content || '');
                        const m = raw.match(/\[\[img:(https?:\/\/[^\]\s]+)\]\]/);
                        const body0 = raw.replace(/\n?\[\[img:[^\]]*\]\]/, '').trim();
                        const cPlain = String(c.content || '').replace(/\[\[(?:stk|img):[^\]]*\]\]/g, '').trim();
                        const cFlipped = scriptFlipped.includes('c:' + String(c.id)) !== autoFlip(cPlain);
                        const body = cFlipped
                          ? body0.split(/(\[\[stk:[^\]]+\]\])/).map((part) => (part.startsWith('[[stk:') ? part : convertScript(part))).join('')
                          : body0;
                        return (
                          <>
                            {body && (
                              <p className="text-gray-200 whitespace-pre-wrap break-words [overflow-wrap:anywhere]" dir="auto">
                                {renderWithStickers(body, (s) => s, /^\s*\[\[stk:[^\]]+\]\]\s*$/.test(body) ? 120 : 72)}
                              </p>
                            )}
                            {m && (
                              <img src={m[1]} alt="" loading="lazy" className="mt-1 max-h-64 rounded-lg border border-gray-800 object-cover" />
                            )}
                          </>
                        );
                      })()}
                      {(() => {
                        const likers = commentLikes[String(c.id)] || [];
                        const liked = !!user && likers.includes(String(user.id));
                        return (
                          <div className="mt-2 pt-2 border-t border-gray-800/80 flex items-center gap-1.5 flex-wrap text-xs">
                            <button
                              type="button"
                              onClick={() => toggleCommentLike(c)}
                              aria-pressed={liked}
                              aria-label="like"
                              className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-full font-semibold transition ${liked ? 'bg-[#fee2e2] text-[#dc2626]' : 'bg-[#e5e7eb] text-[#374151] hover:text-red-500'}`}
                            >
                              <Heart className="w-4 h-4" fill={liked ? '#ef4444' : 'none'} />
                              {likers.length > 0 && <span>{likers.length}</span>}
                            </button>
                            <button
                              type="button"
                              onClick={() => startReply(post.id, c)}
                              className="inline-flex items-center h-7 px-2.5 rounded-full bg-[#e5e7eb] text-[#374151] font-semibold hover:text-amber-600 transition"
                            >
                              {dict.cmReplyShort}
                            </button>
                            {prefs.showTranslate && (() => {
                              const plain = String(c.content || '').replace(/\[\[(?:stk|img):[^\]]*\]\]/g, '').trim();
                              if (!plain) return null;
                              const ck = 'c:' + String(c.id);
                              const cAf = autoFlip(plain);
                              if (prefs.script !== 'off' && !cAf) return null;
                              const cNow = scriptFlipped.includes(ck) !== cAf;
                              const label = cNow ? dict.pcScriptBack : hasArabicScript(plain) ? dict.pcTranslateKu : dict.pcTranslateSo;
                              return (
                                <button
                                  type="button"
                                  onClick={() => setScriptFlipped((prev) => (prev.includes(ck) ? prev.filter((x) => x !== ck) : [...prev, ck]))}
                                  aria-label={label}
                                  title={label}
                                  aria-pressed={cNow}
                                  className={`inline-flex items-center justify-center w-7 h-7 rounded-full transition ${cNow ? 'bg-indigo-500 text-white' : 'bg-[#e0e7ff] text-[#4f46e5] hover:bg-[#c7d2fe]'}`}
                                >
                                  <RIcon name="alphabet" className="w-4 h-4" />
                                </button>
                              );
                            })()}
                            {c.user_id && String(c.user_id) !== String(user?.id || '') && (
                              <button
                                type="button"
                                onClick={() => openReport('comment', c.id, c.user_id)}
                                className="ms-auto inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-[#e5e7eb] text-[#374151] font-semibold hover:text-amber-600 transition"
                              >
                                <Flag className="w-3.5 h-3.5" />
                                <span>{dict.pcReportShort}</span>
                              </button>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  );
                  };
                  return tops
                    .sort((x: any, y: any) => (commentSort === 'new' ? -byAsc(x, y) : byAsc(x, y)))
                    .map((c: any) => {
                      const reps = repliesOf(c.id);
                      const open = reps.length <= 1 || !!openReplies[String(c.id)];
                      return (
                        <div key={c.id} className="space-y-1.5">
                          {renderOne(c)}
                          {reps.length > 0 && (
                            <div className="ms-6 space-y-1.5 border-s border-gray-800 ps-2">
                              {open && reps.map((r: any) => renderOne(r))}
                              {reps.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => setOpenReplies((prev) => ({ ...prev, [String(c.id)]: !prev[String(c.id)] }))}
                                  className="text-[11px] font-semibold text-gray-400 hover:text-amber-400 transition"
                                >
                                  {open ? dict.cmHideReplies : `${reps.length} ${dict.cmRepliesWord}`}
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    });
                })()}
              </div>
            )}

            {replyTo[post.id] && (
              <div className="flex items-center justify-between gap-2 rounded-lg bg-gray-900 border border-gray-800 px-3 py-1.5 text-[11px] text-gray-300">
                <span dir="auto">
                  {dict.cmReplyTo} <b className="text-amber-400" dir="ltr">{replyTo[post.id]?.handle}</b>
                </span>
                <button
                  type="button"
                  onClick={() => setReplyTo((prev) => ({ ...prev, [post.id]: null }))}
                  aria-label={dict.cmReplyCancel}
                  className="text-gray-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            <form
              onSubmit={(e) => handleAddComment(post.id, e)}
              className="flex items-center gap-2 flex-wrap"
            >
              {commentImgs[post.id] && (
                <div className="w-full">
                  <PcFileThumb
                    file={commentImgs[post.id] as File}
                    className="w-16 h-16"
                    onRemove={() => setCommentImgs((prev) => ({ ...prev, [post.id]: null }))}
                  />
                </div>
              )}
              <label className="w-9 h-9 shrink-0 rounded-full border border-gray-800 bg-gray-950 text-gray-300 hover:text-amber-400 flex items-center justify-center cursor-pointer">
                <RIcon name="image" className="w-[18px] h-[18px]" />
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    const c = await pcCompressImage(f);
                    if (c.size > 5 * 1024 * 1024) {
                      alert(dict.cpTooBig);
                      return;
                    }
                    setCommentImgs((prev) => ({ ...prev, [post.id]: c }));
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => setStkTarget({ kind: 'comment', id: post.id })}
                className="w-9 h-9 shrink-0 rounded-full border border-gray-800 bg-gray-950 text-gray-300 hover:text-amber-400 flex items-center justify-center"
                aria-label={dict.stkTitle}
                title={dict.stkTitle}
              >
                <RIcon name="sticker" className="w-[18px] h-[18px]" />
              </button>
              <input
                type="text"
                data-cmt={String(post.id)}
                value={textWithoutStickers(commentInputs[post.id] || '')}
                onChange={(e) =>
                  setCommentInputs((prev) => ({
                    ...prev,
                    [post.id]: joinStickers(e.target.value, stickerTokensOf(prev[post.id] || '')),
                  }))
                }
                placeholder={dict.commentPlaceholder}
                className="flex-1 min-w-0 bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
                dir="auto"
              />
              <button
                type="submit"
                className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-gray-950 text-xs font-semibold rounded-xl transition shrink-0"
              >
                {dict.commentSend}
              </button>
            </form>
            <StickerStrip value={commentInputs[post.id] || ''} size={48} onRemove={(i) => setCommentInputs((prev) => ({ ...prev, [post.id]: removeStickerAt(prev[post.id] || '', i) }))} />
            <MentionList
              text={commentInputs[post.id] || ''}
              profiles={discoverProfiles}
              follows={follows}
              myHandle={myHandle}
              onPick={(u) =>
                setCommentInputs((prev) => ({
                  ...prev,
                  [post.id]: String(prev[post.id] || '').replace(MENTION_TAIL, `$1@${u} `),
                }))
              }
            />
          </div>
        )}
        </div>
      </article>
    );
  };

  return (
    <main
      className="min-h-screen bg-gray-950 text-gray-100"
      dir={lang === 'so' ? 'rtl' : 'ltr'}
    >
      {/* Hold the screen blank for a moment while the session is checked, so a guest never sees a flash of the member view */}
      {(!authReady || !siteCfgLoaded || recoveryPending) && !user ? (
        <div style={{ position: 'fixed', inset: 0, zIndex: 45, background: '#F3F4F6' }} />
      ) : (
        authReady && !user && showLanding && !inviteCode && (
          <Landing
            lang={lang}
            setLang={(l) => {
              setLang(l);
              try { window.localStorage.setItem(LANG_STORAGE_KEY, l); } catch {}
            }}
            onLogin={() => {
              setIsRegisterMode(false);
              setShowAuthModal(true);
            }}
            onRegister={() => {
              setIsRegisterMode(true);
              setRegStep(1);
              setShowAuthModal(true);
            }}
          />
        )
      )}
      {/* Şerîta Jorîn (Top Bar): Sidebar button on one side, Rûpel centered, Notifications on the other side */}
      <header className="sticky top-0 z-30 bg-gray-950/90 backdrop-blur-md border-b border-gray-800 px-4 py-3 mb-6">
        <div className="max-w-2xl mx-auto grid grid-cols-3 items-center gap-2">
          <div className="flex items-center justify-start">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              className="p-2 rounded-xl bg-gray-900 hover:bg-gray-800 border border-gray-800 text-gray-200 transition"
              aria-label="Menû"
            >
              <RIcon name="menu" className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center justify-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                setViewedAuthor(null);
                setActiveSection('feed');
                setSelectedTag('');
                setSearchQuery('');
              }}
              className="text-xl font-bold tracking-tight text-white hover:text-amber-400 transition truncate"
            >
              {renderBrandLogo(dict.title)}
            </button>
            {selectedTag && (
              <button
                type="button"
                onClick={() => setSelectedTag('')}
                className="hidden sm:flex items-center gap-1 text-[11px] bg-amber-500/15 text-amber-400 border border-amber-500/30 px-2 py-0.5 rounded-full hover:bg-amber-500/25 transition shrink-0"
              >
                <span>#{selectedTag}</span>
                <span>✕</span>
              </button>
            )}
          </div>

          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={() => setShowSearchModal(true)}
className="flex items-center justify-center bg-gray-900 hover:bg-gray-800 border border-gray-700 hover:border-amber-400/50 text-amber-400 w-9 h-9 rounded-xl transition shrink-0"
aria-label={dict.searchPlaceholder}
>
<RIcon name="search" className="w-5 h-5" />
</button>
          </div>
        </div>
      </header>

      {(() => {
        const pick = (ku?: string | null, so?: string | null) => (lang === 'so' ? so || ku : ku || so) || '';
        const maint = siteCfg.maintenance;
        const maintText = maint?.on ? pick(maint.ku, maint.so) : '';
        const roText = siteCfg.read_only === true ? pick('Rûpel demkî tenê ji bo xwendinê ye. Niha weşandina postan hatiye rawestandin.', 'ڕووپەل بە شێوەیەکی کاتی تەنها بۆ خوێندنەوەیە. ئێستا بڵاوکردنەوەی بابەت ڕاگیراوە.') : '';
        const shown = notices.filter((n) => !noticeHidden.includes(n.id));
        const fmt = (v: string) => new Date(v).toLocaleDateString(lang === 'so' ? 'ckb' : 'ku');
        const needVerify = !!(user && emailSt && !emailSt.verified);
        if (!maintText && !roText && !myBan && shown.length === 0 && adminNew === 0 && !needVerify) return null;
        const tone: Record<string, string> = {
          info: 'bg-sky-500/10 border-sky-500/40',
          warning: 'bg-amber-500/10 border-amber-500/50',
          success: 'bg-emerald-500/10 border-emerald-500/40',
        };
        return (
          <div className="max-w-2xl mx-auto px-4 space-y-2 mb-4">
            {needVerify && (
              <div className="rounded-2xl border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm text-gray-100 space-y-2" dir="auto">
                <p className="font-semibold text-amber-300">{dict.evTitle}</p>
                <p className="text-xs text-gray-300">{emailBodyText}</p>
                <button type="button" onClick={sendVerifyCode} disabled={evBusy} className="rounded-xl bg-amber-500 px-3 py-2 text-xs font-semibold text-gray-950 disabled:opacity-50">{evOpen ? dict.evResend : dict.evSend}</button>
              </div>
            )}
            {adminNew > 0 && (
              <a href="/admin" className="block rounded-2xl border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm font-semibold text-amber-300" dir="auto">
                <RIcon name="flag" className="w-4 h-4 inline-block align-[-3px] me-1" /> {dict.adminReportsChip.replace('{n}', String(adminNew))}
              </a>
            )}
            {maintText && (
              <div className="rounded-2xl border border-red-500/50 bg-red-500/10 px-4 py-3 text-sm text-gray-100" dir="auto">
                {maintText}
              </div>
            )}
            {roText && (
              <div className="rounded-2xl border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm text-gray-100" dir="auto">
                {roText}
              </div>
            )}
            {myBan && (
              <div className="rounded-2xl border border-red-500/50 bg-red-500/10 px-4 py-3 text-sm text-gray-100" dir="auto">
                <p className="font-semibold">{dict.banMsg}</p>
                <p className="text-xs text-gray-300 mt-1">
                  {myBan.until ? dict.banUntil.replace('{date}', fmt(myBan.until)) : dict.banForever}
                  {myBan.reason ? ' · ' + myBan.reason : ''}
                </p>
              </div>
            )}
            {shown.map((n) => (
              <div key={n.id} className={`rounded-2xl border px-4 py-3 text-sm text-gray-100 flex gap-3 ${tone[n.level] || tone.info}`}>
                <div className="flex-1 min-w-0" dir="auto">
                  {pick(n.title_ku, n.title_so) && <p className="font-semibold">{pick(n.title_ku, n.title_so)}</p>}
                  {pick(n.body_ku, n.body_so) && <p className="text-gray-300 mt-0.5 whitespace-pre-wrap break-words">{pick(n.body_ku, n.body_so)}</p>}
                  {n.link_url && (
                    <a href={n.link_url} target="_blank" rel="noopener noreferrer" className="inline-block mt-1 text-xs font-semibold text-amber-400 hover:underline">
                      {dict.noticeMore}
                    </a>
                  )}
                </div>
                <button type="button" onClick={() => hideNotice(n.id)} aria-label="close" className="shrink-0 text-gray-400 hover:text-white self-start">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        );
      })()}

      {/* Lîsteya Alî (Sidebar Drawer) */}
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
                            <PcTierBadge tier={getTierInfo(user?.id, myHandle).tier} d={dict} className="shrink-0 !text-[10px] !px-2" />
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
                      <RIcon name="user" />
                      <span className="flex-1 truncate">{dict.sbProfile}</span>
                    </button>

                    <button type="button" onClick={handleNewPostShortcut} className={sbRow}>
                      <RIcon name="newpost" />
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
                      <RIcon name="bookmark" />
                      <span className="flex-1 truncate">{dict.bookmarksNav}</span>
                      <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400">
                        {bookmarkedPosts.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        sbClose();
                        if (!user) {
                          setShowAuthModal(true);
                          return;
                        }
                        shareInvite(myHandle);
                      }}
                      className={sbRow}
                    >
                      <RIcon name="invite" />
                      <span className="flex-1 truncate">{dict.inviteFriends}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        sbClose();
                        setShowCommunities(true);
                      }}
                      className={sbRow}
                    >
                      <RIcon name="komele" />
                      <span className="flex-1 truncate">{dict.comNav}</span>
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
                    <RIcon name="settings" />
                    <span className="flex-1 truncate">{dict.settingsNav}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-gray-400 transition-transform ${
                        sidebarSettingsOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {sidebarSettingsOpen && (
                    <div className="ms-6 mt-1 ps-3 border-s-2 border-amber-400/40 space-y-0.5">
                      <button
                        type="button"
                        onClick={() => openPrefs('account')}
                        className={`${sbSub} ${activeSection === 'prefs' && prefsPage === 'account' ? 'bg-amber-500/15' : ''}`}
                      >
                        <RIcon name="account" />
                        <span className="flex-1 truncate">{dict.stAccount}</span>
                      </button>

                      <button
                        type="button"
                        onClick={openLangPage}
                        className={`${sbSub} ${activeSection === 'prefs' && prefsPage === 'lang' ? 'bg-amber-500/15' : ''}`}
                      >
                        <RIcon name="alphabet" />
                        <span className="flex-1 truncate">{dict.sbLangTranslate}</span>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-gray-800 text-gray-300">
                          {lang.toUpperCase()}
                          {prefs.script === 'latin' ? ` · ${dict.stScriptLatin}` : prefs.script === 'arabic' ? ` · ${dict.stScriptArabic}` : ''}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openPrefs('content')}
                        className={`${sbSub} ${activeSection === 'prefs' && (prefsPage === 'content' || prefsPage === 'bijare') ? 'bg-amber-500/15' : ''}`}
                      >
                        <RIcon name="filter" />
                        <span className="flex-1 truncate">{dict.stContent}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openPrefs('notifs')}
                        className={`${sbSub} ${activeSection === 'prefs' && prefsPage === 'notifs' ? 'bg-amber-500/15' : ''}`}
                      >
                        <RIcon name="bell" />
                        <span className="flex-1 truncate">{dict.stNotif}</span>
                      </button>

                      <button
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
                        <RIcon name="block" />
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
                          <RIcon name="sun" />
                        ) : (
                          <RIcon name="moon" />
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

                  <a href="/app" className={sbRow}>
                    <RIcon name="phone" />
                    <span className="flex-1 truncate">{dict.stApp}</span>
                  </a>
                  <a href="/privacy" className={sbRow}>
                    <RIcon name="shield" />
                    <span className="flex-1 truncate">{dict.sbPrivacy}</span>
                  </a>
                  <a href="/help" className={sbRow}>
                    <RIcon name="help" />
                    <span className="flex-1 truncate">{dict.sbHelp}</span>
                  </a>

                  <div className="flex items-center gap-2 px-3.5 pt-2 text-xs text-gray-500">
                    <a href="/terms" className="hover:underline">
                      {dict.sbTerms}
                    </a>
                    <span>·</span>
                    <a href="/privacy" className="hover:underline">
                      {dict.sbCookies}
                    </a>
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

      {/* Modal Agahdarî (Notifications) */}
      {showNotificationsModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 w-full max-w-sm shadow-2xl relative space-y-4">
            <button
              type="button"
              onClick={() => setShowNotificationsModal(false)}
              className="absolute top-4 end-4 text-gray-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-base font-bold text-amber-400 flex items-center gap-2">
              <Bell className="w-4 h-4" />
              <span>{dict.notificationsTitle}</span>
            </h2>
{Date.now() < WHATS_NEW_RELEASE + 7 * 86400000 && (
            <button
              type="button"
              onClick={() => { setShowNotificationsModal(false); setWnOpen(true); }}
              className="w-full flex items-center gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-start hover:bg-amber-500/15 transition"
            >
              <span className="w-8 h-8 rounded-full bg-amber-400 flex items-center justify-center shrink-0">
                <RIcon name="sun" className="w-[18px] h-[18px]" />
              </span>
              <span className="text-sm font-semibold text-gray-100 min-w-0 truncate">{dict.wnRow}</span>
            </button>
)}
            {modNotices.filter((m) => !modHidden.includes(m.id) && (!m.is_read || modNewIds.has(m.id) || Date.now() - (Date.parse(String(m.created_at || '')) || 0) < 3 * 86400000)).length > 0 && (
              <div className="space-y-2 max-h-[30vh] overflow-y-auto">
                {modNotices.filter((m) => !modHidden.includes(m.id) && (!m.is_read || modNewIds.has(m.id) || Date.now() - (Date.parse(String(m.created_at || '')) || 0) < 3 * 86400000)).map((m) => {
                  const msg =
                    m.kind === 'post_removed' ? dict.modPostRemoved
                    : m.kind === 'comment_removed' ? dict.modCommentRemoved
                    : m.kind === 'reported_comment' ? dict.modReportedComment
                    : m.kind === 'reported_account' ? dict.modReportedAccount
                    : m.kind === 'verified_granted' ? dict.modVerifiedGranted
                    : m.kind === 'verified_revoked' ? dict.modVerifiedRevoked
                    : m.kind === 'reported_post' ? dict.modReportedPost
                    : '';
                  if (!msg) return null;
                  const removed = m.kind === 'post_removed' || m.kind === 'comment_removed';
                  const good = m.kind === 'verified_granted';
                  const reasonText = removed ? m.reason : (dict as any)['modR_' + m.reason] || '';
                  return (
                    <div key={m.id} className={`rounded-xl border p-3 text-xs space-y-1 ${removed ? 'bg-red-500/10 border-red-500/40' : good ? 'bg-yellow-400/10 border-yellow-400/60' : 'bg-amber-500/10 border-amber-500/40'} ${modNewIds.has(m.id) ? 'ring-1 ring-amber-400' : ''}`}>
                      <div className="flex items-center justify-between gap-2 text-[10px] text-gray-400">
                        <span className="font-bold text-gray-300">{dict.modTitle}</span>
                        <span className="flex items-center gap-2">
                          <span>{pcFormatTimeAgo(m.created_at, dict)}</span>
                          <button type="button" onClick={() => hideModNotice(m.id)} aria-label="Close" className="text-gray-400 hover:text-gray-200">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      </div>
                      <p className="text-gray-100" dir="auto">{msg}</p>
                      {reasonText && <p className="text-gray-300" dir="auto">{dict.modReason}: {reasonText}</p>}
                      {(() => {
                        const pv = stripStickers(stripSong(String(m.preview || ''))).trim();
                        return pv ? <p className="text-gray-500 line-clamp-2 break-words" dir="auto">« {pv} »</p> : null;
                      })()}
                    </div>
                  );
                })}
              </div>
            )}
            {myNotifications.length === 0 ? (
              modNotices.filter((m) => !modHidden.includes(m.id) && (!m.is_read || modNewIds.has(m.id) || Date.now() - (Date.parse(String(m.created_at || '')) || 0) < 3 * 86400000)).length === 0 && (
                <p className="text-xs text-gray-400 py-4 text-center">
                  {dict.noNotifications}
                </p>
              )
            ) : (
              <div className="space-y-2 max-h-[60vh] overflow-y-auto">
                {myNotifications.slice(0, notifVisible).map((n) => {
                  const label =
                    n.type === 'like'
                      ? dict.notifLike
                      : n.type === 'comment_like'
                        ? dict.notifCommentLike
                        : n.type === 'reply'
                          ? dict.notifReply
                          : n.type === 'comment'
                        ? dict.notifComment
                        : n.type === 'repost'
                          ? dict.notifRepost
                          : n.type === 'mention'
                            ? dict.notifMention
                            : dict.notifFollow;
                  const isNew = notifNewIds.has(n.id);
                  let actorH = n.actorHandle || '';
                  if (!actorH.startsWith('@')) {
                    const pr = ((allProfiles || []) as any[]).find(
                      (p: any) => String(p.id) === String((n as any).actorId || actorH)
                    );
                    if (pr?.username) actorH = '@' + rsHandle(pr.username);
                  }
                  const np =
                    n.postId !== undefined && n.postId !== null
                      ? posts.find((x: any) => String(x.id) === String(n.postId))
                      : null;
                  const pv = n.preview || (np ? rsSnippet(stripSong(np.content_ku || np.content || ''), '', 90) : '');
                  return (
                    <div
                      key={n.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        setShowNotificationsModal(false);
                        if (np) openPostPage(np.id);
                        else openHandleProfile(actorH);
                      }}
                      className={`bg-gray-950 border rounded-xl p-3 text-xs space-y-1 cursor-pointer hover:border-amber-400/40 ${
                        isNew ? 'border-amber-400/40' : 'border-gray-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-gray-200 min-w-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowNotificationsModal(false);
                              openHandleProfile(actorH);
                            }}
                            className="font-semibold text-amber-400 hover:underline"
                          >
                            {actorH}
                          </button>{' '}
                          {isBot(actorH) && <span className="text-[10px] font-bold text-sky-300 border border-sky-300/50 rounded-full px-1.5 leading-4 mr-1">🤖 {dict.botChip}</span>}
                          {label}
                        </p>
                        <span className="flex items-center gap-1.5 shrink-0 text-[10px] text-gray-500">
                          {isNew && (
                            <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-gray-950 font-bold">
                              {dict.notifNew}
                            </span>
                          )}
                          {pcFormatTimeAgo(n.createdAt, dict)}
                        </span>
                      </div>
                      {pv && <p className="text-gray-500 line-clamp-2 break-words">{pv}</p>}
                    </div>
                  );
                })}
                {myNotifications.length > notifVisible && (
                  <button
                    type="button"
                    onClick={() => setNotifVisible((v) => v + 20)}
                    className="w-full py-2 text-xs font-semibold text-amber-400 bg-gray-950 border border-gray-800 rounded-xl"
                  >
                    {dict.notifMore}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Lîsteya Şopîner û Şopandî (Followers / Following) */}
      {wnOpen && user && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-[70]" onClick={closeWhatsNew}>
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 w-full max-w-sm shadow-2xl relative max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={closeWhatsNew} className="absolute top-4 end-4 text-gray-400 hover:text-white" aria-label="Close">
              <X className="w-5 h-5" />
            </button>
            <div className="w-11 h-11 rounded-full bg-amber-400 flex items-center justify-center mb-2.5">
              <RIcon name="sun" className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-amber-400">{dict.wnTitle}</h2>
            <p className="text-xs text-gray-400 mb-3">{dict.wnSub}</p>
            <div>
              {WHATS_NEW_ITEMS.map((it) => (
                <div key={it.t} className="flex gap-3 py-2.5 border-t border-gray-800">
                  <span className="w-9 h-9 rounded-xl bg-amber-500/15 flex items-center justify-center shrink-0">
                    <RIcon name={it.icon as any} className="w-[18px] h-[18px]" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-100 leading-snug">{(dict as any)[it.t]}</p>
                    <p className="text-xs text-gray-400 leading-relaxed mt-0.5">{(dict as any)[it.b]}</p>
                  </div>
                </div>
              ))}
            </div>
            <button type="button" onClick={closeWhatsNew} className="mt-3 w-full rounded-full bg-amber-600 text-white text-sm font-semibold py-2.5 hover:bg-amber-500 transition">
              {dict.wnOk}
            </button>
          </div>
        </div>
      )}

      {featOpen && !wnOpen && user && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-[70]" onClick={closeFeat}>
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 w-full max-w-sm shadow-2xl relative max-h-[92vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={closeFeat} className="absolute top-4 end-4 text-gray-400 hover:text-white" aria-label="Close">
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-lg font-bold text-amber-400 pe-8 leading-snug" dir="auto">{dict.ftTitle}</h2>
            <p className="text-xs text-gray-400 mb-3" dir="auto">{dict.ftSub}</p>
            <div className="rounded-xl overflow-hidden bg-gray-950 border border-gray-800">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img key={featStep} src={`/whatsnew/song-${featStep + 1}.webp`} alt="" width={840} height={525} className="w-full h-auto block" />
            </div>
            <div className="flex gap-3 mt-3">
              <span className="w-8 h-8 rounded-full bg-amber-900/60 text-amber-400 text-sm font-bold flex items-center justify-center shrink-0">{featStep + 1}</span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-100 leading-snug" dir="auto">{(dict as any)['ftS' + (featStep + 1)]}</p>
                <p className="text-xs text-gray-400 leading-relaxed mt-0.5" dir="auto">{(dict as any)['ftC' + (featStep + 1)]}</p>
              </div>
            </div>
            {featStep === 3 && <p className="text-[11px] text-gray-500 mt-2" dir="auto">{dict.ftNote}</p>}
            <div className="flex justify-center gap-1.5 mt-3">
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={`h-1.5 rounded-full transition-all ${i === featStep ? 'w-5 bg-amber-400' : 'w-1.5 bg-gray-700'}`} />
              ))}
            </div>
            <div className="flex gap-2 mt-3">
              {featStep > 0 && (
                <button type="button" onClick={() => setFeatStep(featStep - 1)} className="flex-1 rounded-full border border-gray-700 text-gray-200 text-sm font-semibold py-2.5 hover:bg-gray-800 transition">
                  {dict.ftBack}
                </button>
              )}
              <button type="button" onClick={() => (featStep < 3 ? setFeatStep(featStep + 1) : closeFeat())} className="flex-[2] rounded-full bg-amber-600 text-white text-sm font-semibold py-2.5 hover:bg-amber-500 transition">
                {featStep < 3 ? dict.ftNext : dict.wnOk}
              </button>
            </div>
          </div>
        </div>
      )}

      {followModalType && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 w-full max-w-sm shadow-2xl relative space-y-4">
            <button
              type="button"
              onClick={() => setFollowModalType(null)}
              className="absolute top-4 end-4 text-gray-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-base font-bold text-amber-400 flex items-center gap-2">
              <Users className="w-4 h-4" />
              <span>
                {followModalType === 'followers'
                  ? dict.followersLabel
                  : dict.followingLabel}
              </span>
            </h2>
            {(() => {
              const isFollowers = followModalType === 'followers';
              const rows = follows
                .filter((f) =>
                  isFollowers
                    ? f.following_handle.toLowerCase() === targetHandle
                    : f.follower_handle.toLowerCase() === targetHandle
                )
                .map((f, i) => ({
                  handle: isFollowers ? f.follower_handle : f.following_handle,
                  t: flTimes[`${f.follower_id}>${f.following_id}`] || 0,
                  i,
                }));
              if (rows.length === 0) {
                return <p className="text-xs text-gray-400 py-4 text-center">{dict.noFollowList}</p>;
              }
              const info = (h: string) => {
                const key = h.replace(/^@+/, '').toLowerCase();
                const pr: any = (allProfiles || []).find(
                  (x: any) => String(x?.username || '').replace(/^@+/, '').toLowerCase() === key
                );
                return { key, name: String(pr?.full_name || '').trim(), avatar: String(pr?.avatar_url || '') };
              };
              const q = flQuery.trim().replace(/^@+/, '').toLowerCase();
              const shownRows = rows
                .map((r) => ({ ...r, ...info(r.handle) }))
                .filter((r) => !q || r.key.includes(q) || r.name.toLowerCase().includes(q))
                .sort((a, b) => (flSort === 'new' ? b.t - a.t || b.i - a.i : a.t - b.t || a.i - b.i));
              return (
                <>
                  <input
                    type="search"
                    value={flQuery}
                    onChange={(e) => setFlQuery(e.target.value)}
                    placeholder={dict.flSearch}
                    dir="auto"
                    className="w-full bg-gray-950 border border-gray-800 rounded-full px-4 py-2 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:border-amber-500"
                  />
                  <div className="flex bg-gray-950 border border-gray-800 rounded-full p-0.5 text-xs font-semibold">
                    {(['new', 'old'] as const).map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setFlSort(k)}
                        className={`flex-1 py-1.5 rounded-full transition ${
                          flSort === k ? 'bg-amber-600 text-white' : 'text-gray-400 hover:text-amber-400'
                        }`}
                      >
                        {k === 'new' ? dict.flNewest : dict.flOldest}
                      </button>
                    ))}
                  </div>
                  {shownRows.length === 0 ? (
                    <p className="text-xs text-gray-400 py-4 text-center">{dict.flNoMatch}</p>
                  ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto">
                      {shownRows.map((r) => {
                        const normalized = r.handle.toLowerCase();
                        const amFollowing = follows.some(
                          (f) =>
                            f.follower_handle.toLowerCase() === myHandle &&
                            f.following_handle.toLowerCase() === normalized
                        );
                        const label = r.name || r.key;
                        return (
                          <div key={normalized} className="flex items-center gap-2.5 bg-gray-950 border border-gray-800 rounded-xl px-2.5 py-2">
                            <button
                              type="button"
                              onClick={() => {
                                setFollowModalType(null);
                                openHandleProfile(normalized, r.name || undefined);
                              }}
                              className="flex items-center gap-2.5 min-w-0 flex-1 text-start"
                            >
                              {r.avatar ? (
                                <img src={r.avatar} alt="" loading="lazy" className="w-10 h-10 rounded-full object-cover shrink-0" />
                              ) : (
                                <span className="w-10 h-10 rounded-full bg-amber-500/15 text-amber-500 flex items-center justify-center text-sm font-bold shrink-0">
                                  {label.charAt(0).toUpperCase()}
                                </span>
                              )}
                              <span className="min-w-0 leading-tight">
                                {r.name && <span className="block text-sm font-bold text-gray-100 truncate">{r.name}</span>}
                                <span className="block text-xs text-gray-400 truncate" dir="ltr">@{r.key}</span>
                              </span>
                            </button>
                            {user && normalized !== myHandle && (
                              <button
                                type="button"
                                onClick={() => handleToggleFollow(normalized)}
                                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                                  amFollowing
                                    ? 'border border-gray-600 text-gray-200'
                                    : 'bg-amber-600 text-white'
                                }`}
                              >
                                {amFollowing ? dict.followingBtn : dict.followBtn}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </div>
      )}

      {unOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-[60]">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 w-full max-w-sm shadow-2xl space-y-3">
            <h2 className="text-lg font-bold text-amber-400">{dict.stUsername}</h2>
            <p className="text-sm text-gray-300" dir="ltr">{myHandle}</p>
            {unNext ? (
              <p className="text-sm text-amber-500">
                {dict.stUsernameSoon.replace('{date}', new Date(unNext).toISOString().slice(0, 10))}
              </p>
            ) : (
              <>
                <p className="text-xs text-gray-400">{dict.stUsernameNew}</p>
                <div className="flex items-center gap-1 bg-gray-950 border border-gray-800 rounded-xl px-3 focus-within:border-amber-500" dir="ltr">
                  <span className="text-gray-500">@</span>
                  <input
                    type="text"
                    value={unNew}
                    onChange={(e) => setUnNew(e.target.value.replace(/\s/g, '').toLowerCase())}
                    autoCapitalize="none"
                    autoCorrect="off"
                    maxLength={21}
                    className="flex-1 bg-transparent py-2.5 text-sm text-white focus:outline-none"
                  />
                </div>
                <p className="text-[11px] text-gray-500">{dict.stUsernameRules}</p>
              </>
            )}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => setUnOpen(false)}
                className="py-3 rounded-full border border-gray-700 text-sm font-semibold text-gray-200 hover:bg-gray-800 transition"
              >
                {dict.cancel}
              </button>
              <button
                type="button"
                disabled={unBusy || Boolean(unNext) || !unNew}
                onClick={submitUsernameChange}
                className="py-3 rounded-full bg-amber-500 hover:bg-amber-400 text-gray-950 text-sm font-semibold transition disabled:opacity-40"
              >
                {unBusy ? '...' : dict.stUsernameChange}
              </button>
            </div>
          </div>
        </div>
      )}

      {appBanner && (
        <div className="fixed bottom-20 inset-x-3 sm:left-auto sm:right-4 sm:max-w-sm z-50 bg-gray-900 border border-amber-500/40 rounded-2xl p-4 shadow-2xl">
          <div className="flex items-start gap-3">
            <span className="shrink-0 w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center">
              <Smartphone className="w-5 h-5 text-amber-400" />
            </span>
            <p className="text-sm text-white leading-relaxed" dir="auto">{dict.appBannerTitle}</p>
          </div>
          <div className="flex gap-2 justify-end mt-3">
            <button
              type="button"
              onClick={dismissAppBanner}
              className="px-3.5 h-9 rounded-full bg-gray-800 border border-gray-700 text-xs font-semibold text-gray-300 hover:bg-gray-700 transition"
            >
              {dict.pushBannerLater}
            </button>
            <a
              href="/app"
              onClick={dismissAppBanner}
              className="px-4 h-9 inline-flex items-center rounded-full bg-amber-400 text-gray-900 text-xs font-bold hover:bg-amber-300 transition"
            >
              {dict.appBannerYes}
            </a>
          </div>
        </div>
      )}

      {pushBanner !== 'none' && !appBanner && (
        <div className="fixed bottom-20 inset-x-3 sm:left-auto sm:right-4 sm:max-w-sm z-50 bg-gray-900 border border-amber-500/40 rounded-2xl p-4 shadow-2xl space-y-3">
          <p className="text-sm text-white leading-relaxed">
            {pushBanner === 'ios' ? dict.iosHintTitle : dict.pushBannerTitle}
          </p>
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => dismissPushBanner(pushBanner === 'ios' ? 'ios' : 'enable')}
              className="px-3.5 h-9 rounded-full bg-gray-800 border border-gray-700 text-xs font-semibold text-gray-300 hover:bg-gray-700 transition"
            >
              {dict.pushBannerLater}
            </button>
            {pushBanner === 'enable' && (
              <button
                type="button"
                onClick={() => {
                  setPushBanner('none');
                  togglePush(true);
                }}
                className="px-4 h-9 rounded-full bg-amber-400 text-gray-900 text-xs font-bold hover:bg-amber-300 transition"
              >
                {dict.pushBannerYes}
              </button>
            )}
          </div>
        </div>
      )}

      {showSignupDone && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-[60]">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 w-full max-w-sm shadow-2xl text-center space-y-3">
            <div className="mx-auto w-14 h-14 rounded-full bg-amber-500/15 border border-amber-500/40 flex items-center justify-center">
              <RIcon name="mail" className="w-7 h-7 text-amber-500" />
            </div>
            <h2 className="text-lg font-bold text-white">{dict.sdTitle}</h2>
            <p className="text-sm text-gray-300">{dict.sdBody}</p>
            <button
              type="button"
              onClick={() => {
                setShowSignupDone(false);
                setShowInviteModal(true);
              }}
              className="w-full py-3 rounded-full bg-amber-500 hover:bg-amber-400 text-gray-950 text-sm font-semibold transition"
            >
              {dict.sdBtn}
            </button>
          </div>
        </div>
      )}

      {showInviteModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-[60]">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 w-full max-w-sm shadow-2xl text-center space-y-3">
            <div className="mx-auto w-14 h-14 rounded-full bg-amber-500/15 border border-amber-500/40 flex items-center justify-center">
              <Share2 className="w-6 h-6 text-amber-400" />
            </div>
            <h2 className="text-lg font-bold text-white">{dict.inviteFriends}</h2>
            <p className="text-sm text-gray-300">{dict.inviteStepHint}</p>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="py-3 rounded-full border border-gray-700 text-sm font-semibold text-gray-200 hover:bg-gray-800 transition"
              >
                {dict.inviteSkip}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await shareInvite(inviteModalHandle);
                  setShowInviteModal(false);
                }}
                className="py-3 rounded-full bg-amber-500 hover:bg-amber-400 text-gray-950 text-sm font-semibold transition"
              >
                {dict.inviteShare}
              </button>
            </div>
          </div>
        </div>
      )}

      {dzMode !== 'none' && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-[60]">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 w-full max-w-sm shadow-2xl relative space-y-3 max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={dzClose}
              className="absolute top-4 end-4 text-gray-400 hover:text-white"
              aria-label="close"
            >
              <X className="w-5 h-5" />
            </button>
            <h2 className={`text-lg font-bold ${dzMode === 'delete' ? 'text-red-400' : 'text-amber-400'}`}>
              {dzMode === 'delete' ? dict.stDelete : dict.stDeactivate}
            </h2>
            <p className="text-sm text-gray-300">{dzMode === 'delete' ? dict.stDeleteHint : dict.stDeactivateHint}</p>
            {dzMode === 'deactivate' && (
              <div className="space-y-2">
                <p className="text-xs text-gray-400">{dict.stDuration}</p>
                <PcSeg
                  value={dzDays}
                  onChange={(v) => setDzDays(v as any)}
                  options={[
                    { v: '7', label: dict.st7days },
                    { v: '30', label: dict.st30days },
                    { v: 'date', label: dict.stPickDate },
                  ]}
                />
                {dzDays === 'date' && (
                  <input
                    type="date"
                    value={dzDate}
                    min={new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10)}
                    max={new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString().slice(0, 10)}
                    onChange={(e) => setDzDate(e.target.value)}
                    className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                )}
                <p className="text-xs text-amber-500">
                  {dict.stHideUntil}{' '}
                  {(() => {
                    const d =
                      dzDays === 'date'
                        ? dzDate
                          ? new Date(dzDate + 'T00:00:00')
                          : null
                        : new Date(Date.now() + Number(dzDays) * 24 * 3600 * 1000);
                    return d && !isNaN(d.getTime()) ? d.toLocaleDateString(lang === 'so' ? 'ckb' : 'tr') : '—';
                  })()}
                </p>
              </div>
            )}
            {dzMode === 'delete' && (
              <div className="space-y-2 pt-1">
                <p className="text-sm font-bold text-amber-400" dir="auto">{dict.drTitle}</p>
                <p className="text-xs text-gray-400" dir="auto">{dict.drSub}</p>
                {([['nothing', 'drNothing'], ['noone', 'drNoone'], ['unclear', 'drUnclear'], ['email', 'drEmail'], ['privacy', 'drPrivacy'], ['mistake', 'drMistake'], ['break', 'drBreak'], ['tech', 'drTech'], ['other', 'drOther']] as [string, string][]).map(([k, label]) => (
                  <label key={k} className="flex items-start gap-3 rounded-xl border border-gray-800 bg-gray-950 px-3 py-2.5 text-sm text-gray-200 cursor-pointer" dir="auto">
                    <input
                      type="checkbox"
                      className="mt-0.5 accent-amber-500"
                      checked={dzReasons.includes(k)}
                      onChange={(e) => setDzReasons((prev) => (e.target.checked ? [...prev, k] : prev.filter((x) => x !== k)))}
                    />
                    <span>{(dict as any)[label]}</span>
                  </label>
                ))}
                {dzReasons.includes('other') && (
                  <textarea
                    value={dzOther}
                    onChange={(e) => setDzOther(e.target.value)}
                    maxLength={200}
                    rows={2}
                    dir="auto"
                    placeholder={dict.drOtherPh}
                    className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                )}
                {dzReasons.includes('break') && (
                  <div className="rounded-xl border border-amber-500/50 bg-amber-500/10 px-3 py-3 space-y-2" dir="auto">
                    <p className="text-sm text-gray-100">{dict.drPause}</p>
                    <button type="button" onClick={() => setDzMode('deactivate')} className="rounded-full bg-amber-500 px-4 py-2 text-xs font-bold text-gray-950 hover:bg-amber-400 transition">
                      {dict.stDeactivate}
                    </button>
                  </div>
                )}
              </div>
            )}
            {dzMode === 'delete' && (
              <div className="space-y-2">
                <p className="text-xs text-gray-400">{dict.stDeleteType} <span className="font-bold text-white">{String(myHandle || '').replace(/^@+/, '')}</span></p>
                <input
                  type="text"
                  value={dzUser}
                  onChange={(e) => setDzUser(e.target.value)}
                  autoCapitalize="none"
                  autoCorrect="off"
                  dir="ltr"
                  className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-red-500"
                />
              </div>
            )}
            {String((user as any)?.app_metadata?.provider || 'email') === 'email' && (
              <PwField value={dzPass} onChange={setDzPass} placeholder={dict.stPassCur} autoComplete="current-password" className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500" showLabel={dict.pwShow} hideLabel={dict.pwHide} />
            )}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={dzClose}
                className="py-3 rounded-full border border-gray-700 text-sm font-semibold text-gray-200 hover:bg-gray-800 transition"
              >
                {dict.cancel}
              </button>
              <button
                type="button"
                disabled={dzBusy || (dzMode === 'deactivate' && dzDays === 'date' && !dzDate)}
                onClick={dzMode === 'delete' ? confirmDelete : confirmDeactivate}
                className={`py-3 rounded-full text-sm font-semibold transition disabled:opacity-40 ${
                  dzMode === 'delete'
                    ? 'bg-red-600 hover:bg-red-500 text-white'
                    : 'bg-amber-500 hover:bg-amber-400 text-gray-950'
                }`}
              >
                {dzBusy ? '...' : dzMode === 'delete' ? dict.stDeleteConfirm : dict.stHideConfirm}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmEmail && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-[62]">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 w-full max-w-sm shadow-2xl space-y-3 text-center">
            <div className="mx-auto w-14 h-14 rounded-full bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-500"><RIcon name="mail" className="w-7 h-7" /></div>
            <h2 className="text-lg font-bold text-amber-400">{dict.cfTitle}</h2>
            <p className="text-sm text-gray-300">{dict.cfBody}</p>
            <p className="text-sm font-semibold text-white break-all" dir="ltr">{confirmEmail}</p>
            <p className="text-xs text-gray-300">{confirmNote || dict.cfNeed}</p>
            <p className="text-[11px] text-gray-500">{dict.cfSpam}</p>
            <button
              type="button"
              onClick={resendConfirm}
              className="text-xs font-semibold text-amber-500 hover:underline"
            >
              {dict.cfResend}
            </button>
            <button
              type="button"
              onClick={() => { setConfirmEmail(null); setIsRegisterMode(false); setShowAuthModal(true); }}
              className="w-full bg-amber-500 hover:bg-amber-400 text-gray-950 p-3 rounded-xl font-semibold text-sm transition"
            >
              {dict.cfClose}
            </button>
          </div>
        </div>
      )}

      {codeOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-[61]">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 w-full max-w-sm shadow-2xl relative space-y-3">
            <button
              type="button"
              onClick={() => setCodeOpen(false)}
              className="absolute top-4 end-4 text-gray-400 hover:text-white"
              aria-label="close"
            >
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-lg font-bold text-amber-400">{dict.rcCodeTitle}</h2>
            <p className="text-xs text-gray-400">{dict.rcCodeHint}</p>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={codeVal}
              onChange={(e) => setCodeVal(e.target.value.replace(/\D/g, '').slice(0, 8))}
              placeholder="123456"
              className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-3 text-center text-xl tracking-[0.4em] text-white placeholder-gray-600 focus:outline-none focus:border-amber-500"
              dir="ltr"
            />
            <button
              type="button"
              disabled={codeBusy || codeVal.length < 6}
              onClick={verifyCode}
              className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-gray-950 p-3 rounded-xl font-semibold text-sm transition"
            >
              {codeBusy ? '...' : dict.rcCodeBtn}
            </button>
          </div>
        </div>
      )}

      {recoveryMode && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-[60]">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 w-full max-w-sm shadow-2xl relative space-y-3">
            <button
              type="button"
              onClick={() => setRecoveryMode(false)}
              className="absolute top-4 end-4 text-gray-400 hover:text-white"
              aria-label="close"
            >
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-lg font-bold text-amber-400">{dict.stRecoverTitle}</h2>
            <PwField value={pwNew} onChange={setPwNew} placeholder={dict.stPass1} autoComplete="new-password" className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500" showLabel={dict.pwShow} hideLabel={dict.pwHide} />
            <PwField value={pwNew2} onChange={setPwNew2} placeholder={dict.stPass2} autoComplete="new-password" className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500" showLabel={dict.pwShow} hideLabel={dict.pwHide} />
            <button
              type="button"
              disabled={pwBusy || !pwNew}
              onClick={finishRecovery}
              className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-gray-950 p-3 rounded-xl font-semibold text-sm transition"
            >
              {pwBusy ? '...' : dict.save}
            </button>
          </div>
        </div>
      )}

      {/* Modal Têketin / Tomarkirin */}
      {showAuthModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 w-full max-w-sm shadow-2xl relative">
            <button
              type="button"
              onClick={() => {
                setShowAuthModal(false);
                setRegStep(1);
              }}
              className="absolute top-4 end-4 text-gray-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-lg font-bold text-amber-400 mb-4 flex items-center gap-2">
              {isRegisterMode ? (
                <UserPlus className="w-5 h-5" />
              ) : (
                <LogIn className="w-5 h-5" />
              )}
              {isRegisterMode ? dict.registerTitle : dict.loginTitle}
            </h2>

            <form onSubmit={handleAuth} className="space-y-4">
              {!(isRegisterMode && regStep === 2) && (
                <div className="space-y-1.5">
                  <p className="text-xs text-gray-400">Zarave · شێوەزار</p>
                  <div className="grid grid-cols-2 gap-2">
                    {([['ku', 'Kurmancî'], ['so', 'سۆرانی']] as const).map(([code, label]) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => changeLanguage(code)}
                        aria-pressed={lang === code}
                        className={`h-10 rounded-xl border text-sm font-semibold transition ${
                          lang === code
                            ? 'bg-amber-500 border-amber-500 text-gray-950'
                            : 'bg-gray-950 border-gray-700 text-gray-200 hover:border-amber-500'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {isRegisterMode && regStep === 2 && (
                <div className="space-y-3">
                  <div>
                    <h3 className="text-sm font-bold text-white">{dict.stInterests}</h3>
                    <p className="text-xs text-gray-400 mt-0.5">{dict.stInterestsHint}</p>
                  </div>
                  <div className="flex flex-wrap gap-2 max-h-64 overflow-y-auto">
                    {INTERESTS.map((it) => {
                      const on = regInterests.includes(it.id);
                      return (
                        <button
                          key={it.id}
                          type="button"
                          onClick={() =>
                            setRegInterests((p) => (p.includes(it.id) ? p.filter((x) => x !== it.id) : [...p, it.id]))
                          }
                          aria-pressed={on}
                          className={`px-3 h-9 rounded-full border text-xs font-semibold transition ${
                            on
                              ? 'bg-amber-500 border-amber-500 text-gray-950'
                              : 'bg-gray-950 border-gray-700 text-gray-200 hover:border-amber-500'
                          }`}
                        >
                          {lang === 'so' ? it.so : it.ku}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              {isRegisterMode && regStep === 1 && (
                <>
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">
                      {dict.fullNameLabel}
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Baran Amed"
                      className="w-full bg-gray-950 border border-gray-800 p-3 rounded-xl text-white text-sm focus:outline-none focus:border-amber-500"
                      dir="ltr"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">
                      {dict.usernameLabel}
                    </label>
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/^@+/, '').replace(/[^a-z0-9_.]/g, '').slice(0, 20))}
                      placeholder="baran_amed"
                      minLength={3}
                      maxLength={20}
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      className="w-full bg-gray-950 border border-gray-800 p-3 rounded-xl text-white text-sm focus:outline-none focus:border-amber-500"
                      dir="ltr"
                    />
                    <p className={`mt-1 text-[11px] ${unState === 'taken' ? 'text-red-400' : unState === 'free' ? 'text-emerald-400' : 'text-gray-500'}`}>
                      {unState === 'taken' ? dict.unTaken : unState === 'free' ? `@${username} · ${dict.unFree}` : dict.unRule}
                    </p>
                  </div>
                </>
              )}

              {!(isRegisterMode && regStep === 2) && (
              <div>
                <label className="block text-xs text-gray-400 mb-1">
                  {dict.emailLabel}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={dict.emailPlaceholder}
                  className="w-full bg-gray-950 border border-gray-800 p-3 rounded-xl text-white text-sm focus:outline-none focus:border-amber-500"
                  dir="ltr"
                />
              </div>
              )}

              {!(isRegisterMode && regStep === 2) && (
              <div>
                <label className="block text-xs text-gray-400 mb-1">
                  {dict.passwordLabel}
                </label>
                <div className="relative">
                  <input
                    type={showAuthPass ? 'text' : 'password'}
                    required
                    minLength={isRegisterMode ? 8 : undefined}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={dict.passPlaceholder}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className="w-full bg-gray-950 border border-gray-800 p-3 pe-11 rounded-xl text-white text-sm focus:outline-none focus:border-amber-500"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAuthPass((v) => !v)}
                    aria-label={showAuthPass ? dict.pwHide : dict.pwShow}
                    title={showAuthPass ? dict.pwHide : dict.pwShow}
                    className="absolute inset-y-0 end-0 px-3 flex items-center text-gray-400 hover:text-amber-400"
                  >
                    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z" />
                      <circle cx="12" cy="12" r="3" />
                      {showAuthPass && <path d="M3 3l18 18" />}
                    </svg>
                  </button>
                </div>
              </div>
              )}

              {!isRegisterMode && (
                <button
                  type="button"
                  onClick={() => sendResetEmail(email)}
                  className="text-xs font-semibold text-amber-500 hover:underline"
                >
                  {dict.stForgot}
                </button>
              )}
              {isRegisterMode && regStep === 1 && (
                <div className="space-y-2">
                  <label className="flex items-start gap-2 text-xs text-gray-300 cursor-pointer" dir="auto">
                    <input type="checkbox" checked={regTerms} onChange={(e) => setRegTerms(e.target.checked)} className="mt-0.5 accent-amber-500" />
                    <span>
                      {dict.regAgree1}{' '}
                      <a href="/terms" target="_blank" rel="noreferrer" className="text-amber-400 underline">{dict.regTermsLink}</a>{' '}
                      {dict.regAnd}{' '}
                      <a href="/privacy" target="_blank" rel="noreferrer" className="text-amber-400 underline">{dict.regPrivacyLink}</a>{' '}
                      {dict.regAgree2}
                    </span>
                  </label>
                  <label className="flex items-start gap-2 text-xs text-gray-400 cursor-pointer" dir="auto">
                    <input type="checkbox" checked={regDigest} onChange={(e) => setRegDigest(e.target.checked)} className="mt-0.5 accent-amber-500" />
                    <span>{dict.regDigest}</span>
                  </label>
                </div>
              )}
              <button
                type="submit"
                disabled={authLoading || (isRegisterMode && regStep === 1 && !regTerms)}
                className="w-full bg-amber-500 hover:bg-amber-400 text-gray-950 p-3 rounded-xl font-semibold text-sm transition disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-amber-500"
              >
                {authLoading
                  ? '...'
                  : isRegisterMode
                    ? regStep === 1
                      ? dict.stNext
                      : dict.stFinish
                    : dict.loginBtn}
              </button>
              {isRegisterMode && regStep === 2 && (
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setRegStep(1)}
                    className="text-xs text-gray-400 hover:text-amber-400 transition"
                  >
                    {dict.modBack}
                  </button>
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={(e) => handleAuth(e, true)}
                    className="text-xs text-gray-400 hover:text-amber-400 transition"
                  >
                    {dict.stSkip}
                  </button>
                </div>
              )}
            </form>

            {siteCfg.signups_open === false && !isRegisterMode ? (
              <p className="w-full mt-4 text-xs text-gray-500 text-center">{dict.signupsClosed}</p>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setIsRegisterMode(!isRegisterMode);
                  setRegStep(1);
                }}
                className="w-full mt-4 text-xs text-gray-400 hover:text-amber-400 text-center transition"
              >
                {isRegisterMode ? dict.hasAccount : dict.noAccount}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Naveroka Sereke (Feed / Bookmarks / Profîl / Mîheng) */}
      <div className="max-w-2xl mx-auto px-4 pb-12 space-y-6">
        {activeSection === 'feed' && (
          <>
            {selectedTag && (
              <div className="flex sm:hidden items-center justify-between bg-amber-500/10 border border-amber-500/30 rounded-xl px-3 py-2 text-xs text-amber-400">
                <span>#{selectedTag}</span>
                <button
                  type="button"
                  onClick={() => setSelectedTag('')}
                  className="font-bold"
                >
                  ✕
                </button>
              </div>
            )}

            {user ? (
              <form
                ref={composerFormRef}
                onSubmit={handlePost}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                    e.preventDefault();
                    (e.currentTarget as HTMLFormElement).requestSubmit();
                  }
                }}
                className={
                  composerOpen
                    ? 'fixed inset-x-0 top-0 z-[60] max-w-2xl mx-auto my-0 overflow-y-auto bg-gray-900 p-4 pt-3 shadow-2xl'
                    : `bg-gray-900 border border-gray-800 rounded-2xl shadow-lg ${composerCompact ? 'p-2.5' : 'p-4'}`
                }
                style={composerOpen ? { height: vv.h, top: vv.top } : undefined}
              >
                {composerOpen && (
                  <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-800">
                    <button
                      type="button"
                      onClick={closeComposer}
                      className="p-2 rounded-full bg-gray-800 text-gray-200 hover:bg-gray-700 transition"
                      aria-label="Close"
                    >
                      <X className="w-4 h-4" />
                    </button>
                    <span className="text-sm font-bold text-amber-400">{dict.cpNewPost}</span>
                    <span className="w-8" />
                  </div>
                )}
                <div className={`flex gap-3 ${composerCompact ? 'items-center' : ''}`}>
                  <button
                    type="button"
                    aria-label="Profile"
                    onClick={() => { if (!composerOpen) openMyProfilePage(); }}
                    className={`shrink-0 rounded-full ${composerCompact ? '' : 'self-start'}`}
                  >
                  {profile?.avatar_url ? (
                    <img src={profile.avatar_url} alt="" className="w-10 h-10 rounded-full object-cover shrink-0" />
                  ) : (
                    <span
                      className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center text-sm font-bold text-white"
                      style={{ background: 'linear-gradient(135deg,#F59E0B,#EA580C)' }}
                    >
                      {String(profile?.full_name || getUsername(user) || 'U').charAt(0).toUpperCase()}
                    </span>
                  )}
                  </button>
                  <div className="flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => { if (!composerOpen) openMyProfilePage(); }}
                      className={`text-xs text-amber-400 font-medium hover:underline ${composerCompact ? 'hidden' : ''}`}
                    >
                      @{getUsername(user)}
                    </button>
                    <div className="relative">
                    <textarea
                      ref={postTextareaRef}
                      value={textWithoutStickers(content)}
                      onChange={(e) => setContent(joinStickers(e.target.value, stickerTokensOf(content)))}
                      onFocus={() => setComposerActive(true)}
                      maxLength={MAX_POST_LENGTH}
                      placeholder={composerCompact ? '' : dict.placeholder}
                      rows={composerCompact ? 1 : 2}
                      onInput={(e) => {
                        const el = e.currentTarget;
                        el.style.height = 'auto';
                        el.style.height = `${Math.min(el.scrollHeight, composerOpen ? 600 : 220)}px`;
                      }}
                      style={
                        composerOpen
                          ? { minHeight: Math.max(100, Math.min(Math.round(vv.h * 0.26), vv.h - 340)) }
                          : undefined
                      }
                      className={`w-full text-white placeholder-gray-500 focus:outline-none resize-none text-base ${composerCompact ? 'h-10 min-h-0 py-[7px] ps-4 pe-12 leading-6 overflow-hidden rounded-full bg-gray-800' : `bg-transparent mt-1 leading-relaxed ${composerOpen ? 'max-h-none' : 'min-h-[56px] max-h-56'}`}`}
                      dir="auto"
                    />
                    {composerCompact && (
                      <>
                        {/* the hint scrolls like a news ticker: to the left in Kurmancî, to the right in Soranî */}
                        <div className="pointer-events-none absolute inset-y-0 start-4 end-12 overflow-hidden flex items-center text-gray-500 text-base whitespace-nowrap" dir={lang === 'so' ? 'rtl' : 'ltr'} aria-hidden="true">
                          <span className={lang === 'so' ? 'rp-mq-r' : 'rp-mq-l'}>{dict.placeholder}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => { setComposerActive(true); postTextareaRef.current?.focus(); }}
                          aria-label={dict.publish}
                          className="absolute end-1 top-1 w-8 h-8 rounded-full bg-amber-500 text-gray-950 flex items-center justify-center"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </>
                    )}
                    </div>
                    <StickerStrip value={content} onRemove={(i) => setContent((prev) => removeStickerAt(prev, i))} />
                    <MentionList
                      text={content}
                      profiles={discoverProfiles}
                      follows={follows}
                      myHandle={myHandle}
                      onPick={(u) => {
                        setContent(content.replace(MENTION_TAIL, `$1@${u} `));
                        setTimeout(() => postTextareaRef.current?.focus(), 0);
                      }}
                    />
                    {composerPlace && (
                      <div className="mt-2 inline-flex items-center gap-1.5 px-3 h-7 rounded-full bg-amber-500/15 border border-amber-500/40 text-xs font-semibold text-amber-400">
                        <PcPinIcon className="w-3.5 h-3.5" />
                        <span dir="auto">{composerPlace}</span>
                        <button type="button" onClick={() => setComposerPlace('')} aria-label="Remove">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                    {communities.some((c) => c.joined) && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="text-gray-400">{dict.comPostIn}</span>
                        {communities.filter((c) => c.joined).map((c) => {
                          const on = content.toLowerCase().includes('#' + c.slug);
                          return (
                            <button
                              key={c.slug}
                              type="button"
                              onClick={() => setContent((prev) => (prev.toLowerCase().includes('#' + c.slug) ? prev : (prev.trimEnd() + (prev.trim() ? ' ' : '') + '#' + c.slug)))}
                              className={`px-2.5 h-7 rounded-full border text-xs font-semibold transition ${on ? 'border-amber-500 bg-amber-500/15 text-amber-400' : 'border-gray-700 text-gray-300 hover:border-amber-500/50'}`}
                            >
                              {c.emoji} {lang === 'so' ? c.name_so : c.name_ku}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {composerSong && (<>
                      <div className="mt-2 flex items-center gap-2.5 rounded-xl border border-amber-500/40 bg-gray-950 p-2 select-none">
                        {composerSong.cover ? (
                          <img src={composerSong.cover} alt="" className="w-10 h-10 rounded-md object-cover shrink-0" />
                        ) : (
                          <div className="w-10 h-10 rounded-md shrink-0 bg-gray-900 flex items-center justify-center text-amber-400"><NoteIcon /></div>
                        )}
                        <button type="button" onClick={() => setShowSongPicker(true)} className="min-w-0 flex-1 text-start" aria-label="Edit song">
                          <span className="block text-sm font-semibold text-gray-100 truncate" dir="auto">{composerSong.title}</span>
                          <span className="block text-xs text-gray-400 truncate" dir="auto">{composerSong.artist}</span>
                          <span className="block text-[11px] font-semibold text-amber-400" dir="ltr">
                            {composerSong.src === 'yt'
                              ? 'YouTube'
                              : `▶ 0:${String(composerSong.s).padStart(2, '0')}–0:${String(composerSong.e).padStart(2, '0')} · ${lang === 'so' ? 'دەستکاری' : 'Biguherîne'}`}
                          </span>
                        </button>
                        {composerSong.src === 'yt' && (
                          <button type="button" onClick={() => setComposerSongPlay((v) => !v)} aria-label="Preview" className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center bg-amber-500 text-gray-950 hover:bg-amber-400">
                            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
                          </button>
                        )}
                        <button type="button" onClick={() => { setComposerSong(null); setComposerSongPlay(false); }} aria-label="Remove" className="shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-gray-400 hover:text-white hover:bg-gray-800">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      {composerSongPlay && composerSong.src === 'yt' && (
                        <div className="mt-2 overflow-hidden rounded-xl border border-gray-800 bg-black">
                          <iframe
                            key={String(composerSong.id)}
                            src={`https://www.youtube-nocookie.com/embed/${composerSong.id}?autoplay=1&rel=0&playsinline=1`}
                            title="YouTube"
                            className="w-full aspect-video"
                            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                            allowFullScreen
                            referrerPolicy="strict-origin-when-cross-origin"
                          />
                        </div>
                      )}
                    </>)}
                    {voiceRecording && (
                      <VoiceRecorderPanel
                        lang={lang}
                        onCancel={() => setVoiceRecording(false)}
                        onDone={(r) => {
                          setVoiceRecording(false);
                          setComposerVoice(r);
                        }}
                      />
                    )}
                    {composerVoice && (
                      <VoiceCard url={composerVoice.url} secs={composerVoice.secs} lang={lang} onRemove={() => { URL.revokeObjectURL(composerVoice.url); setComposerVoice(null); }} />
                    )}
                    {composerPoll && (
                      <div className="mt-2 rounded-xl border border-gray-800 bg-gray-950 p-3 space-y-2">
                        {composerPoll.options.map((o, i) => (
                          <div key={i} className="flex items-center gap-2">
                            <input
                              type="text"
                              value={o}
                              maxLength={60}
                              onChange={(e) =>
                                setComposerPoll((p) =>
                                  p ? { ...p, options: p.options.map((x, j) => (j === i ? e.target.value : x)) } : p
                                )
                              }
                              placeholder={`${dict.cpPollOpt} ${i + 1}`}
                              dir="auto"
                              className="flex-1 bg-gray-900 border border-gray-800 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
                            />
                            {composerPoll.options.length > 2 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setComposerPoll((p) => (p ? { ...p, options: p.options.filter((_, j) => j !== i) } : p))
                                }
                                className="text-gray-500 hover:text-red-400"
                                aria-label="Remove"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        ))}
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          {composerPoll.options.length < 4 ? (
                            <button
                              type="button"
                              onClick={() => setComposerPoll((p) => (p ? { ...p, options: [...p.options, ''] } : p))}
                              className="text-xs font-semibold text-amber-400 hover:underline"
                            >
                              + {dict.cpPollAdd}
                            </button>
                          ) : (
                            <span />
                          )}
                          <div className="flex items-center gap-1.5">
                            {[1, 3, 7].map((d) => (
                              <button
                                key={d}
                                type="button"
                                onClick={() => setComposerPoll((p) => (p ? { ...p, days: d } : p))}
                                className={`px-3 h-7 rounded-full text-[11px] font-semibold border transition ${
                                  composerPoll.days === d
                                    ? 'bg-amber-500/15 text-amber-400 border-amber-500/40'
                                    : 'bg-gray-800 text-gray-300 border-gray-700 hover:bg-gray-700'
                                }`}
                              >
                                {d} {dict.cpDay}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                    {composerQuote && (() => {
                      const q = quotePartsOf(composerQuote);
                      return (
                        <div
                          className="relative mt-2 rounded-xl border border-gray-700/80 bg-gray-900/75 p-3 pe-9 space-y-1.5"
                          style={{ borderInlineStartWidth: 4, borderInlineStartColor: '#f59e0b' }}
                        >
                          <div className="text-sm text-gray-200 leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]" dir="auto">
                            {q.body}
                          </div>
                          {q.handle && <div className="text-xs font-semibold text-amber-400">@{q.handle}</div>}
                          <button
                            type="button"
                            onClick={() => setComposerQuote(null)}
                            className="absolute top-2 end-2 w-6 h-6 rounded-full flex items-center justify-center text-gray-400 hover:text-white hover:bg-gray-800"
                            aria-label="Remove"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    })()}
                    {postImagePreview && (
                      <div className="mt-2 space-y-2">
                        <div className="relative rounded-xl overflow-hidden border border-gray-800 bg-gray-950">
                          <img src={postImagePreview} alt="" className="w-full max-h-72 object-contain" />
                          <button
                            type="button"
                            onClick={() => {
                              setPostImageFile(null);
                              setPostImageOrig(null);
                              setPostAspect(0);
                            }}
                            className="absolute top-2 end-2 w-7 h-7 rounded-full flex items-center justify-center text-white"
                            style={{ background: 'rgba(0,0,0,0.6)' }}
                            aria-label="Remove"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {([
                            [0, dict.cpAspOrig],
                            [1, '1:1'],
                            [0.8, '4:5'],
                            [16 / 9, '16:9'],
                          ] as [number, string][]).map(([v, label]) => (
                            <button
                              key={label}
                              type="button"
                              onClick={() => {
                                if (!postImageOrig) return;
                                if (v === 0) {
                                  setPostImageFile(postImageOrig);
                                  setPostAspect(0);
                                } else {
                                  setPostCrop({ file: postImageOrig, aspect: v });
                                }
                              }}
                              className={`px-3 h-7 rounded-full text-[11px] font-semibold border transition ${
                                postAspect === v
                                  ? 'bg-amber-500/15 text-amber-400 border-amber-500/40'
                                  : 'bg-gray-800 text-gray-300 border-gray-700 hover:bg-gray-700'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                {postImagePreview && (
                  <div className="mt-2 flex items-center gap-2 flex-wrap ms-[52px]">
                    {extraImages.map((f, i) => (
                      <PcFileThumb key={i} file={f} onRemove={() => setExtraImages((p) => p.filter((_, j) => j !== i))} />
                    ))}
                    {extraImages.length < 3 && (
                      <label className="w-20 h-20 rounded-lg border border-dashed border-gray-700 text-gray-400 hover:text-amber-400 hover:border-amber-500/60 flex flex-col items-center justify-center gap-1 cursor-pointer text-[10px] text-center px-1">
                        <RIcon name="image" className="w-[18px] h-[18px]" />
                        <span>{dict.rzMoreImg}</span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={async (e) => {
                            const fl = Array.from(e.target.files || []);
                            e.target.value = '';
                            const out: File[] = [];
                            for (const f of fl.slice(0, 3 - extraImages.length)) {
                              const c = await pcCompressImage(f);
                              if (c.size > 5 * 1024 * 1024) {
                                alert(dict.cpTooBig);
                                continue;
                              }
                              out.push(c);
                            }
                            if (out.length) setExtraImages((p) => [...p, ...out].slice(0, 3));
                          }}
                        />
                      </label>
                    )}
                  </div>
                )}
                {threadParts.map((tp, i) => (
                  <div key={i} className="mt-3 ms-5 ps-4 border-s-2 border-amber-500/40 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-amber-400">
                        {dict.rzTitle} · {dict.rzPart} {i + 2}
                      </span>
                      <button
                        type="button"
                        onClick={() => setThreadParts((p) => p.filter((_, j) => j !== i))}
                        className="text-gray-500 hover:text-red-400"
                        aria-label="Remove"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <textarea
                      value={tp.text}
                      maxLength={MAX_POST_LENGTH}
                      onChange={(e) =>
                        setThreadParts((p) => p.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))
                      }
                      rows={3}
                      placeholder={dict.rzPlaceholder}
                      dir="auto"
                      className="w-full bg-gray-950 border border-gray-800 rounded-xl p-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
                    />
                    <div className="flex items-center gap-2">
                      {tp.file ? (
                        <PcFileThumb
                          file={tp.file}
                          className="w-16 h-16"
                          onRemove={() => setThreadParts((p) => p.map((x, j) => (j === i ? { ...x, file: null } : x)))}
                        />
                      ) : (
                        <label className="w-9 h-9 rounded-full border border-gray-800 bg-gray-950 text-gray-300 hover:text-amber-400 flex items-center justify-center cursor-pointer">
                          <RIcon name="image" className="w-[18px] h-[18px]" />
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              if (!f) return;
                              const c = await pcCompressImage(f);
                              if (c.size > 5 * 1024 * 1024) {
                                alert(dict.cpTooBig);
                                return;
                              }
                              setThreadParts((p) => p.map((x, j) => (j === i ? { ...x, file: c } : x)));
                            }}
                          />
                        </label>
                      )}
                      <span className="text-[11px] text-gray-500 ms-auto">{tp.text.length}/{MAX_POST_LENGTH}</span>
                    </div>
                  </div>
                ))}
                <input
                  ref={postFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    const c = await pcCompressImage(f);
                    if (c.size > 5 * 1024 * 1024) {
                      alert(dict.cpTooBig);
                      return;
                    }
                    setPostImageOrig(c);
                    setPostImageFile(c);
                    setPostAspect(0);
                  }}
                />
                <div className={`pt-3 mt-3 border-t border-gray-800 ${composerCompact ? 'hidden' : ''}`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="relative flex flex-1 flex-nowrap items-center gap-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => postFileRef.current?.click()}
                      className="inline-flex items-center justify-center w-[30px] h-[30px] shrink-0 rounded-full border border-gray-800 bg-gray-950 text-gray-300 hover:text-amber-400 transition"
                      aria-label="Add image"
                    >
                      <RIcon name="image" className="w-[18px] h-[18px]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => { setVideoDlgUrl(''); setShowVideoDlg(true); }}
                      className={`inline-flex items-center justify-center w-[30px] h-[30px] shrink-0 rounded-full border border-gray-800 bg-gray-950 text-gray-300 hover:text-amber-400 transition ${composerSong || pcVideoUrlOf(content) ? 'text-amber-400 border-amber-500/40' : ''}`}
                      aria-label="Video"
                      title={lang === 'so' ? 'ڤیدیۆ' : 'Vîdyo'}
                    >
                      <VideoIcon className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (composerVoice) setComposerVoice(null);
                        setVoiceRecording((v) => !v);
                      }}
                      className={`inline-flex items-center justify-center w-[30px] h-[30px] shrink-0 rounded-full border border-gray-800 bg-gray-950 text-gray-300 hover:text-amber-400 transition ${composerVoice || voiceRecording ? 'text-amber-400 border-amber-500/40' : ''}`}
                      aria-label="Voice"
                      title={voiceT[lang].rec}
                    >
                      <MicIcon className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setThreadParts((p) => (p.length >= 9 ? p : [...p, { text: '', file: null }]))}
                      className={`inline-flex items-center justify-center w-[30px] h-[30px] shrink-0 rounded-full border border-gray-800 bg-gray-950 text-gray-300 hover:text-amber-400 transition ${threadParts.length ? 'text-amber-400 border-amber-500/40' : ''}`}
                      aria-label="Thread"
                      title={dict.rzTitle}
                    >
                      <PcThreadIcon className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        try { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); setComposerMoreUp(window.innerHeight - r.bottom < 260); } catch {}
                        setComposerMore((v) => !v);
                      }}
                      aria-expanded={composerMore}
                      aria-label={lang === 'so' ? 'زیاتر' : 'Zêdetir'}
                      title={lang === 'so' ? 'زیاتر' : 'Zêdetir'}
                      className={`relative inline-flex items-center justify-center w-[30px] h-[30px] shrink-0 rounded-full border bg-gray-950 transition ${composerMore ? 'border-amber-500/40 text-amber-400' : 'border-gray-800 text-gray-300 hover:text-amber-400'}`}
                    >
                      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></svg>
                      {!composerMore && (composerPlace || composerPoll || composerQuote) && (
                        <span className="absolute -top-0.5 -end-0.5 w-2.5 h-2.5 rounded-full bg-amber-500 border-2 border-gray-950" />
                      )}
                    </button>
                    {composerMore && (
                      <>
                        <div className="fixed inset-0 z-20" onClick={() => setComposerMore(false)} aria-hidden="true" />
                        <div className={`absolute start-0 ${composerMoreUp ? 'bottom-full mb-2' : 'top-full mt-2'} z-30 w-52 rounded-xl border border-gray-700 bg-gray-900 p-1.5 shadow-xl`}>
                          {([
                            ['sticker', dict.stkTitle, false, () => setStkTarget({ kind: 'post' })],
                            ['quote', dict.cpQuote, Boolean(composerQuote), () => { if (!composerQuote) setShowQuotePicker(true); }],
                            ['pin', dict.cpPlace, Boolean(composerPlace), () => setShowPlacePicker(true)],
                            ['poll', dict.cpPoll, Boolean(composerPoll), () => setComposerPoll((p) => (p ? null : { options: ['', ''], days: 1 }))],
                          ] as [any, string, boolean, () => void][]).map(([ic, label, on, fn]) => (
                            <button
                              key={ic}
                              type="button"
                              onClick={() => { fn(); setComposerMore(false); }}
                              className={`w-full flex items-center gap-3 px-3 h-10 rounded-lg text-sm text-start hover:bg-gray-800 transition ${on ? 'text-amber-400' : 'text-gray-200'}`}
                            >
                              <RIcon name={ic} className="w-5 h-5 shrink-0" />
                              <span className="flex-1 truncate">{label}</span>
                              {on && <span className="w-2 h-2 rounded-full bg-amber-500" />}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {content.length > MAX_POST_LENGTH - 80 && (
                      <span className="relative inline-flex items-center justify-center w-6 h-6 shrink-0">
                        <svg viewBox="0 0 24 24" className="w-6 h-6 -rotate-90" aria-hidden="true">
                          <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-gray-700" />
                          <circle
                            cx="12"
                            cy="12"
                            r="10"
                            fill="none"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            stroke={content.length >= MAX_POST_LENGTH ? '#ef4444' : content.length > MAX_POST_LENGTH - 40 ? '#f59e0b' : '#fbbf24'}
                            strokeDasharray={`${(Math.min(1, content.length / MAX_POST_LENGTH) * 62.83).toFixed(2)} 62.83`}
                          />
                        </svg>
                        {content.length > MAX_POST_LENGTH - 40 && (
                          <span className={`absolute text-[9px] font-semibold leading-none ${content.length >= MAX_POST_LENGTH ? 'text-red-400' : 'text-amber-500'}`}>
                            {MAX_POST_LENGTH - content.length}
                          </span>
                        )}
                      </span>
                    )}
                  <button
                    type="submit"
                    disabled={(!content.trim() && !composerSong && !composerVoice) || posting}
                    className="bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-gray-950 text-xs font-semibold px-3 h-8 rounded-full flex items-center gap-1.5 shrink-0 transition"
                  >
                    <Send className="w-3 h-3" />
                    <span>{posting ? '...' : dict.publish}</span>
                  </button>
                  </div>
                </div>
                </div>
              </form>
            ) : (
              <div className="bg-gray-900/70 border border-gray-800 rounded-2xl p-4 flex items-center justify-between gap-3">
                <p className="text-xs sm:text-sm text-gray-400">
                  {dict.loginPrompt}
                </p>
                <button
                  type="button"
                  onClick={() => setShowAuthModal(true)}
                  className="bg-amber-500/15 border border-amber-500/40 text-amber-400 text-xs font-medium px-3.5 py-2 rounded-xl hover:bg-amber-500/25 transition whitespace-nowrap"
                >
                  {dict.loginBtn}
                </button>
              </div>
            )}

            {/* All / Following Feed Switch */}
            <div className="grid grid-cols-2 bg-gray-900 border border-gray-800 rounded-xl p-1 gap-1">
              <button
                type="button"
                onClick={() => setFeedMode('all')}
                className={`py-2 rounded-lg text-xs font-semibold transition ${
                  feedMode === 'all'
                    ? 'bg-amber-500 text-gray-950'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                {dict.allTab}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    setShowAuthModal(true);
                    return;
                  }
                  setFeedMode('following');
                }}
                className={`py-2 rounded-lg text-xs font-semibold transition ${
                  feedMode === 'following'
                    ? 'bg-amber-500 text-gray-950'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                {dict.followingTab}
              </button>
            </div>

            <div className="space-y-3">
              <div style={{ display: "none" }} className="relative">
                <Search className="w-4 h-4 text-gray-500 absolute top-1/2 -translate-y-1/2 start-3.5" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{ display: "none" }} placeholder={dict.searchPlaceholder}
                  className="w-full bg-gray-900 border border-gray-800 rounded-xl ps-10 pe-9 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute top-1/2 -translate-y-1/2 end-3 text-gray-400 hover:text-white text-xs"
                  >
                    ✕
                  </button>
                )}
              </div>

              {false && trendingTags.length > 0 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {trendingTags.map((tag) => {
                    const active = selectedTag.toLowerCase() === tag;
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setSelectedTag(active ? '' : tag)}
                        className={`text-xs px-3 py-1.5 rounded-full border whitespace-nowrap transition ${
                          active
                            ? 'bg-amber-500 text-gray-950 border-amber-500 font-semibold'
                            : 'bg-gray-900 text-gray-300 border-gray-800 hover:border-amber-500/40 hover:text-amber-400'
                        }`}
                      >
                        #{tag}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {(() => {
              if (!refHandle || refDismissed) return null;
              const rp: any = visibleProfiles.find((x: any) => String(x.username || '').toLowerCase() === refHandle);
              if (!rp || (user && String(rp.id) === String(user.id))) return null;
              const rh = '@' + String(rp.username).toLowerCase();
              const already = follows.some(
                (f: any) =>
                  String(f.follower_handle || '').toLowerCase() === String(myHandle || '').toLowerCase() &&
                  String(f.following_handle || '').toLowerCase() === rh
              );
              if (user && already) return null;
              const nm = rp.full_name || rh;
              return (
                <div className="bg-amber-500/10 border border-amber-500/40 rounded-2xl p-3 mb-3 flex items-center gap-3">
                  <p dir="auto" className="flex-1 text-sm text-gray-200 min-w-0">
                    {dict.invitedBy.replace('{name}', nm)}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (!user) {
                        setIsRegisterMode(siteCfg.signups_open !== false);
                        setShowAuthModal(true);
                      } else {
                        handleToggleFollow(rh, rp.id);
                      }
                    }}
                    className="shrink-0 px-4 h-9 rounded-full bg-amber-500 text-gray-950 text-sm font-semibold hover:bg-amber-400 transition"
                  >
                    {dict.followBtn}
                  </button>
                  <button
                    type="button"
                    aria-label="close"
                    onClick={() => {
                      setRefDismissed(true);
                      try {
                        localStorage.setItem('rupel_ref_dismissed', refHandle);
                      } catch {}
                    }}
                    className="shrink-0 text-gray-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              );
            })()}

            {filteredPosts.length === 0 ? (
              <div className="bg-gray-900/50 border border-gray-800 rounded-2xl p-8 text-center text-sm text-gray-400">
                {selectedTag || searchQuery
                  ? dict.noTagPosts
                  : feedMode === 'following'
                    ? dict.noFollowingPosts
                    : dict.noPosts}
                {user && !selectedTag && !searchQuery && (
                  <div className="mt-4">
                    <p className="text-xs text-gray-400 mb-2">{dict.inviteEmpty}</p>
                    <button
                      type="button"
                      onClick={() => shareInvite(myHandle)}
                      className="px-5 h-10 rounded-full bg-amber-500 text-gray-950 text-sm font-semibold hover:bg-amber-400 transition"
                    >
                      {dict.inviteFriends}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div>
                {filteredPosts.map((post, index) => (
                  <Fragment key={post.id}>
                    {renderPostCard(post)}
                    {index % 8 === 1 && (() => {
                      const live = promos
                        .map((pr) => ({ pr, pp: posts.find((x: any) => String(x.id) === String(pr.post_id)) }))
                        .filter((x) => x.pp && String(x.pp.id) !== String(post.id));
                      if (!live.length) return null;
                      const pick = live[Math.floor(index / 8) % live.length];
                      return (
                        <PromoWrap key={'promo' + pick.pr.id} promoId={pick.pr.id} label={dict.promoLabel}>
                          {renderPostCard(pick.pp)}
                        </PromoWrap>
                      );
                    })()}
                    {ads.length > 0 && index % 8 === 4 && (
                      <AdCard ad={ads[Math.floor(index / 8) % ads.length]} label={dict.adLabel} />
                    )}
                    {user && index === Math.min(9, filteredPosts.length - 1) && (
                      <SuggestedUsersCard
                getTier={(id: string, h: string) => getTierInfo(id, h).tier}
                scores={sugScores}
                        dict={dict}
                        profiles={discoverProfiles}
                        follows={follows}
                        currentUserId={user.id}
                        myHandle={myHandle}
                        onFollow={(handle, id) => handleToggleFollow(handle, id)}
                        onInvite={() => shareInvite(myHandle)}
                        inviteLabel={dict.inviteFriends}
                        onOpenProfile={(handle, name) => openHandleProfile(handle, name)}
                      
              limit={SUGGESTED_LIMITS.feed}
            />
                    )}
                  </Fragment>
                ))}
                {recycleOn && (
                  <div className="py-6 px-2 text-center space-y-2">
                    <div className="flex items-center gap-3">
                      <span className="flex-1 h-px bg-gray-800" />
                      <span className="w-8 h-8 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-400 flex items-center justify-center shrink-0">
                        <Check className="w-4 h-4" />
                      </span>
                      <span className="flex-1 h-px bg-gray-800" />
                    </div>
                    <p className="text-sm font-semibold text-gray-200" dir="auto">{dict.feedCaughtUp}</p>
                    <p className="text-xs text-gray-400" dir="auto">{dict.feedPopular}</p>
                    {user && hiddenByPrefs > 0 && (
                      <p className="text-[11px] text-gray-500" dir="auto">
                        {dict.feedHiddenByPrefs.replace('{n}', String(hiddenByPrefs))} ·{' '}
                        <button type="button" onClick={() => openPrefs('content')} className="font-semibold text-amber-400 hover:underline">
                          {dict.feedChangePrefs}
                        </button>
                      </p>
                    )}
                  </div>
                )}
                {recycledRounds.map((round, r) =>
                  round.map((post) => <Fragment key={`rc${r}-${post.id}`}>{renderPostCard(post)}</Fragment>)
                )}
                {recycleOn && recycleRounds < MAX_RECYCLE_ROUNDS && (
                  <FeedSentinel round={recycleRounds} onHit={() => setRecycleRounds((n) => Math.min(MAX_RECYCLE_ROUNDS, n + 1))} />
                )}
              </div>
            )}
          </>
        )}

        {activeSection === 'bookmarks' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setActiveSection('feed')}
                className="flex items-center gap-1.5 text-xs text-amber-400 hover:text-amber-300 transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{dict.backToFeed}</span>
              </button>
              <h2 className="text-sm font-bold text-amber-400">
                {dict.savedPostsTitle} ({bookmarkedPosts.length})
              </h2>
            </div>

            {bookmarkedPosts.length === 0 ? (
              <div className="bg-gray-900/50 border border-gray-800 rounded-2xl p-8 text-center text-sm text-gray-400">
                {dict.noSavedPosts}
              </div>
            ) : (
              <div>
                {bookmarkedPosts.map((post) => renderPostCard(post))}
              </div>
            )}
          </div>
        )}

        {activeSection === 'profile' && (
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
              const profileBadge = badgeOf(pfHandle);
              const isFavViewed = Boolean(pfUserId) && favoriteIds.includes(pfUserId);

              const tab = !isOther || profileTab !== 'saved' ? profileTab : 'posts';
              const listPosts =
                tab === 'saved'
                  ? bookmarkedPosts
                  : tab === 'media'
                    ? profilePosts.filter((p: any) => p.image_url)
                    : profilePosts;

              // Replies tab: this person's comments (commentsByPost already holds all comments), newest first, with the post they answered.
              const pfHandleKey = pfHandle.replace(/^@+/, '').toLowerCase();
              const profileReplies: { c: any; parent: any }[] =
                tab === 'replies'
                  ? ([] as any[])
                      .concat(...(Object.values(commentsByPost) as any[][]))
                      .filter(
                        (c: any) =>
                          (pfUserId && String(c.user_id || '') === pfUserId) ||
                          (pfHandleKey && String(c.author_handle || '').replace(/^@+/, '').toLowerCase() === pfHandleKey)
                      )
                      .map((c: any) => ({ c, parent: posts.find((p: any) => String(p.id) === String(c.post_id)) }))
                      .filter((x: any) => x.parent)
                      .sort((a: any, b: any) => String(b.c.created_at || '').localeCompare(String(a.c.created_at || '')))
                  : [];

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
                          {profileBadge && <PcVerifiedIcon className="w-4 h-4" />}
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
                            <button
                              type="button"
                              onClick={() => {
                                setProfileMenuOpen(false);
                                handleCopyProfileLink(pfHandle);
                              }}
                              className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium text-start text-gray-100 hover:bg-gray-800 transition"
                            >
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
                                <button
                                  type="button"
                                  disabled={!pfUserId}
                                  onClick={() => (mutedIds.includes(pfUserId) ? handleUnmute(pfUserId) : handleMute(pfUserId))}
                                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium text-start hover:bg-gray-800 transition text-gray-100 disabled:opacity-50`}
                                >
                                  <VolumeX className="w-5 h-5" />
                                  <span>{mutedIds.includes(pfUserId) ? dict.modUnmute : dict.pcMute} ({pfHandle})</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={!pfUserId}
                                  onClick={() => (blockedIds.includes(pfUserId) ? handleUnblock(pfUserId) : handleBlock(pfUserId))}
                                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium text-start hover:bg-gray-800 transition text-red-500 disabled:opacity-50`}
                                >
                                  <Ban className="w-5 h-5" />
                                  <span>{blockedIds.includes(pfUserId) ? dict.modUnblock : dict.pcBlock} ({pfHandle})</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={!pfUserId}
                                  onClick={() => openReport('account', pfUserId, pfUserId)}
                                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium text-start hover:bg-gray-800 transition text-amber-500 disabled:opacity-50`}
                                >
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
                    className="relative w-full aspect-[3/1] overflow-hidden"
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
                            if (f) setCropRequest({ file: f, kind: 'cover' });
                          }}
                        />
                      </label>
                    )}
                  </div>

                  {/* Avatar + actions */}
                  <div className="relative z-10 px-4 -mt-12 flex items-end justify-between gap-3">
                    <div className="w-24 h-24 rounded-full border-4 border-gray-950 overflow-hidden shrink-0 flex items-center justify-center text-3xl font-bold text-white"
                      style={{ background: 'linear-gradient(135deg,#F59E0B,#EA580C)' }}>
                      {pfAvatar ? (
                        <img src={pfAvatar} alt="Avatar" className="w-full h-full object-cover" />
                      ) : (
                        <span>{String(pfName || 'U').charAt(0).toUpperCase()}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 pb-0 translate-y-1.5">
                      {isOther ? (
                        <>
                          <button
                            type="button"
                            disabled={!pfUserId}
                            onClick={() => handleToggleFavorite(pfUserId)}
                            aria-pressed={isFavViewed}
                            aria-label={isFavViewed ? dict.pcFavOn : dict.pcFavAdd}
                            title={isFavViewed ? dict.pcFavOn : dict.pcFavAdd}
                            className={`w-9 h-9 rounded-full border flex items-center justify-center shrink-0 transition disabled:opacity-50 ${
                              isFavViewed
                                ? 'border-amber-500/40 bg-amber-500/15'
                                : 'border-gray-700 text-gray-300 hover:bg-gray-800'
                            }`}
                          >
                            <Star
                              className="w-[18px] h-[18px]"
                              style={{ color: isFavViewed ? '#f59e0b' : undefined }}
                              fill={isFavViewed ? '#f59e0b' : 'none'}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleFollow(va.handle, pfUserId || undefined)}
                            className={`flex items-center gap-1.5 px-4 h-9 rounded-full text-xs font-semibold transition ${
                              isFollowingViewed
                                ? 'bg-gray-800 text-amber-400 border border-amber-500/40 hover:bg-gray-700'
                                : 'bg-amber-500 text-gray-950 hover:bg-amber-400'
                            }`}
                          >
                            {isFollowingViewed ? (
                              <>
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>{dict.followingBtn}</span>
                              </>
                            ) : (
                              <>
                                <UserPlus2 className="w-3.5 h-3.5" />
                                <span>{dict.followBtn}</span>
                              </>
                            )}
                          </button>
                        </>
                      ) : (
                        user && (
                          <button
                            type="button"
                            onClick={() => setIsEditingProfile(true)}
                            className="px-4 h-9 rounded-full border border-gray-700 text-xs font-semibold text-gray-100 hover:bg-gray-800 transition"
                          >
                            {dict.pcEditProfile}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {/* Info */}
                  <div className="px-4 mt-3 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 dir="auto" className="text-2xl font-extrabold text-gray-100 break-words [overflow-wrap:anywhere]">{pfName}</h2>
                      {profileBadge && (
                        <button type="button" onClick={() => setVerInfo(profileBadge)} className="inline-flex items-center gap-1.5" aria-label="verified">
                          <PcVerifiedIcon className="w-6 h-6" />
                          {profileBadge === 'official' && <span className="text-xs font-bold text-amber-400 border border-amber-400/50 rounded-full px-2 leading-5">{dict.officialChip}</span>}
                          {isBot(pfHandle) && <span className="text-xs font-bold text-sky-300 border border-sky-300/50 rounded-full px-2 leading-5">🤖 {dict.botChip}</span>}
                          {profileBadge === 'founder' && <PcFounderTag label={dict.founderTag} />}
                        </button>
                      )}
                      <PcTierBadge tier={tierInfo.tier} d={dict} />
                    </div>
                    <p className="text-base font-semibold text-amber-500">{pfHandle}</p>
                    {isFriend(pfHandle) && (
                      <p className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-2.5 py-0.5 text-xs font-semibold text-amber-600">
                        <RIcon name="friend" className="w-4 h-4" />{dict.friendTag}
                      </p>
                    )}
                    {pfBio && (
                      <p dir="auto" className="text-base text-gray-200 leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                        {pfBio}
                      </p>
                    )}
                    {(() => {
                      const sid = String((isOther ? matchedProfile?.profile_song : profile?.profile_song) || '');
                      return SONG_REF_RE.test(sid) ? <SongCard id={sid} lang={lang} /> : null;
                    })()}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-400">
                      {pfLocation && <span className="inline-flex items-center gap-1.5"><RIcon name="pin" className="w-4 h-4" />{pfLocation}</span>}
                      {pfJoined && <span className="inline-flex items-center gap-1.5"><RIcon name="calendar" className="w-4 h-4" />{pfJoined}</span>}
                      {pfUserId && <PcStreakChip userId={pfUserId} label={dict.pcStreakDays} />}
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
                getTier={(id: string, h: string) => getTierInfo(id, h).tier}
                scores={sugScores}
                            key={vaId || 'me'}
                            dict={dict}
                            profiles={discoverProfiles}
                            follows={follows}
                            currentUserId={user.id}
                            myHandle={myHandle}
                            excludeIds={vaId ? [vaId] : []}
                            onFollow={(handle, id) => handleToggleFollow(handle, id)}
                        onInvite={() => shareInvite(myHandle)}
                        inviteLabel={dict.inviteFriends}
                            onOpenProfile={(handle, name) => openHandleProfile(handle, name)}
                            limit={SUGGESTED_LIMITS.profile}
                          />
                        </div>
                      );
                    })()}

                  {isOther && pfUserId && (blockedIds.includes(pfUserId) || blockedMeIds.includes(pfUserId)) && (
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
                  {/* Tabs */}
                  <div className="mt-5 flex border-b border-gray-800">
                    {[
                      { id: 'posts', label: dict.pcTabPosts, enabled: true },
                      { id: 'media', label: dict.pcTabMedia, enabled: true },
                      { id: 'replies', label: dict.pcTabReplies, enabled: true },
                      ...(!isOther ? [{ id: 'saved', label: dict.pcTabSaved, enabled: true }] : []),
                    ].map((tb) => (
                      <button
                        key={tb.id}
                        type="button"
                        disabled={!tb.enabled}
                        onClick={() => setProfileTab(tb.id as 'posts' | 'media' | 'replies' | 'saved')}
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
                    {tab === 'replies' ? (
                      profileReplies.length === 0 ? (
                        <div className="py-10 text-center text-sm text-gray-400">{dict.pcNoReplies}</div>
                      ) : (
                        profileReplies.map(({ c, parent }: any) => {
                          const ph = String(parent.author_handle || (parent.author ? `@${parent.author}` : ''));
                          return (
                            <div
                              key={String(c.id)}
                              role="button"
                              tabIndex={0}
                              onClick={() => openPostPage(c.post_id)}
                              className="py-4 border-b border-gray-800 cursor-pointer hover:bg-gray-900/40"
                            >
                              <p className="text-xs text-gray-500 mb-1">
                                ↩ {dict.pcReplyingTo} <span dir="ltr" className="text-amber-400">{ph}</span>
                              </p>
                              <p dir="auto" className="text-sm text-gray-100 whitespace-pre-wrap break-words">{renderWithStickers(String(c.content || ''), (s) => s, 72)}</p>
                              <p className="mt-1.5 text-xs text-gray-500 line-clamp-1">
                                {rsSnippet(stripSong(parent.content_ku || parent.content || ''), '', 90)}
                              </p>
                              <p className="mt-1 text-[11px] text-gray-600">{pcFormatTimeAgo(c.created_at, dict)}</p>
                            </div>
                          );
                        })
                      )
                    ) : listPosts.length === 0 ? (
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
                            className="relative w-full aspect-[3/1] rounded-xl overflow-hidden"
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
                                  if (f) setCropRequest({ file: f, kind: 'cover' });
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
                                  setCropRequest({ file: f, kind: 'avatar' });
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
                          <label className="text-sm font-semibold text-gray-400 block mb-2">{lang === 'so' ? 'گۆرانی پڕۆفایل' : 'Stranê profîlê'}</label>
                          {profileSongId ? (
                            <div className="space-y-2">
                              <SongCard id={profileSongId} lang={lang} />
                              <button
                                type="button"
                                onClick={() => { setProfileSongId(''); setProfileSongDirty(true); }}
                                className="text-xs font-semibold text-red-400 hover:underline"
                              >
                                {lang === 'so' ? 'لابردنی گۆرانی' : 'Stranê rake'}
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setShowProfileSongPicker(true)}
                              className="w-full flex items-center justify-center gap-2 rounded-2xl border border-gray-800 bg-gray-950 px-4 py-3 text-sm font-semibold text-amber-400 hover:border-amber-400/40"
                            >
                              <NoteIcon className="w-4 h-4" />
                              {lang === 'so' ? 'گۆرانییەک هەڵبژێرە' : 'Stranek hilbijêre'}
                            </button>
                          )}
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

        {activeSection === 'post' && (
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={closePostPage}
                  className="p-2 rounded-full bg-gray-800 text-gray-200 hover:bg-gray-700 transition"
                  aria-label={dict.modBack}
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <h2 className="text-base font-bold text-amber-400">{dict.ppTitle}</h2>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const link = `${window.location.origin}/?p=${encodeURIComponent(String(postPageId ?? ''))}`;
                  const ok = await copyTextToClipboard(link);
                  setToastMsg(ok ? dict.pcLinkCopied : link);
                }}
                className="flex items-center gap-1.5 px-3.5 h-9 rounded-full bg-gray-800 border border-gray-700 text-xs font-semibold text-amber-400 hover:bg-gray-700 transition"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{dict.ppShare}</span>
              </button>
            </div>
            {(() => {
              const target: any = rawPosts.find((x: any) => String(x.id) === String(postPageId));
              const pp: any =
                target &&
                (posts.find((x: any) => x.id === target.id) ||
                  (target.thread_id && posts.some((x: any) => x.thread_id === target.thread_id) ? target : null));
              if (!pp) {
                return (
                  <p className="text-sm text-gray-400 py-8 text-center">
                    {rawPosts.length === 0 ? '…' : dict.ppNotFound}
                  </p>
                );
              }
              const parts: any[] = pp.thread_id
                ? rawPosts
                    .filter((x: any) => x.thread_id === pp.thread_id)
                    .sort((a: any, b: any) => Number(a.thread_pos) - Number(b.thread_pos))
                : [pp];
              return (
                parts.length > 1 ? (
                  <div className="space-y-0">
                    <div className="flex items-center gap-2 px-1 pb-2">
                      <span className="text-xs font-bold px-3 py-1 rounded-full bg-amber-500 text-gray-950">
                        {dict.rzTitle} · {parts.length} {dict.rzCount}
                      </span>
                    </div>
                    {parts.map((pt: any, i: number) => (
                      <div key={pt.id}>
                        {i > 0 && <div className="mx-auto w-0 h-4 border-s-2 border-dashed border-amber-500/60" aria-hidden="true" />}
                        <div className="relative bg-gray-900 border border-amber-500/30 rounded-2xl px-4 shadow-sm">
                          <span className="absolute -top-2.5 end-4 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500 text-gray-950">
                            {i + 1}/{parts.length}
                          </span>
                          {renderPostCard(pt)}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="bg-gray-900 border border-gray-800 rounded-2xl px-4">{renderPostCard(parts[0])}</div>
                )
              );
            })()}
          </section>
        )}

        {activeSection === 'blocked' && (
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
        {activeSection === 'prefs' && (() => {
          const setP = (patch: Partial<Prefs>) => setPrefs((p) => ({ ...p, ...patch }));
          const titles: Record<string, string> = {
            account: dict.stAccount,
            content: dict.stContent,
            bijare: dict.stBijare,
            notifs: dict.stNotif,
            lang: dict.sbLangTranslate,
          };
          const subs: Record<string, string> = {
            account: dict.stAccSub,
            content: dict.stContentSub,
            bijare: dict.stBijareHint,
            notifs: dict.stNotifSub,
            lang: dict.stLangSub,
          };
          const card = 'bg-gray-900 border border-gray-800 rounded-2xl px-4 py-1';
          const head = (t: string) => (
            <h3 className="text-xs font-bold uppercase tracking-wide text-gray-400 px-1 pt-2 pb-1">{t}</h3>
          );
          const row = (key: string, label: string, hint: string | null, control: any) => (
            <div key={key} className="flex items-center justify-between gap-3 py-3 border-t border-gray-800 first:border-t-0">
              <div className="min-w-0">
                <p className="text-sm font-medium text-white">{label}</p>
                {hint && <p className="text-xs text-gray-400 mt-0.5">{hint}</p>}
              </div>
              <div className="shrink-0">{control}</div>
            </div>
          );
          const profOf = (id: string) => (allProfiles || []).find((x: any) => String(x.id) === String(id));
          const profCard = (pr: any, action: any) => (
            <div key={pr.id} className="flex items-center gap-3 py-2.5 border-t border-gray-800 first:border-t-0">
              <button
                type="button"
                onClick={() => openHandleProfile('@' + String(pr.username || '').replace(/^@+/, ''), pr.full_name || pr.username)}
                className="flex items-center gap-3 min-w-0 flex-1 text-start"
              >
                {pr.avatar_url ? (
                  <img src={pr.avatar_url} alt="" className="w-10 h-10 rounded-full object-cover shrink-0" />
                ) : (
                  <span
                    className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center text-sm font-bold text-white"
                    style={{ background: 'linear-gradient(135deg,#F59E0B,#EA580C)' }}
                  >
                    {String(pr.full_name || pr.username || 'U').charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-white truncate" dir="auto">{pr.full_name || pr.username}</span>
                  <span className="block text-xs text-gray-400 truncate">@{String(pr.username || '').replace(/^@+/, '')}</span>
                </span>
              </button>
              {action}
            </div>
          );
          const provider = String((user as any)?.app_metadata?.provider || 'email');
          const canPassword = provider === 'email';
          const addMuted = () => {
            const w = mutedInput.trim().toLowerCase().slice(0, 40);
            if (!w || prefs.mutedWords.includes(w) || prefs.mutedWords.length >= 30) return;
            setP({ mutedWords: [...prefs.mutedWords, w] });
            setMutedInput('');
          };
          const q = favQuery.trim().toLowerCase().replace(/^@+/, '');
          const searchResults = q
            ? (allProfiles || [])
                .filter((x: any) => {
                  const id = String(x.id);
                  if (id === String(user?.id) || favoriteIds.includes(id) || modUserHidden(id)) return false;
                  return (
                    String(x.username || '').toLowerCase().replace(/^@+/, '').includes(q) ||
                    String(x.full_name || '').toLowerCase().includes(q)
                  );
                })
                .slice(0, 8)
            : [];
          const followedIds = follows
            .filter((f: any) => String(f.follower_id) === String(user?.id))
            .map((f: any) => String(f.following_id));
          const suggestions = q
            ? []
            : followedIds
                .filter((id) => !favoriteIds.includes(id) && !modUserHidden(id))
                .map((id) => profOf(id))
                .filter(Boolean)
                .slice(0, 6);
          return (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => (prefsPage === 'bijare' ? setPrefsPage('content') : setActiveSection('feed'))}
                  className="p-2 rounded-full bg-gray-800 text-gray-200 hover:bg-gray-700 transition"
                  aria-label={dict.modBack}
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-amber-400">{titles[prefsPage]}</h2>
                  <p className="text-xs text-gray-400 truncate">{subs[prefsPage]}</p>
                </div>
              </div>

              {prefsPage === 'account' && (
                <>
                  {head(dict.stIdentity)}
                  <div className={card}>
                    {row('prof', profile?.full_name || getUsername(user), myHandle, (
                      <button
                        type="button"
                        onClick={() => {
                          setViewedAuthor(null);
                          setActiveSection('profile');
                          setIsEditingProfile(true);
                        }}
                        className="px-3.5 h-9 rounded-full bg-gray-800 border border-gray-700 text-xs font-semibold text-amber-400 hover:bg-gray-700 transition"
                      >
                        {dict.stEditProfile}
                      </button>
                    ))}
                  </div>

                  {head(dict.stLogin)}
                  <div className={card}>
                    {row('uname', dict.stUsername, `${myHandle} · ${dict.stUsernameHint}`, (
                      <button
                        type="button"
                        onClick={openUsernameChange}
                        className="px-3.5 h-9 rounded-full bg-gray-800 border border-gray-700 text-xs font-semibold text-amber-400 hover:bg-gray-700 transition"
                      >
                        {dict.stUsernameChange}
                      </button>
                    ))}
                    {row('email', dict.stEmail, String(user?.email || ''), canPassword ? (
                      <button
                        type="button"
                        onClick={() => setEmOpen((v) => !v)}
                        className="px-3.5 h-9 rounded-full bg-gray-800 border border-gray-700 text-xs font-semibold text-amber-400 hover:bg-gray-700 transition"
                      >
                        {dict.stEmailChange}
                      </button>
                    ) : null)}
                    {canPassword && emOpen && (
                      <div className="py-3 border-t border-gray-800 space-y-2">
                        <input
                          type="email"
                          value={emNew}
                          onChange={(e) => setEmNew(e.target.value)}
                          placeholder={dict.stEmailNew}
                          autoComplete="email"
                          dir="ltr"
                          className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
                        />
                        <PwField value={emPass} onChange={setEmPass} placeholder={dict.stPassCur} autoComplete="current-password" className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500" showLabel={dict.pwShow} hideLabel={dict.pwHide} />
                        <p className="text-xs text-gray-400">{dict.stEmailHint}</p>
                        <button
                          type="button"
                          disabled={emBusy || !emNew || !emPass}
                          onClick={changeEmail}
                          className="px-4 h-9 rounded-full bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-gray-950 text-xs font-semibold transition"
                        >
                          {emBusy ? '...' : dict.save}
                        </button>
                      </div>
                    )}
                    {row('prov', dict.stProvider, null, (
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-gray-800 text-gray-300 capitalize">{provider}</span>
                    ))}
                    {canPassword && (
                      <div className="py-3 border-t border-gray-800 space-y-2">
                        <p className="text-sm font-medium text-white">{dict.stPassword}</p>
                        <PwField value={pwCur} onChange={setPwCur} placeholder={dict.stPassCur} autoComplete="current-password" className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500" showLabel={dict.pwShow} hideLabel={dict.pwHide} />
                        <button
                          type="button"
                          onClick={() => sendResetEmail(String(user?.email || ''))}
                          className="text-xs font-semibold text-amber-500 hover:underline"
                        >
                          {dict.stForgot}
                        </button>
                        <PwField value={pwNew} onChange={setPwNew} placeholder={dict.stPass1} autoComplete="new-password" className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500" showLabel={dict.pwShow} hideLabel={dict.pwHide} />
                        <PwField value={pwNew2} onChange={setPwNew2} placeholder={dict.stPass2} autoComplete="new-password" className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500" showLabel={dict.pwShow} hideLabel={dict.pwHide} />
                        <button
                          type="button"
                          disabled={pwBusy || !pwNew || !pwCur}
                          onClick={changePassword}
                          className="px-4 h-9 rounded-full bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-gray-950 text-xs font-semibold transition"
                        >
                          {pwBusy ? '...' : dict.save}
                        </button>
                      </div>
                    )}
                    {row('soall', dict.stSignOutAll, dict.stSignOutAllHint, (
                      <button
                        type="button"
                        onClick={signOutEverywhere}
                        className="px-3.5 h-9 rounded-full bg-red-950/40 border border-red-500/30 text-xs font-semibold text-red-400 hover:bg-red-950/60 transition"
                      >
                        <LogOut className="w-4 h-4" />
                      </button>
                    ))}
                  </div>

                  {head(dict.stMyData)}
                  <div className={card}>
                    {row('dl', dict.stDownload, dict.stDownloadHint, (
                      <button
                        type="button"
                        onClick={exportMyData}
                        className="px-3.5 h-9 rounded-full bg-gray-800 border border-gray-700 text-xs font-semibold text-amber-400 hover:bg-gray-700 transition"
                      >
                        {dict.stDaxe}
                      </button>
                    ))}
                    {row('blk', dict.sbBlocked, null, (
                      <button
                        type="button"
                        onClick={() => setActiveSection('blocked')}
                        className="p-2 rounded-full bg-gray-800 text-amber-400 hover:bg-gray-700 transition"
                        aria-label={dict.sbBlocked}
                      >
                        <Ban className="w-4 h-4" />
                      </button>
                    ))}
                  </div>

                  {head(dict.stApp)}
                  <div className="bg-gray-900 border border-gray-800 rounded-2xl px-4 py-1">
                    {row('app', dict.stApp, dict.stAppHint, (
                      <a
                        href="/app"
                        className="px-3.5 h-9 inline-flex items-center rounded-full bg-gray-800 border border-gray-700 text-xs font-semibold text-amber-400 hover:bg-gray-700 transition"
                      >
                        {dict.stAppOpen}
                      </a>
                    ))}
                    {row('help', dict.stHelp, dict.stHelpHint, (
                      <a
                        href="/help"
                        className="px-3.5 h-9 inline-flex items-center rounded-full bg-gray-800 border border-gray-700 text-xs font-semibold text-amber-400 hover:bg-gray-700 transition"
                      >
                        {dict.stAppOpen}
                      </a>
                    ))}
                  </div>

                  {head(dict.stDanger)}
                  <div className="bg-gray-900 border border-red-500/30 rounded-2xl px-4 py-1">
                    {row('deact', dict.stDeactivate, dict.stDeactivateHint, (
                      <button
                        type="button"
                        onClick={() => setDzMode('deactivate')}
                        className="px-3.5 h-9 rounded-full bg-gray-800 border border-gray-700 text-xs font-semibold text-amber-400 hover:bg-gray-700 transition"
                      >
                        {dict.stHideConfirm}
                      </button>
                    ))}
                    {row('del', dict.stDelete, null, (
                      <button
                        type="button"
                        onClick={() => setDzMode('delete')}
                        className="px-3.5 h-9 rounded-full bg-red-950/40 border border-red-500/30 text-xs font-semibold text-red-400 hover:bg-red-950/60 transition"
                      >
                        {dict.stDeleteConfirm}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {prefsPage === 'lang' && (
                <>
                  {head(dict.stSysDialect)}
                  <div className={`${card} py-3 space-y-2`}>
                    <p className="text-xs text-gray-400">{dict.stSysDialectHint}</p>
                    <PcSeg
                      value={lang}
                      onChange={(v) => changeLanguage(v as 'ku' | 'so')}
                      options={[
                        { v: 'ku', label: dict.pcLangKu },
                        { v: 'so', label: dict.pcLangSo },
                      ]}
                    />
                  </div>
                  {head(dict.stScript)}
                  <div className={`${card} py-3 space-y-2`}>
                    <p className="text-xs text-gray-400">{dict.stScriptHint}</p>
                    <PcSeg
                      value={prefs.script}
                      onChange={(v) => setP({ script: v as any })}
                      options={[
                        { v: 'off', label: dict.stScriptOff },
                        { v: 'latin', label: dict.stScriptLatin },
                        { v: 'arabic', label: dict.stScriptArabic },
                      ]}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setWnOpen(true)}
                    className="w-full flex items-center gap-3 bg-gray-900 border border-amber-500/40 rounded-2xl px-4 py-3 text-start hover:bg-gray-800 transition"
                  >
                    <span className="w-8 h-8 rounded-full bg-amber-400 flex items-center justify-center shrink-0">
                      <RIcon name="sun" className="w-[18px] h-[18px]" />
                    </span>
                    <span className="text-sm font-semibold text-gray-100 min-w-0 truncate">{dict.wnRow}</span>
                  </button>
                </>
              )}

              {prefsPage === 'content' && (
                <>
                  <button
                    type="button"
                    onClick={() => setPrefsPage('bijare')}
                    className="w-full flex items-center gap-3 bg-gray-900 border border-amber-500/40 rounded-2xl px-4 py-3.5 text-start hover:bg-gray-800 transition"
                  >
                    <Star className="w-5 h-5 text-amber-500 fill-amber-500 shrink-0" />
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-bold text-white">{dict.stBijare}</span>
                      <span className="block text-xs text-gray-400">
                        {favoriteIds.length}/{MAX_FAVORITES} {dict.stBijareUnit}
                      </span>
                    </span>
                    <span className="text-amber-500 text-lg" aria-hidden="true">›</span>
                  </button>

                  <div className={card}>
                    {row('dia', dict.stDialect, null, (
                      <PcSeg
                        value={prefs.dialect}
                        onChange={(v) => setP({ dialect: v as any })}
                        options={[
                          { v: 'all', label: dict.stAll },
                          { v: 'ku', label: dict.pcLangKu },
                          { v: 'so', label: dict.pcLangSo },
                        ]}
                      />
                    ))}
                    {row('home', dict.stHomeTab, null, (
                      <PcSeg
                        value={prefs.homeTab}
                        onChange={(v) => setP({ homeTab: v as any })}
                        options={[
                          { v: 'all', label: dict.stAll },
                          { v: 'following', label: dict.followingTab || 'Şopandî' },
                        ]}
                      />
                    ))}
                    {row('font', dict.stFontSize, null, (
                      <PcSeg
                        value={prefs.fontSize}
                        onChange={(v) => setP({ fontSize: v as any })}
                        options={[
                          { v: 'sm', label: dict.stSmall },
                          { v: 'md', label: dict.stMid },
                          { v: 'lg', label: dict.stLarge },
                        ]}
                      />
                    ))}
                    {row('links', dict.stHideLinks, null, (
                      <PcToggle on={prefs.hideLinks} onChange={(v) => setP({ hideLinks: v })} label={dict.stHideLinks} />
                    ))}
                    {row('bots', dict.stHideBots, null, (
                      <PcToggle on={prefs.hideBots} onChange={(v) => setP({ hideBots: v })} label={dict.stHideBots} />
                    ))}
                  </div>

                  {head(dict.stInterests)}
                  <div className={`${card} py-3 space-y-3`}>
                    <p className="text-xs text-gray-400">{dict.stInterestsHint}</p>
                    <div className="flex flex-wrap gap-2">
                      {INTERESTS.map((it) => {
                        const on = prefs.interests.includes(it.id);
                        return (
                          <button
                            key={it.id}
                            type="button"
                            onClick={() =>
                              setP({
                                interests: on ? prefs.interests.filter((x) => x !== it.id) : [...prefs.interests, it.id],
                              })
                            }
                            aria-pressed={on}
                            className={`px-3 h-9 rounded-full border text-xs font-semibold transition ${
                              on
                                ? 'bg-amber-500 border-amber-500 text-gray-950'
                                : 'bg-gray-950 border-gray-700 text-gray-200 hover:border-amber-500'
                            }`}
                          >
                            {lang === 'so' ? it.so : it.ku}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {head(dict.stMuted)}
                  <div className={`${card} py-3 space-y-3`}>
                    <p className="text-xs text-gray-400">{dict.stMutedHint}</p>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={mutedInput}
                        onChange={(e) => setMutedInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addMuted();
                          }
                        }}
                        placeholder={dict.stMutedAdd}
                        dir="auto"
                        className="flex-1 min-w-0 bg-gray-950 border border-gray-800 rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
                      />
                      <button
                        type="button"
                        onClick={addMuted}
                        className="px-4 h-10 rounded-full bg-amber-500 hover:bg-amber-400 text-gray-950 text-xs font-semibold transition shrink-0"
                      >
                        {dict.stAdd}
                      </button>
                    </div>
                    {prefs.mutedWords.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {prefs.mutedWords.map((w) => (
                          <span key={w} className="inline-flex items-center gap-1.5 ps-3 pe-1.5 py-1 rounded-full bg-gray-800 text-xs text-gray-200">
                            <span dir="auto">{w}</span>
                            <button
                              type="button"
                              onClick={() => setP({ mutedWords: prefs.mutedWords.filter((x) => x !== w) })}
                              className="p-0.5 rounded-full hover:bg-gray-700 text-gray-400"
                              aria-label={dict.stRemove}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}

              {prefsPage === 'bijare' && (
                <>
                  <div className="bg-gray-900 border border-gray-800 rounded-2xl px-4 py-3 space-y-3">
                    <input
                      type="text"
                      value={favQuery}
                      onChange={(e) => setFavQuery(e.target.value)}
                      placeholder={dict.stBijareSearch}
                      dir="auto"
                      className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
                    />
                    {searchResults.map((pr: any) =>
                      profCard(
                        pr,
                        <button
                          type="button"
                          onClick={() => handleToggleFavorite(String(pr.id))}
                          className="px-3.5 h-9 rounded-full bg-amber-500 hover:bg-amber-400 text-gray-950 text-xs font-semibold transition shrink-0"
                        >
                          {dict.stAdd}
                        </button>
                      )
                    )}
                  </div>

                  <div className={card}>
                    {favoriteIds.length === 0 ? (
                      <p className="text-sm text-gray-400 py-4 text-center">{dict.stBijareEmpty}</p>
                    ) : (
                      [...favoriteIds].reverse().map((id) => {
                        const pr: any = profOf(id);
                        if (!pr) return null;
                        return profCard(
                          pr,
                          <button
                            type="button"
                            onClick={() => handleToggleFavorite(id)}
                            className="p-2 rounded-full hover:bg-gray-800 transition shrink-0"
                            aria-label={dict.stRemove}
                            title={dict.stRemove}
                          >
                            <Star className="w-5 h-5 text-amber-500 fill-amber-500" />
                          </button>
                        );
                      })
                    )}
                  </div>
                  <p className="text-xs text-gray-500 px-1">
                    {favoriteIds.length}/{MAX_FAVORITES} {dict.stBijareUnit}
                  </p>

                  {suggestions.length > 0 && (
                    <>
                      {head(dict.stBijareSug)}
                      <div className={card}>
                        {suggestions.map((pr: any) =>
                          profCard(
                            pr,
                            <button
                              type="button"
                              onClick={() => handleToggleFavorite(String(pr.id))}
                              className="px-3.5 h-9 rounded-full bg-gray-800 border border-gray-700 text-xs font-semibold text-amber-400 hover:bg-gray-700 transition shrink-0"
                            >
                              {dict.stAdd}
                            </button>
                          )
                        )}
                      </div>
                    </>
                  )}
                </>
              )}

              {prefsPage === 'notifs' && (
                <>
                  <p className="text-xs text-gray-400 px-1">{dict.stNHint}</p>
                  {head(dict.stNWhat)}
                  <div className={card}>
                    {row('nl', dict.stNLike, null, <PcToggle on={prefs.nLike} onChange={(v) => setP({ nLike: v })} label={dict.stNLike} />)}
                    {row('nc', dict.stNComment, null, <PcToggle on={prefs.nComment} onChange={(v) => setP({ nComment: v })} label={dict.stNComment} />)}
                    {row('nr', dict.stNRepost, null, <PcToggle on={prefs.nRepost} onChange={(v) => setP({ nRepost: v })} label={dict.stNRepost} />)}
                    {row('nf', dict.stNFollow, null, <PcToggle on={prefs.nFollow} onChange={(v) => setP({ nFollow: v })} label={dict.stNFollow} />)}
                    {row('nm', dict.stNMention, null, <PcToggle on={prefs.nMention} onChange={(v) => setP({ nMention: v })} label={dict.stNMention} />)}
                  </div>
                  {head(dict.stNHow)}
                  <div className={card}>
                    {row('inapp', dict.notificationsTitle, null, <PcToggle on={true} onChange={() => {}} label="in-app" />)}
                    {row('nsound', dict.stNSound, null, <PcToggle on={prefs.nSound !== false} onChange={(v) => setP({ nSound: v })} label={dict.stNSound} />)}
                    {row('push', dict.stNPush, pushState === 'denied' ? dict.stPushDenied : null, (
                      pushState === 'unsupported' || pushState === 'denied' ? (
                        <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-gray-800 text-gray-400">
                          {pushState === 'denied' ? dict.stPushBlocked : dict.stSoon}
                        </span>
                      ) : (
                        <PcToggle on={pushState === 'on'} onChange={(v) => togglePush(v)} label={dict.stNPush} />
                      )
                    ))}
                    {row('digest', dict.regDigest, null, (
                      <PcToggle on={digestOn} onChange={(v) => toggleDigest(v)} label={dict.regDigest} />
                    ))}
                  </div>
                </>
              )}
            </section>
          );
        })()}

        {activeSection === 'settings' && (
          <section className="bg-gray-900 border border-gray-800 rounded-2xl p-5 space-y-4 shadow-lg">
            <h2 className="text-base font-bold text-amber-400">
              {dict.settingsTitle}
            </h2>
            <div className="flex items-center justify-between pt-2 border-t border-gray-800">
              <div>
                <p className="text-sm font-medium text-white">
                  {dict.interfaceLangLabel}
                </p>
                <p className="text-xs text-gray-400">
                  {dict.interfaceLangDesc}
                </p>
              </div>
              <button
                type="button"
                onClick={() => changeLanguage(lang === 'ku' ? 'so' : 'ku')}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 text-xs text-amber-400 rounded-xl transition"
              >
                <RIcon name="alphabet" className="w-4 h-4" />
                <span>{dict.switchLang}</span>
              </button>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-gray-800">
              <div>
                <p className="text-sm font-medium text-white">
                  {dict.themeLabel}
                </p>
                <p className="text-xs text-gray-400">
                  {dict.themeDesc}
                </p>
              </div>
              <button
                type="button"
                onClick={() => applyTheme(theme === 'dark' ? 'light' : 'dark')}
                aria-pressed={theme === 'light'}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 text-xs text-amber-400 rounded-xl transition"
              >
                {theme === 'dark' ? (
                  <Sun className="w-3.5 h-3.5" />
                ) : (
                  <Moon className="w-3.5 h-3.5" />
                )}
                <span>{theme === 'dark' ? dict.themeLight : dict.themeDark}</span>
              </button>
            </div>
          </section>
        )}
      </div>
    
      {verInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60" onClick={() => setVerInfo(null)}>
          <div className="w-full max-w-xs rounded-2xl bg-gray-900 border border-gray-700 p-5 text-center space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-center"><PcVerifiedIcon className="w-10 h-10" /></div>
            <p className="text-sm text-gray-100" dir="auto">{verInfo === 'official' ? dict.verInfoOfficial : verInfo === 'founder' ? dict.verInfoFounder : dict.verInfoVerified}</p>
            <button type="button" onClick={() => setVerInfo(null)} className="px-5 h-9 rounded-full bg-amber-400 text-gray-900 text-sm font-bold">{dict.verInfoClose}</button>
          </div>
        </div>
      )}

      {reportTarget && (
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
                <p className="text-xs text-gray-400">{dict.modReportDanger}</p>
                <div className="space-y-1">
                  {[
                    ['abuse', dict.modRsAbuse],
                    ['hate', dict.modRsHate],
                    ['violence', dict.modRsViolence],
                    ['inappropriate', dict.modRsInappropriate],
                    ['child_safety', dict.modRsChild],
                    ['self_harm', dict.modRsSelfHarm],
                    ['spam', dict.modRsSpam],
                    ['illegal', dict.modRsIllegal],
                    ['impersonation', dict.modRsImpersonation],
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
                      <span>
                        {String(label).split(/(\([^)]*\))/).map((part, pi) =>
                          part.startsWith('(') ? (
                            <span key={pi} className="text-xs text-gray-400">{part}</span>
                          ) : (
                            part
                          )
                        )}
                      </span>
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

      {['feed', 'profile', 'bookmarks'].includes(activeSection) && !showAuthModal && !isSidebarOpen && !composerOpen && !typing && (
        <button
          type="button"
          onClick={openComposer}
          aria-label="Write"
          title={dict.publish}
          className="fixed z-30 right-3 transition active:scale-95 hover:scale-105 drop-shadow-md opacity-90"
          style={{ bottom: 'calc(env(safe-area-inset-bottom) + 68px)' }}
        >
          <PcSunPen className="w-[46px] h-[46px]" />
        </button>
      )}

      {/* Fixed Bottom Navigation Bar */}
      <nav
        aria-label={dict.mainFeed}
        className={`fixed bottom-0 inset-x-0 z-40 bg-gray-900/95 backdrop-blur border-t border-gray-800 ${composerOpen ? 'hidden' : ''}`}
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="max-w-2xl mx-auto grid grid-cols-3 items-center h-14 px-2">
          <button
            type="button"
            onClick={() => {
              if (!user) {
                setShowAuthModal(true);
                return;
              }
              openNotifications();
            }}
            data-rupel-bell="1"
            className="relative flex flex-col w-full items-center justify-center gap-0.5 py-1 text-gray-400 hover:text-amber-400 transition"
          >
            <span className="relative inline-flex items-center justify-center text-base">
              <RIcon name="bell" className="w-6 h-6" />
              {user && unreadNotifCount > 0 && (
                <span className="ms-1 px-1.5 py-0.2 bg-amber-400 text-gray-950 rounded-full text-[10px] font-bold">
                  {unreadNotifCount}
                </span>
              )}
            </span>
            <span className="text-[11px] font-medium truncate max-w-[92px]">{dict.notificationsTitle}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setViewedAuthor(null);
              setActiveSection('feed');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`flex flex-col w-full items-center justify-center gap-0.5 py-1 transition ${
              activeSection === 'feed' && !viewedAuthor ? 'text-amber-400' : 'text-gray-400 hover:text-amber-400'
            }`}
          >
            <span className="relative inline-flex flex-col items-center">
              <RIcon name="home" className="w-6 h-6" active={activeSection === 'feed' && !viewedAuthor} />
            </span>
            <span className="text-[11px] font-medium truncate max-w-[92px]">{dict.mainFeed}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSuggestedModal(true)}
            className="flex flex-col w-full items-center justify-center gap-0.5 py-1 text-gray-400 hover:text-amber-400 transition"
          >
            <RIcon name="explore" className="w-6 h-6" />
            <span className="text-[11px] font-medium truncate max-w-[92px]">{dict.exploreNav}</span>
          </button>

        </div>
      </nav>

      {showCommunities && (
        <div className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-xs flex items-start justify-center p-3 sm:p-6 overflow-y-auto" onClick={() => setShowCommunities(false)}>
          <div className="w-full max-w-xl bg-gray-900 border border-gray-800 rounded-2xl p-4 space-y-3 mt-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-amber-400">{dict.comTitle}</h2>
              <button type="button" onClick={() => setShowCommunities(false)} className="p-2 rounded-full bg-gray-800 text-gray-300 hover:bg-gray-700" aria-label="close">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-gray-400">{dict.comHint}</p>
            <input
              type="text"
              value={comQuery}
              onChange={(e) => setComQuery(e.target.value)}
              placeholder={dict.comSearch}
              dir="auto"
              className="w-full bg-gray-950 border border-gray-800 focus:border-amber-400 rounded-xl px-3.5 py-2 text-sm text-white placeholder-gray-500 focus:outline-none"
            />
            {communities.length === 0 && <p className="text-sm text-gray-400 py-6 text-center">…</p>}
            {(['city', 'abroad', 'topic'] as const).map((kind) => {
              const q = comQuery.trim().toLowerCase();
              const rows = communities.filter(
                (c) => c.kind === kind && (!q || String(c.name_ku).toLowerCase().includes(q) || String(c.name_so).includes(q) || String(c.slug).includes(q))
              );
              if (!rows.length) return null;
              return (
                <div key={kind} className="space-y-1.5">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-gray-400 pt-1">{kind === 'city' ? dict.comKindCity : kind === 'abroad' ? dict.comKindAbroad : dict.comKindTopic}</h3>
                  {rows.map((c) => (
                    <div key={c.slug} className="flex items-center gap-2 p-2.5 rounded-xl bg-gray-950 border border-gray-800">
                      <button type="button" onClick={() => openCommunity(c.slug)} className="flex items-center gap-3 min-w-0 flex-1 text-start">
                        <span className="text-2xl shrink-0">{c.emoji}</span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-white truncate" dir="auto">{lang === 'so' ? c.name_so : c.name_ku}</span>
                          <span className="block text-xs text-gray-400">#{c.slug} · {Number(c.members)} {dict.comMembers}</span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCommunity(c.slug, !!c.joined)}
                        className={`shrink-0 px-3.5 h-8 rounded-full text-xs font-semibold transition ${c.joined ? 'bg-gray-800 border border-gray-700 text-gray-200' : 'bg-amber-500 text-gray-950 hover:bg-amber-400'}`}
                      >
                        {c.joined ? dict.comLeave : dict.comJoin}
                      </button>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Comprehensive Search Modal */}
      {showSearchModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-start justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="w-full max-w-xl bg-gray-900 border border-gray-800 rounded-2xl p-4 space-y-4 mt-4">
            <div className="flex items-center gap-2">
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (selectedTag) setSelectedTag('');
                }}
                placeholder={dict.searchPlaceholder}
                className="flex-1 bg-gray-950 border border-gray-800 focus:border-amber-400 rounded-xl px-3.5 py-2 text-sm text-white placeholder-gray-500 focus:outline-none"
              />
              {(searchQuery || selectedTag) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedTag('');
                  }}
                  className="px-2.5 py-2 text-xs text-gray-400 hover:text-white bg-gray-800 rounded-xl"
                >
                  ✕
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowSearchModal(false)}
                className="px-3 py-2 text-xs font-semibold bg-amber-400 text-gray-950 rounded-xl"
              >
                {dict.cancel}
              </button>
            </div>

            {!rsQ && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-amber-400">{dict.searchTrending}</div>
                {rsTrending.length === 0 ? (
                  <div className="text-center text-xs text-gray-400 py-6">{dict.searchHint}</div>
                ) : (
                  <div className="space-y-1.5">
                    {rsTrending.map(([tag, count], i) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          setSelectedTag(tag);
                          setSearchQuery('#' + tag);
                          setSearchTab('all');
                        }}
                        className="w-full flex items-center justify-between p-2.5 rounded-xl bg-gray-950 border border-gray-800 hover:border-amber-400/40 text-left"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="text-xs text-gray-400 w-5 shrink-0">{i + 1}</span>
                          <span className="text-sm font-semibold text-amber-400 truncate">#{tag}</span>
                        </span>
                        <span className="text-xs text-gray-400 shrink-0">
                          {count} {dict.searchPostWord}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {rsQ && (
              <div className="flex gap-1.5 border-b border-gray-800 pb-2 text-xs overflow-x-auto">
                {(['all', 'people', 'posts', 'tags'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setSearchTab(tab)}
                    className={`px-3 py-1 rounded-lg font-medium whitespace-nowrap ${
                      searchTab === tab ? 'bg-amber-400 text-gray-950' : 'bg-gray-950 text-gray-400 hover:text-white'
                    }`}
                  >
                    {tab === 'all'
                      ? dict.searchTabAll
                      : tab === 'people'
                      ? `${dict.searchTabPeople} (${rsPeopleResults.length})`
                      : tab === 'posts'
                      ? `${dict.searchTabPosts} (${rsPostResults.length})`
                      : `${dict.searchTabTags} (${rsTagResults.length})`}
                  </button>
                ))}
              </div>
            )}

            {rsQ && (
              <div className="max-h-[55vh] overflow-y-auto space-y-4">
                {rsNothing && (
                  <div className="text-center text-xs text-gray-400 py-6">{dict.searchNoResults}</div>
                )}

                {(rsOnAll || searchTab === 'people') && rsPeopleShown.length > 0 && (
                  <div className="space-y-1.5">
                    {rsOnAll && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-gray-400">{dict.searchPeopleTitle}</span>
                        {rsPeopleResults.length > rsPeopleShown.length && (
                          <button type="button" onClick={() => setSearchTab('people')} className="text-amber-400">
                            {dict.searchMore} →
                          </button>
                        )}
                      </div>
                    )}
                    {rsPeopleShown.map((prof: any) => {
                      const uname = rsHandle(prof.username);
                      const shown = prof.full_name || uname;
                      return (
                        <button
                          key={prof.id || uname}
                          type="button"
                          onClick={() => {
                            setSearchQuery('');
                            setSelectedTag('');
                            setShowSearchModal(false);
                            openHandleProfile('@' + uname, shown);
                          }}
                          className="w-full flex items-center gap-3 p-2.5 rounded-xl bg-gray-950 border border-gray-800 hover:border-amber-400/40 text-left"
                        >
                          {prof.avatar_url ? (
                            <img src={prof.avatar_url} alt={shown} className="w-9 h-9 rounded-full object-cover shrink-0" />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-gray-800 text-amber-400 flex items-center justify-center text-sm font-bold shrink-0">
                              {String(shown).charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-semibold text-white truncate">{shown}</div>
                            <div className="text-xs text-gray-400 truncate">@{uname}</div>
                          </div>
                          <span className="text-xs text-amber-400">→</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {(rsOnAll || searchTab === 'tags') && rsTagsShown.length > 0 && (
                  <div className="space-y-1.5">
                    {rsOnAll && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-gray-400">{dict.searchTagsTitle}</span>
                        {rsTagResults.length > rsTagsShown.length && (
                          <button type="button" onClick={() => setSearchTab('tags')} className="text-amber-400">
                            {dict.searchMore} →
                          </button>
                        )}
                      </div>
                    )}
                    {rsTagsShown.map(([tag, count]) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          setSelectedTag(tag);
                          setSearchQuery('#' + tag);
                          setSearchTab('all');
                        }}
                        className="w-full flex items-center justify-between p-2.5 rounded-xl bg-gray-950 border border-gray-800 hover:border-amber-400/40 text-left"
                      >
                        <span className="text-sm font-semibold text-amber-400 truncate">#{tag}</span>
                        <span className="text-xs text-gray-400 shrink-0">
                          {count} {dict.searchPostWord}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {(rsOnAll || searchTab === 'posts') && rsPostsShown.length > 0 && (
                  <div className="space-y-2">
                    {rsOnAll && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-gray-400">
                          {dict.searchPostsTitle} ({rsPostResults.length})
                        </span>
                        {rsPostResults.length > rsPostsShown.length && (
                          <button type="button" onClick={() => setSearchTab('posts')} className="text-amber-400">
                            {dict.searchMore} →
                          </button>
                        )}
                      </div>
                    )}
                    {rsPostsShown.map((post: any) => {
                      const ph = rsHandle(post.author_handle);
                      return (
                        <div
                          key={post.id}
                          onClick={() => openPostPage(post.id)}
                          className="p-3 rounded-xl bg-gray-950 border border-gray-800 hover:border-amber-400/40 cursor-pointer space-y-1"
                        >
                          <div className="flex items-center gap-1.5 text-xs min-w-0">
                            {post.author_name && (
                              <span className="font-semibold text-white truncate">{post.author_name}</span>
                            )}
                            {ph && <span className="text-amber-400 shrink-0">@{ph}</span>}
                          </div>
                          <p className="text-sm text-gray-200 line-clamp-3 break-words">
                            {rsSnippet(stripSong(post.content_ku || post.content || ''), rsQn)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Post view window (opened from search) */}
      {searchViewPostId !== null && (() => {
        const vp = posts.find((x: any) => x.id === searchViewPostId);
        if (!vp) return null;
        return (
          <div
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-start justify-center p-3 sm:p-6 overflow-y-auto"
            onClick={() => setSearchViewPostId(null)}
          >
            <div
              className="w-full max-w-xl bg-gray-900 border border-gray-800 rounded-2xl px-4 pb-2 pt-3 mt-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setSearchViewPostId(null)}
                  className="px-2.5 py-1 text-xs text-gray-400 hover:text-white bg-gray-800 rounded-lg"
                >
                  ✕
                </button>
              </div>
              {renderPostCard(vp)}
            </div>
          </div>
        );
      })()}

      {/* Likers window (who liked a post) */}
      {likersPostId !== null && (() => {
        const lp = posts.find((x: any) => Number(x.id) === likersPostId);
        const namedCount = likersList.length;
        const older = Math.max(0, ((lp?.likes as number) || 0) - namedCount);
        return (
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50"
            onClick={() => setLikersPostId(null)}
          >
            <div
              className="bg-gray-900 border border-gray-800 rounded-2xl p-5 w-full max-w-sm shadow-2xl relative space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setLikersPostId(null)}
                className="absolute top-4 end-4 text-gray-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
              <h2 className="text-base font-bold text-amber-400 flex items-center gap-2">
                <Heart className="w-4 h-4" />
                <span>{dict.likersTitle}</span>
                <span className="text-xs text-gray-400 font-normal">{(lp?.likes as number) || 0}</span>
              </h2>
              {likersLoading ? (
                <p className="text-xs text-gray-400 py-4 text-center">…</p>
              ) : namedCount === 0 ? (
                <p className="text-xs text-gray-400 py-4 text-center">{dict.likersEmpty}</p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {likersList.map((lk: any) => {
                    const pr = ((allProfiles || []) as any[]).find((p: any) => String(p.id) === String(lk.user_id));
                    const uname = rsHandle(pr?.username);
                    const shown = pr?.full_name || uname || '…';
                    return (
                      <button
                        key={String(lk.user_id)}
                        type="button"
                        disabled={!uname}
                        onClick={() => {
                          setLikersPostId(null);
                          openHandleProfile('@' + uname, shown);
                        }}
                        className="w-full flex items-center gap-3 p-2.5 rounded-xl bg-gray-950 border border-gray-800 hover:border-amber-400/40 text-left"
                      >
                        {pr?.avatar_url ? (
                          <img src={pr.avatar_url} alt={shown} className="w-9 h-9 rounded-full object-cover shrink-0" />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-gray-800 text-amber-400 flex items-center justify-center text-sm font-bold shrink-0">
                            {String(shown).charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-white truncate">{shown}{uname && isBot('@' + uname) && <span className="ml-1.5 text-[10px] font-bold text-sky-300 border border-sky-300/50 rounded-full px-1.5 leading-4">🤖 {dict.botChip}</span>}</div>
                          {uname && <div className="text-xs text-gray-400 truncate">@{uname}</div>}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
              {older > 0 && (
                <p className="text-xs text-gray-500 text-center">
                  {dict.likersOlder}: {older}
                </p>
              )}
            </div>
          </div>
        );
      })()}

      {postCrop && (
        <PcCropModal
          file={postCrop.file}
          aspect={postCrop.aspect}
          outW={1400}
          title={dict.cpImage}
          saveLabel={dict.save}
          cancelLabel={dict.cancel}
          zoomLabel={dict.cropZoom}
          hint={dict.cropHint}
          onCancel={() => setPostCrop(null)}
          onDone={(f) => {
            setPostImageFile(f);
            setPostAspect(postCrop.aspect);
            setPostCrop(null);
          }}
        />
      )}

      {/* Welcome wizard (new members): one full-screen step at a time, every step can be skipped */}
      {wizOpen && user && (() => {
        const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
        const isIOS = /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1);
        const standalone = typeof window !== 'undefined' && ((navigator as any).standalone === true || window.matchMedia('(display-mode: standalone)').matches);
        const iosNeedsInstall = isIOS && !standalone;
        const total = emailLocked ? 3 : 4; // unconfirmed members cannot post yet: the hello-post step is left out
        const stepIds = emailLocked ? [0, 1, 3] : [0, 1, 2, 3];
        const nextId = (x: number) => (x + 1 === 2 && emailLocked ? 3 : x + 1);
        const pos = stepIds.indexOf(wizStep);
        const prim = 'flex-1 h-12 rounded-full bg-amber-500 text-gray-950 text-sm font-bold hover:bg-amber-400 transition disabled:opacity-50';
        const ghost = 'h-12 px-5 rounded-full bg-gray-800 text-gray-200 text-sm font-semibold hover:bg-gray-700 transition';
        if (emailLocked && !wizVerifySkip) {
          return (
            <div className="fixed inset-0 z-[65] bg-gray-950 flex flex-col" dir={lang === 'so' ? 'rtl' : 'ltr'}>
              <div className="flex-1 overflow-y-auto px-4 pt-8 pb-4 max-w-lg w-full mx-auto space-y-5">
                <div>
                  <h2 className="text-xl font-extrabold text-amber-400" dir="auto">{dict.evTitle}</h2>
                  <p className="text-sm text-gray-400 mt-1" dir="auto">{dict.wzVerifySub}</p>
                </div>
                <button type="button" disabled={evBusy} onClick={sendVerifyCode} className="w-full h-11 rounded-full bg-gray-800 text-gray-200 text-sm font-semibold hover:bg-gray-700 transition disabled:opacity-50">
                  {evOpen ? dict.evResend : dict.evSend}
                </button>
              </div>
              <div className="px-4 py-3 border-t border-gray-800">
                <div className="max-w-lg w-full mx-auto flex gap-2">
                  <button type="button" onClick={() => setWizVerifySkip(true)} className={ghost}>{dict.stSkip}</button>
                </div>
              </div>
            </div>
          );
        }
        const next = async () => {
          if (wizStep === 0) {
            setWizBusy(true);
            const patch: Record<string, any> = { id: user.id };
            if (wizName.trim()) patch.full_name = wizName.trim();
            if (avatarUrl) patch.avatar_url = avatarUrl;
            if (Object.keys(patch).length > 1) {
              await supabase.from('profiles').upsert(patch, { onConflict: 'id' });
              await fetchProfile();
            }
            setWizBusy(false);
          }
          if (wizStep >= 3) { closeWizard(); return; }
          setWizStep((x) => nextId(x));
        };
        const publish = async () => {
          if (!content.trim()) { setWizStep((x) => nextId(x)); return; }
          setWizBusy(true);
          await handlePost({ preventDefault() {} } as any);
          setWizBusy(false);
          setWizStep((x) => nextId(x));
        };
        return (
          <div className="fixed inset-0 z-[65] bg-gray-950 flex flex-col" dir={lang === 'so' ? 'rtl' : 'ltr'}>
            <div className="px-4 pt-4 pb-3 flex items-center justify-between max-w-lg w-full mx-auto">
              <div className="flex items-center gap-1.5">
                {Array.from({ length: total }).map((_, i) => (
                  <span key={i} className={'h-1.5 rounded-full transition-all ' + (i === pos ? 'w-6 bg-amber-500' : i < pos ? 'w-3 bg-amber-500/60' : 'w-3 bg-gray-700')} />
                ))}
              </div>
              <button type="button" onClick={closeWizard} aria-label="close" className="text-gray-400 hover:text-gray-200 p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 pb-4 max-w-lg w-full mx-auto">
              {wizStep === 0 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-xl font-extrabold text-amber-400" dir="auto">{dict.wzProfileTitle}</h2>
                    <p className="text-sm text-gray-400 mt-1" dir="auto">{dict.wzProfileSub}</p>
                  </div>
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-28 h-28 rounded-full overflow-hidden bg-gray-800 border border-gray-700 flex items-center justify-center text-3xl font-bold text-gray-400">
                      {avatarUrl ? (
                        <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <span>{String(wizName || getUsername(user) || 'U').charAt(0).toUpperCase()}</span>
                      )}
                    </div>
                    <input
                      ref={wizFileRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) setCropRequest({ file: f, kind: 'avatar' });
                      }}
                    />
                    <button type="button" disabled={uploadingAvatar} onClick={() => wizFileRef.current?.click()} className="px-5 h-10 rounded-full border border-amber-500/60 text-amber-400 text-sm font-semibold hover:bg-amber-500/10 transition disabled:opacity-50">
                      {uploadingAvatar ? '...' : dict.wzPhoto}
                    </button>
                  </div>
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">{dict.fullNameLabel}</label>
                    <input
                      type="text"
                      value={wizName}
                      onChange={(e) => setWizName(e.target.value)}
                      maxLength={50}
                      className="w-full bg-gray-900 border border-gray-800 p-3 rounded-xl text-white text-sm focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
              )}
              {wizStep === 1 && (
                <div className="space-y-4">
                  <div>
                    <h2 className="text-xl font-extrabold text-amber-400" dir="auto">{dict.wzFollowTitle} ({Math.min(3, myFollowingHandles.length)}/3)</h2>
                    <p className="text-sm text-gray-400 mt-1" dir="auto">{dict.wzFollowSub}</p>
                  </div>
                  <SuggestedUsersCard
                    getTier={(id: string, h: string) => getTierInfo(id, h).tier}
                scores={sugScores}
                    dict={dict}
                    profiles={discoverProfiles}
                    follows={follows}
                    currentUserId={user.id}
                    myHandle={myHandle}
                    onFollow={(handle, id) => handleToggleFollow(handle, id)}
                    onOpenProfile={() => {}}
                    layout="list"
                    limit={50}
                  />
                </div>
              )}
              {wizStep === 2 && (
                <div className="space-y-4">
                  <div>
                    <h2 className="text-xl font-extrabold text-amber-400" dir="auto">{dict.wzPostTitle}</h2>
                    <p className="text-sm text-gray-400 mt-1" dir="auto">{dict.wzPostSub}</p>
                  </div>
                  <textarea
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    onFocus={() => { if (!content.trim()) setContent(dict.onbHello); }}
                    maxLength={MAX_POST_LENGTH}
                    rows={5}
                    placeholder={dict.onbHello}
                    dir="auto"
                    className="w-full bg-gray-900 border border-gray-800 p-3 rounded-xl text-white text-base focus:outline-none focus:border-amber-500"
                  />
                </div>
              )}
              {wizStep === 3 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-xl font-extrabold text-amber-400" dir="auto">{dict.wzNotifTitle}</h2>
                    <p className="text-sm text-gray-400 mt-1" dir="auto">{dict.wzNotifSub}</p>
                  </div>
                  {iosNeedsInstall ? (
                    <p className="text-sm text-gray-200 bg-gray-900 border border-gray-800 rounded-xl p-4" dir="auto">{dict.onbIos}</p>
                  ) : pushState === 'off' ? (
                    <button type="button" onClick={() => togglePush(true)} className="w-full h-12 rounded-full bg-amber-500 text-gray-950 text-sm font-bold hover:bg-amber-400 transition">
                      {dict.onbS3Btn}
                    </button>
                  ) : pushState === 'on' ? (
                    <p className="text-sm text-emerald-400 font-semibold">✓ {dict.stNPush}</p>
                  ) : null}
                  <label className="flex items-start gap-3 text-sm text-gray-300 cursor-pointer bg-gray-900 border border-gray-800 rounded-xl p-4" dir="auto">
                    <input type="checkbox" checked={digestOn} onChange={(e) => toggleDigest(e.target.checked)} className="mt-0.5 accent-amber-500" />
                    <span>{dict.regDigest}</span>
                  </label>
                </div>
              )}
            </div>
            <div className="px-4 py-3 border-t border-gray-800">
              <div className="max-w-lg w-full mx-auto flex gap-2">
                {wizStep < 3 && (
                  <button type="button" disabled={wizBusy} onClick={() => setWizStep((x) => nextId(x))} className={ghost}>
                    {dict.stSkip}
                  </button>
                )}
                {wizStep === 2 ? (
                  <button type="button" disabled={wizBusy} onClick={publish} className={prim}>
                    {wizBusy ? '...' : dict.wzPostBtn}
                  </button>
                ) : (
                  <button type="button" disabled={wizBusy || uploadingAvatar} onClick={next} className={prim}>
                    {wizBusy ? '...' : wizStep === 3 ? dict.wzDone : dict.stNext}
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Image cropper (cover / avatar) */}
      {cropRequest && (
        <PcCropModal
          file={cropRequest.file}
          aspect={cropRequest.kind === 'cover' ? 3 : 1}
          outW={cropRequest.kind === 'cover' ? 1500 : 512}
          round={cropRequest.kind === 'avatar'}
          title={cropRequest.kind === 'cover' ? dict.pcCoverLabel : dict.avatarLabel}
          saveLabel={dict.save}
          cancelLabel={dict.cancel}
          zoomLabel={dict.cropZoom}
          hint={dict.cropHint}
          onCancel={() => setCropRequest(null)}
          onDone={async (f) => {
            const kind = cropRequest.kind;
            setCropRequest(null);
            if (kind === 'cover') await handleCoverUpload(f);
            else await handleAvatarCropped(f);
          }}
        />
      )}

      {/* Suggested Users Modal */}
      {showSuggestedModal && user && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto bg-gray-900 border border-gray-800 rounded-2xl p-4 space-y-3">
            <div className="sticky -top-4 -mx-4 -mt-4 px-4 pt-4 flex items-center justify-between border-b border-gray-800 pb-2 bg-gray-900 z-10">
              <span className="text-sm font-bold text-amber-400">{dict.exploreNav}</span>
              <button
                type="button"
                onClick={() => setShowSuggestedModal(false)}
                className="px-2.5 py-1 text-xs bg-gray-800 text-gray-200 rounded-lg"
              >
                {dict.cancel}
              </button>
            </div>
            <SuggestedUsersCard
                getTier={(id: string, h: string) => getTierInfo(id, h).tier}
                scores={sugScores}
              dict={dict}
              profiles={discoverProfiles}
              follows={follows}
              currentUserId={user.id}
              myHandle={myHandle}
              onFollow={(handle, id) => handleToggleFollow(handle, id)}
                        onInvite={() => shareInvite(myHandle)}
                        inviteLabel={dict.inviteFriends}
              onOpenProfile={(handle, name) => {
                setShowSuggestedModal(false);
                openHandleProfile(handle, name);
              }}
            
              layout="list"
              limit={30}
            />
          </div>
        </div>
      )}

      
{lightbox && (
  <div
    className="fixed inset-0 z-[80] bg-black/90 flex items-center justify-center p-3"
    onClick={() => setLightbox(null)}
    onTouchStart={(e) => { const t = e.touches[0]; lbTouch.current = t ? { x: t.clientX, y: t.clientY } : null; }}
    onTouchEnd={(e) => {
      const st = lbTouch.current;
      lbTouch.current = null;
      const t = e.changedTouches[0];
      if (!st || !t || lightbox.urls.length < 2) return;
      const dx = t.clientX - st.x;
      const dy = t.clientY - st.y;
      if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      const n = lightbox.urls.length;
      setLightbox({ ...lightbox, idx: (lightbox.idx + (dx < 0 ? 1 : n - 1)) % n });
    }}
  >
    <img
      src={lightbox.urls[lightbox.idx]}
      alt=""
      className="max-w-full max-h-full object-contain"
      onClick={(e) => e.stopPropagation()}
    />
    {lightbox.urls.length > 1 && (
      <span className="absolute top-5 start-4 text-white text-sm font-semibold pointer-events-none" dir="ltr">{lightbox.idx + 1} / {lightbox.urls.length}</span>
    )}
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); downloadMarkedImage(lightbox.urls[lightbox.idx], lightbox.postId, lightbox.idx + 1); }}
      className="absolute top-4 end-16 w-9 h-9 rounded-full flex items-center justify-center text-white"
      style={{ background: 'rgba(255,255,255,0.15)' }}
      aria-label={dict.pcDownload}
      title={dict.pcDownload}
    >
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4v11" /><path d="m7 11 5 5 5-5" /><path d="M5 20h14" /></svg>
    </button>
    <button
      type="button"
      onClick={() => setLightbox(null)}
      className="absolute top-4 end-4 w-9 h-9 rounded-full flex items-center justify-center text-white"
      style={{ background: 'rgba(255,255,255,0.15)' }}
      aria-label="Close"
    >
      <X className="w-5 h-5" />
    </button>
    {lightbox.urls.length > 1 && (
      <>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setLightbox({ ...lightbox, idx: (lightbox.idx + lightbox.urls.length - 1) % lightbox.urls.length });
          }}
          className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full text-white text-2xl"
          style={{ background: 'rgba(255,255,255,0.15)' }}
          aria-label="Previous"
        >
          ‹
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setLightbox({ ...lightbox, idx: (lightbox.idx + 1) % lightbox.urls.length });
          }}
          className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full text-white text-2xl"
          style={{ background: 'rgba(255,255,255,0.15)' }}
          aria-label="Next"
        >
          ›
        </button>
      </>
    )}
  </div>
)}

{showProfileSongPicker && (
  <SongPicker
    lang={lang}
    onClose={() => setShowProfileSongPicker(false)}
    onPick={(sg) => { setProfileSongId(makeRef(sg.src, sg.id, sg.s, sg.e)); setProfileSongDirty(true); setShowProfileSongPicker(false); }}
  />
)}
{stkTarget && (
  <StickerPicker
    lang={lang}
    onClose={() => setStkTarget(null)}
    onPick={(pk, k) => {
      const tok = stickerToken(pk, k);
      if (stkTarget.kind === 'post') {
        setContent((prev) => {
          const next = (prev.trimEnd() ? prev.trimEnd() + ' ' : '') + tok;
          return next.length > MAX_POST_LENGTH ? prev : next;
        });
        setTimeout(() => postTextareaRef.current?.focus(), 0);
      } else {
        const id = stkTarget.id;
        setCommentInputs((prev) => ({ ...prev, [id]: ((String(prev[id] || '').trimEnd() + ' ' + tok).trim()) }));
      }
      setStkTarget(null);
    }}
  />
)}
{showVideoDlg && (() => {
  const v = videoDlgUrl.trim();
  const ok = pcIsVideoUrl(v);
  const isLinkLike = /^(https?:\/\/|www\.)/i.test(v) || /^[^\s]+\.[a-z]{2,}\//i.test(v);
  const so = lang === 'so';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" onClick={() => setShowVideoDlg(false)}>
      <div className="w-full max-w-lg rounded-2xl border border-gray-700 bg-gray-900 p-4 shadow-2xl space-y-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-gray-800 pb-2">
          <span className="text-sm font-bold text-amber-400 inline-flex items-center gap-1.5"><VideoIcon className="w-4 h-4" />{so ? 'ڤیدیۆیەک زیاد بکە' : 'Vîdyoyek zêde bike'}</span>
          <button type="button" onClick={() => setShowVideoDlg(false)} aria-label="Close" className="text-xs px-2.5 py-1 rounded-lg bg-gray-800 text-gray-300 hover:bg-gray-700">✕</button>
        </div>
        <input
          type="text"
          inputMode="url"
          value={videoDlgUrl}
          onChange={(e) => setVideoDlgUrl(e.target.value)}
          placeholder={so ? 'لینک یان ناوی گۆرانی بنووسە…' : 'Lînk, yan navê stranê binivîse…'}
          dir="ltr"
          autoFocus
          className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
        />
        {!v && <div className="text-xs text-gray-500 px-1" dir="ltr">TikTok · Instagram · Facebook · YouTube</div>}
        {v && !ok && isLinkLike && <div className="text-xs text-red-400 px-1" dir="auto">{so ? 'ئەم لینکە ڤیدیۆی پشتگیریکراو نییە' : 'Ev lînka vîdyoyê nayê piştgirîkirin'}</div>}
        {v && !isLinkLike && (
          <SongResults
            q={v}
            lang={lang}
            onPick={(sg) => { setComposerSong(sg); setComposerSongPlay(false); setShowVideoDlg(false); setVideoDlgUrl(''); }}
          />
        )}
        <button
          type="button"
          disabled={!ok}
          onClick={() => {
            setContent((prev) => (prev.trimEnd() ? prev.trimEnd() + '\n' : '') + v);
            setShowVideoDlg(false);
            setTimeout(() => postTextareaRef.current?.focus(), 0);
          }}
          className="w-full py-2.5 rounded-full bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-sm font-semibold text-gray-950 transition"
        >
          {so ? 'بەکاری بهێنە' : 'Bikar bîne'}
        </button>
      </div>
    </div>
  );
})()}
{showSongPicker && (
  <SongPicker
    lang={lang}
    onClose={() => setShowSongPicker(false)}
    onPick={(sg) => { setComposerSong(sg); setComposerSongPlay(false); setShowSongPicker(false); }}
  />
)}
{showPlacePicker && (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    onClick={() => setShowPlacePicker(false)}
  >
    <div
      className="w-full max-w-lg max-h-[80vh] rounded-2xl border border-gray-700 bg-gray-900 p-4 shadow-2xl space-y-3 flex flex-col"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between border-b border-gray-800 pb-2">
        <span className="text-sm font-bold text-amber-400">{dict.cpPlacePick}</span>
        <button
          type="button"
          onClick={() => setShowPlacePicker(false)}
          className="text-xs px-2.5 py-1 rounded-lg bg-gray-800 text-gray-300 hover:bg-gray-700"
        >
          ✕
        </button>
      </div>
      <input
        type="text"
        value={placeQuery}
        onChange={(e) => setPlaceQuery(e.target.value)}
        maxLength={80}
        placeholder={dict.cpPlaceSearch}
        dir="auto"
        autoFocus
        className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-500"
      />
      <button
        type="button"
        disabled={placeBusy}
        onClick={useMyLocation}
        className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl bg-gray-950 border border-gray-800 text-sm font-semibold text-amber-400 hover:border-amber-400/40 disabled:opacity-60"
      >
        <RIcon name="pin" className="w-[18px] h-[18px]" />
        <span>{placeBusy ? '...' : dict.cpPlaceMine}</span>
      </button>
      <div className="overflow-y-auto space-y-1">
        {(() => {
          const q = placeQuery.trim().toLowerCase();
          const seen = new Set<string>();
          const list = PC_PLACES.filter(([ku, so]) => {
            if (seen.has(ku)) return false;
            seen.add(ku);
            return !q || ku.toLowerCase().includes(q) || so.includes(q);
          });
          return (
            <>
              {q && !list.some(([ku, so]) => ku.toLowerCase() === q || so === q) && (
                <button
                  type="button"
                  onClick={() => {
                    setComposerPlace(placeQuery.trim().slice(0, 80));
                    setShowPlacePicker(false);
                  }}
                  className="w-full text-start px-3 py-2.5 rounded-xl bg-gray-950 border border-amber-500/40 text-sm text-amber-400"
                >
                  {dict.cpPlaceUse}: {placeQuery.trim()}
                </button>
              )}
              {list.map(([ku, so]) => (
                <button
                  key={ku}
                  type="button"
                  onClick={() => {
                    setComposerPlace(lang === 'so' ? so : ku);
                    setShowPlacePicker(false);
                    setPlaceQuery('');
                  }}
                  className="w-full text-start px-3 py-2.5 rounded-xl bg-gray-950 border border-gray-800 hover:border-amber-400/40 text-sm text-gray-100"
                >
                  <span dir="auto">{lang === 'so' ? so : ku}</span>
                  <span className="text-xs text-gray-500 ms-2" dir="auto">{lang === 'so' ? ku : so}</span>
                </button>
              ))}
            </>
          );
        })()}
      </div>
    </div>
  </div>
)}

{showQuotePicker && (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    onClick={() => setShowQuotePicker(false)}
  >
    <div
      className="w-full max-w-lg max-h-[80vh] rounded-2xl border border-gray-700 bg-gray-900 p-4 shadow-2xl space-y-3 flex flex-col"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between border-b border-gray-800 pb-2">
        <span className="text-sm font-bold text-amber-400">{dict.cpQuotePick}</span>
        <button
          type="button"
          onClick={() => setShowQuotePicker(false)}
          className="text-xs px-2.5 py-1 rounded-lg bg-gray-800 text-gray-300 hover:bg-gray-700"
        >
          ✕
        </button>
      </div>
      <div className="overflow-y-auto space-y-2">
        {bookmarkedPosts.length === 0 ? (
          <p className="text-xs text-gray-500 py-6 text-center">{dict.cpNoSaved}</p>
        ) : (
          bookmarkedPosts.map((bp: any) => {
            const q = quotePartsOf(bp);
            return (
              <button
                key={bp.id}
                type="button"
                onClick={() => {
                  setComposerQuote(bp);
                  setShowQuotePicker(false);
                }}
                className="w-full text-start p-3 rounded-xl bg-gray-950 border border-gray-800 hover:border-amber-400/40 space-y-1"
              >
                <div className="text-xs font-semibold text-amber-400">
                  {bp.author_name ? `${bp.author_name} ` : ''}
                  {q.handle ? `@${q.handle}` : ''}
                </div>
                <div dir="auto" className="text-sm text-gray-200 line-clamp-3 break-words">
                  {q.body}
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  </div>
)}

{quoteModalOpen && (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    onClick={() => {
      if (!quoteSubmitting) setQuoteModalOpen(false);
    }}
  >
    <div
      className="w-full max-w-lg rounded-2xl border border-gray-700 bg-gray-900 p-4 shadow-2xl space-y-3"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between border-b border-gray-800 pb-2">
        <span className="text-sm font-bold text-amber-400">
          {lang === 'so' ? 'دووبارە بڵاوکردنەوە بە وەرگرتن' : 'Ji nû ve biweşîne bi jêgirtin'}
        </span>
        <button
          type="button"
          onClick={() => setQuoteModalOpen(false)}
          className="text-xs px-2.5 py-1 rounded-lg bg-gray-800 text-gray-300 hover:bg-gray-700 cursor-pointer"
        >
          ✕
        </button>
      </div>
      <textarea
        value={quoteDraft}
        onChange={(e) => setQuoteDraft(e.target.value)}
        rows={5}
        maxLength={MAX_POST_LENGTH}
        autoFocus
        dir="auto"
        className="w-full rounded-xl bg-gray-950 border border-gray-700 p-3 text-sm text-white focus:outline-none focus:border-amber-500"
      />
        {(() => {
          const tp: any = ((() => { const w: any = typeof window !== "undefined" ? window : {}; for (const k of ["__RUL_QUOTE_POST__", "quoteTargetPost", "quotingPost", "quotePost", "quotedPost", "selectedPost"]) { if (w[k]) return w[k]; } return null; })());
          if (!tp) return null;
          const rawQ = stripSong(String(tp.content_ku || tp.content || "")).trim();
          const parsedQ = typeof renderEmbeddedPostCard === "function" ? renderEmbeddedPostCard(rawQ) : null;
          const bodyQ = (parsedQ ? parsedQ.quotedBody : rawQ.replace(/^[❝“]|[❞”]s*$/g, "").replace(/@[A-Za-z0-9_.-]+s*$/g, "").trim()).replace(/[❝❞“”]/g, "").trim();
          const handleQ = (parsedQ ? parsedQ.quotedHandle : ((rawQ.match(/@([A-Za-z0-9_.-]+)s*[❞”s]*$/) || [])[1] || String(tp.author_handle || tp.handle || tp.username || ""))).replace(/^@/, "").trim();
          if (!bodyQ && !handleQ) return null;
          return (
            <div className="rounded-xl border border-gray-700/80 bg-gray-900/75 p-3 space-y-1.5 select-none" style={{ borderInlineStartWidth: 4, borderInlineStartColor: '#f59e0b' }}>
              <div className="text-sm text-gray-200 leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]" dir="auto">{bodyQ}</div>
              {handleQ && (<div className="text-xs font-semibold text-amber-400">@{handleQ}</div>)}
            </div>
          );
        })()}
      <div className="flex items-center justify-between text-xs text-gray-400">
        <span>{quoteDraft.length}/{MAX_POST_LENGTH}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setQuoteModalOpen(false)}
            className="px-3 py-1.5 rounded-xl bg-gray-800 text-gray-300 hover:bg-gray-700 cursor-pointer"
          >
            {lang === 'so' ? 'پاشگەزبوونەوە' : 'Betal bike'}
          </button>
          <button
            type="button"
            disabled={quoteSubmitting || !quoteDraft.trim()}
            onClick={async () => {
              const commentText = quoteDraft.trim();
                if (!commentText || quoteSubmitting) return;
                setQuoteSubmitting(true);
                try {
                  const tp: any = ((() => { const w: any = typeof window !== "undefined" ? window : {}; for (const k of ["__RUL_QUOTE_POST__", "quoteTargetPost", "quotingPost", "quotePost", "quotedPost", "selectedPost"]) { if (w[k]) return w[k]; } return null; })());
                  const rawQ = stripSong(String(tp?.content_ku || tp?.content || "")).trim();
                  const parsedQ = typeof renderEmbeddedPostCard === "function" ? renderEmbeddedPostCard(rawQ) : null;
                  const bodyQ = (parsedQ ? parsedQ.quotedBody : rawQ.replace(/^[❝“]|[❞”]s*$/g, "").replace(/@[A-Za-z0-9_.-]+s*$/g, "").trim()).replace(/[❝❞“”]/g, "").trim();
                  const handleQ = (parsedQ ? parsedQ.quotedHandle : ((rawQ.match(/@([A-Za-z0-9_.-]+)s*[❞”s]*$/) || [])[1] || String(tp?.author_handle || tp?.handle || tp?.username || ""))).replace(/^@/, "").trim();
                  const composed = rawQ
                    ? `${commentText} ❝${bodyQ}${handleQ ? ` @${handleQ}` : ""} ❞`.trim()
                    : commentText;
                  if (composed.length > MAX_POST_LENGTH + 340) return;
                  const qMedia = mediaTokensOf(String(tp?.content_ku || tp?.content || ''));
                      const authorName = String((typeof profile !== "undefined" && (profile?.full_name || profile?.name || profile?.display_name || profile?.username)) || (typeof user !== "undefined" && (user?.user_metadata?.full_name || user?.user_metadata?.name || user?.user_metadata?.username || user?.email?.split("@")[0])) || "Zana").trim();
                      const authorHandle = String((typeof profile !== "undefined" && (profile?.handle || profile?.username)) || (typeof user !== "undefined" && (user?.user_metadata?.handle || user?.user_metadata?.username || user?.email?.split("@")[0])) || "").replace(/^@/, "").trim();
                      const payload: any = {
                        content_ku: qMedia.length ? `${composed}\n${qMedia[0]}` : composed,
                        author_name: authorName || "Zana",
                      };
                      if (tp?.image_url) payload.image_url = tp.image_url;
                      if (tp?.image_url && Array.isArray(tp?.image_urls) && tp.image_urls.length > 1) payload.image_urls = tp.image_urls.slice(0, 4);
                      if (authorHandle) payload.author_handle = '@' + authorHandle.toLowerCase().replace(/\s+/g, '');
                      if (typeof user !== "undefined" && user?.id) payload.user_id = user.id;
                  const { error } = await supabase.from("posts").insert([payload]);
                  if (error) {
                    alert(kuErr(error.message, lang));
                  } else {
                    setQuoteModalOpen(false);
                    setQuoteDraft('');
                    if (typeof fetchPosts === "function") await fetchPosts();
                  }
                } finally {
                  setQuoteSubmitting(false);
                }
            }}
            className="px-4 py-1.5 rounded-xl bg-amber-500 font-semibold text-gray-950 hover:bg-amber-400 disabled:opacity-50 cursor-pointer"
          >
            {quoteSubmitting ? "..." : (lang === 'so' ? 'بڵاوکردنەوە' : 'Weşandin')}
          </button>
        </div>
      </div>
    </div>
  </div>
)}

{toastMsg && (
        <div className="fixed inset-x-0 bottom-20 z-[60] flex justify-center px-4 pointer-events-none">
          <div
            role="status"
            className="max-w-sm rounded-full border border-gray-700 bg-gray-900 px-4 py-2 text-xs font-semibold text-gray-100 shadow-xl break-words [overflow-wrap:anywhere]"
          >
            {toastMsg}
          </div>
        </div>
      )}

</main>
  );
}







