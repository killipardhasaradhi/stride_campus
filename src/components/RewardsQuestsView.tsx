import React, { useState } from 'react';
import { Award, CheckCircle2, Coins, Gift, Lock, Shield, ShieldAlert, Sparkles, Target } from 'lucide-react';
import {
  RedemptionItem,
  RewardItem,
  UserProfile,
  XpLedgerEntry,
} from '../types/platform';
import {
  AVATAR_FRAMES,
  BADGE_CATALOG,
  BUILT_IN_STORE_ITEMS,
  BuiltInStoreItem,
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
import {
  EmptyState,
  SectionHeader,
  SegmentedTabs,
  StatusText,
  Surface,
  btnPrimary,
  btnSecondary,
  subSurfaceClass,
} from './ui/Primitives';
import { useCelebration } from './ui/RewardAnimations';

interface RewardsQuestsViewProps {
  profile: UserProfile;
  rewards: RewardItem[];
  redemptions: RedemptionItem[];
  xpLedger: XpLedgerEntry[];
  checkinsTodayCount?: number;
  tasksCompletedCount?: number;
  joinedChallengesCount?: number;
  onRedeemReward: (reward: RewardItem) => Promise<void>;
  onBuyStoreItem?: (item: BuiltInStoreItem) => Promise<void>;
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
  onBuyStoreItem,
  onEquipAvatarFrame,
  onClaimQuest,
}) => {
  const { triggerBurst } = useCelebration();
  const [tab, setTab] = useState<'catalogue' | 'badges' | 'ledger'>('catalogue');
  const [sponsorFilter, setSponsorFilter] = useState<'all' | 'digital' | 'sponsored'>('all');
  const [buyingId, setBuyingId] = useState<string | null>(null);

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
      {/* Progression & Character Rank Header */}
      <Surface className="p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <UserAvatar
              displayName={profile.displayName}
              avatarId={profile.avatarId}
              photoDataUrl={profile.photoDataUrl}
              avatarFrame={profile.avatarFrame}
              size="lg"
            />
            <div className="min-w-0 space-y-1">
              <p className="text-xs text-[#2563EB] dark:text-[#60A5FA] font-medium tabular-nums">
                {characterTier.rank} · Level {levelStats.level} ({XP_PER_LEVEL} XP/level · Daily cap{' '}
                {DAILY_XP_CAP})
              </p>
              <h2 className="text-xl font-bold tracking-tight text-[#111827] dark:text-[#F3F4F6] tabular-nums">
                {profile.xp.toLocaleString()} XP · {profile.coins.toLocaleString()} Coins ·{' '}
                {profile.streakFreezes || 0} Shields
              </h2>
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                {characterTier.nextRank}
              </p>
            </div>
          </div>

          <SegmentedTabs<'catalogue' | 'badges' | 'ledger'>
            ariaLabel="Rewards sections"
            layoutId="rewardsMainTabIndicator"
            value={tab}
            onChange={setTab}
            items={[
              { id: 'catalogue', label: 'Rewards & Quests' },
              { id: 'badges', label: 'Character & Badges' },
              { id: 'ledger', label: 'History' },
            ]}
          />
        </div>

        {/* Level XP Progress Bar */}
        <div className="pt-4 border-t border-zinc-200/80 dark:border-white/[0.07] space-y-1.5">
          <div className="flex items-center justify-between text-xs tabular-nums">
            <span className="font-medium text-zinc-700 dark:text-zinc-300">
              Progress to Level {levelStats.level + 1}
            </span>
            <span className="text-zinc-500 dark:text-zinc-400 font-mono">
              {levelStats.currentLevelXp} / {levelStats.nextLevelXp} XP ({levelPct}%)
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden">
            <div
              className="h-full bg-blue-500 rounded-full transition-all duration-300"
              style={{ width: `${levelPct}%` }}
            />
          </div>
        </div>
      </Surface>

      {/* Rewards Catalogue & Quests */}
      {tab === 'catalogue' && (
        <div className="space-y-5">
          {/* Active Quests */}
          <Surface className="p-5 space-y-4">
            <SectionHeader
              title="Daily & Milestone Quests"
              description="Complete activity goals to claim bonus XP and virtual coins."
              right={<Target className="w-4 h-4 text-blue-500" />}
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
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
                    className={`p-4 flex flex-col justify-between gap-3 ${subSurfaceClass}`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-zinc-950 dark:text-white">
                          {q.title}
                        </span>
                        <span className="font-mono text-amber-600 dark:text-amber-400 font-medium tabular-nums shrink-0">
                          +{q.xpReward} XP · +{q.coinReward}c
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">{q.description}</p>
                      <div className="pt-1 space-y-1">
                        <div className="flex justify-between text-[11px] font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                          <span>
                            {Math.min(progress, q.targetCount)} / {q.targetCount}
                          </span>
                          <span>{pct}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                    {onClaimQuest && (
                      <button
                        type="button"
                        disabled={!ready || claimed}
                        onClick={async () => {
                          await onClaimQuest(q);
                          triggerBurst({
                            kind: 'action',
                            xpDelta: q.xpReward,
                            coinsDelta: q.coinReward,
                          });
                        }}
                        className={
                          claimed
                            ? `${btnSecondary} w-full min-h-[36px] text-xs text-emerald-600 dark:text-emerald-400 border-emerald-500/30`
                            : `${btnPrimary} w-full min-h-[36px] text-xs`
                        }
                      >
                        {claimed ? 'Claimed' : ready ? 'Claim Reward' : 'In Progress'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </Surface>

          {/* Built-in Power-Ups & Avatar Frames Store */}
          {onBuyStoreItem && (
            <Surface className="p-5 space-y-4">
              <SectionHeader
                title="Streak Shields & Avatar Frames"
                description={`Spend earned coins directly on Streak Shields (max 20) and cosmetic profile frames. You currently hold ${profile.streakFreezes || 0} shield(s).`}
                right={<Shield className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {BUILT_IN_STORE_ITEMS.map((item) => {
                  const canAfford = profile.coins >= item.costCoins;
                  const alreadyOwned =
                    item.kind === 'avatar_frame' &&
                    (profile.unlockedItems || []).includes(item.id);
                  const maxShields =
                    item.kind === 'streak_freeze' && (profile.streakFreezes || 0) >= 20;

                  return (
                    <div
                      key={item.id}
                      className={`p-4 flex flex-col justify-between gap-3 ${subSurfaceClass}`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#111827] dark:text-[#F3F4F6]">
                            {item.title}
                          </span>
                          <span className="font-mono font-semibold text-amber-600 dark:text-amber-400 shrink-0 tabular-nums">
                            {item.costCoins}c
                          </span>
                        </div>
                        <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] leading-relaxed">
                          {item.description}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={!canAfford || alreadyOwned || maxShields || buyingId === item.id}
                        onClick={async () => {
                          setBuyingId(item.id);
                          try {
                            await onBuyStoreItem(item);
                            triggerBurst({ kind: 'action' });
                          } finally {
                            setBuyingId(null);
                          }
                        }}
                        className={
                          alreadyOwned
                            ? `${btnSecondary} w-full min-h-[36px] text-xs text-[#059669] dark:text-[#34D399]`
                            : `${btnPrimary} w-full min-h-[36px] text-xs`
                        }
                      >
                        {alreadyOwned
                          ? 'Unlocked'
                          : maxShields
                          ? 'Shield Bag Full'
                          : buyingId === item.id
                          ? 'Processing...'
                          : canAfford
                          ? `Unlock (${item.costCoins} Coins)`
                          : `Need ${item.costCoins - profile.coins}c more`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </Surface>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 space-y-3.5">
              <SegmentedTabs<'all' | 'digital' | 'sponsored'>
                ariaLabel="Reward store filter"
                value={sponsorFilter}
                onChange={setSponsorFilter}
                items={[
                  { id: 'all', label: 'All Rewards' },
                  { id: 'digital', label: 'Avatar & Digital' },
                  { id: 'sponsored', label: 'Sponsored' },
                ]}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredRewards.length === 0 ? (
                  <Surface className="md:col-span-2">
                    <EmptyState
                      icon={Gift}
                      title="No rewards match this filter"
                      description="Check another category or keep earning coins through daily habits and quests."
                    />
                  </Surface>
                ) : (
                  filteredRewards.map((rw) => {
                    const canAfford = profile.coins >= rw.costCoins;
                    const alreadyOwned = (profile.unlockedItems || []).includes(rw.id);
                    const sponsoredUnconfirmed =
                      rw.type === 'sponsored_reward' && !rw.fulfilmentConfirmed;
                    const isExpired = Boolean(rw.expiresAt && rw.expiresAt < today);

                    return (
                      <Surface key={rw.id} className="p-5 flex flex-col justify-between gap-4">
                        <div className="space-y-2">
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                            {rw.type === 'sponsored_reward'
                              ? `Sponsored (${rw.sponsorName || 'Partner'})`
                              : rw.type === 'avatar_pack'
                              ? 'Avatar Pack'
                              : 'In-App Item'}{' '}
                            ·{' '}
                            <span className="font-mono font-medium text-amber-600 dark:text-amber-400">
                              {rw.costCoins} coins
                            </span>
                            {rw.expiresAt ? ` · Expires ${rw.expiresAt}` : ''}
                          </p>
                          <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                            {rw.title}
                          </h3>
                          <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                            {rw.description || 'Unlockable digital reward.'}
                          </p>
                          {sponsoredUnconfirmed && (
                            <p className="text-xs text-amber-600 dark:text-amber-400 inline-flex items-center gap-1.5 pt-1">
                              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                              Pending sponsor fulfilment confirmation
                            </p>
                          )}
                          {isExpired && (
                            <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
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
                          className={
                            alreadyOwned
                              ? `${btnSecondary} min-h-[38px] text-xs text-emerald-600 dark:text-emerald-400 border-emerald-500/30`
                              : `${btnPrimary} min-h-[38px] text-xs`
                          }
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
                      </Surface>
                    );
                  })
                )}
              </div>
            </div>

            <Surface className="lg:col-span-5 p-5 space-y-4">
              <SectionHeader
                title="Redemption History"
                right={
                  <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {redemptions.length} total
                  </span>
                }
              />
              {redemptions.length === 0 ? (
                <EmptyState
                  icon={Gift}
                  title="No redemptions yet"
                  description="Unlocked items and sponsored reward claims will appear here."
                />
              ) : (
                <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.07]">
                  {redemptions.map((rd) => (
                    <div
                      key={rd.id}
                      className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-zinc-950 dark:text-white truncate">
                          {rd.rewardTitle}
                        </p>
                        <p className="text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
                          {rd.costCoins} coins
                        </p>
                      </div>
                      <StatusText
                        tone={
                          rd.fulfilmentStatus === 'fulfilled' || rd.fulfilmentStatus === 'unlocked'
                            ? 'emerald'
                            : 'amber'
                        }
                        className="capitalize shrink-0"
                      >
                        {rd.fulfilmentStatus.replace('_', ' ')}
                      </StatusText>
                    </div>
                  ))}
                </div>
              )}
            </Surface>
          </div>
        </div>
      )}

      {/* Character Progression, Avatar Frames & Badges */}
      {tab === 'badges' && (
        <div className="space-y-5">
          {/* Player Character Tier & Frame Equip */}
          <Surface className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200/80 dark:border-white/[0.07] pb-4">
              <div className="flex items-center gap-4">
                <img
                  src={MASTER_CREST_IMAGE}
                  alt="StrideCampus Rank Crest"
                  className="w-12 h-12 rounded-xl object-cover border border-zinc-200 dark:border-white/[0.1] shrink-0"
                />
                <div>
                  <h3 className="text-[15px] font-semibold text-zinc-950 dark:text-white inline-flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    Character Rank: {characterTier.rank}
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {characterTier.subtitle}
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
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
                    className={`p-3.5 rounded-lg border flex flex-col justify-between gap-3 ${
                      equipped
                        ? 'border-blue-500/40 bg-blue-500/[0.08]'
                        : 'border-zinc-200/80 dark:border-white/[0.07] bg-zinc-50/60 dark:bg-[#171B24]'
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
                        <p className="text-xs font-semibold text-zinc-950 dark:text-white truncate">
                          {frame.label}
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                          {frame.unlockHint}
                        </p>
                      </div>
                    </div>
                    {onEquipAvatarFrame && (
                      <button
                        type="button"
                        disabled={!unlocked || equipped}
                        onClick={() => onEquipAvatarFrame(frame.id)}
                        className={
                          equipped
                            ? `${btnPrimary} w-full min-h-[34px] text-xs`
                            : `${btnSecondary} w-full min-h-[34px] text-xs`
                        }
                      >
                        {!unlocked && <Lock className="w-3 h-3" />}
                        {equipped ? 'Equipped' : unlocked ? 'Equip Frame' : 'Locked'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </Surface>

          {/* Milestone Badges */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
              Milestone Badges
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {milestoneBadges.map((badge) => {
                const earned = (profile.badges || []).includes(badge.id);
                return (
                  <Surface
                    key={badge.id}
                    className={`p-5 space-y-2.5 ${
                      earned ? 'border-emerald-500/35' : 'opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <Award
                        className={`w-5 h-5 ${earned ? 'text-emerald-500' : 'text-zinc-400'}`}
                      />
                      <StatusText tone={earned ? 'emerald' : 'neutral'} className="tabular-nums">
                        {earned ? 'Earned' : 'Locked'} · +{badge.xpBonus} XP
                      </StatusText>
                    </div>
                    <h4 className="text-sm font-semibold text-zinc-950 dark:text-white">
                      {badge.title}
                    </h4>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      {badge.criteria}
                    </p>
                  </Surface>
                );
              })}
            </div>
          </div>

          {/* Seasonal Badges */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
              Seasonal &amp; Challenge Badges
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {seasonalBadges.map((badge) => {
                const earned = (profile.badges || []).includes(badge.id);
                return (
                  <Surface
                    key={badge.id}
                    className={`p-5 space-y-2.5 ${
                      earned ? 'border-amber-500/35' : 'opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <Sparkles
                        className={`w-5 h-5 ${earned ? 'text-amber-500' : 'text-zinc-400'}`}
                      />
                      <StatusText tone={earned ? 'amber' : 'neutral'} className="tabular-nums">
                        {earned ? 'Earned' : 'Locked'} · +{badge.xpBonus} XP
                      </StatusText>
                    </div>
                    <h4 className="text-sm font-semibold text-zinc-950 dark:text-white">
                      {badge.title}
                    </h4>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      {badge.criteria}
                    </p>
                  </Surface>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* XP & Coin Ledger */}
      {tab === 'ledger' && (
        <Surface className="p-5 space-y-4">
          <SectionHeader
            title="XP & Coin History"
            description="Verified check-ins, quests, and milestone bonuses logged in order."
            right={<Coins className="w-4 h-4 text-amber-500" />}
          />
          {xpLedger.length === 0 ? (
            <EmptyState
              icon={Coins}
              title="No XP events recorded yet"
              description="Complete a habit check-in, task, or quest to start your history ledger."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-zinc-200/80 dark:border-white/[0.08] text-zinc-500 dark:text-zinc-400">
                    <th className="text-left py-2.5 pr-4 font-semibold">Date</th>
                    <th className="text-left py-2.5 px-2 font-semibold">Activity</th>
                    <th className="text-left py-2.5 px-2 font-semibold">Source</th>
                    <th className="text-right py-2.5 px-2 font-semibold">XP</th>
                    <th className="text-right py-2.5 pl-4 font-semibold">Coins</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
                  {xpLedger.map((entry) => (
                    <tr
                      key={entry.id}
                      className="hover:bg-zinc-50 dark:hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="py-2.5 pr-4 font-mono tabular-nums text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                        {entry.dateKey}
                      </td>
                      <td className="py-2.5 px-2 font-medium text-zinc-800 dark:text-zinc-200">
                        {entry.reason}
                      </td>
                      <td className="py-2.5 px-2 text-zinc-500 dark:text-zinc-400 capitalize">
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
        </Surface>
      )}
    </div>
  );
};
