import React, { useState } from 'react';
import { BarChart3, CheckCircle2, Flame, Loader2, Plus, Sparkles } from 'lucide-react';
import {
  CheckInRecord,
  HabitDifficulty,
  HabitItem,
  HabitMode,
  HabitScheduleType,
  PrivacyLevel,
  TaskItem,
  UserProfile,
} from '../types/platform';
import { shiftDateKey, todayDateKey } from '../engines/trackingEngine';
import { STUDENT_CATEGORIES } from '../lib/catalog';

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
  checkins: CheckInRecord[];
  onAddRecommendedHabit: (payload: {
    title: string;
    category: string;
    habitMode: HabitMode;
    scheduleType: HabitScheduleType;
    selectedDays: number[];
    weeklyTarget: number;
    targetValue: number;
    unit: string;
    minCompletion: number;
    difficulty: HabitDifficulty;
    privacy: PrivacyLevel;
    stackedAfterId: string;
  }) => Promise<void>;
}

export const AnalyticsAiView: React.FC<AnalyticsAiViewProps> = ({
  profile,
  tasks,
  habits,
  checkins,
  onAddRecommendedHabit,
}) => {
  const [aiConsent, setAiConsent] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [recommendations, setRecommendations] = useState<AiRecommendation[]>([]);

  const today = todayDateKey();
  const last7Days = Array.from({ length: 7 }, (_, i) => shiftDateKey(today, i - 6));

  const dailySeries = last7Days.map((dk) => {
    const done = checkins.filter(
      (c) => c.dateKey === dk && (c.status === 'completed' || c.status === 'partial')
    ).length;
    return { dateKey: dk, count: done };
  });
  const maxDailyCount = Math.max(1, ...dailySeries.map((d) => d.count));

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
  }).filter((s) => s.habitCount > 0 || s.completed > 0);

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'completed').length;
  const taskCompletionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const missedCategories = categoryStats
    .filter((s) => s.missed > 0)
    .sort((a, b) => b.missed - a.missed)
    .map((s) => s.category);

  const totalCheckinsDone = checkins.filter(
    (c) => c.status === 'completed' || c.status === 'partial'
  ).length;
  const topHabit = [...habits].sort((a, b) => (b.currentStreak || 0) - (a.currentStreak || 0))[0];

  const handleFetchAiRecommendations = async () => {
    setAiError(null);
    setAiLoading(true);
    try {
      const res = await fetch('/api/ai/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
      {/* Top Insights */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span className="font-medium">Total Check-Ins</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-zinc-950 dark:text-white tabular-nums">
            {totalCheckinsDone}
          </p>
          <p className="text-xs text-zinc-500 tabular-nums">
            Across {habits.length} tracked habit{habits.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span className="font-medium">Task Completion</span>
            <span className="font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
              {completedTasks}/{totalTasks}
            </span>
          </div>
          <p className="text-2xl font-bold text-zinc-950 dark:text-white tabular-nums">
            {taskCompletionRate}%
          </p>
          <div className="h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
            <div
              className="h-full bg-blue-600 rounded-full transition-all duration-300"
              style={{ width: `${taskCompletionRate}%` }}
            />
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span className="font-medium">Strongest Habit</span>
            <Flame className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-lg font-bold text-zinc-950 dark:text-white truncate pt-0.5">
            {topHabit ? topHabit.title : 'No active streak yet'}
          </p>
          <p className="text-xs text-zinc-500 tabular-nums">
            {topHabit ? `${topHabit.currentStreak || 0} day current streak` : 'Log a check-in to begin'}
          </p>
        </div>
      </div>

      {/* Charts Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-7 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
            <div>
              <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                7-Day Habit Trend
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Completed and partial check-ins per day
              </p>
            </div>
            <BarChart3 className="w-4 h-4 text-zinc-400 shrink-0" />
          </div>

          <svg viewBox="0 0 420 164" className="w-full h-48" role="img" aria-label="7 day habit completion bar chart">
            {[25, 60, 95, 128].map((yPos) => (
              <line
                key={yPos}
                x1={10}
                y1={yPos}
                x2={410}
                y2={yPos}
                stroke="currentColor"
                strokeDasharray="3 3"
                className="text-zinc-200 dark:text-zinc-800"
              />
            ))}
            {dailySeries.map((pt, idx) => {
              const barHeight = Math.round((pt.count / maxDailyCount) * 100);
              const x = 22 + idx * 56;
              const y = 128 - Math.max(4, barHeight);
              return (
                <g key={pt.dateKey} className="group">
                  <title>
                    {pt.dateKey}: {pt.count} check-in{pt.count === 1 ? '' : 's'}
                  </title>
                  <rect
                    x={x}
                    y={y}
                    width={32}
                    height={Math.max(4, barHeight)}
                    rx={5}
                    className={
                      pt.count > 0
                        ? 'fill-blue-600 group-hover:fill-blue-700 transition-colors'
                        : 'fill-zinc-200 dark:fill-zinc-800'
                    }
                  />
                  <text
                    x={x + 16}
                    y={y - 6}
                    textAnchor="middle"
                    className="fill-zinc-600 dark:fill-zinc-300 text-[10px] font-mono tabular-nums"
                  >
                    {pt.count}
                  </text>
                  <text
                    x={x + 16}
                    y={148}
                    textAnchor="middle"
                    className="fill-zinc-500 text-[10px] font-mono tabular-nums"
                  >
                    {pt.dateKey.slice(5)}
                  </text>
                </g>
              );
            })}
          </svg>
        </section>

        {/* Category Breakdown */}
        <section className="lg:col-span-5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="border-b border-zinc-100 dark:border-zinc-800 pb-3">
            <h2 className="text-base font-bold text-zinc-950 dark:text-white">
              Category Breakdown
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Consistency across your habit categories
            </p>
          </div>
          {categoryStats.length === 0 ? (
            <p className="text-xs text-zinc-500 py-4">Add habits to view category progress.</p>
          ) : (
            <div className="space-y-3.5">
              {categoryStats.map((cat) => (
                <div key={cat.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold capitalize text-zinc-950 dark:text-white">
                      {cat.category}
                    </span>
                    <span className="text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {cat.completed} done · {cat.missed} missed · {cat.habitCount} habit{cat.habitCount === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                      style={{ width: `${cat.rate}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Personalized Habit Suggestions */}
      <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-100 dark:border-zinc-800 pb-4">
          <div className="space-y-1 max-w-2xl">
            <h2 className="text-base font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              Personalized Habit Suggestions
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Get 3 tailored habit ideas based on your goals and category trends. Private notes and personal details stay private.
            </p>
          </div>
          <button
            type="button"
            disabled={!aiConsent || aiLoading}
            onClick={handleFetchAiRecommendations}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
          >
            {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            {aiLoading ? 'Generating...' : 'Generate Suggestions'}
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-800">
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
          <p className="text-xs text-red-600 dark:text-red-400">{aiError}</p>
        )}

        {recommendations.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
            {recommendations.map((rec, idx) => (
              <div
                key={`${rec.title}-${idx}`}
                className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800/40 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums capitalize">
                    {rec.category} · {rec.targetValue} {rec.unit} · min {rec.minCompletion}
                  </p>
                  <h4 className="text-sm font-bold text-zinc-950 dark:text-white">
                    {rec.title}
                  </h4>
                  <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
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
                      scheduleType: rec.scheduleType === 'flexible_weekly' ? 'flexible_weekly' : 'daily',
                      selectedDays: [1, 3, 5],
                      weeklyTarget: 3,
                      targetValue: rec.targetValue,
                      unit: rec.unit,
                      minCompletion: rec.minCompletion,
                      difficulty: rec.difficulty,
                      privacy: 'private',
                      stackedAfterId: '',
                    })
                  }
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add to My Habits
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
