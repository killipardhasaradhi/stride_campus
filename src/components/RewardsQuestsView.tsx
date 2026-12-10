import React, { useState } from 'react';
import { Award, CheckCircle2, Coins, Gift, Lock, ShieldAlert, Sparkles, Target } from 'lucide-react';
import {
  RedemptionItem,
  RewardItem,
  UserProfile,
  XpLedgerEntry,
} from '../types/platform';
import {
  AVATAR_FRAMES,
  BADGE_CATALOG,
  getPlayerCharacterTier,
  isAvatarFrameUnlocked,
  MASTER_CREST_IMAGE,
  QUEST_CATALOG,
  QuestDefinition,
} from '../lib/catalog';
import {
  DAILY_XP_CAP,
  XP_PER_LEVEL,
  xpProgressInCurrentLevel,
} from '../engines/gamificationEngine';
import { todayDateKey } from '../engines/trackingEngine';
import { UserAvatar } from './UserAvatar';

interface RewardsQuestsViewProps {
  profile: UserProfile;
  rewards: RewardItem[];
  redemptions: RedemptionItem[];
  xpLedger: XpLedgerEntry[];
  checkinsTodayCount?: number;
  tasksCompletedCount?: number;
  joinedChallengesCount?: number;
  onRedeemReward: (reward: RewardItem) => Promise<void>;
  onEquipAvatarFrame?: (frameId: string) => Promise<void>;
  onClaimQuest?: (quest: QuestDefinition) => Promise<void>;
}

export const RewardsQuestsView: React.FC<RewardsQuestsViewProps> = ({
  profile,
  rewards,
  redemptions,
  xpLedger,
  checkinsTodayCount = 0,
  tasksCompletedCount = 0,
  joinedChallengesCount = 0,
  onRedeemReward,
  onEquipAvatarFrame,
  onClaimQuest,
}) => {
  const [tab, setTab] = useState<'catalogue' | 'badges' | 'ledger'>('catalogue');
  const [sponsorFilter, setSponsorFilter] = useState<string>('all');

  const today = todayDateKey();
  const levelStats = xpProgressInCurrentLevel(profile.xp);
  const levelPct = levelStats.percent;
  const characterTier = getPlayerCharacterTier(profile.level, profile.streakBest || 0);

  const milestoneBadges = BADGE_CATALOG.filter((b) => b.category === 'milestone');
  const seasonalBadges = BADGE_CATALOG.filter((b) => b.category === 'seasonal');

  const filteredRewards = rewards.filter((rw) => {
    if (sponsorFilter === 'sponsored') return rw.type === 'sponsored_reward';
    if (sponsorFilter === 'digital') return rw.type !== 'sponsored_reward';
    return true;
  });

  const getQuestMetricCount = (quest: QuestDefinition) => {
    if (quest.metric === 'checkins_today') return checkinsTodayCount;
    if (quest.metric === 'tasks_completed') return tasksCompletedCount;
    if (quest.metric === 'challenges_joined') return joinedChallengesCount;
    return 0;
  };

  return (
    <div className="space-y-5">
      {/* Progression & Character Rank Header Banner */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <UserAvatar
              displayName={profile.displayName}
              avatarId={profile.avatarId}
              photoDataUrl={profile.photoDataUrl}
              avatarFrame={profile.avatarFrame}
              size="lg"
            />
            <div className="min-w-0 space-y-1">
              <p className="text-xs text-blue-600 dark:text-blue-400 font-semibold">
                {characterTier.rank} · Level {levelStats.level} ({XP_PER_LEVEL} XP/level · Daily cap{' '}
                {DAILY_XP_CAP})
              </p>
              <h2 className="text-xl font-bold text-zinc-950 dark:text-white tabular-nums">
                {profile.xp.toLocaleString()} XP · {profile.coins.toLocaleString()} Coins
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {characterTier.nextRank}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-xl overflow-x-auto no-scrollbar max-w-full">
            {(
              [
                { id: 'catalogue', label: 'Rewards & Quests' },
                { id: 'badges', label: 'Character & Badges' },
                { id: 'ledger', label: 'History' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  tab === t.id
                    ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Level XP Progress Bar */}
        <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 space-y-1.5">
          <div className="flex items-center justify-between text-xs tabular-nums">
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">
              Progress to Level {levelStats.level + 1}
            </span>
            <span className="text-zinc-500 dark:text-zinc-400 font-mono">
              {levelStats.currentLevelXp} / {levelStats.nextLevelXp} XP ({levelPct}%)
            </span>
          </div>
          <div className="h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
            <div
              className="h-full bg-blue-600 rounded-full transition-all duration-300"
              style={{ width: `${levelPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Rewards Catalogue & Quests */}
      {tab === 'catalogue' && (
        <div className="space-y-5">
          {/* Active Quests Strip (GAM-06) */}
          <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-2.5">
              <div>
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white inline-flex items-center gap-1.5">
                  <Target className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  Daily &amp; Milestone Quests
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Complete activity goals to claim bonus XP and virtual coins
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {QUEST_CATALOG.map((q) => {
                const progress = getQuestMetricCount(q);
                const ready = progress >= q.targetCount;
                const claimed = xpLedger.some(
                  (e) =>
                    e.sourceType === 'quest_complete' &&
                    e.sourceId === (q.metric === 'checkins_today' ? `${q.id}_${today}` : q.id)
                );
                const pct = Math.min(100, Math.round((progress / q.targetCount) * 100));

                return (
                  <div
                    key={q.id}
                    className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-zinc-950 dark:text-white">{q.title}</span>
                        <span className="font-mono text-amber-600 dark:text-amber-400 font-semibold">
                          +{q.xpReward} XP · +{q.coinReward}c
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500">{q.description}</p>
                      <div className="pt-1 space-y-1">
                        <div className="flex justify-between text-[11px] font-mono text-zinc-500">
                          <span>
                            {Math.min(progress, q.targetCount)} / {q.targetCount}
                          </span>
                          <span>{pct}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-700 overflow-hidden">
                          <div
                            className="h-full bg-emerald-600 rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                    {onClaimQuest && (
                      <button
                        type="button"
                        disabled={!ready || claimed}
                        onClick={() => onClaimQuest(q)}
                        className={`w-full py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                          claimed
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                            : 'bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40'
                        }`}
                      >
                        {claimed ? 'Claimed' : ready ? 'Claim Reward' : 'In Progress'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg">
                  {(
                    [
                      { id: 'all', label: 'All Rewards' },
                      { id: 'digital', label: 'Avatar & Digital' },
                      { id: 'sponsored', label: 'Sponsored' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSponsorFilter(f.id)}
                      className={`px-3 py-1 text-xs font-semibold rounded-md ${
                        sponsorFilter === f.id
                          ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-xs'
                          : 'text-zinc-500'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredRewards.length === 0 ? (
                  <div className="md:col-span-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-10 text-center space-y-2">
                    <Gift className="w-8 h-8 text-zinc-300 dark:text-zinc-600 mx-auto" />
                    <p className="text-xs text-zinc-500">
                      No rewards match this filter yet.
                    </p>
                  </div>
                ) : (
                  filteredRewards.map((rw) => {
                    const canAfford = profile.coins >= rw.costCoins;
                    const alreadyOwned = (profile.unlockedItems || []).includes(rw.id);
                    const sponsoredUnconfirmed =
                      rw.type === 'sponsored_reward' && !rw.fulfilmentConfirmed;
                    const isExpired = Boolean(rw.expiresAt && rw.expiresAt < today);

                    return (
                      <div
                        key={rw.id}
                        className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors"
                      >
                        <div className="space-y-2">
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                            {rw.type === 'sponsored_reward'
                              ? `Sponsored (${rw.sponsorName || 'Partner'})`
                              : rw.type === 'avatar_pack'
                              ? 'Avatar Pack'
                              : 'In-App Item'}{' '}
                            ·{' '}
                            <span className="font-mono font-semibold text-amber-600 dark:text-amber-400">
                              {rw.costCoins} coins
                            </span>
                            {rw.expiresAt ? ` · Expires ${rw.expiresAt}` : ''}
                          </p>
                          <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                            {rw.title}
                          </h3>
                          <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                            {rw.description || 'Unlockable digital reward.'}
                          </p>
                          {sponsoredUnconfirmed && (
                            <p className="text-xs text-amber-600 dark:text-amber-400 inline-flex items-center gap-1.5 pt-1">
                              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                              Pending sponsor fulfilment confirmation
                            </p>
                          )}
                          {isExpired && (
                            <p className="text-xs text-red-600 dark:text-red-400 font-medium">
                              Offer expired on {rw.expiresAt}
                            </p>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={
                            !canAfford ||
                            alreadyOwned ||
                            sponsoredUnconfirmed ||
                            isExpired ||
                            !rw.active
                          }
                          onClick={() => onRedeemReward(rw)}
                          className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                            alreadyOwned
                              ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                              : 'bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40'
                          }`}
                        >
                          {alreadyOwned ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <Gift className="w-3.5 h-3.5" />
                          )}
                          {alreadyOwned
                            ? 'Unlocked'
                            : isExpired
                            ? 'Expired'
                            : sponsoredUnconfirmed
                            ? 'Fulfilment Unconfirmed'
                            : canAfford
                            ? `Redeem (${rw.costCoins} coins)`
                            : `Need ${rw.costCoins - profile.coins} more coins`}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
                <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                  Redemption History
                </h3>
                <span className="text-xs text-zinc-400 tabular-nums">{redemptions.length} total</span>
              </div>
              {redemptions.length === 0 ? (
                <p className="text-xs text-zinc-500 py-4">No rewards redeemed yet.</p>
              ) : (
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {redemptions.map((rd) => (
                    <div key={rd.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-zinc-950 dark:text-white truncate">
                          {rd.rewardTitle}
                        </p>
                        <p className="text-zinc-500 tabular-nums mt-0.5">{rd.costCoins} coins</p>
                      </div>
                      <span
                        className={`capitalize font-semibold shrink-0 ${
                          rd.fulfilmentStatus === 'fulfilled' || rd.fulfilmentStatus === 'unlocked'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {rd.fulfilmentStatus.replace('_', ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Character Progression, Avatar Frames & Achievement Badges */}
      {tab === 'badges' && (
        <div className="space-y-5">
          {/* Player Character Tier & Frame Equip (GAM-10, GAM-13) */}
          <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-100 dark:border-zinc-800 pb-4">
              <div className="flex items-center gap-4">
                <img
                  src={MASTER_CREST_IMAGE}
                  alt="StrideCampus Rank Crest"
                  className="w-12 h-12 rounded-xl object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                />
                <div>
                  <h3 className="text-base font-bold text-zinc-950 dark:text-white inline-flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    Character Rank: {characterTier.rank}
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {characterTier.subtitle}
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono text-zinc-500">
                Best Streak: {profile.streakBest || 0}d
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {AVATAR_FRAMES.map((frame) => {
                const unlocked = isAvatarFrameUnlocked(
                  frame,
                  profile.level,
                  profile.streakBest || 0,
                  profile.unlockedItems || []
                );
                const equipped = (profile.avatarFrame || 'none') === frame.id;
                return (
                  <div
                    key={frame.id}
                    className={`p-3.5 rounded-xl border flex flex-col justify-between gap-3 ${
                      equipped
                        ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/25'
                        : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/60'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <UserAvatar
                        displayName={profile.displayName}
                        avatarId={profile.avatarId}
                        photoDataUrl={profile.photoDataUrl}
                        avatarFrame={frame.id}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-zinc-950 dark:text-white truncate">
                          {frame.label}
                        </p>
                        <p className="text-[11px] text-zinc-500 truncate">{frame.unlockHint}</p>
                      </div>
                    </div>
                    {onEquipAvatarFrame && (
                      <button
                        type="button"
                        disabled={!unlocked || equipped}
                        onClick={() => onEquipAvatarFrame(frame.id)}
                        className={`w-full py-1.5 text-xs font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-1 ${
                          equipped
                            ? 'bg-blue-600 text-white'
                            : unlocked
                            ? 'border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                            : 'bg-zinc-200/60 dark:bg-zinc-800 text-zinc-400 cursor-not-allowed'
                        }`}
                      >
                        {!unlocked && <Lock className="w-3 h-3" />}
                        {equipped ? 'Equipped' : unlocked ? 'Equip Frame' : 'Locked'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Milestone Badges */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-zinc-950 dark:text-white">Milestone Badges</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {milestoneBadges.map((badge) => {
                const earned = (profile.badges || []).includes(badge.id);
                return (
                  <div
                    key={badge.id}
                    className={`p-5 rounded-xl border transition-colors ${
                      earned
                        ? 'bg-white dark:bg-zinc-900 border-emerald-300 dark:border-emerald-800'
                        : 'bg-zinc-50 dark:bg-zinc-900/50 border-zinc-200 dark:border-zinc-800 opacity-75'
                    } space-y-2.5`}
                  >
                    <div className="flex items-center justify-between">
                      <Award className={`w-5 h-5 ${earned ? 'text-emerald-600' : 'text-zinc-400'}`} />
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          earned ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-500'
                        }`}
                      >
                        {earned ? 'Earned' : 'Locked'} · +{badge.xpBonus} XP
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-zinc-950 dark:text-white">
                      {badge.title}
                    </h4>
                    <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                      {badge.criteria}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Seasonal Badges */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
              Seasonal &amp; Challenge Badges
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {seasonalBadges.map((badge) => {
                const earned = (profile.badges || []).includes(badge.id);
                return (
                  <div
                    key={badge.id}
                    className={`p-5 rounded-xl border transition-colors ${
                      earned
                        ? 'bg-white dark:bg-zinc-900 border-amber-300 dark:border-amber-800'
                        : 'bg-zinc-50 dark:bg-zinc-900/50 border-zinc-200 dark:border-zinc-800 opacity-75'
                    } space-y-2.5`}
                  >
                    <div className="flex items-center justify-between">
                      <Sparkles className={`w-5 h-5 ${earned ? 'text-amber-500' : 'text-zinc-400'}`} />
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          earned ? 'text-amber-600 dark:text-amber-400' : 'text-zinc-500'
                        }`}
                      >
                        {earned ? 'Earned' : 'Locked'} · +{badge.xpBonus} XP
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-zinc-950 dark:text-white">
                      {badge.title}
                    </h4>
                    <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                      {badge.criteria}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* XP & Coin Ledger */}
      {tab === 'ledger' && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
            <div>
              <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                XP &amp; Coin History
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Every earned reward and milestone bonus logged cleanly.
              </p>
            </div>
            <Coins className="w-4 h-4 text-amber-500 shrink-0" />
          </div>
          {xpLedger.length === 0 ? (
            <p className="text-xs text-zinc-500 py-4">No XP events recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 text-zinc-500">
                    <th className="text-left py-2.5 pr-4 font-semibold">Date</th>
                    <th className="text-left py-2.5 px-2 font-semibold">Activity</th>
                    <th className="text-left py-2.5 px-2 font-semibold">Source</th>
                    <th className="text-right py-2.5 px-2 font-semibold">XP</th>
                    <th className="text-right py-2.5 pl-4 font-semibold">Coins</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {xpLedger.map((entry) => (
                    <tr
                      key={entry.id}
                      className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30 transition-colors"
                    >
                      <td className="py-2.5 pr-4 font-mono tabular-nums text-zinc-500 whitespace-nowrap">
                        {entry.dateKey}
                      </td>
                      <td className="py-2.5 px-2 font-medium text-zinc-800 dark:text-zinc-200">
                        {entry.reason}
                      </td>
                      <td className="py-2.5 px-2 text-zinc-500 capitalize">
                        {entry.sourceType.replace('_', ' ')}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-semibold">
                        +{entry.xpDelta}
                      </td>
                      <td className="py-2.5 pl-4 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400 font-semibold">
                        +{entry.coinsDelta}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
