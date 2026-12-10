import React, { useState } from 'react';
import {
  Bell,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Database,
  Lock,
  Share2,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';
import {
  hasAcceptedDataSafety,
  markAppPermissionsSetupDone,
  PermissionStatusValue,
  useMobilePermissions,
} from '../hooks/useMobilePermissions';

interface MobilePermissionsViewProps {
  uid: string;
  displayName: string;
  isModal?: boolean;
  onComplete: () => void;
}

function StatusLabel({ value }: { value: PermissionStatusValue }) {
  if (value === 'granted') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5" />
        Allowed
      </span>
    );
  }
  if (value === 'denied') {
    return (
      <span className="text-xs font-medium text-red-600 dark:text-red-400 whitespace-nowrap">
        Blocked in settings
      </span>
    );
  }
  if (value === 'unsupported') {
    return (
      <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
        Uses file picker
      </span>
    );
  }
  return (
    <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
      Tap Allow
    </span>
  );
}

export const MobilePermissionsView: React.FC<MobilePermissionsViewProps> = ({
  uid,
  displayName,
  isModal = false,
  onComplete,
}) => {
  const {
    status,
    busyKey,
    requestNotifications,
    requestCamera,
    requestPersistentStorage,
    requestAllRecommended,
  } = useMobilePermissions();

  const [step, setStep] = useState<'permissions' | 'privacy'>('permissions');
  const [dataSafetyAccepted, setDataSafetyAccepted] = useState<boolean>(() =>
    hasAcceptedDataSafety(uid) || true
  );

  const handleFinish = () => {
    markAppPermissionsSetupDone(uid, dataSafetyAccepted);
    onComplete();
  };

  const firstName = displayName.split(' ')[0] || 'Student';

  const cardContent = (
    <div className="w-full max-w-lg mx-auto bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-6 pt-6 pb-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <BrandLogo size="sm" />
          <div className="min-w-0">
            <h1 className="font-display text-base sm:text-lg font-bold text-zinc-950 dark:text-white truncate">
              {step === 'permissions' ? 'App Permissions' : 'Privacy & Home Setup'}
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
              Step {step === 'permissions' ? '1 of 2' : '2 of 2'} · Ready for mobile &amp; Android app
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleFinish}
          className="px-3 py-2 min-h-[40px] text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white whitespace-nowrap shrink-0"
        >
          Skip
        </button>
      </div>

      {/* Step Progress Bar */}
      <div className="h-1 bg-zinc-100 dark:bg-zinc-800">
        <div
          className={`h-full bg-blue-600 transition-all duration-300 ${
            step === 'permissions' ? 'w-1/2' : 'w-full'
          }`}
        />
      </div>

      {step === 'permissions' ? (
        <div className="p-5 sm:p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-zinc-950 dark:text-white">
              Hi {firstName}, enable device access
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Grant only the permissions needed for reminders, proof uploads, and offline habit
              sync. You can change these anytime in Settings or Android App Info.
            </p>
          </div>

          <div className="divide-y divide-zinc-100 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden bg-zinc-50/40 dark:bg-zinc-950/30">
            {/* 1. Notifications */}
            <div className="p-4 flex items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Bell className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-zinc-950 dark:text-white">
                    Notifications &amp; Reminders
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-snug">
                    Habit check-in reminders, friend nudges, and 3-hour challenge deadlines.
                  </p>
                  <div className="mt-1">
                    <StatusLabel value={status.notifications} />
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={busyKey !== null || status.notifications === 'granted'}
                onClick={() => void requestNotifications()}
                className={`px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  status.notifications === 'granted'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                    : 'bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50'
                }`}
              >
                {status.notifications === 'granted'
                  ? 'Allowed'
                  : busyKey === 'notifications'
                  ? 'Asking...'
                  : 'Allow'}
              </button>
            </div>

            {/* 2. Camera & Media */}
            <div className="p-4 flex items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <Camera className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-zinc-950 dark:text-white">
                    Camera &amp; Photos
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-snug">
                    Upload profile photos and verify challenge proof images.
                  </p>
                  <div className="mt-1">
                    <StatusLabel value={status.camera} />
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={busyKey !== null || status.camera === 'granted'}
                onClick={() => void requestCamera()}
                className={`px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  status.camera === 'granted'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                    : 'border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50'
                }`}
              >
                {status.camera === 'granted'
                  ? 'Allowed'
                  : busyKey === 'camera'
                  ? 'Asking...'
                  : 'Allow'}
              </button>
            </div>

            {/* 3. Offline Sync Storage */}
            <div className="p-4 flex items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Database className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-zinc-950 dark:text-white">
                    Offline Storage &amp; Sync
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-snug">
                    Keep habit check-ins saved safely offline until Wi-Fi or mobile data returns.
                  </p>
                  <div className="mt-1">
                    <StatusLabel value={status.persistentStorage} />
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={busyKey !== null || status.persistentStorage === 'granted'}
                onClick={() => void requestPersistentStorage()}
                className={`px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  status.persistentStorage === 'granted'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                    : 'border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50'
                }`}
              >
                {status.persistentStorage === 'granted'
                  ? 'Allowed'
                  : busyKey === 'persistentStorage'
                  ? 'Saving...'
                  : 'Enable'}
              </button>
            </div>

            {/* 4. Deep Links & Share Sheet */}
            <div className="p-4 flex items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 flex items-center justify-center shrink-0">
                  <Share2 className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-zinc-950 dark:text-white">
                    App Links &amp; Share Sheet
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-snug">
                    Open WhatsApp challenge rooms directly inside StrideCampus and share story cards.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                <Check className="w-3.5 h-3.5" />
                Ready
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              disabled={busyKey !== null}
              onClick={async () => {
                await requestAllRecommended();
                setStep('privacy');
              }}
              className="flex-1 h-12 rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs font-semibold hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
            >
              {busyKey === 'all' ? 'Enabling...' : 'Allow Recommended'}
            </button>
            <button
              type="button"
              onClick={() => setStep('privacy')}
              className="flex-1 h-12 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              Continue
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="p-5 sm:p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-zinc-950 dark:text-white">
              Privacy, Data Safety &amp; Widget
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Review how your habit and challenge data is handled, and optionally add StrideCampus to
              your phone home screen.
            </p>
          </div>

          {/* Play Store Data Safety Summary */}
          <div className="p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-800/40 space-y-3 text-xs">
            <div className="flex items-center gap-2 font-semibold text-zinc-950 dark:text-white">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              Data Safety &amp; Privacy Standards
            </div>
            <ul className="space-y-2 text-zinc-600 dark:text-zinc-300 leading-relaxed">
              <li className="flex items-start gap-2">
                <Lock className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-0.5" />
                <span>
                  <strong>Encrypted Sync:</strong> Your habits, tasks, and profile details sync
                  securely over HTTPS and remain private unless you choose Public or Friends visibility.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-0.5" />
                <span>
                  <strong>No Third-Party Ad Tracking:</strong> We do not sell student data or run
                  behavioral ad trackers.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-0.5" />
                <span>
                  <strong>Full Account Control:</strong> Export all JSON/iCalendar data or delete
                  your account permanently anytime in Settings.
                </span>
              </li>
            </ul>

            <label className="pt-2 border-t border-zinc-200/80 dark:border-zinc-700/80 flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={dataSafetyAccepted}
                onChange={(e) => setDataSafetyAccepted(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-zinc-300 text-blue-600"
              />
              <span className="text-xs text-zinc-800 dark:text-zinc-200 leading-snug">
                I acknowledge the StrideCampus Terms, Privacy &amp; Data Safety practices.
              </span>
            </label>
          </div>

          {/* Optional Home Screen Install & Widget Shortcut */}
          <div className="p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-zinc-950 dark:text-white">
                  Install &amp; Pin Widget
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Add to home screen for 1-tap habit check-offs.
                </p>
              </div>
            </div>
            <PWAInstallButton showGuideEvenIfUnsupported label="Add App" />
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setStep('permissions')}
              className="px-4 h-12 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800"
            >
              Back
            </button>
            <button
              type="button"
              disabled={!dataSafetyAccepted}
              onClick={handleFinish}
              className="flex-1 h-12 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-sm font-semibold transition-colors"
            >
              Enter StrideCampus
            </button>
          </div>
        </div>
      )}
    </div>
  );

  if (isModal) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 backdrop-blur-xs p-4 overflow-y-auto"
        role="dialog"
        aria-modal="true"
      >
        {cardContent}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F5F7] dark:bg-[#0F0F0F] text-zinc-950 dark:text-zinc-100 flex items-center justify-center px-4 py-8">
      {cardContent}
    </div>
  );
};
