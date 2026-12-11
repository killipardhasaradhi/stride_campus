import React, { useState } from 'react';
import {
  Award,
  BarChart3,
  CheckCircle2,
  Flame,
  Loader2,
  Plus,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  ChallengeParticipant,
  CheckInRecord,
  HabitDifficulty,
  HabitItem,
  HabitScheduleType,
  RoutineItem,
  TaskItem,
  UserProfile,
} from '../types/platform';
import { auth } from '../lib/firebase';
import { shiftDateKey, todayDateKey } from '../engines/trackingEngine';
import { BADGE_CATALOG, STUDENT_CATEGORIES } from '../lib/catalog';
import { HabitFormPayload } from './HabitsRoutinesView';
import {
  EmptyState,
  SectionHeader,
  SegmentedTabs,
  Surface,
  btnPrimary,
  btnSecondary,
  subSurfaceClass,
} from './ui/Primitives';

interface AiRecommendation {
  title: string;
  category: string;
  scheduleType: HabitScheduleType;
  targetValue: number;
  unit: string;
  minCompletion: number;
  difficulty: HabitDifficulty;
  rationale: string;
}

interface AnalyticsAiViewProps {
  profile: UserProfile;
  tasks: TaskItem[];
  habits: HabitItem[];
  routines?: RoutineItem[];
  participations?: ChallengeParticipant[];
  checkins: CheckInRecord[];
  onAddRecommendedHabit: (payload: HabitFormPayload) => Promise<void>;
}

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const AnalyticsAiView: React.FC<AnalyticsAiViewProps> = ({
  profile,
  tasks,
  habits,
  routines = [],
  participations = [],
  checkins,
  onAddRecommendedHabit,
}) => {
  const [aiConsent, setAiConsent] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [recommendations, setRecommendations] = useState<AiRecommendation[]>([]);
  const [trendRange, setTrendRange] = useState<'7d' | '30d'>('7d');

  const today = todayDateKey();
  const daysCount = trendRange === '7d' ? 7 : 30;
  const chartDays = Array.from({ length: daysCount }, (_, i) =>
    shiftDateKey(today, i - (daysCount - 1))
  );

  const dailySeries = chartDays.map((dk) => {
    const done = checkins.filter(
      (c) => c.dateKey === dk && (c.status === 'completed' || c.status === 'partial')
    ).length;
    return { dateKey: dk, count: done };
  });
  const maxDailyCount = Math.max(1, ...dailySeries.map((d) => d.count));

  // Period-over-period comparison: current 7d vs previous 7d
  const this7Keys = new Set(Array.from({ length: 7 }, (_, i) => shiftDateKey(today, -i)));
  const prev7Keys = new Set(Array.from({ length: 7 }, (_, i) => shiftDateKey(today, -(i + 7))));
  const this7Count = checkins.filter(
    (c) => this7Keys.has(c.dateKey) && (c.status === 'completed' || c.status === 'partial')
  ).length;
  const prev7Count = checkins.filter(
    (c) => prev7Keys.has(c.dateKey) && (c.status === 'completed' || c.status === 'partial')
  ).length;
  const periodDelta = this7Count - prev7Count;
  const periodPct =
    prev7Count > 0 ? Math.round((periodDelta / prev7Count) * 100) : this7Count > 0 ? 100 : 0;

  const categoryStats = STUDENT_CATEGORIES.map((cat) => {
    const catHabits = habits.filter((h) => h.category === cat);
    const catHabitIds = new Set(catHabits.map((h) => h.id));
    const completed = checkins.filter(
      (c) => catHabitIds.has(c.habitId) && (c.status === 'completed' || c.status === 'partial')
    ).length;
    const missed = checkins.filter(
      (c) => catHabitIds.has(c.habitId) && c.status === 'missed'
    ).length;
    const total = completed + missed;
    const rate = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { category: cat, habitCount: catHabits.length, completed, missed, rate };
  }).filter((s) => s.habitCount > 0 || s.completed > 0 || s.missed > 0);

  // Missed habit patterns by weekday
  const weekdayMissCounts = WEEKDAY_NAMES.map((dayName, idx) => {
    const count = checkins.filter((c) => {
      if (c.status !== 'missed') return false;
      const d = new Date(`${c.dateKey}T12:00:00`);
      return d.getDay() === idx;
    }).length;
    return { dayName, count };
  });
  const worstWeekday = [...weekdayMissCounts].sort((a, b) => b.count - a.count)[0];

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'completed').length;
  const taskCompletionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const completedChallenges = participations.filter((p) => p.completed).length;

  const missedCategories = categoryStats
    .filter((s) => s.missed > 0)
    .sort((a, b) => b.missed - a.missed)
    .map((s) => s.category);

  const totalCheckinsDone = checkins.filter(
    (c) => c.status === 'completed' || c.status === 'partial'
  ).length;
  const topHabit = [...habits].sort((a, b) => (b.currentStreak || 0) - (a.currentStreak || 0))[0];

  const earnedBadges = BADGE_CATALOG.filter((b) => (profile.badges || []).includes(b.id));

  const handleFetchAiRecommendations = async () => {
    setAiError(null);
    setAiLoading(true);
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('Please sign in with a verified account before requesting AI suggestions.');
      }
      const idToken = await currentUser.getIdToken();
      const res = await fetch('/api/ai/recommendations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          consentGranted: aiConsent,
          goals: profile.goals || ['Study consistency', 'Health'],
          currentHabitTitles: habits.map((h) => h.title),
          struggleCategories: missedCategories,
          academicContext: [profile.collegeName, profile.department, profile.year]
            .filter(Boolean)
            .join(' · '),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to fetch habit suggestions.');
      }
      setRecommendations(data.recommendations || []);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to load habit suggestions.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Unified 4-Cell Metric Strip */}
      <Surface className="overflow-hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/80 dark:divide-white/[0.08]">
          <div className="p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
              <span className="font-medium">This 7d vs Prior 7d</span>
              {periodDelta >= 0 ? (
                <TrendingUp className="w-4 h-4 text-emerald-500" />
              ) : (
                <TrendingDown className="w-4 h-4 text-amber-500" />
              )}
            </div>
            <p className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-white tabular-nums">
              {this7Count}{' '}
              <span
                className={`text-xs font-mono font-semibold ${
                  periodDelta >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                ({periodDelta >= 0 ? '+' : ''}
                {periodPct}%)
              </span>
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              Prior 7 days: {prev7Count} check-ins
            </p>
          </div>

          <div className="p-5 space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
              <span className="font-medium">Task Completion</span>
              <span className="font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                {completedTasks}/{totalTasks}
              </span>
            </div>
            <p className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-white tabular-nums">
              {taskCompletionRate}%
            </p>
            <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden">
              <div
                className="h-full bg-blue-500 rounded-full transition-all duration-300"
                style={{ width: `${taskCompletionRate}%` }}
              />
            </div>
          </div>

          <div className="p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
              <span className="font-medium">Routines &amp; Challenges</span>
              <CheckCircle2 className="w-4 h-4 text-blue-500" />
            </div>
            <p className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-white tabular-nums">
              {routines.length} · {completedChallenges}/{participations.length}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              {totalCheckinsDone} habit logs · {habits.length} habits
            </p>
          </div>

          <div className="p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
              <span className="font-medium">Strongest Habit</span>
              <Flame className="w-4 h-4 text-amber-500" />
            </div>
            <p className="text-[15px] font-semibold text-zinc-950 dark:text-white truncate pt-0.5">
              {topHabit ? topHabit.title : 'No active streak yet'}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              {topHabit
                ? `${topHabit.currentStreak || 0}d current · ${topHabit.bestStreak || 0}d best`
                : 'Log a check-in to begin'}
            </p>
          </div>
        </div>
      </Surface>

      {/* Charts Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Surface className="lg:col-span-7 p-5 space-y-4">
          <SectionHeader
            title={trendRange === '7d' ? '7-Day Habit Trend' : '30-Day Habit Trend'}
            description="Completed and partial check-ins per day."
            right={
              <SegmentedTabs<'7d' | '30d'>
                ariaLabel="Chart timeframe"
                value={trendRange}
                onChange={setTrendRange}
                items={[
                  { id: '7d', label: '7 Days' },
                  { id: '30d', label: '30 Days' },
                ]}
              />
            }
          />

          <svg
            viewBox="0 0 420 164"
            className="w-full h-48"
            role="img"
            aria-label="Habit completion bar chart"
          >
            {[25, 60, 95, 128].map((yPos) => (
              <line
                key={yPos}
                x1={10}
                y1={yPos}
                x2={410}
                y2={yPos}
                stroke="currentColor"
                strokeDasharray="3 3"
                className="text-zinc-200 dark:text-white/[0.08]"
              />
            ))}
            {dailySeries.map((pt, idx) => {
              const barHeight = Math.round((pt.count / maxDailyCount) * 100);
              const step = 390 / daysCount;
              const barWidth = trendRange === '7d' ? 32 : Math.max(6, Math.floor(step - 4));
              const x = 16 + idx * step + (step - barWidth) / 2;
              const y = 128 - Math.max(4, barHeight);
              const showLabel = trendRange === '7d' || idx % 5 === 0 || idx === daysCount - 1;
              return (
                <g key={pt.dateKey} className="group">
                  <title>
                    {pt.dateKey}: {pt.count} check-in{pt.count === 1 ? '' : 's'}
                  </title>
                  <rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={Math.max(4, barHeight)}
                    rx={trendRange === '7d' ? 4 : 2}
                    className={
                      pt.count > 0
                        ? 'fill-blue-600 dark:fill-blue-500 group-hover:fill-blue-400 transition-colors'
                        : 'fill-zinc-200 dark:fill-white/[0.08]'
                    }
                  />
                  {trendRange === '7d' && (
                    <text
                      x={x + barWidth / 2}
                      y={y - 6}
                      textAnchor="middle"
                      className="fill-zinc-600 dark:fill-zinc-300 text-[10px] font-mono tabular-nums"
                    >
                      {pt.count}
                    </text>
                  )}
                  {showLabel && (
                    <text
                      x={x + barWidth / 2}
                      y={148}
                      textAnchor="middle"
                      className="fill-zinc-500 dark:fill-zinc-400 text-[9px] font-mono tabular-nums"
                    >
                      {pt.dateKey.slice(5)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </Surface>

        {/* Category Breakdown & Missed Patterns */}
        <Surface className="lg:col-span-5 p-5 space-y-4">
          <SectionHeader
            title="Category & Missed Patterns"
            description="Consistency rates and weekday friction insights."
            right={<BarChart3 className="w-4 h-4 text-zinc-400" />}
          />

          {categoryStats.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No habit data yet"
              description="Add a habit and log check-ins to reveal category breakdown."
            />
          ) : (
            <div className="space-y-3.5">
              {categoryStats.map((cat) => (
                <div key={cat.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium capitalize text-zinc-950 dark:text-white">
                      {cat.category}
                    </span>
                    <span className="text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {cat.completed} done · {cat.missed} missed · {cat.habitCount} habit
                      {cat.habitCount === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                      style={{ width: `${cat.rate}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-zinc-200/80 dark:border-white/[0.07] space-y-1.5">
            <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Missed-Day Pattern Insight
            </p>
            {worstWeekday && worstWeekday.count > 0 ? (
              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Most missed check-ins occurred on{' '}
                <strong className="text-zinc-950 dark:text-white">{worstWeekday.dayName}</strong> (
                {worstWeekday.count} missed).
                {missedCategories.length > 0 && (
                  <>
                    {' '}
                    Highest friction category:{' '}
                    <strong className="capitalize text-zinc-950 dark:text-white">
                      {missedCategories[0]}
                    </strong>
                    .
                  </>
                )}
              </p>
            ) : (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                No missed-day pattern detected yet — keep protecting streak days with planned rest.
              </p>
            )}
          </div>
        </Surface>
      </div>

      {/* Personal Milestones */}
      <Surface className="p-5 space-y-4">
        <SectionHeader
          title="Personal Milestones"
          description="Earned badges, peak streak, and progression standing."
          right={
            <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
              {earnedBadges.length}/{BADGE_CATALOG.length} badges
            </span>
          }
        />

        <div className="flex flex-wrap gap-2.5 text-xs">
          <div className={`px-3 py-2 ${subSurfaceClass}`}>
            <span className="text-zinc-500 dark:text-zinc-400">Level:</span>{' '}
            <strong className="text-zinc-950 dark:text-white tabular-nums">{profile.level}</strong>
          </div>
          <div className={`px-3 py-2 ${subSurfaceClass}`}>
            <span className="text-zinc-500 dark:text-zinc-400">Peak Streak:</span>{' '}
            <strong className="text-zinc-950 dark:text-white tabular-nums">
              {profile.streakBest || 0}d
            </strong>
          </div>
          {earnedBadges.map((b) => (
            <div
              key={b.id}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-medium"
            >
              <Award className="w-3.5 h-3.5" />
              {b.title}
            </div>
          ))}
        </div>
      </Surface>

      {/* Personalized Habit Suggestions */}
      <Surface className="p-5 space-y-4">
        <SectionHeader
          title="Personalized Habit Suggestions"
          description="Get 3 tailored habit ideas based on your stated goals and category trends. Private notes remain private."
          right={
            <button
              type="button"
              disabled={!aiConsent || aiLoading}
              onClick={handleFetchAiRecommendations}
              className={btnPrimary}
            >
              {aiLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              {aiLoading ? 'Generating...' : 'Generate Suggestions'}
            </button>
          }
        />

        <div className={`flex items-center justify-between gap-4 p-3.5 ${subSurfaceClass}`}>
          <span className="text-xs text-zinc-700 dark:text-zinc-300">
            Allow using my stated goals and habit summary to generate suggestions.
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={aiConsent}
            aria-label="Consent to habit suggestions"
            onClick={() => setAiConsent((prev) => !prev)}
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
              aiConsent ? 'bg-blue-600' : 'bg-zinc-300 dark:bg-zinc-700'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                aiConsent ? 'translate-x-4.5' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {aiError && (
          <p className="text-xs text-rose-600 dark:text-rose-400">{aiError}</p>
        )}

        {recommendations.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
            {recommendations.map((rec, idx) => (
              <div
                key={`${rec.title}-${idx}`}
                className={`p-4 flex flex-col justify-between gap-3 ${subSurfaceClass}`}
              >
                <div className="space-y-1.5">
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums capitalize">
                    {rec.category} · {rec.targetValue} {rec.unit} · min {rec.minCompletion}
                  </p>
                  <h4 className="text-sm font-semibold text-zinc-950 dark:text-white">
                    {rec.title}
                  </h4>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {rec.rationale}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onAddRecommendedHabit({
                      title: rec.title,
                      category: rec.category,
                      habitMode: 'build',
                      scheduleType:
                        rec.scheduleType === 'flexible_weekly' ? 'flexible_weekly' : 'daily',
                      selectedDays: [1, 3, 5],
                      weeklyTarget: 3,
                      startDate: today,
                      endDate: '',
                      targetValue: rec.targetValue,
                      unit: rec.unit,
                      minCompletion: rec.minCompletion,
                      difficulty: rec.difficulty,
                      priority: 'medium',
                      reminderTime: '',
                      privacy: 'private',
                      stackedAfterId: '',
                    })
                  }
                  className={`${btnSecondary} min-h-[36px] text-xs`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add to My Habits
                </button>
              </div>
            ))}
          </div>
        )}
      </Surface>
    </div>
  );
};
