import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { HabitItem, TaskItem } from '../types/platform';
import { ambientSound, type AmbientSoundType } from '../services/ambientSoundService';
import { btnPrimary, btnSecondary, selectClass } from './ui/Primitives';
import { useCelebration } from './ui/RewardAnimations';

interface FocusPreset {
  id: string;
  label: string;
  minutes: number;
  mode: 'focus' | 'break';
  xp: number;
  coins: number;
}

const FOCUS_PRESETS: FocusPreset[] = [
  { id: 'p25', label: '25m Focus', minutes: 25, mode: 'focus', xp: 20, coins: 10 },
  { id: 'p50', label: '50m Deep', minutes: 50, mode: 'focus', xp: 35, coins: 20 },
  { id: 'p15', label: '15m Sprint', minutes: 15, mode: 'focus', xp: 15, coins: 8 },
  { id: 'b5', label: '5m Break', minutes: 5, mode: 'break', xp: 0, coins: 0 },
  { id: 'b15', label: '15m Rest', minutes: 15, mode: 'break', xp: 0, coins: 0 },
];

const SOUND_OPTIONS: { id: AmbientSoundType; label: string }[] = [
  { id: 'off', label: 'Silence' },
  { id: 'rain', label: 'Soft Rain' },
  { id: 'brown', label: 'Brown Noise' },
  { id: 'lofi_pad', label: 'Calm Tone' },
];

interface FocusTimerModalProps {
  open: boolean;
  onClose: () => void;
  tasks: TaskItem[];
  habits: HabitItem[];
  initialTarget?: { kind: 'task' | 'habit'; id: string } | null;
  profileFocusMinutes: number;
  onCompleteSession: (payload: {
    minutes: number;
    mode: 'focus' | 'break';
    linkedKind?: 'task' | 'habit';
    linkedId?: string;
    markLinkedDone: boolean;
  }) => Promise<void>;
}

export const FocusTimerModal: React.FC<FocusTimerModalProps> = ({
  open,
  onClose,
  tasks,
  habits,
  initialTarget,
  profileFocusMinutes,
  onCompleteSession,
}) => {
  const { triggerBurst, triggerMilestone } = useCelebration();

  const [presetId, setPresetId] = useState<string>('p25');
  const preset = useMemo(
    () => FOCUS_PRESETS.find((p) => p.id === presetId) || FOCUS_PRESETS[0],
    [presetId]
  );

  const [secondsLeft, setSecondsLeft] = useState(preset.minutes * 60);
  const [running, setRunning] = useState(false);
  const [distractionFree, setDistractionFree] = useState(false);
  const [soundType, setSoundType] = useState<AmbientSoundType>('off');
  const [soundVolume, setSoundVolume] = useState(0.25);

  const openTasks = useMemo(() => tasks.filter((t) => t.status === 'pending'), [tasks]);
  const activeHabits = useMemo(() => habits.filter((h) => h.status === 'active'), [habits]);

  const [linkedValue, setLinkedValue] = useState<string>('none');
  const [markLinkedDone, setMarkLinkedDone] = useState(true);
  const [completedSession, setCompletedSession] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const completedRef = useRef(false);

  useEffect(() => {
    if (!open) {
      setRunning(false);
      ambientSound.stop();
      setDistractionFree(false);
      return;
    }
    setCompletedSession(false);
    completedRef.current = false;
    if (initialTarget) {
      setLinkedValue(`${initialTarget.kind}:${initialTarget.id}`);
    }
  }, [open, initialTarget]);

  // Reset clock when changing preset while paused
  const handleSelectPreset = (nextId: string) => {
    const next = FOCUS_PRESETS.find((p) => p.id === nextId) || FOCUS_PRESETS[0];
    setPresetId(next.id);
    setRunning(false);
    setCompletedSession(false);
    completedRef.current = false;
    setSecondsLeft(next.minutes * 60);
  };

  // Web Audio ambient sound sync
  useEffect(() => {
    if (!open || soundType === 'off' || !running) {
      ambientSound.stop();
      return;
    }
    ambientSound.start(soundType, soundVolume);
    return () => {
      ambientSound.stop();
    };
  }, [open, soundType, running]);

  useEffect(() => {
    if (running && soundType !== 'off') {
      ambientSound.setVolume(soundVolume);
    }
  }, [soundVolume, running, soundType]);

  // Countdown tick
  useEffect(() => {
    if (!open || !running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, running]);

  const finishSession = async (minutesCompleted: number) => {
    if (completedRef.current || submitting) return;
    completedRef.current = true;
    setRunning(false);
    ambientSound.stop();
    ambientSound.playCompletionChime();
    setSubmitting(true);

    const [linkedKind, linkedId] =
      linkedValue !== 'none'
        ? (linkedValue.split(':') as ['task' | 'habit', string])
        : [undefined, undefined];

    try {
      await onCompleteSession({
        minutes: minutesCompleted,
        mode: preset.mode,
        linkedKind,
        linkedId,
        markLinkedDone: Boolean(linkedKind && linkedId && markLinkedDone && preset.mode === 'focus'),
      });
      setCompletedSession(true);
      if (preset.mode === 'focus') {
        triggerBurst({
          kind: 'action',
          xpDelta: preset.xp,
          coinsDelta: preset.coins,
        });
        triggerMilestone({
          kind: 'challenge',
          title: `${minutesCompleted}m Focus Complete`,
          subtitle: `+${preset.xp} XP & +${preset.coins} Coins earned`,
          xpDelta: preset.xp,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (open && running && secondsLeft === 0 && !completedRef.current) {
      void finishSession(preset.minutes);
    }
  }, [secondsLeft, open, running]);

  const totalSeconds = preset.minutes * 60;
  const elapsedSeconds = Math.max(0, totalSeconds - secondsLeft);
  const progressRatio = totalSeconds > 0 ? Math.min(1, elapsedSeconds / totalSeconds) : 0;
  const ringRadius = 86;
  const circumference = 2 * Math.PI * ringRadius;
  const dashOffset = circumference * (1 - progressRatio);

  const minsDisplay = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secsDisplay = String(secondsLeft % 60).padStart(2, '0');

  const canEarlyFinish =
    preset.mode === 'focus' && elapsedSeconds >= 60 && !completedSession && !submitting;

  if (!open) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className={`fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 transition-colors ${
          distractionFree
            ? 'bg-[#0C0E12]/98 backdrop-blur-md'
            : 'bg-black/55 backdrop-blur-[2px]'
        }`}
        role="dialog"
        aria-modal="true"
        aria-label="Focus Timer"
        onClick={(e) => {
          if (!distractionFree && e.target === e.currentTarget) onClose();
        }}
      >
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 18, scale: 0.98 }}
          transition={{ type: 'spring', stiffness: 360, damping: 30 }}
          className={`w-full max-w-md rounded-t-2xl sm:rounded-2xl border overflow-hidden shadow-2xl ${
            distractionFree
              ? 'bg-[#14171F] border-white/[0.12] text-[#F3F4F6]'
              : 'bg-white dark:bg-[#14171F] border-[#E5E7EB] dark:border-white/[0.1] text-[#111827] dark:text-[#F3F4F6]'
          }`}
        >
          {/* Header */}
          <div className="px-5 py-3.5 border-b border-[#E5E7EB] dark:border-white/[0.08] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-[#2563EB]/10 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                <Timer className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h3 className="text-[15px] font-bold truncate">Deep Focus Timer</h3>
                <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
                  Total logged: {profileFocusMinutes} mins
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setDistractionFree((v) => !v)}
                aria-label={distractionFree ? 'Exit distraction-free mode' : 'Distraction-free mode'}
                title={distractionFree ? 'Exit focus view' : 'Distraction-free view'}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#6B7280] dark:text-[#9CA3AF] hover:bg-[#F3F4F6] dark:hover:bg-[#1B1F2A]"
              >
                {distractionFree ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close focus timer"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#6B7280] dark:text-[#9CA3AF] hover:bg-[#F3F4F6] dark:hover:bg-[#1B1F2A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-5 space-y-5 max-h-[82vh] overflow-y-auto">
            {/* Presets */}
            {!distractionFree && (
              <div className="flex flex-wrap items-center gap-1.5 justify-center">
                {FOCUS_PRESETS.map((item) => {
                  const active = item.id === preset.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={running}
                      onClick={() => handleSelectPreset(item.id)}
                      className={`px-2.5 min-h-[32px] rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 ${
                        active
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-[#F3F4F6] dark:bg-[#1B1F2A] text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-[#F3F4F6]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Circular Timer Ring */}
            <div className="flex flex-col items-center justify-center py-1">
              <div className="relative w-52 h-52 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 200 200">
                  <circle
                    cx="100"
                    cy="100"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="10"
                    className="text-[#E5E7EB] dark:text-white/[0.08]"
                  />
                  <motion.circle
                    cx="100"
                    cy="100"
                    r={ringRadius}
                    fill="none"
                    stroke={
                      completedSession || preset.mode === 'break' ? '#059669' : '#2563EB'
                    }
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    animate={{ strokeDashoffset: dashOffset }}
                    transition={{ duration: 0.4, ease: 'easeOut' }}
                  />
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#9CA3AF]">
                    {completedSession
                      ? 'Completed'
                      : preset.mode === 'break'
                      ? 'Break Time'
                      : running
                      ? 'Deep Focus'
                      : 'Ready'}
                  </span>
                  <span className="text-4xl font-extrabold tabular-nums tracking-tight mt-1">
                    {minsDisplay}:{secsDisplay}
                  </span>
                  {preset.mode === 'focus' && (
                    <span className="text-[11px] font-semibold text-[#059669] dark:text-[#34D399] mt-1 tabular-nums">
                      +{preset.xp} XP · +{preset.coins} Coins
                    </span>
                  )}
                </div>
              </div>

              {/* Play/Pause/Reset */}
              <div className="flex items-center gap-2.5 mt-3">
                <button
                  type="button"
                  onClick={() => setRunning((r) => !r)}
                  disabled={completedSession || submitting}
                  className={`${btnPrimary} min-w-[132px]`}
                >
                  {running ? (
                    <>
                      <Pause className="w-4 h-4" /> Pause
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" /> {elapsedSeconds > 0 ? 'Resume' : 'Start Focus'}
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRunning(false);
                    setCompletedSession(false);
                    completedRef.current = false;
                    setSecondsLeft(preset.minutes * 60);
                  }}
                  aria-label="Reset timer"
                  className={btnSecondary}
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>

              {canEarlyFinish && (
                <button
                  type="button"
                  onClick={() => void finishSession(Math.max(1, Math.round(elapsedSeconds / 60)))}
                  className="mt-2.5 text-xs font-semibold text-[#059669] dark:text-[#34D399] hover:underline inline-flex items-center gap-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Finish & Log ({Math.max(1, Math.round(elapsedSeconds / 60))}m)
                </button>
              )}
            </div>

            {/* Ambient Soundscapes */}
            <div className="rounded-xl bg-[#F3F4F6] dark:bg-[#1B1F2A] border border-[#E5E7EB]/80 dark:border-white/[0.06] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold flex items-center gap-1.5">
                  {soundType === 'off' ? (
                    <VolumeX className="w-3.5 h-3.5 text-[#6B7280]" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
                  )}
                  Ambient Soundscape
                </span>
                {soundType !== 'off' && (
                  <input
                    type="range"
                    min={0.05}
                    max={0.55}
                    step={0.05}
                    value={soundVolume}
                    onChange={(e) => setSoundVolume(Number(e.target.value))}
                    aria-label="Ambient sound volume"
                    className="w-24 accent-[#2563EB]"
                  />
                )}
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {SOUND_OPTIONS.map((opt) => {
                  const active = soundType === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSoundType(opt.id)}
                      className={`min-h-[30px] rounded-md text-[11px] font-semibold transition-colors ${
                        active
                          ? 'bg-white dark:bg-[#232836] text-[#2563EB] dark:text-[#60A5FA] shadow-xs border border-[#E5E7EB] dark:border-white/[0.08]'
                          : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-[#F3F4F6]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Link Task or Habit */}
            {!distractionFree && preset.mode === 'focus' && (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#6B7280] dark:text-[#9CA3AF]">
                  Link to Task or Habit (Optional)
                </label>
                <select
                  value={linkedValue}
                  onChange={(e) => setLinkedValue(e.target.value)}
                  className={`${selectClass} w-full`}
                >
                  <option value="none">General study / no specific item</option>
                  {openTasks.length > 0 && (
                    <optgroup label="Open Tasks">
                      {openTasks.map((t) => (
                        <option key={`task_${t.id}`} value={`task:${t.id}`}>
                          Task: {t.title}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {activeHabits.length > 0 && (
                    <optgroup label="Active Habits">
                      {activeHabits.map((h) => (
                        <option key={`habit_${h.id}`} value={`habit:${h.id}`}>
                          Habit: {h.title}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>

                {linkedValue !== 'none' && (
                  <label className="flex items-center gap-2 text-xs text-[#6B7280] dark:text-[#9CA3AF] pt-0.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={markLinkedDone}
                      onChange={(e) => setMarkLinkedDone(e.target.checked)}
                      className="rounded border-[#D1D5DB] text-[#2563EB] focus:ring-[#2563EB]"
                    />
                    Auto-complete linked item when session finishes
                  </label>
                )}
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
