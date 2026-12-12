import athleteFalconImg from '../assets/images/avatar_athlete_falcon_1796867488726.jpg';
import coderFoxImg from '../assets/images/avatar_coder_fox_1796867488358.jpg';
import scholarOwlImg from '../assets/images/avatar_scholar_owl_1796867488564.jpg';
import masterCrestImg from '../assets/images/badge_master_crest_1796867489277.jpg';
import { HabitDifficulty, HabitMode, HabitScheduleType } from '../types/platform';

export interface AvatarOption {
  id: string;
  label: string;
  imagePath: string;
  roleTitle: string;
}

export const AVATAR_CATALOG: AvatarOption[] = [
  {
    id: 'scholar_owl',
    label: 'Scholar Owl',
    imagePath: scholarOwlImg,
    roleTitle: 'Deep Focus & Study',
  },
  {
    id: 'coder_fox',
    label: 'Coder Fox',
    imagePath: coderFoxImg,
    roleTitle: 'Algorithms & Projects',
  },
  {
    id: 'athlete_falcon',
    label: 'Athlete Falcon',
    imagePath: athleteFalconImg,
    roleTitle: 'Fitness & Momentum',
  },
];

export const MASTER_CREST_IMAGE = masterCrestImg;

export interface AvatarFrameOption {
  id: string;
  label: string;
  ringClass: string;
  unlockHint: string;
  minLevel: number;
  minStreak?: number;
  rewardId?: string;
}

export const AVATAR_FRAMES: AvatarFrameOption[] = [
  {
    id: 'none',
    label: 'Classic Clean',
    ringClass: 'ring-1 ring-zinc-200 dark:ring-zinc-700',
    unlockHint: 'Default frame',
    minLevel: 1,
  },
  {
    id: 'cobalt',
    label: 'Cobalt Focus',
    ringClass: 'ring-2 ring-[#2563EB] ring-offset-2 ring-offset-white dark:ring-offset-[#14171F]',
    unlockHint: 'Reach Level 2 or unlock in Store',
    minLevel: 2,
    rewardId: 'frame_cobalt',
  },
  {
    id: 'emerald',
    label: 'Emerald Streak Aura',
    ringClass: 'ring-2 ring-[#059669] ring-offset-2 ring-offset-white dark:ring-offset-[#14171F]',
    unlockHint: '7-day streak, Level 3, or Store',
    minLevel: 3,
    minStreak: 7,
    rewardId: 'frame_emerald',
  },
  {
    id: 'gold_crest',
    label: 'Golden Vanguard',
    ringClass: 'ring-2 ring-amber-500 ring-offset-2 ring-offset-white dark:ring-offset-[#14171F]',
    unlockHint: 'Level 5 or unlock in Store',
    minLevel: 5,
    rewardId: 'rw_avatar_theme_indigo',
  },
];

export function isAvatarFrameUnlocked(
  frame: AvatarFrameOption,
  level: number,
  streakBest: number,
  unlockedItems: string[] = []
): boolean {
  if (level >= frame.minLevel) return true;
  if (frame.minStreak && streakBest >= frame.minStreak) return true;
  if (frame.rewardId && unlockedItems.includes(frame.rewardId)) return true;
  return false;
}

export function getPlayerCharacterTier(level: number, streakBest: number): {
  rank: string;
  subtitle: string;
  nextRank: string;
} {
  if (level >= 10 || streakBest >= 21) {
    return {
      rank: 'Grandmaster Sentinel',
      subtitle: 'Top consistency tier unlocked across study & campus leagues',
      nextRank: 'Maximum Character Tier Reached',
    };
  }
  if (level >= 5 || streakBest >= 10) {
    return {
      rank: 'Discipline Vanguard',
      subtitle: 'Sustained habits and competitive challenge momentum',
      nextRank: 'Level 10 or 21-day best streak for Grandmaster Sentinel',
    };
  }
  if (level >= 2 || streakBest >= 3) {
    return {
      rank: 'Campus Scholar',
      subtitle: 'Active daily check-ins and reliable routine execution',
      nextRank: 'Level 5 or 10-day best streak for Discipline Vanguard',
    };
  }
  return {
    rank: 'Novice Strider',
    subtitle: 'Starting your first habit loops and daily study targets',
    nextRank: 'Level 2 or 3-day best streak for Campus Scholar',
  };
}

export interface HabitTemplate {
  id: string;
  title: string;
  category: string;
  habitMode: HabitMode;
  scheduleType: HabitScheduleType;
  targetValue: number;
  unit: string;
  minCompletion: number;
  difficulty: HabitDifficulty;
  description: string;
}

export const HABIT_TEMPLATES: HabitTemplate[] = [
  {
    id: 'tpl_reading',
    title: 'Focused Academic Reading',
    category: 'reading',
    habitMode: 'build',
    scheduleType: 'daily',
    targetValue: 20,
    unit: 'pages',
    minCompletion: 5,
    difficulty: 'medium',
    description: 'Read 20 pages daily with a 5-page minimum fallback on exam days.',
  },
  {
    id: 'tpl_dsa',
    title: 'Solve Programming Questions',
    category: 'coding',
    habitMode: 'build',
    scheduleType: 'daily',
    targetValue: 3,
    unit: 'questions',
    minCompletion: 1,
    difficulty: 'hard',
    description: 'Build problem-solving consistency with at least 1 question on busy days.',
  },
  {
    id: 'tpl_study',
    title: 'Deep Study Sprint',
    category: 'study',
    habitMode: 'build',
    scheduleType: 'daily',
    targetValue: 45,
    unit: 'minutes',
    minCompletion: 15,
    difficulty: 'medium',
    description: 'Distraction-free lecture review or assignment progress.',
  },
  {
    id: 'tpl_exercise',
    title: 'Campus Fitness & Movement',
    category: 'health',
    habitMode: 'build',
    scheduleType: 'flexible_weekly',
    targetValue: 30,
    unit: 'minutes',
    minCompletion: 10,
    difficulty: 'medium',
    description: 'Flexible weekly movement goal on days that fit your timetable.',
  },
  {
    id: 'tpl_mindfulness',
    title: 'Evening Wind-Down',
    category: 'mindfulness',
    habitMode: 'build',
    scheduleType: 'daily',
    targetValue: 10,
    unit: 'minutes',
    minCompletion: 5,
    difficulty: 'easy',
    description: 'Reset focus before sleep with quiet reflection or journaling.',
  },
  {
    id: 'tpl_screen',
    title: 'Limit Late-Night Social Scrolling',
    category: 'health',
    habitMode: 'reduce',
    scheduleType: 'daily',
    targetValue: 30,
    unit: 'minutes',
    minCompletion: 30,
    difficulty: 'medium',
    description: 'Keep recreational screen time at or below 30 minutes after 10 PM.',
  },
];

export const STUDENT_CATEGORIES = [
  'study',
  'coding',
  'reading',
  'health',
  'mindfulness',
  'personal',
];

export const MEASUREMENT_UNITS = [
  'minutes',
  'pages',
  'questions',
  'sessions',
  'chapters',
  'glasses',
  'km',
];

export interface BadgeDefinition {
  id: string;
  title: string;
  criteria: string;
  xpBonus: number;
  category: 'milestone' | 'seasonal';
}

export const BADGE_CATALOG: BadgeDefinition[] = [
  { id: 'first_step', title: 'First Check-In', criteria: 'Complete your first daily habit check-in.', xpBonus: 25, category: 'milestone' },
  { id: 'task_finisher', title: 'Task Finisher', criteria: 'Complete at least 3 one-time tasks.', xpBonus: 30, category: 'milestone' },
  { id: 'routine_builder', title: 'Routine Architect', criteria: 'Create and run an ordered habit routine.', xpBonus: 35, category: 'milestone' },
  { id: 'streak_7', title: '7-Day Consistency', criteria: 'Reach a 7-day streak on any recurring habit.', xpBonus: 60, category: 'milestone' },
  { id: 'streak_30', title: '30-Day Mastery', criteria: 'Reach a 30-day best streak across any habit.', xpBonus: 120, category: 'milestone' },
  { id: 'challenge_runner', title: 'Challenge Explorer', criteria: 'Join and log progress in a platform or student challenge.', xpBonus: 40, category: 'milestone' },
  { id: 'challenge_finisher', title: 'Challenge Finisher', criteria: 'Complete a challenge target to earn a completion certificate.', xpBonus: 80, category: 'seasonal' },
  { id: 'season_spring', title: 'Campus Season Contender', criteria: 'Earn 300+ verified XP during an active campus season.', xpBonus: 70, category: 'seasonal' },
];

export interface QuestDefinition {
  id: string;
  title: string;
  description: string;
  targetCount: number;
  metric: 'checkins_today' | 'tasks_completed' | 'routines_run' | 'challenges_joined';
  xpReward: number;
  coinReward: number;
}

export const QUEST_CATALOG: QuestDefinition[] = [
  {
    id: 'quest_daily_2',
    title: 'Daily Momentum',
    description: 'Complete 2 scheduled habit check-ins today.',
    targetCount: 2,
    metric: 'checkins_today',
    xpReward: 40,
    coinReward: 15,
  },
  {
    id: 'quest_tasks_3',
    title: 'Deadline Clearer',
    description: 'Finish 3 one-time tasks without delaying.',
    targetCount: 3,
    metric: 'tasks_completed',
    xpReward: 50,
    coinReward: 20,
  },
  {
    id: 'quest_challenge_1',
    title: 'Community Challenger',
    description: 'Join at least 1 active challenge.',
    targetCount: 1,
    metric: 'challenges_joined',
    xpReward: 45,
    coinReward: 20,
  },
];

export interface BuiltInStoreItem {
  id: string;
  kind: 'streak_freeze' | 'avatar_frame';
  title: string;
  description: string;
  costCoins: number;
  freezeAmount?: number;
  frameId?: string;
}

export const BUILT_IN_STORE_ITEMS: BuiltInStoreItem[] = [
  {
    id: 'store_shield_1',
    kind: 'streak_freeze',
    title: 'Streak Freeze Shield (1x)',
    description: 'Protect any habit streak on a busy exam day without breaking consistency.',
    costCoins: 30,
    freezeAmount: 1,
  },
  {
    id: 'store_shield_2',
    kind: 'streak_freeze',
    title: 'Exam Week Shield Pack (2x)',
    description: 'Stock 2 streak shields at a bundle discount for heavy assessment weeks.',
    costCoins: 55,
    freezeAmount: 2,
  },
  {
    id: 'frame_cobalt',
    kind: 'avatar_frame',
    title: 'Cobalt Focus Frame',
    description: 'Instant unlock for the Cobalt Focus avatar ring across squads & leagues.',
    costCoins: 50,
    frameId: 'cobalt',
  },
  {
    id: 'frame_emerald',
    kind: 'avatar_frame',
    title: 'Emerald Streak Aura',
    description: 'Unlock the Emerald ring immediately to showcase active habit momentum.',
    costCoins: 80,
    frameId: 'emerald',
  },
  {
    id: 'rw_avatar_theme_indigo',
    kind: 'avatar_frame',
    title: 'Golden Vanguard Frame',
    description: 'Prestigious amber-gold avatar border for top consistency achievers.',
    costCoins: 120,
    frameId: 'gold_crest',
  },
];

