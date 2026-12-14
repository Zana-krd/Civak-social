'use client';

import { useEffect, useMemo, useState } from 'react';

type ProfileRow = {
  id: string;
  username?: string | null;
  full_name?: string | null;
  avatar_url?: string | null;
  bio?: string | null;
  location?: string | null;
  created_at?: string | null;
};

type FollowRow = {
  follower_id?: string;
  following_id?: string;
  follower_handle?: string;
  following_handle?: string;
};

type SuggestedDict = {
  suggestedTitle: string;
  suggestedMutual: string; // contains {count}
  followBtn: string;
  followingBtn: string;
  pcTierNew?: string;
  pcTierActive?: string;
  pcTierInfluencer?: string;
};

type Props = {
  dict: SuggestedDict;
  profiles: ProfileRow[];
  follows: FollowRow[];
  currentUserId: string;
  myHandle: string;
  excludeIds?: string[];
  limit?: number;
  onFollow: (handle: string, userId: string) => void;
  onOpenProfile: (handle: string, name: string) => void;
  onInvite?: () => void;
  layout?: 'cards' | 'list';
  inviteLabel?: string;
  getTier?: (userId: string, handle: string) => string;
  scores?: Record<string, number> | null; // null = still loading
};

const norm = (h?: string | null) =>
  (h || '').trim().toLowerCase().replace(/^@/, '');

export default function SuggestedUsersCard({
  dict,
  profiles,
  follows,
  currentUserId,
  myHandle,
  excludeIds,
  limit = 5,
  onFollow,
  onOpenProfile,
  onInvite,
  inviteLabel,
  layout = 'cards',
  getTier,
  scores,
}: Props) {
  const myKey = norm(myHandle);
  const excludeKey = (excludeIds || []).join(',');

  const { candidates, mutualCounts, followedIds, followedHandles } = useMemo(() => {
    const followedIds = new Set<string>();
    const followedHandles = new Set<string>();
    follows.forEach((f) => {
      const mine =
        f.follower_id === currentUserId ||
        (myKey !== '' && norm(f.follower_handle) === myKey);
      if (!mine) return;
      if (f.following_id) followedIds.add(f.following_id);
      const h = norm(f.following_handle);
      if (h) followedHandles.add(h);
    });

    // Friends-of-friends: how many of the people I follow also follow this user
    const mutualCounts = new Map<string, number>();
    follows.forEach((f) => {
      if (f.follower_id && f.following_id && followedIds.has(f.follower_id)) {
        mutualCounts.set(f.following_id, (mutualCounts.get(f.following_id) || 0) + 1);
      }
    });

    const excluded = new Set(excludeKey ? excludeKey.split(',') : []);
    const me = profiles.find((p) => p.id === currentUserId);
    const myLoc = (me?.location || '').trim().toLowerCase();

    const scored = profiles
      .filter(
        (p) =>
          p.id &&
          p.id !== currentUserId &&
          !excluded.has(p.id) &&
          norm(p.username) !== '' &&
          !followedIds.has(p.id) &&
          !followedHandles.has(norm(p.username))
      )
      .map((p) => {
        const sameLocation =
          myLoc !== '' && (p.location || '').trim().toLowerCase() === myLoc;
        const score =
          (mutualCounts.get(p.id) || 0) * 3 +
          (sameLocation ? 2 : 0) +
          (p.avatar_url ? 0.5 : 0) +
          (p.bio ? 0.25 : 0) +
          (scores?.[p.id] || 0);
        return { p, score };
      })
      .sort(
        (a, b) =>
          b.score - a.score ||
          String(b.p.created_at || '').localeCompare(String(a.p.created_at || ''))
      );

    return {
      candidates: scored.map((s) => s.p),
      mutualCounts,
      followedIds,
      followedHandles,
    };
  }, [follows, profiles, currentUserId, myKey, excludeKey, scores]);

  // Freeze the list once, so people don't vanish from the card right after you follow them.
  const [shownIds, setShownIds] = useState<string[] | null>(null);
  useEffect(() => {
    if (shownIds === null && candidates.length > 0 && scores !== null) {
      // Shuffle inside the top 30 so the same few people are not always first (frozen once per visit).
      const head = candidates.slice(0, 30);
      for (let i = head.length - 1; limit <= 10 && i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [head[i], head[j]] = [head[j], head[i]];
      }
      setShownIds(head.concat(candidates.slice(30)).slice(0, limit).map((p) => p.id));
    }
  }, [candidates, limit, shownIds, scores]);

  const shown = (shownIds || [])
    .map((id) => profiles.find((p) => p.id === id))
    .filter((p): p is ProfileRow => Boolean(p));

  if (shown.length === 0) return null;

  const asList = limit > 10; // the big "browse" window keeps the compact list

  const tierOf = (p: ProfileRow): string =>
    getTier ? getTier(p.id, `@${norm(p.username)}`) : 'active';

  const TierPill = ({ tier }: { tier: string }) => {
    if (tier === 'none') return null;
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

  if (layout === 'list') {
    return (
      <section className="space-y-1">
        <div className="flex items-center gap-2 pb-1">
          <span aria-hidden="true">✨</span>
          <h3 className="text-base font-extrabold text-white">{dict.suggestedTitle}</h3>
        </div>
        <ul className="divide-y divide-gray-800">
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
              <li key={p.id} className="flex items-center gap-3 py-3">
                <button
                  type="button"
                  onClick={() => onOpenProfile(handle, name)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-start"
                >
                  <div className="w-14 h-14 bg-amber-500/15 border border-amber-500/40 rounded-full flex items-center justify-center text-lg font-bold text-amber-400 overflow-hidden shrink-0">
                    {p.avatar_url ? (
                      <img src={p.avatar_url} alt="" loading="lazy" className="w-full h-full object-cover" />
                    ) : (
                      <span>{name.charAt(0).toUpperCase()}</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p dir="auto" className="text-base font-bold text-white truncate">{name}</p>
                    <p dir="auto" className="text-sm text-gray-400 truncate">{handle}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <TierPill tier={tierOf(p)} />
                      {sub && (
                        <span dir="auto" className="text-[11px] text-gray-500">{sub}</span>
                      )}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onFollow(handle, p.id)}
                  aria-pressed={following}
                  className={`shrink-0 px-5 h-10 rounded-full text-sm font-semibold transition ${
                    following
                      ? 'bg-gray-800 text-amber-400 border border-amber-500/40 hover:bg-gray-700'
                      : 'bg-amber-500 text-gray-950 hover:bg-amber-400'
                  }`}
                >
                  {following ? dict.followingBtn : dict.followBtn}
                </button>
              </li>
            );
          })}
        </ul>
        {onInvite && inviteLabel && (
          <div className="pt-3">
            <button
              type="button"
              onClick={onInvite}
              className="w-full py-2.5 rounded-full border border-amber-500/40 text-sm font-semibold text-amber-400 hover:bg-gray-800 transition"
            >
              {inviteLabel}
            </button>
          </div>
        )}
      </section>
    );
  }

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
      {onInvite && inviteLabel && (
        <div className="px-4 pb-3 pt-1">
          <button
            type="button"
            onClick={onInvite}
            className="w-full py-2 rounded-full border border-amber-500/40 text-sm font-semibold text-amber-400 hover:bg-gray-800 transition"
          >
            {inviteLabel}
          </button>
        </div>
      )}
    </section>
  );
}
