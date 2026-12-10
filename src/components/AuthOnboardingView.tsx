import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Compass,
  Eye,
  EyeOff,
  Lock,
  Shield,
  Trash2,
  Users,
} from 'lucide-react';
import { AVATAR_CATALOG } from '../lib/catalog';
import { processAvatarImageFile } from '../lib/imageUtils';
import { PrivacyLevel } from '../types/platform';
import { readPendingChallengeLink } from '../hooks/usePWAInstall';
import { BrandLockup, BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { UserAvatar } from './UserAvatar';

const GOAL_SUGGESTIONS = [
  'Study & Exams',
  'Coding & DSA',
  'Academic Reading',
  'Fitness & Walk',
  'Mindfulness',
  'Sleep Discipline',
];

function GoogleMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
      />
    </svg>
  );
}

interface SignInViewProps {
  onSignIn: () => Promise<void>;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (displayName: string, email: string, password: string) => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  errorMessage?: string | null;
  statusMessage?: string | null;
}

export function SignInView({
  onSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onResetPassword,
  errorMessage,
  statusMessage,
}: SignInViewProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [localMsg, setLocalMsg] = useState<string | null>(null);
  const pendingChallenge = useMemo(() => readPendingChallengeLink(), []);

  const handleGoogleSignIn = async () => {
    if (googleBusy || submitting) return;
    setLocalMsg(null);
    setGoogleBusy(true);
    try {
      await onSignIn();
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || googleBusy) return;
    setLocalMsg(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setLocalMsg('Enter both your email address and password.');
      return;
    }
    setSubmitting(true);
    try {
      if (mode === 'signup') {
        await onEmailSignUp(displayName.trim() || 'Student', trimmedEmail, password);
      } else {
        await onEmailSignIn(trimmedEmail, password);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    setLocalMsg(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setLocalMsg('Enter your email address first so we can send a reset link.');
      return;
    }
    setSubmitting(true);
    try {
      await onResetPassword(trimmedEmail);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F5F7] dark:bg-[#0F0F0F] text-zinc-950 dark:text-zinc-100 flex flex-col justify-between">
      <main className="flex-1 flex items-center justify-center px-4 py-10 sm:py-14">
        <div className="w-full max-w-[400px] space-y-6">
          {/* Clean Brand Lockup */}
          <div className="flex flex-col items-center text-center">
            <BrandLogo size="lg" />
            <h1 className="font-display mt-4 text-2xl sm:text-[28px] font-bold tracking-tight text-zinc-950 dark:text-white">
              StrideCampus
            </h1>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              Habit &amp; Challenge Platform
            </p>
          </div>

          {pendingChallenge && (
            <div className="rounded-2xl border border-blue-200 dark:border-blue-900/70 bg-blue-50/80 dark:bg-blue-950/30 px-4 py-3 flex items-start gap-2.5 text-xs text-blue-950 dark:text-blue-100">
              <Compass className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-semibold">Challenge Room Invite Ready</p>
                <p className="text-[11px] opacity-85">
                  Sign in (or install the app first) and you&apos;ll drop straight into this
                  challenge room.
                </p>
              </div>
            </div>
          )}

          {/* Auth Card */}
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-7 shadow-xs space-y-5">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
                {mode === 'signin' ? 'Sign in to your account' : 'Create your account'}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {mode === 'signin'
                  ? 'Welcome back. Pick up your daily habits and campus challenges.'
                  : 'Track your daily habits, join challenges, and grow with friends.'}
              </p>
            </div>

            {(localMsg || errorMessage) && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-xl border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300 leading-relaxed"
              >
                {localMsg || errorMessage}
              </div>
            )}

            {statusMessage && (
              <div
                role="status"
                className="px-3.5 py-2.5 rounded-xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50 dark:bg-emerald-950/40 text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed"
              >
                {statusMessage}
              </div>
            )}

            {/* Primary Social Sign-In */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleBusy || submitting}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-700/80 text-zinc-900 dark:text-zinc-100 text-sm font-medium inline-flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
            >
              <GoogleMark />
              <span>{googleBusy ? 'Connecting Google...' : 'Continue with Google'}</span>
            </button>

            {/* Divider */}
            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
              <span className="text-xs text-zinc-400 dark:text-zinc-500">or</span>
              <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
            </div>

            {/* Email / Password Form */}
            <form onSubmit={handleFormSubmit} className="space-y-3.5">
              {mode === 'signup' && (
                <div>
                  <label
                    htmlFor="auth-fullname"
                    className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    Full name
                  </label>
                  <input
                    id="auth-fullname"
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g., Aarav Sharma"
                    className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-800/60 text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 focus:bg-white dark:focus:bg-zinc-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none transition-colors"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                >
                  Email address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@college.edu"
                  className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-800/60 text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 focus:bg-white dark:focus:bg-zinc-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none transition-colors"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    Password
                  </label>
                  {mode === 'signin' && (
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      disabled={submitting}
                      className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-50"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-3.5 pr-10 py-2.5 min-h-[44px] text-sm rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-800/60 text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 focus:bg-white dark:focus:bg-zinc-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || googleBusy}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {submitting
                  ? mode === 'signin'
                    ? 'Signing in...'
                    : 'Creating account...'
                  : mode === 'signin'
                  ? 'Sign in'
                  : 'Create account'}
              </button>
            </form>
          </div>

          {/* Account Switch */}
          <p className="text-center text-xs text-zinc-600 dark:text-zinc-400">
            {mode === 'signin' ? "Don't have an account? " : 'Already have an account? '}
            <button
              type="button"
              onClick={() => {
                setLocalMsg(null);
                setMode((m) => (m === 'signin' ? 'signup' : 'signin'));
              }}
              className="font-semibold text-blue-600 dark:text-blue-400 hover:underline underline-offset-4"
            >
              {mode === 'signin' ? 'Sign up' : 'Sign in'}
            </button>
          </p>
        </div>
      </main>

      <footer className="py-4 px-6 flex flex-col sm:flex-row items-center justify-center gap-3 text-center text-xs text-zinc-400 dark:text-zinc-500">
        <span>StrideCampus · Private habits by default · Offline sync</span>
        <PWAInstallButton compact showGuideEvenIfUnsupported label="Install App" />
      </footer>
    </div>
  );
}

interface OnboardingViewProps {
  email?: string | null;
  obDisplayName: string;
  setObDisplayName: (val: string) => void;
  obUsername: string;
  setObUsername: (val: string) => void;
  obCollegeName: string;
  setObCollegeName: (val: string) => void;
  obDepartment: string;
  setObDepartment: (val: string) => void;
  obYear: string;
  setObYear: (val: string) => void;
  obGoals: string;
  setObGoals: (val: string) => void;
  obAvatarId: string;
  setObAvatarId: (val: string) => void;
  obPhotoDataUrl: string;
  setObPhotoDataUrl: (val: string) => void;
  obPrivacy: PrivacyLevel;
  setObPrivacy: (val: PrivacyLevel) => void;
  obShowOnLeaderboard: boolean;
  setObShowOnLeaderboard: (val: boolean) => void;
  obAddStarter: boolean;
  setObAddStarter: (val: boolean) => void;
  obSubmitting: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onSignOut: () => void;
  errorMessage?: string | null;
}

export function OnboardingView({
  email,
  obDisplayName,
  setObDisplayName,
  obUsername,
  setObUsername,
  obCollegeName,
  setObCollegeName,
  obDepartment,
  setObDepartment,
  obYear,
  setObYear,
  obGoals,
  setObGoals,
  obAvatarId,
  setObAvatarId,
  obPhotoDataUrl,
  setObPhotoDataUrl,
  obPrivacy,
  setObPrivacy,
  obShowOnLeaderboard,
  setObShowOnLeaderboard,
  obAddStarter,
  setObAddStarter,
  obSubmitting,
  onSubmit,
  onSignOut,
  errorMessage,
}: OnboardingViewProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [stepWarning, setStepWarning] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const pendingChallenge = useMemo(() => readPendingChallengeLink(), []);

  const selectedAvatar =
    AVATAR_CATALOG.find((a) => a.id === obAvatarId) || AVATAR_CATALOG[0];

  const normalizedHandle = useMemo(() => {
    const clean = obUsername
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_.]/g, '_')
      .slice(0, 30);
    return clean || 'student';
  }, [obUsername]);

  const parsedGoals = useMemo(
    () =>
      obGoals
        .split(',')
        .map((g) => g.trim())
        .filter(Boolean),
    [obGoals]
  );

  const toggleGoalTag = (goal: string) => {
    const exists = parsedGoals.some((g) => g.toLowerCase() === goal.toLowerCase());
    if (exists) {
      const next = parsedGoals.filter((g) => g.toLowerCase() !== goal.toLowerCase());
      setObGoals(next.join(', '));
    } else {
      const next = [...parsedGoals, goal].slice(0, 10);
      setObGoals(next.join(', '));
    }
  };

  const handleNextStep = () => {
    if (step === 1) {
      if (!obDisplayName.trim() || obUsername.trim().length < 2) {
        setStepWarning('Enter a display name and a username of at least 2 characters.');
        return;
      }
    }
    setStepWarning(null);
    setStep((prev) => (prev < 3 ? ((prev + 1) as 1 | 2 | 3) : 3));
  };

  const privacySummaryMap: Record<PrivacyLevel, { title: string; desc: string }> = {
    private: {
      title: 'Private',
      desc: 'Only you can view your profile and progress.',
    },
    friends: {
      title: 'Friends only',
      desc: 'Accepted friends see your profile and shared habits.',
    },
    public: {
      title: 'Public',
      desc: 'Discoverable by classmates in student search.',
    },
  };

  return (
    <div className="min-h-screen bg-[#F4F5F7] dark:bg-[#0F0F0F] text-zinc-950 dark:text-zinc-100 flex flex-col">
      {/* Top App Bar */}
      <header className="w-full border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0F0F0F]">
        <div className="max-w-6xl mx-auto px-5 lg:px-8 h-14 flex items-center justify-between gap-6">
          <BrandLockup size="sm" />

          <span className="hidden sm:inline-block text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
            Step {step} of 3
          </span>

          <button
            type="button"
            onClick={onSignOut}
            className="text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white whitespace-nowrap shrink-0"
          >
            Switch account
          </button>
        </div>
      </header>

      {/* Main Split Setup */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-5 lg:px-8 py-8 lg:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left Form Column */}
          <form
            onSubmit={onSubmit}
            className="lg:col-span-7 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-7 space-y-6"
          >
            <div className="space-y-4">
              <div>
                {pendingChallenge && (
                  <div className="mb-3 rounded-xl border border-blue-200 dark:border-blue-900/70 bg-blue-50/70 dark:bg-blue-950/30 px-3.5 py-2.5 text-xs text-blue-950 dark:text-blue-100 flex items-center gap-2">
                    <Compass className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    <span>
                      Your Challenge Room invite is saved — complete setup to enter right away.
                    </span>
                  </div>
                )}
                {email && (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">{email}</p>
                )}
                <h1 className="font-display mt-1 text-2xl font-bold tracking-tight text-zinc-950 dark:text-white">
                  Set up your profile
                </h1>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  Choose your handle, campus info, and privacy settings.
                </p>
              </div>

              <div
                role="tablist"
                aria-label="Onboarding steps"
                className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800"
              >
                {[
                  { id: 1 as const, label: '1. Identity' },
                  { id: 2 as const, label: '2. Campus & Goals' },
                  { id: 3 as const, label: '3. Privacy' },
                ].map((tab) => {
                  const isActive = step === tab.id;
                  const isCompleted = step > tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => {
                        setStepWarning(null);
                        setStep(tab.id);
                      }}
                      className={`px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap truncate flex items-center justify-center gap-1.5 ${
                        isActive
                          ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-xs'
                          : isCompleted
                          ? 'text-blue-600 dark:text-blue-400'
                          : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                      }`}
                    >
                      {isCompleted && <Check className="w-3.5 h-3.5 shrink-0" />}
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {(stepWarning || errorMessage) && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300"
              >
                {stepWarning || errorMessage}
              </div>
            )}

            {/* Step 1: Identity & Avatar */}
            {step === 1 && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="ob-display-name"
                      className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      Display Name
                    </label>
                    <input
                      id="ob-display-name"
                      type="text"
                      required
                      value={obDisplayName}
                      onChange={(e) => setObDisplayName(e.target.value)}
                      placeholder="e.g., Aarav Sharma"
                      className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-800/60 text-zinc-950 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="ob-username"
                      className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      Username
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-mono text-zinc-400">
                        @
                      </span>
                      <input
                        id="ob-username"
                        type="text"
                        required
                        value={obUsername}
                        onChange={(e) => setObUsername(e.target.value)}
                        placeholder="aarav_cse"
                        className="w-full pl-8 pr-3.5 py-2.5 min-h-[42px] text-sm font-mono rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-800/60 text-zinc-950 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Custom Profile Photo Upload + Preset Avatars */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Profile Photo or Character Avatar
                    </span>
                    <span className="text-xs text-zinc-400">Can be changed anytime</span>
                  </div>

                  <div className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-800/40 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar
                        displayName={obDisplayName || 'Student'}
                        avatarId={obAvatarId}
                        photoDataUrl={obPhotoDataUrl}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-zinc-900 dark:text-white">
                          {obPhotoDataUrl ? 'Custom profile photo ready' : 'Upload a profile photo'}
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          JPG, PNG, or WebP · automatically cropped &amp; compressed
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
                          setStepWarning(null);
                          setPhotoBusy(true);
                          try {
                            const dataUrl = await processAvatarImageFile(file);
                            setObPhotoDataUrl(dataUrl);
                          } catch (err) {
                            setStepWarning(
                              err instanceof Error ? err.message : 'Unable to upload photo.'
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
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                      >
                        <Camera className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                        <span>{photoBusy ? 'Processing...' : obPhotoDataUrl ? 'Change Photo' : 'Upload Photo'}</span>
                      </button>
                      {obPhotoDataUrl && (
                        <button
                          type="button"
                          onClick={() => setObPhotoDataUrl('')}
                          aria-label="Remove uploaded photo"
                          className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {AVATAR_CATALOG.map((av) => {
                      const active = !obPhotoDataUrl && obAvatarId === av.id;
                      return (
                        <button
                          key={av.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setObAvatarId(av.id);
                            setObPhotoDataUrl('');
                          }}
                          className={`p-3 rounded-xl border text-left transition-all flex sm:flex-col items-center sm:items-start gap-3 sm:gap-2 ${
                            active
                              ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30 ring-1 ring-blue-600'
                              : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                          }`}
                        >
                          <div className="w-12 h-12 rounded-xl overflow-hidden bg-zinc-200 dark:bg-zinc-800 shrink-0">
                            <img
                              src={av.imagePath}
                              alt={av.label}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-zinc-950 dark:text-white">
                              {av.label}
                            </p>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">
                              {av.roleTitle}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Step 2: Academic Context & Goals */}
            {step === 2 && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="ob-college"
                      className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      College or University (optional)
                    </label>
                    <input
                      id="ob-college"
                      type="text"
                      value={obCollegeName}
                      onChange={(e) => setObCollegeName(e.target.value)}
                      placeholder="e.g., National Institute of Technology"
                      className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-800/60 text-zinc-950 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="ob-department"
                      className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      Department / Major (optional)
                    </label>
                    <input
                      id="ob-department"
                      type="text"
                      value={obDepartment}
                      onChange={(e) => setObDepartment(e.target.value)}
                      placeholder="B.Tech CSE"
                      className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-800/60 text-zinc-950 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="ob-year"
                      className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      Academic Year (optional)
                    </label>
                    <input
                      id="ob-year"
                      type="text"
                      value={obYear}
                      onChange={(e) => setObYear(e.target.value)}
                      placeholder="1st Year"
                      className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-800/60 text-zinc-950 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-2.5">
                  <label
                    htmlFor="ob-goals"
                    className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    Focus Areas
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {GOAL_SUGGESTIONS.map((goal) => {
                      const active = parsedGoals.some(
                        (g) => g.toLowerCase() === goal.toLowerCase()
                      );
                      return (
                        <button
                          key={goal}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleGoalTag(goal)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                            active
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-zinc-200 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300'
                          }`}
                        >
                          {goal}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    id="ob-goals"
                    type="text"
                    value={obGoals}
                    onChange={(e) => setObGoals(e.target.value)}
                    placeholder="Comma-separated goals (e.g., Reading, Coding, Fitness)"
                    className="w-full px-3.5 py-2.5 min-h-[42px] text-sm rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-800/60 text-zinc-950 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* Step 3: Privacy & Starter Workspace */}
            {step === 3 && (
              <div className="space-y-5">
                <div className="space-y-2">
                  <span className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Profile Visibility
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {(['private', 'friends', 'public'] as PrivacyLevel[]).map((level) => {
                      const active = obPrivacy === level;
                      const Icon =
                        level === 'private' ? Lock : level === 'friends' ? Users : Eye;
                      return (
                        <button
                          key={level}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setObPrivacy(level)}
                          className={`p-3.5 rounded-xl border text-left transition-all space-y-1 ${
                            active
                              ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30 ring-1 ring-blue-600'
                              : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <Icon className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                            <span className="text-sm font-semibold text-zinc-950 dark:text-white">
                              {privacySummaryMap[level].title}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-snug">
                            {privacySummaryMap[level].desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-xl">
                  <label className="p-4 flex items-start justify-between gap-4 cursor-pointer">
                    <div className="space-y-0.5">
                      <span className="block text-sm font-medium text-zinc-950 dark:text-white">
                        Show rank on leaderboards
                      </span>
                      <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                        Appear in friends, group, and campus standings. Private habits stay hidden.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={obShowOnLeaderboard}
                      onChange={(e) => setObShowOnLeaderboard(e.target.checked)}
                      className="mt-1 w-4 h-4 accent-blue-600 shrink-0"
                    />
                  </label>

                  <label className="p-4 flex items-start justify-between gap-4 cursor-pointer">
                    <div className="space-y-0.5">
                      <span className="block text-sm font-medium text-zinc-950 dark:text-white">
                        Start with sample habits, tasks &amp; morning routine
                      </span>
                      <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                        Preloads starter habits, tasks, a morning routine, and a 7-day reading sprint.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={obAddStarter}
                      onChange={(e) => setObAddStarter(e.target.checked)}
                      className="mt-1 w-4 h-4 accent-blue-600 shrink-0"
                    />
                  </label>
                </div>
              </div>
            )}

            {/* Footer Controls */}
            <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    setStepWarning(null);
                    setStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3) : 1));
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
              ) : (
                <span className="text-xs text-zinc-400 dark:text-zinc-500">
                  Habits are private by default
                </span>
              )}

              {step < 3 ? (
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 min-h-[40px] text-xs font-semibold rounded-xl bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Continue</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={obSubmitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 min-h-[40px] text-xs font-semibold rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  <Check className="w-4 h-4" />
                  <span>{obSubmitting ? 'Finishing setup...' : 'Get Started'}</span>
                </button>
              )}
            </div>
          </form>

          {/* Right Live Profile Card */}
          <aside className="lg:col-span-5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-5 lg:sticky lg:top-8">
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3.5">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Profile Preview
              </span>
              <span className="font-mono text-xs text-blue-600 dark:text-blue-400 tabular-nums font-medium">
                Level 1 · 0 XP
              </span>
            </div>

            <div className="flex items-center gap-3.5">
              <UserAvatar
                displayName={obDisplayName.trim() || selectedAvatar.label}
                avatarId={obAvatarId}
                photoDataUrl={obPhotoDataUrl}
                size="lg"
              />
              <div className="min-w-0">
                <p className="font-display text-base font-bold text-zinc-950 dark:text-white truncate">
                  {obDisplayName.trim() || 'Your Display Name'}
                </p>
                <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400 truncate">
                  @{normalizedHandle}
                </p>
                <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-0.5 truncate">
                  {[obDepartment.trim(), obYear.trim(), obCollegeName.trim()]
                    .filter(Boolean)
                    .join(' · ') || 'Independent Student'}
                </p>
              </div>
            </div>

            {parsedGoals.length > 0 && (
              <div className="pt-3.5 border-t border-zinc-100 dark:border-zinc-800 space-y-1">
                <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Focus Goals</p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  {parsedGoals.join(' · ')}
                </p>
              </div>
            )}

            <div className="pt-3.5 border-t border-zinc-100 dark:border-zinc-800 space-y-2.5 text-xs">
              <p className="font-medium text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Privacy Summary</span>
              </p>

              <dl className="space-y-1.5 text-zinc-600 dark:text-zinc-400">
                <div className="flex items-center justify-between gap-2">
                  <dt>Personal Habits</dt>
                  <dd className="font-medium text-zinc-900 dark:text-zinc-200">Private</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt>Profile Visibility</dt>
                  <dd className="font-medium text-zinc-900 dark:text-zinc-200">
                    {privacySummaryMap[obPrivacy].title}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt>Leaderboard</dt>
                  <dd className="font-medium text-zinc-900 dark:text-zinc-200 flex items-center gap-1">
                    {obShowOnLeaderboard ? (
                      <>
                        <Eye className="w-3.5 h-3.5 text-blue-600" />
                        <span>Visible</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5 text-zinc-400" />
                        <span>Hidden</span>
                      </>
                    )}
                  </dd>
                </div>
              </dl>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
