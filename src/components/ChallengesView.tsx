import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronLeft,
  Code2,
  Droplets,
  Flag,
  Plus,
  Sunrise,
  Trophy,
  Users,
} from 'lucide-react';
import { MEASUREMENT_UNITS, STUDENT_CATEGORIES } from '../lib/catalog';
import { ChallengeItem, ChallengeParticipant } from '../types/platform';
import {
  ConfirmModal,
  EmptyState,
  ModalShell,
  Surface,
  btnDanger,
  btnFabPlus,
  btnPrimary,
  btnPrimaryPill,
  btnSecondary,
  inputClass,
  selectClass,
  textareaClass,
} from './ui/Primitives';

interface ChallengesViewProps {
  uid: string;
  challenges: ChallengeItem[];
  myParticipations: ChallengeParticipant[];
  onCreateChallenge: (payload: {
    title: string;
    description: string;
    category: string;
    targetValue: number;
    unit: string;
    durationDays: number;
    rulesSummary: string;
  }) => Promise<void>;
  onJoinChallenge: (challenge: ChallengeItem) => Promise<void>;
  onLeaveChallenge: (challenge: ChallengeItem) => Promise<void>;
  onLogChallengeProgress: (
    challenge: ChallengeItem,
    participation: ChallengeParticipant,
    increment: number
  ) => Promise<void>;
  onReportChallenge: (challenge: ChallengeItem, reason: string) => Promise<void>;
  onNavigateSocial?: () => void;
  onNavigateCampus?: () => void;
}

function getChallengeIcon(category: string): React.ReactNode {
  const c = category.toLowerCase();
  if (c === 'health' || c === 'fitness') return <Droplets className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />;
  if (c === 'coding' || c === 'career') return <Code2 className="w-4 h-4 text-[#059669] dark:text-emerald-400" />;
  if (c === 'mindfulness' || c === 'sleep' || c === 'lifestyle')
    return <Sunrise className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
  return <BookOpen className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />;
}

export const ChallengesView: React.FC<ChallengesViewProps> = ({
  challenges,
  myParticipations,
  onCreateChallenge,
  onJoinChallenge,
  onLeaveChallenge,
  onLogChallengeProgress,
  onReportChallenge,
  onNavigateSocial,
  onNavigateCampus,
}) => {
  const [showCreate, setShowCreate] = useState(false);
  const [selectedChallenge, setSelectedChallenge] = useState<ChallengeItem | null>(null);
  const [logIncrement, setLogIncrement] = useState(1);
  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [confirmLeaveChallenge, setConfirmLeaveChallenge] = useState<ChallengeItem | null>(null);
  const [saving, setSaving] = useState(false);

  // Create form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('study');
  const [targetValue, setTargetValue] = useState(5);
  const [unit, setUnit] = useState('sessions');
  const [durationDays, setDurationDays] = useState(7);
  const [rulesSummary, setRulesSummary] = useState(
    'Log one honest daily check-in per completed session.'
  );

  const participationMap = useMemo(() => {
    const map = new Map<string, ChallengeParticipant>();
    myParticipations.forEach((p) => map.set(p.challengeId, p));
    return map;
  }, [myParticipations]);

  const activeChallenges = useMemo(
    () => challenges.filter((c) => c.status !== 'flagged'),
    [challenges]
  );

  const joinedChallenges = useMemo(
    () => activeChallenges.filter((c) => participationMap.has(c.id)),
    [activeChallenges, participationMap]
  );

  const exploreChallenges = useMemo(
    () => activeChallenges.filter((c) => !participationMap.has(c.id)),
    [activeChallenges, participationMap]
  );

  const primaryActiveChallenge =
    joinedChallenges.find((c) => !participationMap.get(c.id)?.completed) ||
    joinedChallenges[0] ||
    null;

  const activeSelectedChallenge = useMemo(
    () =>
      selectedChallenge
        ? activeChallenges.find((c) => c.id === selectedChallenge.id) || null
        : null,
    [selectedChallenge, activeChallenges]
  );

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onCreateChallenge({
        title: title.trim().slice(0, 140),
        description: description.trim().slice(0, 1000),
        category,
        targetValue: Math.max(1, Math.min(100000, Number(targetValue) || 1)),
        unit: unit.trim().slice(0, 32) || 'sessions',
        durationDays: Math.max(1, Math.min(365, Number(durationDays) || 7)),
        rulesSummary:
          rulesSummary.trim().slice(0, 600) ||
          'Log honest progress toward your personal challenge target.',
      });
      setTitle('');
      setDescription('');
      setShowCreate(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-5"
    >
      {/* Clean Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-extrabold tracking-tight text-[#111827] dark:text-[#F3F4F6]">
            Challenges
          </h1>
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5 tabular-nums">
            {joinedChallenges.length} active · {exploreChallenges.length} available
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onNavigateSocial && (
            <button
              type="button"
              onClick={onNavigateSocial}
              className={`${btnSecondary} min-h-[38px] px-3 text-xs`}
            >
              <Users className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
              <span>Squads</span>
            </button>
          )}
          {onNavigateCampus && (
            <button
              type="button"
              onClick={onNavigateCampus}
              className={`${btnSecondary} min-h-[38px] px-3 text-xs`}
            >
              <Building2 className="w-3.5 h-3.5 text-[#059669] dark:text-[#34D399]" />
              <span>Leagues</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className={btnFabPlus}
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>New Challenge</span>
          </button>
        </div>
      </div>

      {/* Responsive Split: Active Sprint Card + Available Challenges */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-6 space-y-4">
          {primaryActiveChallenge ? (
            (() => {
              const part = participationMap.get(primaryActiveChallenge.id)!;
              const pct = Math.min(
                100,
                Math.round(
                  (part.progressValue / Math.max(1, primaryActiveChallenge.targetValue)) * 100
                )
              );
              return (
                <div className="rounded-xl bg-[#111827] dark:bg-[#14171F] text-white border border-black/10 dark:border-white/[0.08] p-6 space-y-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <p className="text-xs font-medium text-white/65">
                        Active Sprint · {primaryActiveChallenge.durationDays} days · +60 XP
                      </p>
                      <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight leading-snug">
                        {primaryActiveChallenge.title}
                      </h2>
                      <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                        {primaryActiveChallenge.description ||
                          `Complete ${primaryActiveChallenge.targetValue} ${primaryActiveChallenge.unit} within ${primaryActiveChallenge.durationDays} days.`}
                      </p>
                    </div>
                    <motion.span
                      animate={part.completed ? { rotate: [0, -10, 10, 0], scale: [1, 1.18, 1] } : {}}
                      transition={{ duration: 0.45 }}
                      className="w-10 h-10 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center shrink-0"
                    >
                      <Trophy className="w-5 h-5 text-amber-400" />
                    </motion.span>
                  </div>

                  {/* Animated Progress Bar */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="text-white/70">Progress</span>
                      <motion.span
                        key={`chal-prog-${part.progressValue}`}
                        initial={{ scale: 1.15, color: '#34D399' }}
                        animate={{ scale: 1, color: '#FFFFFF' }}
                        transition={{ duration: 0.3 }}
                        className="font-bold"
                      >
                        {part.progressValue} / {primaryActiveChallenge.targetValue}{' '}
                        {primaryActiveChallenge.unit} ({pct}%)
                      </motion.span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-white/15 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                        className="h-full rounded-full bg-[#34D399]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    {!part.completed && (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        onClick={() => void onLogChallengeProgress(primaryActiveChallenge, part, 1)}
                        className="min-h-[40px] px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors"
                      >
                        Log +1 {primaryActiveChallenge.unit}
                      </motion.button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setLogIncrement(1);
                        setSelectedChallenge(primaryActiveChallenge);
                      }}
                      className="min-h-[40px] px-4 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <span>Details</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })()
          ) : (
            <div className="rounded-xl bg-[#111827] dark:bg-[#14171F] text-white border border-black/10 dark:border-white/[0.08] p-6 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-white/65">Personal Sprints</p>
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight">
                    Set a focused target
                  </h2>
                  <p className="text-xs sm:text-sm text-white/75 leading-relaxed max-w-sm">
                    Join a structured challenge on the right or define your own 7-day study sprint to
                    earn +60 milestone XP.
                  </p>
                </div>
                <span className="w-10 h-10 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
                  <Trophy className="w-5 h-5 text-amber-400" />
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="min-h-[40px] px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-4 h-4" />
                Create Personal Challenge
              </button>
            </div>
          )}

          {joinedChallenges.length > 1 && (
            <Surface className="overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E5E7EB] dark:border-white/[0.08]">
                <p className="text-xs font-bold text-[#111827] dark:text-[#F3F4F6]">
                  Other Active Challenges
                </p>
              </div>
              <div className="divide-y divide-[#E5E7EB] dark:divide-white/[0.07]">
                {joinedChallenges.slice(1).map((ch) => {
                  const part = participationMap.get(ch.id)!;
                  const pct = Math.min(
                    100,
                    Math.round((part.progressValue / Math.max(1, ch.targetValue)) * 100)
                  );
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        setLogIncrement(1);
                        setSelectedChallenge(ch);
                      }}
                      className="w-full text-left px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FAFBFD] dark:hover:bg-white/[0.02] transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#111827] dark:text-[#F3F4F6] truncate">
                          {ch.title}
                        </p>
                        <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] tabular-nums mt-0.5">
                          {part.progressValue} / {ch.targetValue} {ch.unit} · {pct}%
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                    </button>
                  );
                })}
              </div>
            </Surface>
          )}
        </div>

        {/* Right Column: Available Personal Challenges */}
        <Surface className="lg:col-span-6 overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5E7EB] dark:border-white/[0.08] flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-[#111827] dark:text-[#F3F4F6]">
              Explore Challenges
            </h2>
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline"
            >
              Create Custom
            </button>
          </div>

          {exploreChallenges.length === 0 ? (
            <EmptyState
              icon={Trophy}
              title={joinedChallenges.length > 0 ? 'All available challenges joined' : 'No challenges yet'}
              description="Create a focused personal challenge—like 5 deep-work sessions this week."
              action={
                <button type="button" onClick={() => setShowCreate(true)} className={btnPrimary}>
                  <Plus className="w-4 h-4" />
                  Create Challenge
                </button>
              }
            />
          ) : (
            <div className="divide-y divide-[#E5E7EB] dark:divide-white/[0.07]">
              {exploreChallenges.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setSelectedChallenge(ch)}
                  className="w-full text-left px-5 py-4 flex items-center justify-between gap-3.5 hover:bg-[#FAFBFD] dark:hover:bg-white/[0.02] transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <span className="w-10 h-10 rounded-lg bg-[#F3F4F6] dark:bg-[#1B1F2A] border border-[#E5E7EB] dark:border-white/[0.08] flex items-center justify-center shrink-0">
                      {getChallengeIcon(ch.category)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#111827] dark:text-[#F3F4F6] truncate">
                        {ch.title}
                      </p>
                      <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5 truncate tabular-nums">
                        {ch.targetValue} {ch.unit} · {ch.durationDays} days · +60 XP
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                </button>
              ))}
            </div>
          )}
        </Surface>
      </div>

      {/* CHALLENGE DETAILS MODAL */}
      <AnimatePresence>
        {activeSelectedChallenge &&
          (() => {
            const part = participationMap.get(activeSelectedChallenge.id);
            const pct = part
              ? Math.min(
                  100,
                  Math.round(
                    (part.progressValue / Math.max(1, activeSelectedChallenge.targetValue)) * 100
                  )
                )
              : 0;

            return (
              <ModalShell
                title="Challenge Details"
                onClose={() => {
                  setSelectedChallenge(null);
                  setShowReport(false);
                }}
                headerIcon={
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedChallenge(null);
                      setShowReport(false);
                    }}
                    aria-label="Back"
                    className="w-8 h-8 -ml-1 rounded-lg flex items-center justify-center text-[#6B7280] hover:bg-[#F3F4F6] dark:hover:bg-[#1B1F2A]"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                }
              >
                <div className="space-y-5">
                  <div className="space-y-1.5">
                    <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] capitalize">
                      {activeSelectedChallenge.category} · {activeSelectedChallenge.durationDays} days · +60 XP reward
                    </p>
                    <h2 className="text-xl font-extrabold text-[#111827] dark:text-[#F3F4F6]">
                      {activeSelectedChallenge.title}
                    </h2>
                    <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] leading-relaxed">
                      {activeSelectedChallenge.description ||
                        `Complete ${activeSelectedChallenge.targetValue} ${activeSelectedChallenge.unit} in ${activeSelectedChallenge.durationDays} days.`}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="text-[#6B7280] dark:text-[#9CA3AF]">Progress</span>
                      <span className="font-bold text-[#111827] dark:text-[#F3F4F6]">
                        {part ? part.progressValue : 0} / {activeSelectedChallenge.targetValue}{' '}
                        {activeSelectedChallenge.unit} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[#F3F4F6] dark:bg-[#1B1F2A] overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                        className="h-full rounded-full bg-[#2563EB]"
                      />
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#F3F4F6] dark:bg-[#1B1F2A] p-4 space-y-1">
                    <p className="text-xs font-bold text-[#111827] dark:text-[#F3F4F6]">
                      Completion Rules
                    </p>
                    <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] leading-relaxed">
                      {activeSelectedChallenge.rulesSummary}
                    </p>
                  </div>

                  {part ? (
                    part.completed ? (
                      <div className="rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 px-4 py-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2 font-semibold">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        Challenge completed! Your +60 XP milestone has been credited.
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <input
                          type="number"
                          min={1}
                          max={activeSelectedChallenge.targetValue}
                          value={logIncrement}
                          onChange={(e) => setLogIncrement(Math.max(1, Number(e.target.value)))}
                          className={`${inputClass} w-24 tabular-nums`}
                        />
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          onClick={async () => {
                            await onLogChallengeProgress(
                              activeSelectedChallenge,
                              part,
                              logIncrement
                            );
                          }}
                          className={`${btnPrimaryPill} flex-1`}
                        >
                          Log +{logIncrement} {activeSelectedChallenge.unit}
                        </motion.button>
                      </div>
                    )
                  ) : (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => void onJoinChallenge(activeSelectedChallenge)}
                      className={`${btnPrimaryPill} w-full`}
                    >
                      Join Challenge
                    </motion.button>
                  )}

                  {showReport ? (
                    <div className="space-y-2.5 pt-3 border-t border-[#E5E7EB] dark:border-white/[0.08]">
                      <input
                        type="text"
                        value={reportReason}
                        onChange={(e) => setReportReason(e.target.value)}
                        placeholder="Reason for reporting this challenge..."
                        className={inputClass}
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowReport(false)}
                          className={`${btnSecondary} min-h-[36px] text-xs`}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!reportReason.trim()) return;
                            await onReportChallenge(activeSelectedChallenge, reportReason.trim());
                            setReportReason('');
                            setShowReport(false);
                          }}
                          className={`${btnDanger} min-h-[36px] text-xs`}
                        >
                          Submit Report
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between pt-3 border-t border-[#E5E7EB] dark:border-white/[0.08]">
                      <button
                        type="button"
                        onClick={() => setShowReport(true)}
                        className="text-xs text-[#6B7280] hover:text-red-500 inline-flex items-center gap-1"
                      >
                        <Flag className="w-3.5 h-3.5" />
                        Report
                      </button>
                      {part && (
                        <button
                          type="button"
                          onClick={() => {
                            const target = activeSelectedChallenge;
                            setSelectedChallenge(null);
                            setConfirmLeaveChallenge(target);
                          }}
                          className="text-xs font-semibold text-red-600 dark:text-red-400 hover:underline"
                        >
                          Leave Challenge
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </ModalShell>
            );
          })()}
      </AnimatePresence>

      {/* Create Challenge Modal */}
      <AnimatePresence>
        {showCreate && (
          <ModalShell
            title="Create Personal Challenge"
            subtitle="Set a measurable goal and duration to stay accountable."
            onClose={() => setShowCreate(false)}
          >
            <form onSubmit={(e) => void handleCreateSubmit(e)} className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                  Challenge Title <span className="text-red-500">*</span>
                </span>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., 5 Deep-Work Study Sessions"
                  className={inputClass}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                  Description (optional)
                </span>
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Complete 5 focused study sessions this week."
                  className={textareaClass}
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    Category
                  </span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className={`${selectClass} w-full capitalize`}
                  >
                    {STUDENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    Duration (days)
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    required
                    value={durationDays}
                    onChange={(e) => setDurationDays(Number(e.target.value))}
                    className={`${inputClass} tabular-nums`}
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    Target Value
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={100000}
                    required
                    value={targetValue}
                    onChange={(e) => setTargetValue(Number(e.target.value))}
                    className={`${inputClass} tabular-nums`}
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">Unit</span>
                  <select
                    value={MEASUREMENT_UNITS.includes(unit) ? unit : 'sessions'}
                    onChange={(e) => setUnit(e.target.value)}
                    className={`${selectClass} w-full`}
                  >
                    {MEASUREMENT_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                  Self-Check Rules
                </span>
                <input
                  type="text"
                  required
                  maxLength={600}
                  value={rulesSummary}
                  onChange={(e) => setRulesSummary(e.target.value)}
                  className={inputClass}
                />
              </label>

              <button type="submit" disabled={saving} className={`${btnPrimary} w-full`}>
                {saving ? 'Creating...' : 'Create Challenge'}
              </button>
            </form>
          </ModalShell>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {confirmLeaveChallenge && (
          <ConfirmModal
            title="Leave Challenge"
            message={`Remove yourself from "${confirmLeaveChallenge.title}"? Your progress record for this challenge will be cleared.`}
            confirmLabel="Leave Challenge"
            onConfirm={async () => {
              const target = confirmLeaveChallenge;
              setConfirmLeaveChallenge(null);
              await onLeaveChallenge(target);
            }}
            onCancel={() => setConfirmLeaveChallenge(null)}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
};
