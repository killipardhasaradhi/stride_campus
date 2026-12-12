import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Award, BarChart3, CheckCircle2, Coins, Lock, RefreshCw, Shield, Sparkles } from 'lucide-react';
import { V1_BADGE_IDS } from '../config/v1Scope';
import {
  isHabitScheduledOnDate,
  shiftDateKey,
  todayDateKey,
} from '../engines/trackingEngine';
import { BADGE_CATALOG } from '../lib/catalog';
import {
  CheckInRecord,
  CoachInsight,
  HabitItem,
  TaskItem,
  UserProfile,
  XpLedgerEntry,
} from '../types/platform';
import { AnimatedSwitch, EmptyState, SegmentedTabs, Surface, btnPrimary, btnSecondary } from './ui/Primitives';

type RangeKey = '7d' | '30d' | '90d' | '1y';

interface AnalyticsAiViewProps {
  profile: UserProfile;
  tasks: TaskItem[];
  habits: HabitItem[];
  checkins: CheckInRecord[];
  xpLedger: XpLedgerEntry[];
  aiConsentGranted?: boolean;
  onStartNow: () => void;
  onToggleAiConsent?: (next: boolean) => Promise<void>;
  onRequestStudyCoach?: () => Promise<CoachInsight>;
  onOpenRewards?: () => void;
}

export const AnalyticsAiView: React.FC<AnalyticsAiViewProps> = ({
  profile,
  tasks,
  habits,
  checkins,
  xpLedger,
  aiConsentGranted = false,
  onStartNow,
  onToggleAiConsent,
  onRequestStudyCoach,
  onOpenRewards,
}) => {
  const [range, setRange] = useState<RangeKey>('7d');
  const [coachData, setCoachData] = useState<CoachInsight | null>(null);
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachErr, setCoachErr] = useState('');
  const today = todayDateKey();
  const rangeDays = range === '7d' ? 7 : range === '30d' ? 30 : range === '90d' ? 90 : 365;
  const startDateKey = shiftDateKey(today, -(rangeDays - 1));
  const prevStartDateKey = shiftDateKey(today, -(rangeDays * 2 - 1));

  const activeHabits = useMemo(
    () => habits.filter((h) => h.status === 'active'),
    [habits]
  );

  const rangeCheckins = useMemo(
    () => checkins.filter((c) => c.dateKey >= startDateKey && c.dateKey <= today),
    [checkins, startDateKey, today]
  );

  const rangeXp = useMemo(
    () =>
      xpLedger
        .filter((e) => e.dateKey >= startDateKey && e.dateKey <= today)
        .reduce((sum, e) => sum + e.xpDelta, 0),
    [xpLedger, startDateKey, today]
  );

  const prevRangeXp = useMemo(
    () =>
      xpLedger
        .filter((e) => e.dateKey >= prevStartDateKey && e.dateKey < startDateKey)
        .reduce((sum, e) => sum + e.xpDelta, 0),
    [xpLedger, prevStartDateKey, startDateKey]
  );

  const xpDeltaPct = useMemo(() => {
    if (prevRangeXp > 0) return Math.round(((rangeXp - prevRangeXp) / prevRangeXp) * 100);
    if (rangeXp > 0) return 100;
    return 0;
  }, [rangeXp, prevRangeXp]);

  // Cumulative XP Sparkline (10 buckets across range)
  const sparklinePoints = useMemo(() => {
    const buckets = 10;
    const step = Math.max(1, Math.floor(rangeDays / buckets));
    const vals: number[] = [];
    let running = 0;
    for (let i = buckets - 1; i >= 0; i--) {
      const bucketEnd = shiftDateKey(today, -(i * step));
      const bucketStart = shiftDateKey(bucketEnd, -(step - 1));
      const gained = xpLedger
        .filter((e) => e.dateKey >= bucketStart && e.dateKey <= bucketEnd)
        .reduce((sum, e) => sum + e.xpDelta, 0);
      running += gained;
      vals.push(running);
    }
    const maxVal = Math.max(10, ...vals);
    const width = 160;
    const height = 68;
    const padY = 6;
    const coords = vals.map((v, idx) => {
      const x = (idx / (buckets - 1)) * width;
      const y = height - padY - (v / maxVal) * (height - padY * 2);
      return { x, y };
    });
    const line = coords
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' ');
    const area = `${line} L${width},${height} L0,${height} Z`;
    return { line, area, last: coords[coords.length - 1] };
  }, [xpLedger, rangeDays, today]);

  // Habit completion stats across scheduled days
  const completionStats = useMemo(() => {
    let completed = 0;
    let scheduledTotal = 0;
    const byHabit = new Map<
      string,
      { title: string; category: string; done: number; total: number }
    >();

    for (const h of activeHabits) {
      byHabit.set(h.id, { title: h.title, category: h.category, done: 0, total: 0 });
    }

    const checkInLookup = new Map<string, CheckInRecord>();
    rangeCheckins.forEach((c) => checkInLookup.set(`${c.habitId}_${c.dateKey}`, c));

    const evalDays = Math.min(rangeDays, 90);
    for (let offset = 0; offset < evalDays; offset++) {
      const dk = shiftDateKey(today, -offset);
      for (const h of activeHabits) {
        if (!isHabitScheduledOnDate(h, dk)) continue;
        const rec = checkInLookup.get(`${h.id}_${dk}`);
        if (rec?.status === 'rest') continue;
        scheduledTotal += 1;
        const entry = byHabit.get(h.id)!;
        entry.total += 1;
        if (rec && (rec.status === 'completed' || rec.status === 'partial')) {
          completed += 1;
          entry.done += 1;
        }
      }
    }

    const rate = scheduledTotal > 0 ? Math.round((completed / scheduledTotal) * 100) : 0;
    const missed = Math.max(0, scheduledTotal - completed);
    const topHabits = Array.from(byHabit.entries())
      .map(([id, data]) => ({
        id,
        title: data.title,
        category: data.category,
        done: data.done,
        total: data.total,
        rate: data.total > 0 ? Math.round((data.done / data.total) * 100) : 0,
      }))
      .sort((a, b) => b.rate - a.rate || b.done - a.done);

    return { completed, missed, scheduledTotal, rate, topHabits };
  }, [activeHabits, rangeCheckins, rangeDays, today]);

  const v1Badges = useMemo(() => BADGE_CATALOG.filter((b) => V1_BADGE_IDS.has(b.id)), []);
  const earnedBadgeIds = useMemo(() => new Set(profile.badges || []), [profile.badges]);

  const hasAnyProgress =
    checkins.length > 0 || tasks.some((t) => t.status === 'completed') || (profile.xp || 0) > 0;

  return (
    <div className="space-y-6">
      {/* Header + Animated Range Selector */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-[#111827] dark:text-[#F3F4F6]">
            Your Progress
          </h1>
          <p className="text-xs sm:text-sm text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
            Personal XP momentum, habit consistency, and milestone badges.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onOpenRewards && (
            <button
              type="button"
              onClick={onOpenRewards}
              className={`${btnSecondary} min-h-[38px] px-3 text-xs tabular-nums`}
            >
              <Coins className="w-3.5 h-3.5 text-amber-500" />
              <span>Rewards Store · {profile.coins || 0}c</span>
            </button>
          )}
          <SegmentedTabs<RangeKey>
            ariaLabel="Time range"
            layoutId="progressRangeIndicator"
            value={range}
            onChange={setRange}
            items={[
              { id: '7d', label: '7D' },
              { id: '30d', label: '30D' },
              { id: '90d', label: '90D' },
              { id: '1y', label: '1Y' },
            ]}
          />
        </div>
      </div>

      {!hasAnyProgress ? (
        <Surface className="p-8">
          <EmptyState
            icon={BarChart3}
            title="No progress recorded yet"
            description="Complete a task or log your first habit check-in to see your XP trajectory, habit completion ring, and earned badges."
            action={
              <button type="button" onClick={onStartNow} className={btnPrimary}>
                Go to Home
              </button>
            }
          />
        </Surface>
      ) : (
        <div className="space-y-5">
          {/* Top 2-Col Grid: XP Overview + Habit Completion */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* XP Overview Card */}
            <Surface className="lg:col-span-6 p-5 flex items-center justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#9CA3AF]">
                  XP Overview
                </p>
                <div className="flex flex-wrap items-baseline gap-2.5 pt-0.5">
                  <span className="text-3xl font-bold text-[#111827] dark:text-[#F3F4F6] tabular-nums leading-none">
                    {(profile.xp || 0).toLocaleString()}
                  </span>
                  <span
                    className={`text-xs font-semibold tabular-nums ${
                      xpDeltaPct >= 0
                        ? 'text-[#059669] dark:text-[#34D399]'
                        : 'text-[#D97706] dark:text-[#FBBF24]'
                    }`}
                  >
                    {xpDeltaPct >= 0 ? `+${xpDeltaPct}%` : `${xpDeltaPct}%`} vs prior
                  </span>
                </div>
                <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
                  Total XP · +{rangeXp.toLocaleString()} in {range.toUpperCase()}
                </p>
              </div>

              {/* Animated Blue Trajectory Chart */}
              <div className="w-36 sm:w-44 h-16 shrink-0">
                <svg
                  key={`xp-spark-${range}`}
                  viewBox="0 0 160 68"
                  className="w-full h-full overflow-visible"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="scXpAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2563EB" stopOpacity="0.24" />
                      <stop offset="100%" stopColor="#2563EB" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>
                  <motion.path
                    d={sparklinePoints.area}
                    fill="url(#scXpAreaGrad)"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.45 }}
                  />
                  <motion.path
                    d={sparklinePoints.line}
                    fill="none"
                    stroke="#2563EB"
                    strokeWidth="2.25"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={{ pathLength: 0, opacity: 0.35 }}
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                  />
                  {sparklinePoints.last && (
                    <motion.circle
                      cx={sparklinePoints.last.x}
                      cy={sparklinePoints.last.y}
                      r="3.2"
                      fill="#2563EB"
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ delay: 0.55, duration: 0.2 }}
                    />
                  )}
                </svg>
              </div>
            </Surface>

            {/* Habit Completion Donut Card */}
            <Surface className="lg:col-span-6 p-5 flex flex-col justify-between space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#9CA3AF]">
                  Habit Completion
                </p>
                <span className="text-xs text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
                  {completionStats.scheduledTotal} scheduled
                </span>
              </div>

              <div className="flex items-center gap-6">
                <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
                  <svg className="w-24 h-24 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                    <circle
                      cx="50"
                      cy="50"
                      r="40"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="9"
                      className="text-[#E5E7EB] dark:text-white/[0.08]"
                    />
                    <motion.circle
                      key={`donut-${range}-${completionStats.rate}`}
                      cx="50"
                      cy="50"
                      r="40"
                      fill="none"
                      stroke="#059669"
                      strokeWidth="9"
                      strokeLinecap="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: Math.max(0, Math.min(1, completionStats.rate / 100)) }}
                      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </svg>
                  <span className="absolute text-xl font-bold text-[#111827] dark:text-[#F3F4F6] tabular-nums">
                    {completionStats.rate}%
                  </span>
                </div>

                <div className="flex-1 space-y-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-[#111827] dark:text-[#F3F4F6] font-medium">
                      <span className="w-2 h-2 rounded-full bg-[#059669]" />
                      Completed
                    </span>
                    <span className="font-bold text-[#111827] dark:text-[#F3F4F6] tabular-nums">
                      {completionStats.completed}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-[#111827] dark:text-[#F3F4F6] font-medium">
                      <span className="w-2 h-2 rounded-full bg-[#DC2626]" />
                      Missed
                    </span>
                    <span className="font-bold text-[#111827] dark:text-[#F3F4F6] tabular-nums">
                      {completionStats.missed}
                    </span>
                  </div>
                </div>
              </div>
            </Surface>
          </div>

          {/* Top Habits + Milestone Badges */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {completionStats.topHabits.length > 0 && (
              <Surface className="lg:col-span-5 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-[15px] font-bold text-[#111827] dark:text-[#F3F4F6]">
                    Top Habits
                  </h2>
                  <span className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                    Completion rate
                  </span>
                </div>

                <div className="space-y-4">
                  {completionStats.topHabits.slice(0, 6).map((item, idx) => (
                    <div key={item.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <div className="min-w-0">
                          <p className="font-medium text-[#111827] dark:text-[#F3F4F6] truncate">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] capitalize tabular-nums">
                            {item.category} · {item.done}/{item.total} days
                          </p>
                        </div>
                        <span className="font-bold text-[#111827] dark:text-[#F3F4F6] tabular-nums shrink-0">
                          {item.rate}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#E5E7EB] dark:bg-white/[0.08] overflow-hidden">
                        <motion.div
                          key={`bar-${item.id}-${range}`}
                          initial={{ width: 0 }}
                          animate={{ width: `${item.rate}%` }}
                          transition={{
                            duration: 0.55,
                            delay: Math.min(idx * 0.05, 0.25),
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className={`h-full rounded-full ${
                            item.rate >= 75
                              ? 'bg-[#059669]'
                              : item.rate >= 40
                              ? 'bg-[#2563EB]'
                              : 'bg-[#9CA3AF]'
                          }`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </Surface>
            )}

            {/* Milestone Badges */}
            <Surface
              className={`${
                completionStats.topHabits.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'
              } p-5 space-y-4`}
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB] dark:border-white/[0.08]">
                <div>
                  <h2 className="text-[15px] font-bold text-[#111827] dark:text-[#F3F4F6]">
                    Milestone Badges
                  </h2>
                  <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5 tabular-nums">
                    {v1Badges.filter((b) => earnedBadgeIds.has(b.id)).length} of {v1Badges.length}{' '}
                    unlocked
                  </p>
                </div>
                <Award className="w-4.5 h-4.5 text-[#2563EB] dark:text-[#60A5FA]" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {v1Badges.map((badge, idx) => {
                  const earned = earnedBadgeIds.has(badge.id);
                  return (
                    <motion.div
                      key={badge.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2, delay: Math.min(idx * 0.03, 0.2) }}
                      className={`rounded-xl border p-3.5 space-y-1.5 transition-colors ${
                        earned
                          ? 'border-[#2563EB]/30 bg-[#EFF6FF]/60 dark:bg-[#2563EB]/10'
                          : 'border-[#E5E7EB] dark:border-white/[0.07] bg-[#FAFBFD] dark:bg-[#10131A]/60 opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]">
                          {badge.title}
                        </p>
                        {earned ? (
                          <CheckCircle2 className="w-4 h-4 text-[#059669] dark:text-[#34D399] shrink-0" />
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-[#9CA3AF] dark:text-[#6B7280] shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] leading-relaxed">
                        {badge.criteria}
                      </p>
                      <p
                        className={`text-[11px] font-semibold tabular-nums ${
                          earned
                            ? 'text-[#059669] dark:text-[#34D399]'
                            : 'text-[#6B7280] dark:text-[#9CA3AF]'
                        }`}
                      >
                        {earned ? 'Earned' : 'Locked'} · +{badge.xpBonus} XP
                      </p>
                    </motion.div>
                  );
                })}
              </div>
            </Surface>
          </div>

          {/* AI Study Coach & Weekly Insights + Coins Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {onRequestStudyCoach && (
              <Surface className="lg:col-span-8 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5E7EB] dark:border-white/[0.08]">
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="w-4.5 h-4.5 text-[#2563EB] dark:text-[#60A5FA]" />
                    <div>
                      <h2 className="text-[15px] font-bold text-[#111827] dark:text-[#F3F4F6]">
                        AI Study Coach
                      </h2>
                      <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                        Weekly reflection &amp; actionable focus recommendations.
                      </p>
                    </div>
                  </div>

                  {onToggleAiConsent && (
                    <div className="flex items-center gap-2 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                      <span>AI Coach Opt-In</span>
                      <AnimatedSwitch
                        ariaLabel="Toggle AI Study Coach consent"
                        checked={aiConsentGranted}
                        onChange={() => void onToggleAiConsent(!aiConsentGranted)}
                      />
                    </div>
                  )}
                </div>

                {!aiConsentGranted ? (
                  <div className="rounded-xl bg-[#FAFBFD] dark:bg-[#10131A]/70 border border-[#E5E7EB] dark:border-white/[0.07] p-4 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] max-w-md leading-relaxed">
                      Enable AI Coach to analyze your weekly completion numbers and generate personalized deep-work guidance.
                    </p>
                    {onToggleAiConsent && (
                      <button
                        type="button"
                        onClick={() => void onToggleAiConsent(true)}
                        className={`${btnPrimary} min-h-[36px] text-xs px-3.5`}
                      >
                        Enable AI Coach
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                        Grounded in your {completionStats.rate}% habit consistency and {profile.focusMinutes || 0} logged focus minutes.
                      </p>
                      <button
                        type="button"
                        disabled={coachLoading}
                        onClick={async () => {
                          setCoachErr('');
                          setCoachLoading(true);
                          try {
                            const res = await onRequestStudyCoach();
                            setCoachData(res);
                          } catch (err) {
                            setCoachErr(
                              err instanceof Error ? err.message : 'Unable to generate coaching right now.'
                            );
                          } finally {
                            setCoachLoading(false);
                          }
                        }}
                        className={`${btnSecondary} min-h-[36px] px-3 text-xs`}
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${coachLoading ? 'animate-spin' : ''}`} />
                        <span>{coachLoading ? 'Analyzing...' : coachData ? 'Refresh Insights' : 'Get Weekly Coach'}</span>
                      </button>
                    </div>

                    {coachErr && <p className="text-xs text-red-500">{coachErr}</p>}

                    {coachData && (
                      <div className="space-y-3 rounded-xl bg-[#FAFBFD] dark:bg-[#1B1F2A] border border-[#E5E7EB] dark:border-white/[0.08] p-4">
                        <p className="text-xs sm:text-sm text-[#111827] dark:text-[#F3F4F6] leading-relaxed font-medium">
                          {coachData.summary}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div className="space-y-1">
                            <p className="font-bold text-[#059669] dark:text-[#34D399]">Key Wins</p>
                            <ul className="space-y-1 text-[#6B7280] dark:text-[#9CA3AF] list-disc list-inside">
                              {coachData.wins.map((w, i) => (
                                <li key={i}>{w}</li>
                              ))}
                            </ul>
                          </div>
                          <div className="space-y-1">
                            <p className="font-bold text-[#2563EB] dark:text-[#60A5FA]">Focus Tip</p>
                            <p className="text-[#6B7280] dark:text-[#9CA3AF] leading-relaxed">
                              {coachData.focusTip}
                            </p>
                          </div>
                        </div>
                        {coachData.adjustments.length > 0 && (
                          <div className="pt-2 border-t border-[#E5E7EB] dark:border-white/[0.08] space-y-1.5">
                            {coachData.adjustments.map((adj, idx) => (
                              <p key={idx} className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                                <strong className="text-[#111827] dark:text-[#F3F4F6]">{adj.title}:</strong>{' '}
                                {adj.detail}
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </Surface>
            )}

            {onOpenRewards && (
              <Surface className="lg:col-span-4 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#9CA3AF]">
                    Student Economy
                  </p>
                  <Coins className="w-4 h-4 text-amber-500" />
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg bg-[#FAFBFD] dark:bg-[#1B1F2A] p-3">
                    <p className="text-[#6B7280] dark:text-[#9CA3AF]">Coins</p>
                    <p className="text-lg font-bold text-[#111827] dark:text-[#F3F4F6] tabular-nums mt-0.5">
                      {profile.coins || 0}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#FAFBFD] dark:bg-[#1B1F2A] p-3">
                    <p className="text-[#6B7280] dark:text-[#9CA3AF]">Shields</p>
                    <p className="text-lg font-bold text-[#111827] dark:text-[#F3F4F6] tabular-nums mt-0.5 inline-flex items-center gap-1">
                      <Shield className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
                      {profile.streakFreezes || 0}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenRewards}
                  className={`${btnPrimary} w-full text-xs`}
                >
                  Open Rewards &amp; Shields Store
                </button>
              </Surface>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
