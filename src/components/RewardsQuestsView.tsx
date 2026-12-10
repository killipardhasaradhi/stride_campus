import React, { useState } from 'react';
import { Award, CheckCircle2, Coins, Gift, ShieldAlert } from 'lucide-react';
import {
  RedemptionItem,
  RewardItem,
  UserProfile,
  XpLedgerEntry,
} from '../types/platform';
import { BADGE_CATALOG, MASTER_CREST_IMAGE } from '../lib/catalog';
import {
  DAILY_XP_CAP,
  XP_PER_LEVEL,
  xpProgressInCurrentLevel,
} from '../engines/gamificationEngine';

interface RewardsQuestsViewProps {
  profile: UserProfile;
  rewards: RewardItem[];
  redemptions: RedemptionItem[];
  xpLedger: XpLedgerEntry[];
  onRedeemReward: (reward: RewardItem) => Promise<void>;
}

export const RewardsQuestsView: React.FC<RewardsQuestsViewProps> = ({
  profile,
  rewards,
  redemptions,
  xpLedger,
  onRedeemReward,
}) => {
  const [tab, setTab] = useState<'catalogue' | 'badges' | 'ledger'>('catalogue');
  const levelStats = xpProgressInCurrentLevel(profile.xp);
  const levelPct = levelStats.percent;

  return (
    <div className="space-y-5">
      {/* Progression & Virtual Currency Header Banner */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <img
              src={MASTER_CREST_IMAGE}
              alt="Academic Crest"
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-xl object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
            />
            <div className="min-w-0 space-y-1">
              <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                Level {levelStats.level} · {XP_PER_LEVEL} XP per level · Daily XP cap {DAILY_XP_CAP}
              </p>
              <h2 className="text-xl font-bold text-zinc-950 dark:text-white tabular-nums">
                {profile.xp.toLocaleString()} XP · {profile.coins.toLocaleString()} Coins
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Earn coins from daily habits and challenges to unlock items.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg">
            {(
              [
                { id: 'catalogue', label: 'Rewards Catalogue' },
                { id: 'badges', label: 'Badges & Unlocks' },
                { id: 'ledger', label: 'XP & Coin History' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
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

      {/* Rewards Catalogue */}
      {tab === 'catalogue' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-4">
            {rewards.length === 0 ? (
              <div className="md:col-span-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-10 text-center space-y-2">
                <Gift className="w-8 h-8 text-zinc-300 dark:text-zinc-600 mx-auto" />
                <p className="text-xs text-zinc-500">
                  No rewards available yet. Check back soon for new items and campus perks.
                </p>
              </div>
            ) : (
              rewards.map((rw) => {
                const canAfford = profile.coins >= rw.costCoins;
                const alreadyOwned = (profile.unlockedItems || []).includes(rw.id);
                const sponsoredUnconfirmed =
                  rw.type === 'sponsored_reward' && !rw.fulfilmentConfirmed;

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
                        · <span className="font-mono font-semibold text-amber-600 dark:text-amber-400">{rw.costCoins} coins</span>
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
                    </div>

                    <button
                      type="button"
                      disabled={!canAfford || alreadyOwned || sponsoredUnconfirmed || !rw.active}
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
      )}

      {/* Achievement Badges */}
      {tab === 'badges' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {BADGE_CATALOG.map((badge) => {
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
                    <tr key={entry.id} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30 transition-colors">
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
