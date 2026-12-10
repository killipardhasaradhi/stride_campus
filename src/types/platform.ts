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

export interface UserProfile {
  uid: string;
  username: string;
  displayName: string;
  avatarId?: string;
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
  level: number;
  coins: number;
  streakBest?: number;
  unlockedItems?: string[];
  badges?: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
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
  accessibility?: AccessibilityPrefs;
  notificationPrefs?: NotificationPrefs;
  quietHours?: QuietHoursPrefs;
  updatedAt?: unknown;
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
  sourceType: 'habit_checkin' | 'task_complete' | 'streak_bonus' | 'challenge_complete' | 'quest_complete' | 'milestone';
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
  createdAt?: unknown;
}

export interface CompetitionItem {
  id: string;
  title: string;
  scope: CompetitionScope;
  creatorId: string;
  collegeId?: string;
  rules: string;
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
