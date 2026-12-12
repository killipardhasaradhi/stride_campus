import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  HelpCircle,
  LogOut,
  MapPin,
  Mic,
  Monitor,
  Moon,
  Shield,
  Sun,
  Trash2,
  Wifi,
} from 'lucide-react';
import { V1_APP_VERSION, V1_BADGE_IDS } from '../config/v1Scope';
import { xpProgressInCurrentLevel } from '../engines/gamificationEngine';
import { BADGE_CATALOG } from '../lib/catalog';
import {
  PermissionEntry,
  PermissionId,
  getPermissionSnapshot,
  requestAppPermission,
} from '../services/permissionsService';
import {
  AccessibilityPrefs,
  NotificationItem,
  NotificationPrefs,
  PrivacyLevel,
  QuietHoursPrefs,
  SupportTicketItem,
  UserPrivateInfo,
  UserProfile,
  UserSessionItem,
} from '../types/platform';
import { InitialAvatar } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';
import {
  AnimatedSwitch,
  ConfirmModal,
  EmptyState,
  SectionHeader,
  Surface,
  btnDanger,
  btnPrimary,
  btnSecondary,
  inputClass,
  selectClass,
  textareaClass,
} from './ui/Primitives';

export type ThemeChoice = 'light' | 'dark' | 'system';

interface AccountNotificationsViewProps {
  section: 'profile' | 'settings' | 'notifications' | 'help';
  profile: UserProfile;
  privateInfo: UserPrivateInfo | null;
  notifications: NotificationItem[];
  sessions: UserSessionItem[];
  supportTickets: SupportTicketItem[];
  themeChoice: ThemeChoice;
  isOnline: boolean;
  offlineQueueCount: number;
  syncingOffline: boolean;
  onChangeTheme: (theme: ThemeChoice) => void;
  onUpdateProfile: (updates: Partial<UserProfile>) => Promise<void>;
  onUpdatePrivatePrefs: (updates: {
    accessibility?: AccessibilityPrefs;
    notificationPrefs?: NotificationPrefs;
    quietHours?: QuietHoursPrefs;
    aiConsentGranted?: boolean;
  }) => Promise<void>;
  onMarkNotificationRead: (id: string) => Promise<void>;
  onMarkAllNotificationsRead: () => Promise<void>;
  onRevokeSession: (sessionId: string) => Promise<void>;
  onSyncOffline: () => Promise<void>;
  onExportPersonalData: () => void;
  onDeactivateAccount: () => Promise<void>;
  onDeleteAccount: () => Promise<void>;
  onSubmitSupportTicket: (payload: {
    subject: string;
    category: SupportTicketItem['category'];
    message: string;
  }) => Promise<void>;
  onLogout: () => Promise<void>;
}

const FAQS = [
  {
    q: 'How are habit streaks calculated?',
    a: 'Streaks count consecutive scheduled days where you complete or reach your minimum fallback target. Unscheduled days and planned rest days never break your streak.',
  },
  {
    q: 'How does the daily XP limit work?',
    a: 'You earn XP for completing tasks, daily habit check-ins, and personal challenges—up to 300 XP per day so progress stays steady and sustainable.',
  },
  {
    q: 'Can I log habit check-ins when offline?',
    a: 'Yes. If your connection drops, habit check-ins save locally on your device and sync automatically once you are back online.',
  },
  {
    q: 'Who can see my tasks and habits?',
    a: 'Your personal tasks, habits, check-ins, notifications, and XP ledger are strictly private to your account.',
  },
];

export const AccountNotificationsView: React.FC<AccountNotificationsViewProps> = ({
  section,
  profile,
  privateInfo,
  notifications,
  sessions,
  supportTickets,
  themeChoice,
  isOnline,
  offlineQueueCount,
  syncingOffline,
  onChangeTheme,
  onUpdateProfile,
  onUpdatePrivatePrefs,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onRevokeSession,
  onSyncOffline,
  onExportPersonalData,
  onDeactivateAccount,
  onDeleteAccount,
  onSubmitSupportTicket,
  onLogout,
}) => {
  // Profile edit state
  const [displayName, setDisplayName] = useState(profile.displayName || '');
  const [username, setUsername] = useState(profile.username || '');
  const [department, setDepartment] = useState(profile.department || '');
  const [year, setYear] = useState(profile.year || '');
  const [privacyLevel, setPrivacyLevel] = useState<PrivacyLevel>(profile.privacyLevel || 'private');
  const [savingProfile, setSavingProfile] = useState(false);

  // Permissions & settings UI state
  const [permissions, setPermissions] = useState<PermissionEntry[]>([]);
  const [permBusyId, setPermBusyId] = useState<PermissionId | null>(null);
  const [themePickerOpen, setThemePickerOpen] = useState(false);
  const [offlineEnabled, setOfflineEnabled] = useState(true);

  // Support ticket state
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketCategory, setTicketCategory] =
    useState<SupportTicketItem['category']>('bug');
  const [ticketMessage, setTicketMessage] = useState('');
  const [submittingTicket, setSubmittingTicket] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Confirm dialogs & inline button feedback
  const [confirmAction, setConfirmAction] = useState<'deactivate' | 'delete' | null>(null);
  const [profileSaved, setProfileSaved] = useState(false);
  const [ticketSent, setTicketSent] = useState(false);

  useEffect(() => {
    if (!profileSaved) return;
    const t = window.setTimeout(() => setProfileSaved(false), 1800);
    return () => window.clearTimeout(t);
  }, [profileSaved]);

  useEffect(() => {
    if (!ticketSent) return;
    const t = window.setTimeout(() => setTicketSent(false), 2000);
    return () => window.clearTimeout(t);
  }, [ticketSent]);

  useEffect(() => {
    setDisplayName(profile.displayName || '');
    setUsername(profile.username || '');
    setDepartment(profile.department || '');
    setYear(profile.year || '');
    setPrivacyLevel(profile.privacyLevel || 'private');
  }, [profile]);

  useEffect(() => {
    if (section === 'settings') {
      void getPermissionSnapshot().then(setPermissions);
    }
  }, [section]);

  const notifPrefs: NotificationPrefs = privateInfo?.notificationPrefs || {
    habitReminders: true,
    taskDeadlines: true,
    routineReminders: false,
    challengeUpdates: true,
    socialAlerts: false,
    communityAnnouncements: false,
    achievements: true,
  };

  const quietHours: QuietHoursPrefs = privateInfo?.quietHours || {
    enabled: false,
    startHour: '22:00',
    endHour: '07:00',
  };

  const accessibility: AccessibilityPrefs = privateInfo?.accessibility || {
    largeText: false,
    highContrast: false,
    darkMode: themeChoice === 'dark',
  };

  const v1Notifications = useMemo(
    () =>
      notifications.filter(
        (n) =>
          n.category === 'habit' ||
          n.category === 'task' ||
          n.category === 'challenge' ||
          n.category === 'achievement'
      ),
    [notifications]
  );

  const unreadCount = v1Notifications.filter((n) => !n.read).length;
  const levelInfo = xpProgressInCurrentLevel(profile.xp || 0);
  const earnedBadges = useMemo(
    () =>
      BADGE_CATALOG.filter(
        (b) => V1_BADGE_IDS.has(b.id) && (profile.badges || []).includes(b.id)
      ),
    [profile.badges]
  );

  const notifPerm = permissions.find((p) => p.id === 'notifications');
  const storagePerm = permissions.find((p) => p.id === 'offline_storage');

  // 1. PROFILE VIEW
  if (section === 'profile') {
    const handleSaveProfile = async (e: React.FormEvent) => {
      e.preventDefault();
      const cleanName = displayName.trim();
      const cleanUser = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
      if (!cleanName || cleanUser.length < 2) return;
      setSavingProfile(true);
      try {
        await onUpdateProfile({
          displayName: cleanName.slice(0, 64),
          username: cleanUser.slice(0, 32),
          department: department.trim().slice(0, 80),
          year: year.trim().slice(0, 24),
          privacyLevel,
        });
        setProfileSaved(true);
      } finally {
        setSavingProfile(false);
      }
    };

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-[#111827] dark:text-[#F3F4F6]">
              Profile
            </h1>
            <p className="text-xs sm:text-sm text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
              Manage your student details and view earned milestone badges.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onLogout()}
            className="min-h-[40px] px-4 rounded-lg border border-[#DC2626]/25 bg-[#FEF2F2] dark:bg-rose-500/10 text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEE2E2] dark:hover:bg-rose-500/18 text-xs font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Log Out
          </button>
        </div>

        {/* Profile Summary Card */}
        <Surface className="p-5 flex flex-wrap items-center gap-4">
          <InitialAvatar name={profile.displayName} size="lg" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <h2 className="text-lg font-bold text-[#111827] dark:text-[#F3F4F6] truncate">
              {profile.displayName}
            </h2>
            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] truncate">
              @{profile.username}
              {privateInfo?.email ? ` · ${privateInfo.email}` : ''}
            </p>
            <div className="pt-1 max-w-sm space-y-1.5">
              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                  Level {levelInfo.level}
                </span>
                <span className="text-[#6B7280] dark:text-[#9CA3AF]">
                  {(profile.xp || 0).toLocaleString()} XP
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#E5E7EB] dark:bg-white/[0.08] overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.max(6, levelInfo.percent)}%` }}
                  transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                  className="h-full rounded-full bg-[#2563EB]"
                />
              </div>
              <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] tabular-nums pt-0.5">
                {profile.coins || 0} Coins · {profile.streakFreezes || 0} Streak Shields · {profile.focusMinutes || 0} Focus Mins
              </p>
            </div>
          </div>
        </Surface>

        {/* Edit Basic Details */}
        <Surface className="p-5 space-y-4">
          <SectionHeader
            title="Account Details"
            description="Keep your profile accurate across your personal workspace."
          />
          <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                  Full Name
                </span>
                <input
                  type="text"
                  required
                  maxLength={64}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className={inputClass}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                  Username
                </span>
                <input
                  type="text"
                  required
                  maxLength={32}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className={inputClass}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                  Department / Major
                </span>
                <input
                  type="text"
                  maxLength={80}
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Optional"
                  className={inputClass}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                  Academic Year
                </span>
                <input
                  type="text"
                  maxLength={24}
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  placeholder="Optional"
                  className={inputClass}
                />
              </label>
            </div>

            <label className="block space-y-1.5 max-w-xs">
              <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                Profile Visibility
              </span>
              <select
                value={privacyLevel}
                onChange={(e) => setPrivacyLevel(e.target.value as PrivacyLevel)}
                className={`${selectClass} w-full`}
              >
                <option value="private">Private</option>
                <option value="public">Public</option>
              </select>
            </label>

            <motion.button
              type="submit"
              whileTap={{ scale: 0.97 }}
              disabled={savingProfile}
              className={`${btnPrimary} ${
                profileSaved ? '!bg-[#059669] hover:!bg-[#059669]' : ''
              }`}
            >
              {savingProfile ? (
                'Saving...'
              ) : profileSaved ? (
                <motion.span
                  initial={{ scale: 0.85, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="inline-flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4 stroke-[2.6]" />
                  Saved
                </motion.span>
              ) : (
                'Save Profile'
              )}
            </motion.button>
          </form>
        </Surface>

        {/* Earned Badges Summary */}
        <Surface className="p-5 space-y-3">
          <SectionHeader
            title="Earned Badges"
            description={`${earnedBadges.length} milestone badge${
              earnedBadges.length === 1 ? '' : 's'
            } unlocked so far.`}
          />
          {earnedBadges.length === 0 ? (
            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] py-2">
              Complete tasks, build streaks, or finish a personal challenge to unlock milestone
              badges.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {earnedBadges.map((b) => (
                <div
                  key={b.id}
                  className="rounded-xl border border-[#2563EB]/30 bg-[#EFF6FF]/60 dark:bg-[#2563EB]/10 p-3.5"
                >
                  <p className="text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    {b.title}
                  </p>
                  <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">{b.criteria}</p>
                </div>
              ))}
            </div>
          )}
        </Surface>
      </div>
    );
  }

  // 2. NOTIFICATIONS VIEW
  if (section === 'notifications') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-[#111827] dark:text-[#F3F4F6]">
              Notifications
            </h1>
            <p className="text-xs sm:text-sm text-[#6B7280] dark:text-[#9CA3AF] tabular-nums mt-0.5">
              {unreadCount} unread reminder{unreadCount === 1 ? '' : 's'} &amp; milestone updates
            </p>
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void onMarkAllNotificationsRead()}
              className={`${btnSecondary} min-h-[38px] text-xs`}
            >
              <Check className="w-3.5 h-3.5" />
              Mark All Read
            </button>
          )}
        </div>

        <Surface className="overflow-hidden">
          {v1Notifications.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="You are all caught up"
              description="Task deadlines, habit reminders, and personal milestone notifications will appear here."
            />
          ) : (
            <div className="divide-y divide-[#E5E7EB] dark:divide-white/[0.07]">
              {v1Notifications.map((item) => (
                <div
                  key={item.id}
                  className={`px-5 py-4 flex items-start justify-between gap-3 transition-colors ${
                    !item.read ? 'bg-[#EFF6FF]/55 dark:bg-[#2563EB]/10' : ''
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]">
                      {item.title}
                    </p>
                    <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] leading-relaxed">
                      {item.body}
                    </p>
                    <p className="text-[11px] text-[#9CA3AF] dark:text-[#6B7280] capitalize pt-0.5">
                      {item.category}
                    </p>
                  </div>
                  {!item.read && (
                    <button
                      type="button"
                      onClick={() => void onMarkNotificationRead(item.id)}
                      className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline shrink-0"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Surface>
      </div>
    );
  }

  // 3. HELP & ABOUT VIEW
  if (section === 'help') {
    const handleSupportSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!ticketSubject.trim() || !ticketMessage.trim()) return;
      setSubmittingTicket(true);
      try {
        await onSubmitSupportTicket({
          subject: ticketSubject.trim().slice(0, 120),
          category: ticketCategory,
          message: ticketMessage.trim().slice(0, 1000),
        });
        setTicketSubject('');
        setTicketMessage('');
        setTicketSent(true);
      } finally {
        setSubmittingTicket(false);
      }
    };

    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-[#111827] dark:text-[#F3F4F6]">
            Help &amp; Support
          </h1>
          <p className="text-xs sm:text-sm text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
            Answers to common questions, support requests, and app details.
          </p>
        </div>

        {/* FAQs */}
        <Surface className="p-5 space-y-2">
          <SectionHeader title="Frequently Asked Questions" />
          <div className="divide-y divide-[#E5E7EB] dark:divide-white/[0.07]">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-3">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-3 text-left text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#6B7280] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.18 }}
                        className="overflow-hidden"
                      >
                        <p className="mt-2 text-xs text-[#6B7280] dark:text-[#9CA3AF] leading-relaxed">
                          {item.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </Surface>

        {/* Contact Support */}
        <Surface className="p-5 space-y-4">
          <SectionHeader
            title="Contact Support"
            description="Report a bug, account question, or challenge fairness issue."
          />
          <form onSubmit={(e) => void handleSupportSubmit(e)} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                  Subject
                </span>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={ticketSubject}
                  onChange={(e) => setTicketSubject(e.target.value)}
                  placeholder="Short summary..."
                  className={inputClass}
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                  Topic
                </span>
                <select
                  value={ticketCategory}
                  onChange={(e) =>
                    setTicketCategory(e.target.value as SupportTicketItem['category'])
                  }
                  className={`${selectClass} w-full`}
                >
                  <option value="bug">Bug report</option>
                  <option value="account">Account help</option>
                  <option value="challenge_fairness">Challenge fairness</option>
                  <option value="feedback">General feedback</option>
                </select>
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                Details
              </span>
              <textarea
                rows={3}
                required
                maxLength={1000}
                value={ticketMessage}
                onChange={(e) => setTicketMessage(e.target.value)}
                placeholder="Describe what happened or how we can help..."
                className={textareaClass}
              />
            </label>

            <motion.button
              type="submit"
              whileTap={{ scale: 0.97 }}
              disabled={submittingTicket}
              className={`${btnPrimary} ${
                ticketSent ? '!bg-[#059669] hover:!bg-[#059669]' : ''
              }`}
            >
              {submittingTicket ? (
                'Submitting...'
              ) : ticketSent ? (
                <motion.span
                  initial={{ scale: 0.85, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="inline-flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4 stroke-[2.6]" />
                  Sent
                </motion.span>
              ) : (
                'Send Support Request'
              )}
            </motion.button>
          </form>

          {supportTickets.length > 0 && (
            <div className="pt-4 border-t border-[#E5E7EB] dark:border-white/[0.08] space-y-2.5">
              <p className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                Your Recent Tickets
              </p>
              <div className="divide-y divide-[#E5E7EB] dark:divide-white/[0.07]">
                {supportTickets.slice(0, 5).map((t) => (
                  <div key={t.id} className="py-2.5 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#111827] dark:text-[#F3F4F6]">
                        {t.subject}
                      </span>
                      <span className="capitalize text-[#6B7280] dark:text-[#9CA3AF]">
                        {t.status}
                      </span>
                    </div>
                    {t.adminReply && (
                      <p className="text-[#059669] dark:text-[#34D399]">Reply: {t.adminReply}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </Surface>

        {/* About StrideCampus */}
        <Surface className="p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-[#111827] dark:text-[#F3F4F6] inline-flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
              About StrideCampus
            </p>
            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              Help students build consistent habits, manage their daily tasks, and track their
              personal progress.
            </p>
          </div>
          <span className="text-xs font-mono text-[#6B7280] dark:text-[#9CA3AF]">
            Version {V1_APP_VERSION}
          </span>
        </Surface>
      </div>
    );
  }

  // 4. PERMISSIONS & SETTINGS VIEW
  const handleToggleNotifPref = async (key: keyof NotificationPrefs) => {
    const next = { ...notifPrefs, [key]: !notifPrefs[key] };
    await onUpdatePrivatePrefs({ notificationPrefs: next });
  };

  const handleRequestPerm = async (id: PermissionId) => {
    setPermBusyId(id);
    try {
      await requestAppPermission(id);
      const refreshed = await getPermissionSnapshot();
      setPermissions(refreshed);
    } finally {
      setPermBusyId(null);
    }
  };

  const handleOfflineToggle = async () => {
    const next = !offlineEnabled;
    setOfflineEnabled(next);
    if (next && storagePerm && storagePerm.status !== 'granted') {
      await handleRequestPerm('offline_storage');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-[#111827] dark:text-[#F3F4F6]">
            Permissions &amp; Settings
          </h1>
          <p className="text-xs sm:text-sm text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
            Device permissions, appearance, reminders, and privacy controls.
          </p>
        </div>
        <PWAInstallButton compact showGuideEvenIfUnsupported />
      </div>

      {/* Desktop 2-col layout: App Permissions + App Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Section 1: App Permissions */}
        <div className="lg:col-span-6 space-y-2.5">
          <div>
            <h2 className="text-[15px] font-bold text-[#111827] dark:text-[#F3F4F6]">
              App Permissions
            </h2>
            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
              Only permissions used by active features are requested.
            </p>
          </div>

          <Surface className="divide-y divide-[#E5E7EB] dark:divide-white/[0.07] overflow-hidden">
            {/* Notifications */}
            <button
              type="button"
              disabled={permBusyId === 'notifications'}
              onClick={() => void handleRequestPerm('notifications')}
              className="w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FAFBFD] dark:hover:bg-[#1A1E29] transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Bell className="w-4.5 h-4.5 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    Notifications
                  </p>
                  <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] truncate">
                    Get reminders and updates
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {notifPerm?.status === 'granted' ? (
                  <span className="text-xs font-semibold text-[#059669] dark:text-[#34D399]">
                    Enabled
                  </span>
                ) : notifPerm?.status === 'denied' ? (
                  <span className="text-xs font-semibold text-[#DC2626] dark:text-[#F87171]">
                    Blocked
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                    {permBusyId === 'notifications' ? 'Checking...' : 'Enable'}
                  </span>
                )}
                <ChevronRight className="w-4 h-4 text-[#9CA3AF]" />
              </div>
            </button>

            {/* Location */}
            <div className="px-4 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <MapPin className="w-4.5 h-4.5 text-[#6B7280] dark:text-[#9CA3AF] shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    Location
                  </p>
                  <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] truncate">
                    Reserved for future features
                  </p>
                </div>
              </div>
              <span className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF] shrink-0">
                Not Required
              </span>
            </div>

            {/* Camera */}
            <div className="px-4 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Camera className="w-4.5 h-4.5 text-[#6B7280] dark:text-[#9CA3AF] shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    Camera
                  </p>
                  <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] truncate">
                    Profile photo &amp; uploads
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] shrink-0">
                Ask When Needed
              </span>
            </div>

            {/* Microphone */}
            <div className="px-4 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Mic className="w-4.5 h-4.5 text-[#6B7280] dark:text-[#9CA3AF] shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    Microphone
                  </p>
                  <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] truncate">
                    Not requested in V1
                  </p>
                </div>
              </div>
              <span className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF] shrink-0">
                Not Required
              </span>
            </div>
          </Surface>

          {notifPerm?.status === 'denied' && (
            <p className="text-xs text-[#D97706] dark:text-[#FBBF24] px-1">
              {notifPerm.deniedHelp}
            </p>
          )}
        </div>

        {/* Section 2: App Settings */}
        <div className="lg:col-span-6 space-y-2.5">
          <div>
            <h2 className="text-[15px] font-bold text-[#111827] dark:text-[#F3F4F6]">
              App Settings
            </h2>
            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
              Display theme, offline sync, and readability preferences.
            </p>
          </div>

          <Surface className="divide-y divide-[#E5E7EB] dark:divide-white/[0.07] overflow-hidden">
            {/* Theme Row */}
            <div>
              <button
                type="button"
                onClick={() => setThemePickerOpen((prev) => !prev)}
                className="w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FAFBFD] dark:hover:bg-[#1A1E29] transition-colors"
              >
                <div className="flex items-center gap-3">
                  {themeChoice === 'dark' ? (
                    <Moon className="w-4.5 h-4.5 text-[#2563EB] dark:text-[#60A5FA]" />
                  ) : themeChoice === 'light' ? (
                    <Sun className="w-4.5 h-4.5 text-[#2563EB] dark:text-[#60A5FA]" />
                  ) : (
                    <Monitor className="w-4.5 h-4.5 text-[#2563EB] dark:text-[#60A5FA]" />
                  )}
                  <span className="text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    Theme
                  </span>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] capitalize">
                  <span>{themeChoice}</span>
                  <ChevronRight
                    className={`w-4 h-4 text-[#9CA3AF] transition-transform duration-200 ${
                      themePickerOpen ? 'rotate-90' : ''
                    }`}
                  />
                </div>
              </button>

              <AnimatePresence initial={false}>
                {themePickerOpen && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.18 }}
                    className="overflow-hidden"
                  >
                    <div className="px-4 pb-4 pt-1 grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'light', label: 'Light', icon: Sun },
                          { id: 'dark', label: 'Dark', icon: Moon },
                          { id: 'system', label: 'System', icon: Monitor },
                        ] as const
                      ).map(({ id, label, icon: Icon }) => {
                        const active = themeChoice === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => onChangeTheme(id)}
                            className={`min-h-[40px] px-2.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                              active
                                ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#2563EB]/20 text-[#2563EB] dark:text-[#60A5FA]'
                                : 'border-[#E5E7EB] dark:border-white/[0.1] text-[#6B7280] dark:text-[#9CA3AF]'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            <span>{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Offline Mode Row */}
            <div className="px-4 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Wifi className="w-4.5 h-4.5 text-[#059669] dark:text-[#34D399] shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    Offline Mode
                  </p>
                  <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] truncate">
                    Access core features offline
                    {offlineQueueCount > 0 ? ` · ${offlineQueueCount} queued` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {offlineQueueCount > 0 && isOnline && (
                  <button
                    type="button"
                    disabled={syncingOffline}
                    onClick={() => void onSyncOffline()}
                    className="px-2.5 min-h-[30px] rounded-md bg-[#2563EB] text-white text-[11px] font-semibold"
                  >
                    {syncingOffline ? 'Syncing...' : 'Sync'}
                  </button>
                )}
                <AnimatedSwitch
                  ariaLabel="Toggle Offline Mode"
                  checked={offlineEnabled}
                  onChange={() => void handleOfflineToggle()}
                />
              </div>
            </div>

            {/* Accessibility toggles */}
            {(
              [
                { key: 'largeText', label: 'Larger reading text' },
                { key: 'highContrast', label: 'Higher visual contrast' },
              ] as const
            ).map(({ key, label }) => (
              <div key={key} className="px-4 py-3.5 flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-[#111827] dark:text-[#F3F4F6]">
                  {label}
                </span>
                <AnimatedSwitch
                  ariaLabel={label}
                  checked={accessibility[key]}
                  onChange={() =>
                    void onUpdatePrivatePrefs({
                      accessibility: { ...accessibility, [key]: !accessibility[key] },
                    })
                  }
                />
              </div>
            ))}

            {/* AI Coach Opt-in Toggle */}
            <div className="px-4 py-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0 pr-2">
                <p className="text-sm font-medium text-[#111827] dark:text-[#F3F4F6]">
                  AI Study Coach &amp; Task Breakdown
                </p>
                <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                  Allow Gemini coaching on your weekly metrics &amp; subtasks.
                </p>
              </div>
              <AnimatedSwitch
                ariaLabel="AI Study Coach Consent"
                checked={Boolean(privateInfo?.aiConsentGranted)}
                onChange={() =>
                  void onUpdatePrivatePrefs({
                    aiConsentGranted: !privateInfo?.aiConsentGranted,
                  })
                }
              />
            </div>
          </Surface>
        </div>
      </div>

      {/* Reminders & Quiet Hours */}
      <Surface className="p-5 space-y-4">
        <SectionHeader
          title="Reminders & Quiet Hours"
          description="Control which personal reminders StrideCampus sends."
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(
            [
              { key: 'habitReminders', label: 'Daily habit check-in reminders' },
              { key: 'taskDeadlines', label: 'Upcoming task deadline reminders' },
              { key: 'challengeUpdates', label: 'Personal challenge updates' },
              { key: 'achievements', label: 'Milestone & badge notifications' },
            ] as const
          ).map(({ key, label }) => (
            <div
              key={key}
              className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] dark:border-white/[0.07] bg-[#FAFBFD] dark:bg-[#1B1F2A] px-3.5 py-3"
            >
              <span className="text-xs sm:text-sm font-medium text-[#111827] dark:text-[#F3F4F6]">
                {label}
              </span>
              <AnimatedSwitch
                ariaLabel={label}
                checked={notifPrefs[key]}
                onChange={() => void handleToggleNotifPref(key)}
              />
            </div>
          ))}
        </div>

        <div className="pt-3 border-t border-[#E5E7EB] dark:border-white/[0.08] space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]">
                Quiet Hours
              </p>
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                Silence reminder alerts during study or sleep hours.
              </p>
            </div>
            <AnimatedSwitch
              ariaLabel="Quiet Hours"
              checked={quietHours.enabled}
              onChange={() =>
                void onUpdatePrivatePrefs({
                  quietHours: { ...quietHours, enabled: !quietHours.enabled },
                })
              }
            />
          </div>
          {quietHours.enabled && (
            <div className="grid grid-cols-2 gap-3 max-w-xs">
              <label className="block space-y-1">
                <span className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">From</span>
                <input
                  type="time"
                  value={quietHours.startHour}
                  onChange={(e) =>
                    void onUpdatePrivatePrefs({
                      quietHours: { ...quietHours, startHour: e.target.value },
                    })
                  }
                  className={inputClass}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">To</span>
                <input
                  type="time"
                  value={quietHours.endHour}
                  onChange={(e) =>
                    void onUpdatePrivatePrefs({
                      quietHours: { ...quietHours, endHour: e.target.value },
                    })
                  }
                  className={inputClass}
                />
              </label>
            </div>
          )}
        </div>
      </Surface>

      {/* Active Sessions */}
      {sessions.length > 0 && (
        <Surface className="p-5 space-y-3">
          <SectionHeader
            title="Signed-In Devices"
            description="Review active browser sessions linked to your account."
          />
          <div className="divide-y divide-[#E5E7EB] dark:divide-white/[0.07]">
            {sessions.slice(0, 6).map((s) => (
              <div key={s.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    {s.deviceLabel}
                  </p>
                  <p className="text-[#6B7280] dark:text-[#9CA3AF]">
                    {s.platform} · {s.revoked ? 'Revoked' : 'Active'}
                  </p>
                </div>
                {!s.revoked && (
                  <button
                    type="button"
                    onClick={() => void onRevokeSession(s.id)}
                    className="text-xs font-semibold text-[#DC2626] dark:text-[#F87171] hover:underline"
                  >
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        </Surface>
      )}

      {/* Privacy & Data Control */}
      <Surface className="p-5 space-y-4">
        <SectionHeader
          title="Privacy & Data Control"
          description="Export your personal records or manage account lifecycle."
          right={<Shield className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />}
        />
        <div className="flex flex-wrap items-center gap-2.5">
          <button type="button" onClick={onExportPersonalData} className={btnSecondary}>
            <Download className="w-4 h-4" />
            Export My Data (JSON)
          </button>
          <button
            type="button"
            onClick={() => setConfirmAction('deactivate')}
            className={btnSecondary}
          >
            Deactivate Account
          </button>
          <button
            type="button"
            onClick={() => setConfirmAction('delete')}
            className={btnDanger}
          >
            <Trash2 className="w-4 h-4" />
            Delete Account
          </button>
        </div>
      </Surface>

      <AnimatePresence>
        {confirmAction === 'deactivate' && (
          <ConfirmModal
            title="Deactivate Account"
            message="Your account will be marked deactivated and you will be signed out. You can sign back in later."
            confirmLabel="Deactivate"
            onConfirm={async () => {
              setConfirmAction(null);
              await onDeactivateAccount();
            }}
            onCancel={() => setConfirmAction(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {confirmAction === 'delete' && (
          <ConfirmModal
            title="Permanently Delete Account"
            message="This permanently removes your profile, tasks, habits, check-ins, and personal records. This cannot be undone."
            confirmLabel="Delete Permanently"
            onConfirm={async () => {
              setConfirmAction(null);
              await onDeleteAccount();
            }}
            onCancel={() => setConfirmAction(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};
