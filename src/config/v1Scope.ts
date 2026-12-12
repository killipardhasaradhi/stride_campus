/**
 * StrideCampus V1.0 — Strict Feature Scope Configuration
 * Derived directly from StrideCampus V1.0 Final Feature Scope & Implementation Blueprint:
 * - 81 Keep + 23 Simplify = 104 V1 Features
 * - 121 Deferred ("Move later") Features — excluded from V1 runtime & UI
 */

export const V1_NAV_TABS = ['home', 'tasks', 'habits', 'challenges', 'progress'] as const;
export type V1PrimaryTab = (typeof V1_NAV_TABS)[number];

export type V1AccountView = 'profile' | 'settings' | 'notifications' | 'help' | 'admin';

export const V1_FEATURES = {
  // Active V1.0 Modules (Keep + Simplify)
  accountsAndBasicProfile: true,
  personalTasks: true,
  personalHabits: true,
  dailyCheckInsAndOfflineQueue: true,
  personalChallenges: true,
  basicXpLevelsAndBadges: true,
  essentialNotificationsAndReminders: true,
  personalAnalytics: true,
  essentialAdminModeration: true,

  // Explicitly Deferred Modules ("Move later" — 121 features)
  profilePhotosAndMascots: false,       // ACC-06
  calendarSyncIntegrations: false,      // TSK-10, INT-01, INT-02
  habitRoutinesAndStacking: false,      // HAB-08..10, TRK-13
  socialAndFriends: false,              // SOC-01..16
  collegeCommunities: false,            // COM-01..14
  competitionsAndLeagues: false,        // CMP-01..16
  leaderboardsAndRankings: false,       // LDR-01..12
  coinsQuestsAndRewardsStore: false,    // GAM-10..15, RWD-01..10
  aiRecommendationsAndPredictions: false, // ANA-08..15
  challengeInvitesNudgesAndRooms: false, // CHL-05, 06, 09..12, 18, 20, 22
  homeWidgetsAndStoryCards: false,      // Deferred social/widget extras
} as const;

export const V1_BADGE_IDS = new Set([
  'first_step',
  'task_finisher',
  'streak_7',
  'streak_30',
  'challenge_runner',
  'challenge_finisher',
]);

export const V1_APP_VERSION = '1.0.0';
