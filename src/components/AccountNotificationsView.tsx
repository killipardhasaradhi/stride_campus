import React, { useState } from 'react';
import { Bell, Check, Download, Shield, User } from 'lucide-react';
import {
  AccessibilityPrefs,
  NotificationItem,
  NotificationPrefs,
  PrivacyLevel,
  QuietHoursPrefs,
  UserPrivateInfo,
  UserProfile,
} from '../types/platform';
import { AVATAR_CATALOG } from '../lib/catalog';

interface AccountNotificationsViewProps {
  mode: 'notifications' | 'account';
  profile: UserProfile;
  isAdmin: boolean;
  privateInfo: UserPrivateInfo | null;
  notifications: NotificationItem[];
  onMarkNotificationRead: (notifId: string) => Promise<void>;
  onSaveProfile: (updates: Partial<UserProfile>) => Promise<void>;
  onSavePreferences: (updates: {
    accessibility?: AccessibilityPrefs;
    notificationPrefs?: NotificationPrefs;
    quietHours?: QuietHoursPrefs;
    accountStatus?: 'active' | 'deactivated';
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
  onMarkNotificationRead,
  onSaveProfile,
  onSavePreferences,
  onExportData,
  onSignOut,
}) => {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [username, setUsername] = useState(profile.username);
  const [avatarId, setAvatarId] = useState(profile.avatarId || 'scholar_owl');
  const [department, setDepartment] = useState(profile.department || '');
  const [hostel, setHostel] = useState(profile.hostel || '');
  const [batch, setBatch] = useState(profile.batch || '');
  const [year, setYear] = useState(profile.year || '');
  const [goalsText, setGoalsText] = useState((profile.goals || []).join(', '));
  const [privacyLevel, setPrivacyLevel] = useState<PrivacyLevel>(profile.privacyLevel);
  const [showOnLeaderboard, setShowOnLeaderboard] = useState(profile.showOnLeaderboard);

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
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Profile & Academic Details */}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await onSaveProfile({
            displayName: displayName.trim(),
            username: username.trim().toLowerCase(),
            avatarId,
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
        <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
          <h2 className="text-base font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
            <User className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            Profile &amp; Academic Details
          </h2>
          <span className="text-xs font-medium text-zinc-500 capitalize">
            Role: {isAdmin ? 'admin' : profile.role === 'admin' ? 'student' : profile.role}
          </span>
        </div>

        {/* Avatar Picker */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {AVATAR_CATALOG.map((av) => {
            const selected = avatarId === av.id;
            return (
              <button
                key={av.id}
                type="button"
                onClick={() => setAvatarId(av.id)}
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
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-full object-cover mb-2.5 border border-zinc-200 dark:border-zinc-700"
                />
                <p className="text-xs font-semibold text-zinc-950 dark:text-white">{av.label}</p>
                <p className="text-[11px] text-zinc-500 mt-0.5">{av.roleTitle}</p>
              </button>
            );
          })}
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

      {/* Right Column: Accessibility, Data Export, Security */}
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

        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <h3 className="text-base font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
            <Shield className="w-4 h-4 text-zinc-500" />
            Data Export &amp; Account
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
                  accountStatus: privateInfo?.accountStatus === 'deactivated' ? 'active' : 'deactivated',
                })
              }
              className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 transition-colors"
            >
              {privateInfo?.accountStatus === 'deactivated' ? 'Reactivate Account' : 'Deactivate Temporarily'}
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
            >
              Sign Out
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
