import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Award, Check, Sparkles, Trophy, Zap } from 'lucide-react';

export type BurstKind = 'task' | 'habit' | 'challenge' | 'action' | 'badge';

export interface BurstOptions {
  kind: BurstKind;
  xpDelta?: number;
  coinsDelta?: number;
  x?: number;
  y?: number;
}

export interface MilestoneOptions {
  kind: 'challenge' | 'level_up' | 'badge';
  title: string;
  subtitle?: string;
  xpDelta?: number;
}

interface ActiveBurst {
  id: string;
  kind: BurstKind;
  xpDelta: number;
  coinsDelta: number;
  x: number;
  y: number;
}

interface ActiveMilestone extends MilestoneOptions {
  id: string;
}

interface CelebrationContextValue {
  triggerBurst: (opts: BurstOptions) => void;
  triggerMilestone: (opts: MilestoneOptions) => void;
}

const CelebrationContext = createContext<CelebrationContextValue>({
  triggerBurst: () => {},
  triggerMilestone: () => {},
});

export function useCelebration(): CelebrationContextValue {
  return useContext(CelebrationContext);
}

const BURST_COLORS: Record<BurstKind, string[]> = {
  task: ['#10B981', '#34D399', '#2563EB', '#F59E0B', '#60A5FA'],
  habit: ['#10B981', '#059669', '#38BDF8', '#F59E0B', '#A7F3D0'],
  challenge: ['#2563EB', '#38BDF8', '#F59E0B', '#10B981', '#FBBF24'],
  badge: ['#F59E0B', '#FBBF24', '#2563EB', '#10B981', '#38BDF8'],
  action: ['#2563EB', '#60A5FA', '#10B981', '#38BDF8'],
};

const PARTICLE_VECTORS = Array.from({ length: 12 }, (_, idx) => {
  const angle = (idx / 12) * Math.PI * 2 + (idx % 2 === 0 ? 0.12 : -0.08);
  const dist = idx % 2 === 0 ? 44 : 30;
  return {
    dx: Math.cos(angle) * dist,
    dy: Math.sin(angle) * dist,
    size: idx % 3 === 0 ? 7 : 5,
    diamond: idx % 3 === 1,
    delay: (idx % 3) * 0.018,
  };
});

const CONFETTI_PIECES = Array.from({ length: 24 }, (_, idx) => {
  const angle = -Math.PI / 2 + ((idx - 11.5) / 12) * 1.15;
  const speed = 110 + (idx % 5) * 34;
  return {
    dx: Math.cos(angle) * speed,
    dy: Math.sin(angle) * speed - 18,
    rot: (idx % 2 === 0 ? 1 : -1) * (120 + (idx % 4) * 65),
    color: ['#2563EB', '#10B981', '#F59E0B', '#38BDF8', '#F43F5E'][idx % 5],
    w: idx % 2 === 0 ? 8 : 6,
    h: idx % 3 === 0 ? 8 : 12,
    delay: (idx % 6) * 0.025,
  };
});

export const CelebrationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [bursts, setBursts] = useState<ActiveBurst[]>([]);
  const [milestone, setMilestone] = useState<ActiveMilestone | null>(null);
  const lastPointerRef = useRef<{ x: number; y: number; at: number }>({
    x: 0,
    y: 0,
    at: 0,
  });
  const milestoneTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const capturePointer = (e: PointerEvent) => {
      lastPointerRef.current = {
        x: e.clientX,
        y: e.clientY,
        at: Date.now(),
      };
    };
    window.addEventListener('pointerdown', capturePointer, { capture: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', capturePointer, { capture: true });
    };
  }, []);

  const triggerBurst = useCallback((opts: BurstOptions) => {
    const now = Date.now();
    const recentPointer =
      now - lastPointerRef.current.at < 1500 ? lastPointerRef.current : null;
    const fallbackX = typeof window !== 'undefined' ? window.innerWidth / 2 : 240;
    const fallbackY = typeof window !== 'undefined' ? window.innerHeight * 0.4 : 240;

    const x = typeof opts.x === 'number' ? opts.x : recentPointer?.x || fallbackX;
    const y = typeof opts.y === 'number' ? opts.y : recentPointer?.y || fallbackY;
    const id = `burst_${now}_${Math.random().toString(36).slice(2, 7)}`;

    setBursts((prev) => [
      ...prev.slice(-6),
      {
        id,
        kind: opts.kind,
        xpDelta: opts.xpDelta || 0,
        coinsDelta: opts.coinsDelta || 0,
        x,
        y,
      },
    ]);

    window.setTimeout(() => {
      setBursts((prev) => prev.filter((b) => b.id !== id));
    }, 950);
  }, []);

  const triggerMilestone = useCallback((opts: MilestoneOptions) => {
    const id = `ms_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setMilestone({ ...opts, id });
    if (milestoneTimerRef.current) {
      window.clearTimeout(milestoneTimerRef.current);
    }
    milestoneTimerRef.current = window.setTimeout(() => {
      setMilestone((curr) => (curr?.id === id ? null : curr));
    }, 2600);
  }, []);

  const ctxVal = useMemo(
    () => ({ triggerBurst, triggerMilestone }),
    [triggerBurst, triggerMilestone]
  );

  return (
    <CelebrationContext.Provider value={ctxVal}>
      {children}

      {/* Global Coordinate-Aware Particle & XP Pop Layer */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[70] overflow-hidden"
      >
        <AnimatePresence>
          {bursts.map((b) => {
            const palette = BURST_COLORS[b.kind];
            const particleCount = b.kind === 'action' ? 8 : 12;
            const ringColor =
              b.kind === 'challenge' || b.kind === 'action'
                ? 'border-[#2563EB]'
                : b.kind === 'badge'
                ? 'border-[#F59E0B]'
                : 'border-[#10B981]';

            return (
              <div
                key={b.id}
                style={{ left: b.x, top: b.y }}
                className="fixed -translate-x-1/2 -translate-y-1/2"
              >
                {/* Expanding Instagram/YouTube-style shockwave ring */}
                <motion.span
                  initial={{ scale: 0.25, opacity: 0.9 }}
                  animate={{ scale: 2.1, opacity: 0 }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  className={`block w-11 h-11 rounded-full border-2 ${ringColor}`}
                />

                {/* Radial particles */}
                {PARTICLE_VECTORS.slice(0, particleCount).map((p, idx) => (
                  <motion.span
                    key={idx}
                    initial={{ x: 0, y: 0, scale: 0.3, opacity: 1, rotate: 0 }}
                    animate={{
                      x: p.dx,
                      y: p.dy,
                      scale: [0.5, 1.15, 0],
                      opacity: [1, 1, 0],
                      rotate: p.diamond ? 135 : 45,
                    }}
                    transition={{
                      duration: 0.56,
                      delay: p.delay,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    style={{
                      width: p.size,
                      height: p.size,
                      backgroundColor: palette[idx % palette.length],
                      borderRadius: p.diamond ? '2px' : '9999px',
                    }}
                    className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 block"
                  />
                ))}

                {/* Game-style floating +XP / +Coins pop */}
                {(b.xpDelta > 0 || b.coinsDelta > 0) && (
                  <motion.div
                    initial={{ y: -4, scale: 0.55, opacity: 0 }}
                    animate={{
                      y: -56,
                      scale: [0.6, 1.16, 1],
                      opacity: [0, 1, 1, 0],
                    }}
                    transition={{
                      duration: 0.88,
                      times: [0, 0.2, 0.65, 1],
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="absolute left-1/2 top-0 -translate-x-1/2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#111827] dark:bg-white text-white dark:text-[#111827] text-xs font-extrabold tabular-nums shadow-lg whitespace-nowrap"
                  >
                    {b.xpDelta > 0 && (
                      <>
                        <Zap className="w-3.5 h-3.5 text-amber-400 dark:text-amber-500 fill-current" />
                        <span>+{b.xpDelta} XP</span>
                      </>
                    )}
                    {b.coinsDelta > 0 && (
                      <span className="text-amber-300 dark:text-amber-600">
                        {b.xpDelta > 0 ? '· ' : ''}+{b.coinsDelta}c
                      </span>
                    )}
                  </motion.div>
                )}
              </div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Game / Duolingo Milestone Celebration Overlay */}
      <AnimatePresence>
        {milestone && (
          <div className="pointer-events-none fixed inset-x-0 top-16 sm:top-8 z-[80] flex justify-center px-4">
            <motion.div
              key={milestone.id}
              initial={{ opacity: 0, y: -28, scale: 0.84 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -16, scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 420, damping: 26 }}
              onClick={() => setMilestone(null)}
              className="pointer-events-auto relative overflow-visible cursor-pointer select-none rounded-2xl bg-[#111827] dark:bg-[#181C26] text-white border border-white/15 px-5 py-3.5 shadow-2xl flex items-center gap-3.5 max-w-sm w-full"
            >
              {/* Confetti burst behind emblem */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-10 top-1/2 -translate-y-1/2"
              >
                {CONFETTI_PIECES.map((c, idx) => (
                  <motion.span
                    key={idx}
                    initial={{ x: 0, y: 0, opacity: 1, scale: 0.5, rotate: 0 }}
                    animate={{
                      x: c.dx,
                      y: c.dy,
                      opacity: [1, 1, 0],
                      scale: [0.8, 1, 0.7],
                      rotate: c.rot,
                    }}
                    transition={{
                      duration: 1.05,
                      delay: c.delay,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    style={{
                      width: c.w,
                      height: c.h,
                      backgroundColor: c.color,
                    }}
                    className="absolute block rounded-[2px]"
                  />
                ))}
              </div>

              <motion.div
                initial={{ rotate: -18, scale: 0.5 }}
                animate={{ rotate: [0, -8, 6, 0], scale: [0.6, 1.18, 1] }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                  milestone.kind === 'level_up'
                    ? 'bg-[#2563EB]/25 text-[#60A5FA] border border-[#60A5FA]/30'
                    : milestone.kind === 'challenge'
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-400/30'
                    : 'bg-amber-500/20 text-amber-400 border border-amber-400/30'
                }`}
              >
                {milestone.kind === 'challenge' ? (
                  <Trophy className="w-5 h-5" />
                ) : milestone.kind === 'level_up' ? (
                  <Sparkles className="w-5 h-5" />
                ) : (
                  <Award className="w-5 h-5" />
                )}
              </motion.div>

              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                  {milestone.subtitle ||
                    (milestone.kind === 'level_up'
                      ? 'Level Up'
                      : milestone.kind === 'challenge'
                      ? 'Challenge Complete'
                      : 'Badge Unlocked')}
                </p>
                <p className="text-sm font-extrabold text-white truncate mt-0.5">
                  {milestone.title}
                </p>
              </div>

              {typeof milestone.xpDelta === 'number' && milestone.xpDelta > 0 && (
                <motion.div
                  initial={{ scale: 0.7 }}
                  animate={{ scale: [0.7, 1.15, 1] }}
                  transition={{ delay: 0.12, duration: 0.32 }}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-extrabold tabular-nums shrink-0"
                >
                  +{milestone.xpDelta} XP
                </motion.div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </CelebrationContext.Provider>
  );
};

interface AnimatedCheckRingProps {
  checked: boolean;
  onClick: () => void;
  ariaLabel: string;
  size?: 'sm' | 'md';
  accent?: 'emerald' | 'blue';
}

export const AnimatedCheckRing: React.FC<AnimatedCheckRingProps> = ({
  checked,
  onClick,
  ariaLabel,
  size = 'md',
  accent = 'emerald',
}) => {
  const dim = size === 'sm' ? 'w-8 h-8' : 'w-9 h-9';
  const circleDim = size === 'sm' ? 'w-5 h-5' : 'w-5.5 h-5.5';
  const bgDone =
    accent === 'blue'
      ? 'bg-[#2563EB] border-[#2563EB]'
      : 'bg-[#059669] border-[#059669]';
  const pulseRing =
    accent === 'blue' ? 'border-[#2563EB]' : 'border-[#10B981]';

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.78 }}
      animate={checked ? { scale: [1, 1.2, 0.94, 1] } : { scale: 1 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      onClick={onClick}
      aria-label={ariaLabel}
      className={`relative ${dim} flex items-center justify-center shrink-0 group`}
    >
      {/* Expanding ripple pulse when checked */}
      <AnimatePresence>
        {checked && (
          <motion.span
            key="pulse"
            initial={{ scale: 0.55, opacity: 0.85 }}
            animate={{ scale: 1.75, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            className={`pointer-events-none absolute ${circleDim} rounded-full border-2 ${pulseRing}`}
          />
        )}
      </AnimatePresence>

      <span
        className={`${circleDim} rounded-full border-[1.85px] flex items-center justify-center transition-colors duration-150 ${
          checked
            ? `${bgDone} text-white shadow-xs`
            : 'border-[#9CA3AF] dark:border-white/30 text-transparent group-hover:border-[#2563EB] group-hover:bg-[#2563EB]/10'
        }`}
      >
        {checked ? (
          <motion.svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none">
            <motion.path
              d="M3.2 8.4L6.4 11.6L12.8 4.8"
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
            />
          </motion.svg>
        ) : (
          <Check className="w-3 h-3 opacity-0 group-hover:opacity-40 text-[#2563EB] transition-opacity" />
        )}
      </span>
    </motion.button>
  );
};
