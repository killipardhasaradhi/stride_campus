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
import {
  EmptyState,
  ModalShell,
  SectionHeader,
  StatusText,
  Surface,
  btnDanger,
  btnGhost,
  btnPrimary,
  btnSecondary,
  inputClass,
  selectClass,
  subSurfaceClass,
  textareaClass,
} from './ui/Primitives';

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

  const [browserPerm, setBrowserPerm] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return window.Notification.permission;
  });

  const storedDarkDefault =
    typeof window !== 'undefined' ? window.localStorage.getItem('stridecampus_theme') !== 'light' : true;

  const acc: AccessibilityPrefs = privateInfo?.accessibility || {
    largeText: false,
    highContrast: false,
    darkMode: storedDarkDefault,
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
        <Surface className="lg:col-span-7 p-5 space-y-4">
          <SectionHeader
            title="Activity & Alerts"
            description="Social highlights, challenge reminders, and campus updates."
            right={
              <div className="flex items-center gap-3">
                <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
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
                    className="text-xs font-medium text-blue-500 hover:underline whitespace-nowrap"
                  >
                    Mark all read
                  </button>
                )}
              </div>
            }
          />

          {browserPerm !== 'unsupported' && browserPerm !== 'granted' && (
            <div className="p-3.5 rounded-lg border border-blue-500/25 bg-blue-500/[0.08] flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-zinc-950 dark:text-white">
                  Browser &amp; Desktop Reminders
                </p>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-300 mt-0.5">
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
                className={`${btnPrimary} min-h-[36px] text-xs px-3`}
              >
                {browserPerm === 'denied' ? 'Blocked in Browser' : 'Enable Alerts'}
              </button>
            </div>
          )}

          {smartAlerts.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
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
                    className={`p-3.5 rounded-lg border flex flex-wrap items-center justify-between gap-2 text-xs ${
                      alert.urgent
                        ? 'border-amber-500/30 bg-amber-500/[0.08]'
                        : 'border-blue-500/25 bg-blue-500/[0.06]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <AlertIcon
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          alert.urgent ? 'text-amber-500' : 'text-blue-500'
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
                          className={`${btnPrimary} min-h-[34px] text-xs px-3`}
                        >
                          Open
                        </button>
                      )}
                      {onDismissAlert && (
                        <button
                          type="button"
                          onClick={() => onDismissAlert(alert)}
                          aria-label="Dismiss alert"
                          className={`${btnGhost} w-8 h-8 p-0`}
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
            <EmptyState
              icon={Bell}
              title="All caught up"
              description="Challenge invites, peer nudges, and campus notices will appear here."
            />
          ) : (
            <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.07]">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className="py-3.5 first:pt-1 last:pb-1 flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                        !n.read ? 'bg-blue-500' : 'bg-transparent'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 capitalize">
                        {n.category}
                      </p>
                      <p className="text-sm font-medium text-zinc-950 dark:text-white mt-0.5">
                        {n.title}
                      </p>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5 leading-relaxed">
                        {n.body}
                      </p>
                    </div>
                  </div>
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => onMarkNotificationRead(n.id)}
                      className={`${btnSecondary} min-h-[34px] text-xs px-2.5 shrink-0`}
                    >
                      Mark Read
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Surface>

        <Surface className="lg:col-span-5 p-5 space-y-4">
          <SectionHeader
            title="Notification Preferences"
            description="Choose which reminders and updates you receive."
          />

          <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.07] text-xs text-zinc-700 dark:text-zinc-300">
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
              <div key={key} className="py-3 flex items-center justify-between gap-3">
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

          <div className="pt-3 border-t border-zinc-200/80 dark:border-white/[0.07] space-y-3">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-800 dark:text-zinc-200">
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
                <label className="block text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">
                  Start
                </label>
                <input
                  type="time"
                  value={quiet.startHour}
                  onChange={(e) =>
                    onSavePreferences({ quietHours: { ...quiet, startHour: e.target.value } })
                  }
                  className={`${inputClass} h-9 font-mono text-xs`}
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">
                  End
                </label>
                <input
                  type="time"
                  value={quiet.endHour}
                  onChange={(e) =>
                    onSavePreferences({ quietHours: { ...quiet, endHour: e.target.value } })
                  }
                  className={`${inputClass} h-9 font-mono text-xs`}
                />
              </div>
            </div>
          </div>
        </Surface>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {privateInfo?.warningMessage && (
        <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/[0.08] flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <div className="text-xs text-zinc-900 dark:text-amber-200">
            <p className="font-semibold">Administrator Notice</p>
            <p className="mt-0.5">{privateInfo.warningMessage}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Profile, Photo Upload, Character Avatar & Frame */}
        <Surface className="lg:col-span-7 p-5">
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
            className="space-y-5"
          >
            <SectionHeader
              title="Profile & Academic Details"
              right={
                <span className="text-xs text-zinc-500 dark:text-zinc-400 capitalize">
                  Role: {isAdmin ? 'admin' : profile.role === 'admin' ? 'student' : profile.role} ·{' '}
                  {characterTier.rank}
                </span>
              }
            />

            {/* Custom Profile Photo Upload Row */}
            <div className={`p-4 flex flex-wrap items-center justify-between gap-4 ${subSurfaceClass}`}>
              <div className="flex items-center gap-3.5 min-w-0">
                <UserAvatar
                  displayName={displayName || profile.displayName}
                  avatarId={avatarId}
                  photoDataUrl={photoDataUrl}
                  avatarFrame={avatarFrame}
                  size="lg"
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-zinc-950 dark:text-white">
                    {photoDataUrl ? 'Custom Profile Photo' : 'Character Avatar Active'}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {photoDataUrl
                      ? 'Visible wherever your profile appears. Remove to switch back to a preset avatar.'
                      : 'Upload a custom photo or choose Scholar Owl, Coder Fox, or Athlete Falcon.'}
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
                      setPhotoError(
                        err instanceof Error ? err.message : 'Unable to process photo.'
                      );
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
                  className={`${btnSecondary} min-h-[38px] text-xs px-3`}
                >
                  <Camera className="w-3.5 h-3.5 text-blue-500" />
                  {photoBusy ? 'Processing...' : photoDataUrl ? 'Change Photo' : 'Upload Photo'}
                </button>
                {photoDataUrl && (
                  <button
                    type="button"
                    onClick={() => setPhotoDataUrl('')}
                    className={`${btnSecondary} min-h-[38px] text-xs px-3 text-rose-500 border-rose-500/30`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
              </div>
            </div>

            {photoError && <p className="text-xs text-rose-500">{photoError}</p>}

            {/* Character Avatar Picker */}
            <div className="space-y-2">
              <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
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
                      className={`relative p-3.5 rounded-lg border text-left transition-colors ${
                        selected
                          ? 'border-blue-500/50 bg-blue-500/[0.08]'
                          : 'border-zinc-200/80 dark:border-white/[0.07] hover:bg-zinc-50 dark:hover:bg-white/[0.03]'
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
                        className="w-12 h-12 rounded-full object-cover mb-2.5 border border-zinc-200 dark:border-white/[0.1]"
                      />
                      <p className="text-xs font-semibold text-zinc-950 dark:text-white">
                        {av.label}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {av.roleTitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Avatar Frame Picker */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400 inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-blue-500" />
                  Avatar Frame Customization
                </span>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Unlocks with Level, Streak, or Store
                </span>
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
                      className={`p-2.5 rounded-lg border text-left transition-colors ${
                        selected
                          ? 'border-blue-500/50 bg-blue-500/[0.08]'
                          : 'border-zinc-200/80 dark:border-white/[0.07] hover:bg-zinc-50 dark:hover:bg-white/[0.03]'
                      } disabled:opacity-45`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="text-xs font-medium text-zinc-900 dark:text-white truncate">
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
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Username
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Department
                </label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="e.g., B.Tech CSE"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Hostel
                </label>
                <input
                  type="text"
                  value={hostel}
                  onChange={(e) => setHostel(e.target.value)}
                  placeholder="e.g., Hostel H4"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Batch
                </label>
                <input
                  type="text"
                  value={batch}
                  onChange={(e) => setBatch(e.target.value)}
                  placeholder="e.g., 2026-2030"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Academic Year
                </label>
                <input
                  type="text"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  placeholder="e.g., 1st Year"
                  className={inputClass}
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Personal Goals (comma-separated)
                </label>
                <input
                  type="text"
                  value={goalsText}
                  onChange={(e) => setGoalsText(e.target.value)}
                  placeholder="Deep study, DSA mastery, Daily reading"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Profile Visibility
                </label>
                <select
                  value={privacyLevel}
                  onChange={(e) => setPrivacyLevel(e.target.value as PrivacyLevel)}
                  className={`${selectClass} w-full`}
                >
                  <option value="private">Private</option>
                  <option value="friends">Friends only</option>
                  <option value="public">Public</option>
                </select>
              </div>
              <div className={`flex items-center justify-between gap-3 px-3.5 py-2.5 self-end ${subSurfaceClass}`}>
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

            <div className="pt-3 border-t border-zinc-200/80 dark:border-white/[0.07] flex justify-end">
              <button type="submit" className={btnPrimary}>
                Save Profile Changes
              </button>
            </div>
          </form>
        </Surface>

        {/* Right Column: Accessibility, Permissions, Widget, Sessions, Security & Support */}
        <div className="lg:col-span-5 space-y-5">
          <Surface className="p-5 space-y-4">
            <SectionHeader
              title="Display & Accessibility"
              description="Theme and readability changes apply immediately."
            />
            <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.07] text-xs text-zinc-700 dark:text-zinc-300">
              <div className="py-3 flex items-center justify-between">
                <span>Dark theme</span>
                <SwitchToggle
                  checked={acc.darkMode}
                  label="Dark theme"
                  onChange={(checked) =>
                    onSavePreferences({ accessibility: { ...acc, darkMode: checked } })
                  }
                />
              </div>
              <div className="py-3 flex items-center justify-between">
                <span>Larger readable text</span>
                <SwitchToggle
                  checked={acc.largeText}
                  label="Larger readable text"
                  onChange={(checked) =>
                    onSavePreferences({ accessibility: { ...acc, largeText: checked } })
                  }
                />
              </div>
              <div className="py-3 flex items-center justify-between">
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
          </Surface>

          {/* App Permissions & Privacy */}
          <Surface className="p-5 space-y-3.5">
            <SectionHeader
              title="App Permissions & Privacy"
              description="Manage mobile device permissions for reminders, camera uploads, and offline caching."
              right={<ShieldCheck className="w-4 h-4 text-blue-500" />}
            />
            <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.07] text-xs">
              <div className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-zinc-700 dark:text-zinc-300">
                  Notifications &amp; Reminders
                </span>
                <StatusText
                  tone={
                    devicePermissions.notifications === 'granted'
                      ? 'emerald'
                      : devicePermissions.notifications === 'denied'
                      ? 'rose'
                      : 'neutral'
                  }
                >
                  {devicePermissions.notifications === 'granted'
                    ? 'Allowed'
                    : devicePermissions.notifications === 'denied'
                    ? 'Blocked'
                    : 'Not requested'}
                </StatusText>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-zinc-700 dark:text-zinc-300">Camera &amp; Proof Photos</span>
                <StatusText
                  tone={
                    devicePermissions.camera === 'granted'
                      ? 'emerald'
                      : devicePermissions.camera === 'denied'
                      ? 'rose'
                      : 'neutral'
                  }
                >
                  {devicePermissions.camera === 'granted'
                    ? 'Allowed'
                    : devicePermissions.camera === 'denied'
                    ? 'Blocked'
                    : 'Ask on upload'}
                </StatusText>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-zinc-700 dark:text-zinc-300">Offline Habit Storage</span>
                <StatusText
                  tone={devicePermissions.persistentStorage === 'granted' ? 'emerald' : 'neutral'}
                >
                  {devicePermissions.persistentStorage === 'granted' ? 'Protected' : 'Standard'}
                </StatusText>
              </div>
            </div>
            {onOpenPermissionsSetup && (
              <button
                type="button"
                onClick={onOpenPermissionsSetup}
                className={`${btnSecondary} w-full text-xs`}
              >
                Manage App Permissions &amp; Setup
              </button>
            )}
          </Surface>

          {/* Home Screen Widget & App Install */}
          <Surface className="p-5 space-y-3.5">
            <SectionHeader
              title="Home Screen Widget & App Install"
              description="Install StrideCampus on Android or iOS and pin the Quick Habit Widget to check off habits directly."
              right={<Smartphone className="w-4 h-4 text-blue-500" />}
            />
            <div className="flex flex-wrap items-center gap-2.5">
              <PWAInstallButton showGuideEvenIfUnsupported label="Install App" />
              {onOpenWidgetMode && (
                <button
                  type="button"
                  onClick={onOpenWidgetMode}
                  className={`${btnSecondary} text-xs`}
                >
                  <Smartphone className="w-3.5 h-3.5 text-blue-500" />
                  Launch Home Widget Mode
                </button>
              )}
            </div>
          </Surface>

          {/* Active Devices & Sessions */}
          <Surface className="p-5 space-y-3">
            <SectionHeader
              title="Active Devices & Sessions"
              right={
                <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {sessions.filter((s) => !s.revoked).length} active
                </span>
              }
            />
            {sessions.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Current session active on this browser.
              </p>
            ) : (
              <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.07] text-xs">
                {sessions.map((sess) => {
                  const isCurrent = sess.id === currentSessionId;
                  return (
                    <div
                      key={sess.id}
                      className="py-2.5 first:pt-1 last:pb-1 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Laptop className="w-4 h-4 text-zinc-400 shrink-0" />
                        <div className="min-w-0">
                          <p className="font-medium text-zinc-900 dark:text-white truncate">
                            {sess.deviceLabel}{' '}
                            {isCurrent && (
                              <span className="text-blue-500 font-medium">(Current)</span>
                            )}
                          </p>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                            {sess.platform} · {sess.revoked ? 'Revoked' : 'Active'}
                          </p>
                        </div>
                      </div>
                      {!isCurrent && !sess.revoked && (
                        <button
                          type="button"
                          onClick={() => onRevokeSession(sess.id)}
                          className={`${btnSecondary} min-h-[32px] text-[11px] px-2.5`}
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Surface>

          {/* Data Export, Account Status & Security */}
          <Surface className="p-5 space-y-4">
            <SectionHeader
              title="Data Export & Account Security"
              right={<Shield className="w-4 h-4 text-zinc-400" />}
            />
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
                className={`${btnSecondary} text-xs`}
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
                className={`${btnSecondary} text-xs text-amber-600 dark:text-amber-400 border-amber-500/30`}
              >
                {privateInfo?.accountStatus === 'deactivated'
                  ? 'Reactivate Account'
                  : 'Deactivate Temporarily'}
              </button>
              <button
                type="button"
                onClick={() => setShowDeleteModal(true)}
                className={`${btnSecondary} text-xs text-rose-600 dark:text-rose-400 border-rose-500/30`}
              >
                Delete Permanently
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className={`${btnPrimary} text-xs`}
              >
                Sign Out
              </button>
            </div>
          </Surface>

          {/* Help & Support Tickets */}
          <Surface className="p-5 space-y-4">
            <SectionHeader
              title="Help & Support"
              right={
                <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums inline-flex items-center gap-1.5">
                  <HelpCircle className="w-3.5 h-3.5 text-blue-500" />
                  {supportTickets.length} ticket{supportTickets.length === 1 ? '' : 's'}
                </span>
              }
            />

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
                  className={`${inputClass} sm:col-span-2 text-xs`}
                />
                <select
                  value={ticketCategory}
                  onChange={(e) =>
                    setTicketCategory(e.target.value as SupportTicketItem['category'])
                  }
                  className={`${selectClass} text-xs`}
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
                className={`${textareaClass} text-xs`}
              />
              <button type="submit" disabled={ticketBusy} className={btnPrimary}>
                {ticketBusy ? 'Sending...' : 'Submit Support Request'}
              </button>
            </form>

            {supportTickets.length > 0 && (
              <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.07] pt-2 border-t border-zinc-200/80 dark:border-white/[0.07] text-xs">
                {supportTickets.map((t) => (
                  <div key={t.id} className="py-2.5 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-zinc-900 dark:text-white">
                        {t.subject}
                      </span>
                      <StatusText
                        tone={t.status === 'resolved' ? 'emerald' : 'amber'}
                        className="capitalize"
                      >
                        {t.status.replace('_', ' ')}
                      </StatusText>
                    </div>
                    <p className="text-zinc-500 dark:text-zinc-400">{t.message}</p>
                    {t.adminReply && (
                      <p className="text-blue-500 pt-0.5">Reply: {t.adminReply}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Surface>
        </div>
      </div>

      {/* Permanent Account Deletion Modal */}
      {showDeleteModal && (
        <ModalShell
          title="Permanently Delete Account"
          subtitle="This action cannot be undone."
          onClose={() => {
            setShowDeleteModal(false);
            setDeletePhrase('');
          }}
          maxWidth="max-w-md"
        >
          <div className="space-y-4">
            <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
              This will permanently remove your tasks, habits, routines, check-in history, and
              account profile. Export your data first if you wish to keep a copy.
            </p>
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Type DELETE to confirm
              </label>
              <input
                type="text"
                value={deletePhrase}
                onChange={(e) => setDeletePhrase(e.target.value)}
                placeholder="DELETE"
                className={`${inputClass} font-mono`}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowDeleteModal(false);
                  setDeletePhrase('');
                }}
                className={btnSecondary}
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
                className={btnDanger}
              >
                {deleting ? 'Deleting...' : 'Confirm Permanent Delete'}
              </button>
            </div>
          </div>
        </ModalShell>
      )}
    </div>
  );
};
