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
    imagePath: '/src/assets/images/avatar_scholar_owl_1796867488564.jpg',
    roleTitle: 'Deep Focus & Study',
  },
  {
    id: 'coder_fox',
    label: 'Coder Fox',
    imagePath: '/src/assets/images/avatar_coder_fox_1796867488358.jpg',
    roleTitle: 'Algorithms & Projects',
  },
  {
    id: 'athlete_falcon',
    label: 'Athlete Falcon',
    imagePath: '/src/assets/images/avatar_athlete_falcon_1796867488726.jpg',
    roleTitle: 'Fitness & Momentum',
  },
];

export const MASTER_CREST_IMAGE = '/src/assets/images/badge_master_crest_1796867489277.jpg';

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
}

export const BADGE_CATALOG: BadgeDefinition[] = [
  { id: 'first_step', title: 'First Check-In', criteria: 'Complete your first daily habit check-in.', xpBonus: 25 },
  { id: 'task_finisher', title: 'Task Finisher', criteria: 'Complete at least 3 one-time tasks.', xpBonus: 30 },
  { id: 'routine_builder', title: 'Routine Architect', criteria: 'Create and run an ordered habit routine.', xpBonus: 35 },
  { id: 'streak_7', title: '7-Day Consistency', criteria: 'Reach a 7-day streak on any recurring habit.', xpBonus: 60 },
  { id: 'challenge_runner', title: 'Challenge Explorer', criteria: 'Join and log progress in a platform or student challenge.', xpBonus: 40 },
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
