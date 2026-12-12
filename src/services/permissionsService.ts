export type PermissionId = 'notifications' | 'offline_storage';

export type PermissionStatus = 'granted' | 'denied' | 'prompt' | 'unsupported';

export interface PermissionEntry {
  id: PermissionId;
  title: string;
  purpose: string;
  featureArea: string;
  optional: boolean;
  androidEquivalent: string;
  status: PermissionStatus;
  deniedHelp: string;
}

export async function getPermissionSnapshot(): Promise<PermissionEntry[]> {
  let notifStatus: PermissionStatus = 'unsupported';
  if (typeof window !== 'undefined' && 'Notification' in window) {
    if (Notification.permission === 'granted') notifStatus = 'granted';
    else if (Notification.permission === 'denied') notifStatus = 'denied';
    else notifStatus = 'prompt';
  }

  let storageStatus: PermissionStatus = 'unsupported';
  if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.persisted === 'function') {
    try {
      const persisted = await navigator.storage.persisted();
      storageStatus = persisted ? 'granted' : 'prompt';
    } catch {
      storageStatus = 'prompt';
    }
  }

  return [
    {
      id: 'notifications',
      title: 'Notifications',
      purpose: 'Deliver task due reminders and daily habit check-in reminders.',
      featureArea: 'Reminders & Notifications',
      optional: true,
      androidEquivalent: 'android.permission.POST_NOTIFICATIONS (Android 13+)',
      status: notifStatus,
      deniedHelp:
        'Notifications are blocked in your browser site settings. Open your browser lock/site settings icon and allow Notifications for StrideCampus.',
    },
    {
      id: 'offline_storage',
      title: 'Persistent Offline Storage',
      purpose: 'Protect queued offline habit check-ins from being cleared by browser storage cleanup.',
      featureArea: 'Offline Check-In Sync',
      optional: true,
      androidEquivalent: 'Local App Storage (Automatic on Android)',
      status: storageStatus,
      deniedHelp:
        'Your browser manages storage automatically. Install StrideCampus to your home screen for more reliable offline persistence.',
    },
  ];
}

export async function requestAppPermission(id: PermissionId): Promise<PermissionStatus> {
  if (id === 'notifications') {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    try {
      const result = await Notification.requestPermission();
      return result === 'granted' ? 'granted' : result === 'denied' ? 'denied' : 'prompt';
    } catch {
      return 'denied';
    }
  }

  if (id === 'offline_storage') {
    if (typeof navigator === 'undefined' || !navigator.storage || typeof navigator.storage.persist !== 'function') {
      return 'unsupported';
    }
    try {
      const granted = await navigator.storage.persist();
      return granted ? 'granted' : 'prompt';
    } catch {
      return 'prompt';
    }
  }

  return 'unsupported';
}
