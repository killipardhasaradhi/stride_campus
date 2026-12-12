export type UserRole = 'student' | 'creator' | 'moderator' | 'organiser' | 'admin';
export type PrivacyLevel = 'public' | 'friends' | 'private';
export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskStatus = 'pending' | 'completed';
export type HabitMode = 'build' | 'reduce';
export type HabitScheduleType = 'daily' | 'weekly' | 'selected_days' | 'flexible_weekly';
export type HabitDifficulty = 'easy' | 'medium' | 'hard';
export type HabitStatus = 'active' | 'paused' | 'archived';
export type CheckInStatus = 'completed' | 'partial' | 'missed' | 'rest';
export type ChallengeCreatorRole = 'platform' | 'student' | 'organiser';
export type VerificationType = 'self' | 'friend' | 'evidence' | 'organiser';
export type CompetitionScope =
  | 'individual'
  | 'friends'
  | 'group'
  | 'hostel'
  | 'department'
  | 'college'
  | 'inter_college';

export interface SubtaskItem {
  id: string;
  title: string;
  done: boolean;
}

export interface TaskHistoryEntry {
  at: string;
  action: string;
}

export interface RankSnapshot {
  dateKey: string;
  rank: number;
  xp: number;
}

export interface UserProfile {
  uid: string;
  username: string;
  displayName: string;
  avatarId?: string;
  photoDataUrl?: string;
  avatarFrame?: string;
  collegeId?: string;
  collegeName?: string;
  department?: string;
  hostel?: string;
  batch?: string;
  year?: string;
  goals?: string[];
  privacyLevel: PrivacyLevel;
  showOnLeaderboard: boolean;
  role: UserRole;
  xp: number;
  weeklyXp?: number;
  monthlyXp?: number;
  level: number;
  coins: number;
  streakBest?: number;
  streakFreezes?: number;
  focusMinutes?: number;
  unlockedItems?: string[];
  badges?: string[];
  rankHistory?: RankSnapshot[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TimetableSlot {
  id: string;
  title: string;
  dayOfWeek: number; // 0 = Sun ... 6 = Sat
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  location?: string;
}

export interface CoachInsight {
  summary: string;
  wins: string[];
  focusTip: string;
  adjustments: { title: string; detail: string }[];
}

export interface AccessibilityPrefs {
  largeText: boolean;
  highContrast: boolean;
  darkMode: boolean;
}

export interface NotificationPrefs {
  habitReminders: boolean;
  taskDeadlines: boolean;
  routineReminders: boolean;
  challengeUpdates: boolean;
  socialAlerts: boolean;
  communityAnnouncements: boolean;
  achievements: boolean;
}

export interface QuietHoursPrefs {
  enabled: boolean;
  startHour: string;
  endHour: string;
}

export interface UserPrivateInfo {
  uid: string;
  email?: string;
  phone?: string;
  accountStatus: 'active' | 'deactivated' | 'suspended';
  warningMessage?: string;
  accessibility?: AccessibilityPrefs;
  notificationPrefs?: NotificationPrefs;
  quietHours?: QuietHoursPrefs;
  aiConsentGranted?: boolean;
  timetableSlots?: TimetableSlot[];
  updatedAt?: unknown;
}

export interface UserSessionItem {
  id: string;
  userId: string;
  deviceLabel: string;
  platform: string;
  revoked: boolean;
  lastActiveAt?: unknown;
  createdAt?: unknown;
}

export interface TaskItem {
  id: string;
  ownerId: string;
  title: string;
  description?: string;
  dueDate?: string;
  dueTime?: string;
  priority: TaskPriority;
  category: string;
  status: TaskStatus;
  subtasks?: SubtaskItem[];
  reminderEnabled?: boolean;
  completedAt?: string;
  history?: TaskHistoryEntry[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HabitItem {
  id: string;
  ownerId: string;
  title: string;
  category: string;
  habitMode: HabitMode;
  scheduleType: HabitScheduleType;
  selectedDays?: number[];
  weeklyTarget?: number;
  startDate?: string;
  endDate?: string;
  targetValue: number;
  unit: string;
  minCompletion: number;
  difficulty: HabitDifficulty;
  priority?: TaskPriority;
  reminderTime?: string;
  privacy: PrivacyLevel;
  status: HabitStatus;
  stackedAfterId?: string;
  currentStreak?: number;
  bestStreak?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RoutineItem {
  id: string;
  ownerId: string;
  title: string;
  habitIds: string[];
  reminderTime?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CheckInEditRecord {
  editedAt: string;
  prevValue: number;
  newValue: number;
  prevStatus: CheckInStatus;
  newStatus: CheckInStatus;
}

export interface CheckInRecord {
  id: string;
  ownerId: string;
  habitId: string;
  dateKey: string;
  status: CheckInStatus;
  value: number;
  unit: string;
  source: 'manual' | 'routine' | 'offline_sync';
  xpAwarded: number;
  editHistory?: CheckInEditRecord[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface XpLedgerEntry {
  id: string;
  ownerId: string;
  sourceType:
    | 'habit_checkin'
    | 'task_complete'
    | 'streak_bonus'
    | 'challenge_complete'
    | 'quest_complete'
    | 'milestone'
    | 'focus_session';
  sourceId: string;
  xpDelta: number;
  coinsDelta: number;
  reason: string;
  dateKey: string;
  createdAt?: unknown;
}

export interface ChallengeItem {
  id: string;
  creatorId: string;
  creatorRole: ChallengeCreatorRole;
  title: string;
  description?: string;
  category: string;
  targetValue: number;
  unit: string;
  durationDays: number;
  startDate?: string;
  endDate?: string;
  visibility: 'public' | 'private';
  inviteCode?: string;
  maxParticipants?: number;
  verificationType: VerificationType;
  rulesSummary: string;
  collegeId?: string;
  sponsorName?: string;
  featured?: boolean;
  seasonTag?: string;
  status: 'active' | 'completed' | 'flagged';
  participantCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChallengeParticipant {
  id: string;
  challengeId: string;
  userId: string;
  displayName: string;
  username?: string;
  progressValue: number;
  completed: boolean;
  joinedAt?: unknown;
  updatedAt?: unknown;
}

export interface ChallengeInviteItem {
  id: string;
  challengeId: string;
  challengeTitle: string;
  inviteCode?: string;
  senderId: string;
  senderName: string;
  recipientId: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt?: unknown;
}

export interface ChallengeNudgeItem {
  id: string;
  challengeId: string;
  challengeTitle: string;
  senderId: string;
  senderName: string;
  recipientId: string;
  recipientName: string;
  dateKey: string;
  message: string;
  acknowledged?: boolean;
  createdAt?: unknown;
}

export interface SmartSocialAlert {
  id: string;
  kind: 'leaderboard_pass' | 'challenge_ending' | 'social_nudge' | 'streak_protect';
  title: string;
  body: string;
  targetTab: string;
  challengeId?: string;
  urgent?: boolean;
}

export interface FriendshipItem {
  id: string;
  participants: string[];
  requesterId: string;
  recipientId: string;
  requesterName?: string;
  recipientName?: string;
  status: 'pending' | 'accepted' | 'blocked';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GroupItem {
  id: string;
  name: string;
  description?: string;
  leaderId: string;
  moderatorIds?: string[];
  memberIds: string[];
  privacy: 'private' | 'invite_only';
  sharedGoalTitle?: string;
  sharedGoalTarget?: number;
  sharedGoalProgress?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GroupPostItem {
  id: string;
  authorId: string;
  authorName: string;
  message: string;
  postType: 'update' | 'achievement' | 'goal';
  cheersCount: number;
  createdAt?: unknown;
}

export interface CollegeItem {
  id: string;
  name: string;
  city?: string;
  domain?: string;
  verified: boolean;
  memberCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrganiserRequestItem {
  id: string;
  userId: string;
  displayName?: string;
  collegeId: string;
  collegeName?: string;
  department?: string;
  reason?: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CollegeAnnouncement {
  id: string;
  authorId: string;
  authorName: string;
  title: string;
  body: string;
  subCommunity?: string;
  isEvent?: boolean;
  eventDate?: string;
  rsvpUserIds?: string[];
  createdAt?: unknown;
}

export interface CompetitionItem {
  id: string;
  title: string;
  scope: CompetitionScope;
  creatorId: string;
  collegeId?: string;
  rules: string;
  season?: string;
  startDate?: string;
  endDate?: string;
  status: 'open' | 'active' | 'completed';
  winnerName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CompetitionEntryItem {
  id: string;
  participantId: string;
  participantName: string;
  teamName?: string;
  score: number;
  updatedAt?: unknown;
}

export interface VerificationSubmission {
  id: string;
  userId: string;
  challengeId: string;
  challengeTitle?: string;
  evidenceNote?: string;
  evidenceUrl?: string;
  verifierId?: string;
  verifierName?: string;
  flaggedSuspicious?: boolean;
  status: 'pending' | 'approved' | 'rejected' | 'appealed';
  appealReason?: string;
  reviewedBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReportItem {
  id: string;
  reporterId: string;
  targetType: 'challenge' | 'user' | 'group' | 'community' | 'submission';
  targetId: string;
  reason: string;
  status: 'open' | 'reviewed' | 'resolved' | 'dismissed';
  resolutionNote?: string;
  reviewedBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SupportTicketItem {
  id: string;
  userId: string;
  userName: string;
  subject: string;
  category: 'bug' | 'account' | 'challenge_fairness' | 'feedback';
  message: string;
  status: 'open' | 'in_review' | 'resolved';
  adminReply?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RewardItem {
  id: string;
  title: string;
  description?: string;
  type: 'virtual_item' | 'avatar_pack' | 'sponsored_reward';
  costCoins: number;
  sponsorName?: string;
  fulfilmentConfirmed: boolean;
  expiresAt?: string;
  active: boolean;
  createdAt?: unknown;
}

export interface RedemptionItem {
  id: string;
  userId: string;
  rewardId: string;
  rewardTitle: string;
  costCoins: number;
  fulfilmentStatus: 'unlocked' | 'claimed' | 'fulfilled' | 'pending_verification';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NotificationItem {
  id: string;
  userId: string;
  category: 'habit' | 'task' | 'challenge' | 'social' | 'achievement' | 'community';
  title: string;
  body: string;
  read: boolean;
  createdAt?: unknown;
}

export interface AuditLogItem {
  id: string;
  actorId: string;
  actorEmail?: string;
  action: string;
  targetType: string;
  targetId: string;
  details?: string;
  createdAt?: unknown;
}

export interface OfflineCheckInDraft {
  id: string;
  ownerId: string;
  habitId: string;
  habitTitle: string;
  dateKey: string;
  value: number;
  unit: string;
  status: CheckInStatus;
  queuedAt: string;
}
