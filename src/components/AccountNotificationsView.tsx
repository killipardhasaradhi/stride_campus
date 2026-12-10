import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Camera,
  Check,
  Clock,
  Download,
  Flame,
  HelpCircle,
  Laptop,
  Lock,
  Shield,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Trophy,
  User,
  X,
  Zap,
} from 'lucide-react';
import {
  AccessibilityPrefs,
  NotificationItem,
  NotificationPrefs,
  PrivacyLevel,
  QuietHoursPrefs,
  SmartSocialAlert,
  SupportTicketItem,
  UserPrivateInfo,
  UserProfile,
  UserSessionItem,
} from '../types/platform';
import {
  AVATAR_CATALOG,
  AVATAR_FRAMES,
  getPlayerCharacterTier,
  isAvatarFrameUnlocked,
} from '../lib/catalog';
import { processAvatarImageFile } from '../lib/imageUtils';
import { PWAInstallButton } from './PWAInstallButton';
import { UserAvatar } from './UserAvatar';
import { useMobilePermissions } from '../hooks/useMobilePermissions';

interface AccountNotificationsViewProps {
  mode: 'notifications' | 'account';
  profile: UserProfile;
  isAdmin: boolean;
  privateInfo: UserPrivateInfo | null;
  notifications: NotificationItem[];
  smartAlerts?: SmartSocialAlert[];
  sessions: UserSessionItem[];
  currentSessionId: string;
  supportTickets: SupportTicketItem[];
  onOpenAlertTarget?: (alert: SmartSocialAlert) => void;
  onDismissAlert?: (alert: SmartSocialAlert) => void;
  onOpenWidgetMode?: () => void;
  onOpenPermissionsSetup?: () => void;
  onMarkNotificationRead: (notifId: string) => Promise<void>;
  onSaveProfile: (updates: Partial<UserProfile>) => Promise<void>;
  onSavePreferences: (updates: {
    accessibility?: AccessibilityPrefs;
    notificationPrefs?: NotificationPrefs;
    quietHours?: QuietHoursPrefs;
    accountStatus?: 'active' | 'deactivated';
  }) => Promise<void>;
  onRevokeSession: (sessionId: string) => Promise<void>;
  onDeleteAccountPermanently: () => Promise<void>;
  onSubmitSupportTicket: (payload: {
    subject: string;
    category: SupportTicketItem['category'];
    message: string;
  }) => Promise<void>;
  onExportData: () => void;
  onSignOut: () => Promise<void>;
}

const SwitchToggle: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}> = ({ checked, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
      checked ? 'bg-blue-600' : 'bg-zinc-300 dark:bg-zinc-700'
    }`}
  >
    <span
      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
        checked ? 'translate-x-4.5' : 'translate-x-1'
      }`}
    />
  </button>
);

export const AccountNotificationsView: React.FC<AccountNotificationsViewProps> = ({
  mode,
  profile,
  isAdmin,
  privateInfo,
  notifications,
  smartAlerts = [],
  sessions,
  currentSessionId,
  supportTickets,
  onOpenAlertTarget,
  onDismissAlert,
  onOpenWidgetMode,
  onOpenPermissionsSetup,
  onMarkNotificationRead,
  onSaveProfile,
  onSavePreferences,
  onRevokeSession,
  onDeleteAccountPermanently,
  onSubmitSupportTicket,
  onExportData,
  onSignOut,
}) => {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [username, setUsername] = useState(profile.username);
  const [avatarId, setAvatarId] = useState(profile.avatarId || 'scholar_owl');
  const [photoDataUrl, setPhotoDataUrl] = useState(profile.photoDataUrl || '');
  const [avatarFrame, setAvatarFrame] = useState(profile.avatarFrame || 'none');
  const [department, setDepartment] = useState(profile.department || '');
  const [hostel, setHostel] = useState(profile.hostel || '');
  const [batch, setBatch] = useState(profile.batch || '');
  const [year, setYear] = useState(profile.year || '');
  const [goalsText, setGoalsText] = useState((profile.goals || []).join(', '));
  const [privacyLevel, setPrivacyLevel] = useState<PrivacyLevel>(profile.privacyLevel);
  const [showOnLeaderboard, setShowOnLeaderboard] = useState(profile.showOnLeaderboard);

  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Permanent deletion modal
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletePhrase, setDeletePhrase] = useState('');
  const [deleting, setDeleting] = useState(false);

  // Help & Support ticket form
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketCategory, setTicketCategory] =
    useState<SupportTicketItem['category']>('bug');
  const [ticketMessage, setTicketMessage] = useState('');
  const [ticketBusy, setTicketBusy] = useState(false);

  const { status: devicePermissions } = useMobilePermissions();

  // Browser notification permission state
  const [browserPerm, setBrowserPerm] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return window.Notification.permission;
  });

  const acc: AccessibilityPrefs = privateInfo?.accessibility || {
    largeText: false,
    highContrast: false,
    darkMode: false,
  };
  const notifPrefs: NotificationPrefs = privateInfo?.notificationPrefs || {
    habitReminders: true,
    taskDeadlines: true,
    routineReminders: true,
    challengeUpdates: true,
    socialAlerts: true,
    communityAnnouncements: true,
    achievements: true,
  };
  const quiet: QuietHoursPrefs = privateInfo?.quietHours || {
    enabled: false,
    startHour: '22:00',
    endHour: '07:00',
  };

  const characterTier = getPlayerCharacterTier(profile.level, profile.streakBest || 0);

  if (mode === 'notifications') {
    const unreadNotifs = notifications.filter((n) => !n.read);

    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-7 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800 pb-3">
            <h2 className="text-base font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
              <Bell className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              Activity &amp; Alerts
            </h2>
            <div className="flex items-center gap-3">
              <span className="text-xs text-zinc-500 tabular-nums">
                {unreadNotifs.length} unread
              </span>
              {unreadNotifs.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    unreadNotifs.forEach((n) => {
                      void onMarkNotificationRead(n.id);
                    });
                  }}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
                >
                  Mark all read
                </button>
              )}
            </div>
          </div>

          {browserPerm !== 'unsupported' && browserPerm !== 'granted' && (
            <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/70 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-blue-950 dark:text-blue-100">
                  Browser &amp; Desktop Reminders
                </p>
                <p className="text-[11px] text-blue-800/80 dark:text-blue-300">
                  Allow device notifications for upcoming habit, task, and routine reminders.
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const perm = await window.Notification.requestPermission();
                    setBrowserPerm(perm);
                  } catch {
                    // ignore unsupported iframe prompt errors
                  }
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
              >
                {browserPerm === 'denied' ? 'Blocked in Browser' : 'Enable Alerts'}
              </button>
            </div>
          )}

          {smartAlerts.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-zinc-900 dark:text-white">
                Smart Social &amp; Deadline Highlights
              </p>
              {smartAlerts.map((alert) => {
                const AlertIcon =
                  alert.kind === 'leaderboard_pass'
                    ? Trophy
                    : alert.kind === 'social_nudge'
                    ? Zap
                    : alert.kind === 'challenge_ending'
                    ? Clock
                    : Flame;
                return (
                  <div
                    key={alert.id}
                    className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
                      alert.urgent
                        ? 'border-orange-200 dark:border-orange-900/60 bg-orange-50/70 dark:bg-orange-950/25'
                        : 'border-blue-200 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/20'
                    }`}
                  >
                    <div className="flex items-start gap-2 min-w-0 flex-1">
                      <AlertIcon
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          alert.urgent
                            ? 'text-orange-600 dark:text-orange-400'
                            : 'text-blue-600 dark:text-blue-400'
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-zinc-950 dark:text-white">{alert.title}</p>
                        <p className="text-zinc-600 dark:text-zinc-300 mt-0.5">{alert.body}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {onOpenAlertTarget && (
                        <button
                          type="button"
                          onClick={() => onOpenAlertTarget(alert)}
                          className="px-2.5 py-1 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700"
                        >
                          Open
                        </button>
                      )}
                      {onDismissAlert && (
                        <button
                          type="button"
                          onClick={() => onDismissAlert(alert)}
                          aria-label="Dismiss alert"
                          className="p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {notifications.length === 0 ? (
            <div className="py-10 text-center space-y-1.5">
              <Bell className="w-7 h-7 text-zinc-300 dark:text-zinc-600 mx-auto" />
              <p className="text-xs text-zinc-500">No notifications yet.</p>
            </div>
          ) : (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {notifications.map((n) => (
                <div key={n.id} className="py-3.5 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                        !n.read ? 'bg-blue-600' : 'bg-transparent'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 capitalize">
                        {n.category}
                      </p>
                      <p className="text-sm font-semibold text-zinc-950 dark:text-white mt-0.5">
                        {n.title}
                      </p>
                      <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-0.5 leading-relaxed">
                        {n.body}
                      </p>
                    </div>
                  </div>
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => onMarkNotificationRead(n.id)}
                      className="px-2.5 py-1 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 shrink-0 transition-colors"
                    >
                      Mark Read
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="border-b border-zinc-100 dark:border-zinc-800 pb-3">
            <h3 className="text-base font-bold text-zinc-950 dark:text-white">
              Notification Preferences
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Choose which reminders and updates you receive.
            </p>
          </div>
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800 text-xs text-zinc-700 dark:text-zinc-300">
            {(
              [
                ['habitReminders', 'Habit reminders'],
                ['taskDeadlines', 'Task deadline reminders'],
                ['routineReminders', 'Routine start reminders'],
                ['challengeUpdates', 'Challenge starts & deadlines'],
                ['socialAlerts', 'Friend requests & group invites'],
                ['communityAnnouncements', 'College announcements'],
                ['achievements', 'Earned achievements'],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="py-2.5 flex items-center justify-between gap-3">
                <span>{label}</span>
                <SwitchToggle
                  checked={notifPrefs[key]}
                  label={label}
                  onChange={(checked) =>
                    onSavePreferences({
                      notificationPrefs: { ...notifPrefs, [key]: checked },
                    })
                  }
                />
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              <span>Quiet Hours</span>
              <SwitchToggle
                checked={quiet.enabled}
                label="Quiet Hours"
                onChange={(checked) =>
                  onSavePreferences({ quietHours: { ...quiet, enabled: checked } })
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-zinc-500 mb-1">Start</label>
                <input
                  type="time"
                  value={quiet.startHour}
                  onChange={(e) =>
                    onSavePreferences({ quietHours: { ...quiet, startHour: e.target.value } })
                  }
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-500 mb-1">End</label>
                <input
                  type="time"
                  value={quiet.endHour}
                  onChange={(e) =>
                    onSavePreferences({ quietHours: { ...quiet, endHour: e.target.value } })
                  }
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white font-mono"
                />
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {privateInfo?.warningMessage && (
        <div className="p-4 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900 dark:text-amber-200">
            <p className="font-semibold">Administrator Notice</p>
            <p className="mt-0.5">{privateInfo.warningMessage}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Profile, Photo Upload, Character Avatar & Frame */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await onSaveProfile({
              displayName: displayName.trim(),
              username: username.trim().toLowerCase(),
              avatarId,
              photoDataUrl,
              avatarFrame,
              department: department.trim(),
              hostel: hostel.trim(),
              batch: batch.trim(),
              year: year.trim(),
              goals: goalsText
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
                .slice(0, 10),
              privacyLevel,
              showOnLeaderboard,
            });
          }}
          className="lg:col-span-7 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 dark:border-zinc-800 pb-3">
            <h2 className="text-base font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
              <User className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              Profile &amp; Academic Details
            </h2>
            <span className="text-xs font-medium text-zinc-500 capitalize">
              Role: {isAdmin ? 'admin' : profile.role === 'admin' ? 'student' : profile.role} ·{' '}
              {characterTier.rank}
            </span>
          </div>

          {/* Custom Profile Photo Upload Row */}
          <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-800/40 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <UserAvatar
                displayName={displayName || profile.displayName}
                avatarId={avatarId}
                photoDataUrl={photoDataUrl}
                avatarFrame={avatarFrame}
                size="lg"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-zinc-950 dark:text-white">
                  {photoDataUrl ? 'Custom Profile Photo' : 'Character Avatar Active'}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {photoDataUrl
                    ? 'Visible wherever your profile appears. Remove to switch back to a preset avatar.'
                    : 'Upload a custom photo or select Scholar Owl, Coder Fox, or Athlete Falcon below.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setPhotoError(null);
                  setPhotoBusy(true);
                  try {
                    const dataUrl = await processAvatarImageFile(file);
                    setPhotoDataUrl(dataUrl);
                  } catch (err) {
                    setPhotoError(err instanceof Error ? err.message : 'Unable to process photo.');
                  } finally {
                    setPhotoBusy(false);
                    e.target.value = '';
                  }
                }}
              />
              <button
                type="button"
                disabled={photoBusy}
                onClick={() => photoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <Camera className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                {photoBusy ? 'Processing...' : photoDataUrl ? 'Change Photo' : 'Upload Photo'}
              </button>
              {photoDataUrl && (
                <button
                  type="button"
                  onClick={() => setPhotoDataUrl('')}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              )}
            </div>
          </div>

          {photoError && (
            <p className="text-xs text-red-600 dark:text-red-400">{photoError}</p>
          )}

          {/* Character Avatar Picker */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Preset Character Avatars
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {AVATAR_CATALOG.map((av) => {
                const selected = !photoDataUrl && avatarId === av.id;
                return (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => {
                      setAvatarId(av.id);
                      setPhotoDataUrl('');
                    }}
                    className={`relative p-3.5 rounded-xl border text-left transition-colors ${
                      selected
                        ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
                        : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                    }`}
                  >
                    {selected && (
                      <span className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center">
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                    <img
                      src={av.imagePath}
                      alt={av.label}
                      className="w-12 h-12 rounded-full object-cover mb-2.5 border border-zinc-200 dark:border-zinc-700"
                    />
                    <p className="text-xs font-semibold text-zinc-950 dark:text-white">{av.label}</p>
                    <p className="text-[11px] text-zinc-500 mt-0.5">{av.roleTitle}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Unlockable Avatar Frame Picker (GAM-10) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                Avatar Frame Customization
              </span>
              <span className="text-[11px] text-zinc-500">Unlocks with Level, Streak, or Store</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {AVATAR_FRAMES.map((frame) => {
                const unlocked = isAvatarFrameUnlocked(
                  frame,
                  profile.level,
                  profile.streakBest || 0,
                  profile.unlockedItems || []
                );
                const selected = avatarFrame === frame.id;
                return (
                  <button
                    key={frame.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => setAvatarFrame(frame.id)}
                    className={`p-2.5 rounded-xl border text-left transition-colors ${
                      selected
                        ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
                        : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                    } disabled:opacity-50`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="text-xs font-semibold text-zinc-900 dark:text-white truncate">
                        {frame.label}
                      </span>
                      {!unlocked && <Lock className="w-3 h-3 text-zinc-400 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {unlocked ? (selected ? 'Equipped' : 'Available') : frame.unlockHint}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Display Name
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Username
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Department
              </label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g., B.Tech CSE"
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Hostel
              </label>
              <input
                type="text"
                value={hostel}
                onChange={(e) => setHostel(e.target.value)}
                placeholder="e.g., Hostel H4"
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Batch
              </label>
              <input
                type="text"
                value={batch}
                onChange={(e) => setBatch(e.target.value)}
                placeholder="e.g., 2026-2030"
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Academic Year
              </label>
              <input
                type="text"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="e.g., 1st Year"
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Personal Goals (comma-separated)
              </label>
              <input
                type="text"
                value={goalsText}
                onChange={(e) => setGoalsText(e.target.value)}
                placeholder="Deep study, DSA mastery, Daily reading"
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Profile Visibility
              </label>
              <select
                value={privacyLevel}
                onChange={(e) => setPrivacyLevel(e.target.value as PrivacyLevel)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              >
                <option value="private">Private</option>
                <option value="friends">Friends only</option>
                <option value="public">Public</option>
              </select>
            </div>
            <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-800">
              <span className="text-xs text-zinc-700 dark:text-zinc-300">
                Show rank on leaderboards
              </span>
              <SwitchToggle
                checked={showOnLeaderboard}
                label="Show my rank on public leaderboards"
                onChange={setShowOnLeaderboard}
              />
            </div>
          </div>

          <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors"
            >
              Save Profile Changes
            </button>
          </div>
        </form>

        {/* Right Column: Accessibility, Sessions, Data Export & Support */}
        <div className="lg:col-span-5 space-y-5">
          <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
            <div className="border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                Display &amp; Accessibility
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Preferences update right away.
              </p>
            </div>
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800 text-xs text-zinc-700 dark:text-zinc-300">
              <div className="py-2.5 flex items-center justify-between">
                <span>Dark theme</span>
                <SwitchToggle
                  checked={acc.darkMode}
                  label="Dark theme"
                  onChange={(checked) =>
                    onSavePreferences({ accessibility: { ...acc, darkMode: checked } })
                  }
                />
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span>Larger readable text</span>
                <SwitchToggle
                  checked={acc.largeText}
                  label="Larger readable text"
                  onChange={(checked) =>
                    onSavePreferences({ accessibility: { ...acc, largeText: checked } })
                  }
                />
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span>High-contrast mode</span>
                <SwitchToggle
                  checked={acc.highContrast}
                  label="High-contrast mode"
                  onChange={(checked) =>
                    onSavePreferences({ accessibility: { ...acc, highContrast: checked } })
                  }
                />
              </div>
            </div>
          </section>

          {/* App Permissions & Play Store Privacy */}
          <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-3.5">
            <div className="border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <h3 className="text-base font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                App Permissions &amp; Privacy
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Control mobile permissions for reminders, proof uploads, and offline storage.
              </p>
            </div>
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800 text-xs">
              <div className="py-2 flex items-center justify-between gap-2">
                <span className="text-zinc-700 dark:text-zinc-300">Notifications &amp; Reminders</span>
                <span
                  className={`font-semibold capitalize ${
                    devicePermissions.notifications === 'granted'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : devicePermissions.notifications === 'denied'
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-zinc-500'
                  }`}
                >
                  {devicePermissions.notifications === 'granted'
                    ? 'Allowed'
                    : devicePermissions.notifications === 'denied'
                    ? 'Blocked'
                    : 'Not requested'}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <span className="text-zinc-700 dark:text-zinc-300">Camera &amp; Proof Photos</span>
                <span
                  className={`font-semibold capitalize ${
                    devicePermissions.camera === 'granted'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : devicePermissions.camera === 'denied'
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-zinc-500'
                  }`}
                >
                  {devicePermissions.camera === 'granted'
                    ? 'Allowed'
                    : devicePermissions.camera === 'denied'
                    ? 'Blocked'
                    : 'Ask on upload'}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <span className="text-zinc-700 dark:text-zinc-300">Offline Habit Storage</span>
                <span
                  className={`font-semibold capitalize ${
                    devicePermissions.persistentStorage === 'granted'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-zinc-500'
                  }`}
                >
                  {devicePermissions.persistentStorage === 'granted' ? 'Protected' : 'Standard'}
                </span>
              </div>
            </div>
            {onOpenPermissionsSetup && (
              <button
                type="button"
                onClick={onOpenPermissionsSetup}
                className="w-full py-2.5 min-h-[40px] text-xs font-semibold rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-white hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors"
              >
                Manage App Permissions &amp; Setup
              </button>
            )}
          </section>

          {/* Home Screen Widget & App Install */}
          <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-3.5">
            <div className="border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <h3 className="text-base font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Home Screen Widget &amp; App Install
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Install StrideCampus on Android/iOS and pin the Quick Habit Widget to check off
                habits right from your phone home screen.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <PWAInstallButton showGuideEvenIfUnsupported label="Install App" />
              {onOpenWidgetMode && (
                <button
                  type="button"
                  onClick={onOpenWidgetMode}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  <Smartphone className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  Launch Home Widget Mode
                </button>
              )}
            </div>
          </section>

          {/* Session & Device Management (ACC-11) */}
          <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <h3 className="text-base font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
                <Laptop className="w-4 h-4 text-zinc-500" />
                Active Devices &amp; Sessions
              </h3>
              <span className="text-xs text-zinc-400 tabular-nums">
                {sessions.filter((s) => !s.revoked).length} active
              </span>
            </div>
            {sessions.length === 0 ? (
              <p className="text-xs text-zinc-500">Current session active on this browser.</p>
            ) : (
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800 text-xs">
                {sessions.map((sess) => {
                  const isCurrent = sess.id === currentSessionId;
                  return (
                    <div key={sess.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-zinc-900 dark:text-white truncate">
                          {sess.deviceLabel}{' '}
                          {isCurrent && (
                            <span className="text-blue-600 dark:text-blue-400 font-medium">
                              (Current)
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-zinc-500 truncate">
                          {sess.platform} · {sess.revoked ? 'Revoked' : 'Active'}
                        </p>
                      </div>
                      {!isCurrent && !sess.revoked && (
                        <button
                          type="button"
                          onClick={() => onRevokeSession(sess.id)}
                          className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 shrink-0"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Data Export, Account Status & Permanent Deletion (ACC-10, ACC-12) */}
          <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
              <Shield className="w-4 h-4 text-zinc-500" />
              Data Export &amp; Account Security
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Signed in as {privateInfo?.email || 'Verified Account'} · Status:{' '}
              <strong className="capitalize text-zinc-900 dark:text-zinc-100">
                {privateInfo?.accountStatus || 'active'}
              </strong>
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onExportData}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Export Personal Data (JSON)
              </button>
              <button
                type="button"
                onClick={() =>
                  onSavePreferences({
                    accountStatus:
                      privateInfo?.accountStatus === 'deactivated' ? 'active' : 'deactivated',
                  })
                }
                className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 transition-colors"
              >
                {privateInfo?.accountStatus === 'deactivated'
                  ? 'Reactivate Account'
                  : 'Deactivate Temporarily'}
              </button>
              <button
                type="button"
                onClick={() => setShowDeleteModal(true)}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
              >
                Delete Permanently
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors"
              >
                Sign Out
              </button>
            </div>
          </section>

          {/* Help & Support Tickets (ADM-12) */}
          <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
            <div className="border-b border-zinc-100 dark:border-zinc-800 pb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Help &amp; Support
              </h3>
              <span className="text-xs text-zinc-400 tabular-nums">
                {supportTickets.length} ticket{supportTickets.length === 1 ? '' : 's'}
              </span>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!ticketSubject.trim() || !ticketMessage.trim()) return;
                setTicketBusy(true);
                try {
                  await onSubmitSupportTicket({
                    subject: ticketSubject.trim(),
                    category: ticketCategory,
                    message: ticketMessage.trim(),
                  });
                  setTicketSubject('');
                  setTicketMessage('');
                } finally {
                  setTicketBusy(false);
                }
              }}
              className="space-y-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  value={ticketSubject}
                  onChange={(e) => setTicketSubject(e.target.value)}
                  placeholder="Subject"
                  className="sm:col-span-2 px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
                />
                <select
                  value={ticketCategory}
                  onChange={(e) =>
                    setTicketCategory(e.target.value as SupportTicketItem['category'])
                  }
                  className="px-2.5 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
                >
                  <option value="bug">Bug / Sync</option>
                  <option value="account">Account</option>
                  <option value="challenge_fairness">Fairness</option>
                  <option value="feedback">Feedback</option>
                </select>
              </div>
              <textarea
                rows={2}
                required
                value={ticketMessage}
                onChange={(e) => setTicketMessage(e.target.value)}
                placeholder="Describe your question or issue..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              />
              <button
                type="submit"
                disabled={ticketBusy}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {ticketBusy ? 'Sending...' : 'Submit Support Request'}
              </button>
            </form>

            {supportTickets.length > 0 && (
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800 pt-2 border-t border-zinc-100 dark:border-zinc-800 text-xs">
                {supportTickets.map((t) => (
                  <div key={t.id} className="py-2.5 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-zinc-900 dark:text-white">
                        {t.subject}
                      </span>
                      <span
                        className={`capitalize font-medium ${
                          t.status === 'resolved'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {t.status.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-zinc-500 dark:text-zinc-400">{t.message}</p>
                    {t.adminReply && (
                      <p className="text-blue-600 dark:text-blue-400 pt-0.5">
                        Reply: {t.adminReply}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Permanent Account Deletion Modal (ACC-10) */}
      {showDeleteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-md w-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 space-y-4 shadow-xl">
            <div className="space-y-1">
              <h3 className="text-base font-bold text-red-600 dark:text-red-400">
                Permanently Delete Account
              </h3>
              <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                This will permanently remove your tasks, habits, routines, check-in history, and
                account profile. Export your data first if you wish to keep a copy.
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Type DELETE to confirm
              </label>
              <input
                type="text"
                value={deletePhrase}
                onChange={(e) => setDeletePhrase(e.target.value)}
                placeholder="DELETE"
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white font-mono"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowDeleteModal(false);
                  setDeletePhrase('');
                }}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletePhrase !== 'DELETE' || deleting}
                onClick={async () => {
                  setDeleting(true);
                  try {
                    await onDeleteAccountPermanently();
                  } finally {
                    setDeleting(false);
                  }
                }}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-40"
              >
                {deleting ? 'Deleting...' : 'Confirm Permanent Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
