import { useCallback, useEffect, useState } from 'react';

export type PermissionStatusValue = 'granted' | 'denied' | 'prompt' | 'unsupported';

export interface MobilePermissionsState {
  notifications: PermissionStatusValue;
  camera: PermissionStatusValue;
  persistentStorage: PermissionStatusValue;
  deepLinksAndShare: PermissionStatusValue;
}

const SETUP_DONE_KEY_PREFIX = 'stridecampus_app_setup_v1_';
const DATA_SAFETY_KEY_PREFIX = 'stridecampus_data_safety_v1_';

export function hasCompletedAppPermissionsSetup(uid?: string): boolean {
  if (typeof window === 'undefined' || !uid) return true;
  try {
    return window.localStorage.getItem(`${SETUP_DONE_KEY_PREFIX}${uid}`) === '1';
  } catch {
    return true;
  }
}

export function markAppPermissionsSetupDone(uid: string, dataSafetyAccepted: boolean): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.setItem(`${SETUP_DONE_KEY_PREFIX}${uid}`, '1');
    if (dataSafetyAccepted) {
      window.localStorage.setItem(`${DATA_SAFETY_KEY_PREFIX}${uid}`, '1');
    }
  } catch {
    // Ignore storage errors in restricted WebViews
  }
}

export function hasAcceptedDataSafety(uid?: string): boolean {
  if (typeof window === 'undefined' || !uid) return false;
  try {
    return window.localStorage.getItem(`${DATA_SAFETY_KEY_PREFIX}${uid}`) === '1';
  } catch {
    return false;
  }
}

export function useMobilePermissions() {
  const [status, setStatus] = useState<MobilePermissionsState>({
    notifications: 'prompt',
    camera: 'prompt',
    persistentStorage: 'prompt',
    deepLinksAndShare: 'granted',
  });
  const [busyKey, setBusyKey] = useState<keyof MobilePermissionsState | 'all' | null>(null);

  const refreshStatuses = useCallback(async () => {
    if (typeof window === 'undefined') return;

    let notifStatus: PermissionStatusValue = 'unsupported';
    if ('Notification' in window) {
      notifStatus =
        Notification.permission === 'granted'
          ? 'granted'
          : Notification.permission === 'denied'
          ? 'denied'
          : 'prompt';
    }

    let camStatus: PermissionStatusValue =
      typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function'
        ? 'prompt'
        : 'unsupported';

    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      try {
        const camPerm = await navigator.permissions.query({
          name: 'camera' as PermissionName,
        });
        camStatus =
          camPerm.state === 'granted'
            ? 'granted'
            : camPerm.state === 'denied'
            ? 'denied'
            : 'prompt';
      } catch {
        // Safari/WebView may not expose 'camera' via Permissions API
      }
    }

    let storageStatus: PermissionStatusValue = 'unsupported';
    if (typeof navigator !== 'undefined' && navigator.storage?.persisted) {
      try {
        const persisted = await navigator.storage.persisted();
        storageStatus = persisted ? 'granted' : 'prompt';
      } catch {
        storageStatus = 'prompt';
      }
    }

    setStatus({
      notifications: notifStatus,
      camera: camStatus,
      persistentStorage: storageStatus,
      deepLinksAndShare: 'granted',
    });
  }, []);

  useEffect(() => {
    void refreshStatuses();
  }, [refreshStatuses]);

  const requestNotifications = useCallback(async (): Promise<PermissionStatusValue> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setStatus((prev) => ({ ...prev, notifications: 'unsupported' }));
      return 'unsupported';
    }
    setBusyKey('notifications');
    try {
      const res = await Notification.requestPermission();
      const mapped: PermissionStatusValue =
        res === 'granted' ? 'granted' : res === 'denied' ? 'denied' : 'prompt';
      setStatus((prev) => ({ ...prev, notifications: mapped }));
      return mapped;
    } catch {
      return status.notifications;
    } finally {
      setBusyKey(null);
    }
  }, [status.notifications]);

  const requestCamera = useCallback(async (): Promise<PermissionStatusValue> => {
    if (
      typeof navigator === 'undefined' ||
      typeof navigator.mediaDevices?.getUserMedia !== 'function'
    ) {
      setStatus((prev) => ({ ...prev, camera: 'unsupported' }));
      return 'unsupported';
    }
    setBusyKey('camera');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach((track) => track.stop());
      setStatus((prev) => ({ ...prev, camera: 'granted' }));
      return 'granted';
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      const next: PermissionStatusValue =
        name === 'NotAllowedError' || name === 'PermissionDeniedError' ? 'denied' : 'prompt';
      setStatus((prev) => ({ ...prev, camera: next }));
      return next;
    } finally {
      setBusyKey(null);
    }
  }, []);

  const requestPersistentStorage = useCallback(async (): Promise<PermissionStatusValue> => {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
      setStatus((prev) => ({ ...prev, persistentStorage: 'unsupported' }));
      return 'unsupported';
    }
    setBusyKey('persistentStorage');
    try {
      const ok = await navigator.storage.persist();
      const mapped: PermissionStatusValue = ok ? 'granted' : 'prompt';
      setStatus((prev) => ({ ...prev, persistentStorage: mapped }));
      return mapped;
    } catch {
      return 'prompt';
    } finally {
      setBusyKey(null);
    }
  }, []);

  const requestAllRecommended = useCallback(async () => {
    setBusyKey('all');
    try {
      await requestPersistentStorage();
      await requestNotifications();
    } finally {
      setBusyKey(null);
    }
  }, [requestNotifications, requestPersistentStorage]);

  return {
    status,
    busyKey,
    refreshStatuses,
    requestNotifications,
    requestCamera,
    requestPersistentStorage,
    requestAllRecommended,
  };
}
