import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Lock,
  Mail,
  User as UserIcon,
} from 'lucide-react';
import splashCampusImg from '../assets/images/splash_campus_twilight_1796997248054.jpg';
import { PrivacyLevel } from '../types/platform';
import { BrandLogo, InitialAvatar, StrideRunnerIcon } from './BrandLogo';
import { Surface, btnPrimary, btnSecondary, inputClass } from './ui/Primitives';

interface AuthOnboardingViewProps {
  mode: 'auth' | 'onboarding';
  authError: string | null;
  authNotice: string | null;
  busy: boolean;
  defaultDisplayName?: string;
  defaultEmail?: string;
  onGoogleSignIn: () => Promise<void>;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (email: string, password: string, displayName: string) => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  onCompleteOnboarding: (payload: {
    displayName: string;
    username: string;
    department: string;
    year: string;
    goals: string[];
    privacyLevel: PrivacyLevel;
  }) => Promise<void>;
  onLogout?: () => Promise<void>;
}

const GOAL_OPTIONS = [
  'Stay consistent with daily study',
  'Build healthier daily habits',
  'Finish assignments on time',
  'Prepare for exams & coding practice',
  'Improve focus and sleep routine',
];

export const AuthOnboardingView: React.FC<AuthOnboardingViewProps> = ({
  mode,
  authError,
  authNotice,
  busy,
  defaultDisplayName = '',
  defaultEmail = '',
  onGoogleSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onResetPassword,
  onCompleteOnboarding,
  onLogout,
}) => {
  const [authScreen, setAuthScreen] = useState<'splash' | 'signin' | 'signup' | 'forgot'>('splash');
  const [splashImgError, setSplashImgError] = useState(false);
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState(defaultDisplayName);
  const [acceptedTerms, setAcceptedTerms] = useState(true);

  // Onboarding state
  const [obName, setObName] = useState(defaultDisplayName || '');
  const [obUsername, setObUsername] = useState(
    (defaultDisplayName || defaultEmail.split('@')[0] || 'student')
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '')
      .slice(0, 20) || 'student'
  );
  const [obDepartment, setObDepartment] = useState('');
  const [obYear, setObYear] = useState('');
  const [obGoals, setObGoals] = useState<string[]>([
    'Stay consistent with daily study',
    'Build healthier daily habits',
  ]);
  const [obPrivacy, setObPrivacy] = useState<PrivacyLevel>('private');
  const [localError, setLocalError] = useState<string | null>(null);

  const toggleGoal = (goal: string) => {
    setObGoals((prev) =>
      prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal].slice(0, 5)
    );
  };

  // --- ONBOARDING FLOW ---
  if (mode === 'onboarding') {
    const handleOnboardingSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setLocalError(null);
      const cleanName = obName.trim();
      const cleanUsername = obUsername.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
      if (cleanName.length < 1) {
        setLocalError('Please enter your name.');
        return;
      }
      if (cleanUsername.length < 2) {
        setLocalError('Username must be at least 2 letters or numbers.');
        return;
      }
      await onCompleteOnboarding({
        displayName: cleanName.slice(0, 64),
        username: cleanUsername.slice(0, 32),
        department: obDepartment.trim().slice(0, 80),
        year: obYear.trim().slice(0, 24),
        goals: obGoals.length > 0 ? obGoals : ['Stay consistent with daily study'],
        privacyLevel: obPrivacy,
      });
    };

    return (
      <div className="min-h-screen bg-[#FAFBFD] dark:bg-[#0C0E12] flex items-center justify-center p-4 sm:p-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-lg space-y-5"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <BrandLogo size="sm" />
              <span className="font-display font-bold text-[15px] text-[#111827] dark:text-[#F3F4F6]">
                StrideCampus
              </span>
            </div>
            {onLogout && (
              <button
                type="button"
                onClick={() => void onLogout()}
                className="text-xs font-medium text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6]"
              >
                Sign out
              </button>
            )}
          </div>

          <Surface className="p-6 sm:p-7">
            <div className="flex items-center gap-3.5 pb-5 border-b border-[#E5E7EB] dark:border-white/[0.08]">
              <InitialAvatar name={obName || 'S'} size="md" />
              <div className="min-w-0">
                <h1 className="text-lg font-bold text-[#111827] dark:text-[#F3F4F6]">
                  Set up your student profile
                </h1>
                <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                  Personalise your workspace in under a minute.
                </p>
              </div>
            </div>

            <form onSubmit={(e) => void handleOnboardingSubmit(e)} className="mt-5 space-y-5">
              {(localError || authError) && (
                <div className="rounded-lg border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
                  {localError || authError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    Full Name
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={64}
                    value={obName}
                    onChange={(e) => setObName(e.target.value)}
                    placeholder="Alex Kumar"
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
                    value={obUsername}
                    onChange={(e) => setObUsername(e.target.value)}
                    placeholder="alex_k"
                    className={inputClass}
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    Department / Major (optional)
                  </span>
                  <input
                    type="text"
                    maxLength={80}
                    value={obDepartment}
                    onChange={(e) => setObDepartment(e.target.value)}
                    placeholder="Computer Science"
                    className={inputClass}
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    Academic Year (optional)
                  </span>
                  <input
                    type="text"
                    maxLength={24}
                    value={obYear}
                    onChange={(e) => setObYear(e.target.value)}
                    placeholder="Year 2"
                    className={inputClass}
                  />
                </label>
              </div>

              <div className="space-y-2.5">
                <span className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                  Primary Focus Areas
                </span>
                <div className="space-y-2">
                  {GOAL_OPTIONS.map((goal) => {
                    const selected = obGoals.includes(goal);
                    return (
                      <motion.button
                        key={goal}
                        type="button"
                        whileTap={{ scale: 0.99 }}
                        onClick={() => toggleGoal(goal)}
                        className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border text-left text-sm flex items-center justify-between gap-3 transition-colors ${
                          selected
                            ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#2563EB]/15 text-[#111827] dark:text-[#F3F4F6] font-semibold'
                            : 'border-[#E5E7EB] dark:border-white/[0.08] bg-white dark:bg-[#0F1218] text-[#6B7280] dark:text-[#9CA3AF] hover:border-[#2563EB]/40'
                        }`}
                      >
                        <span>{goal}</span>
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                            selected
                              ? 'bg-[#2563EB] border-[#2563EB] text-white'
                              : 'border-[#D1D5DB] dark:border-white/20'
                          }`}
                        >
                          {selected && <Check className="w-3 h-3 stroke-[3]" />}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                  Profile Visibility
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  {(['private', 'public'] as PrivacyLevel[]).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setObPrivacy(level)}
                      className={`min-h-[42px] px-3.5 rounded-lg border text-xs font-semibold capitalize transition-colors ${
                        obPrivacy === level
                          ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#2563EB]/15 text-[#2563EB] dark:text-[#60A5FA]'
                          : 'border-[#E5E7EB] dark:border-white/[0.08] text-[#6B7280] dark:text-[#9CA3AF]'
                      }`}
                    >
                      {level === 'private' ? 'Private (Recommended)' : 'Public Profile'}
                    </button>
                  ))}
                </div>
              </div>

              <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>
                <span>{busy ? 'Saving profile...' : 'Continue to StrideCampus'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </Surface>
        </motion.div>
      </div>
    );
  }

  // --- AUTH HANDLERS ---
  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!email.trim() || !password) {
      setLocalError('Please enter both your email and password.');
      return;
    }
    await onEmailSignIn(email.trim(), password);
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!fullName.trim()) {
      setLocalError('Please enter your full name.');
      return;
    }
    if (!email.trim() || password.length < 6) {
      setLocalError('Enter a valid email and a password of at least 6 characters.');
      return;
    }
    if (!acceptedTerms) {
      setLocalError('Please agree to the Terms of Service and Privacy Policy to continue.');
      return;
    }
    await onEmailSignUp(email.trim(), password, fullName.trim());
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!email.trim()) {
      setLocalError('Enter the email address linked to your account.');
      return;
    }
    await onResetPassword(email.trim());
  };

  // --- SPLASH / WELCOME SCREEN ---
  if (authScreen === 'splash') {
    return (
      <div className="relative min-h-screen w-full overflow-hidden bg-[#090D16] text-white flex flex-col justify-between">
        {/* Campus photograph with realistic architectural vignette */}
        <div className="absolute inset-0 pointer-events-none select-none">
          {!splashImgError && (
            <motion.img
              initial={{ scale: 1.05, opacity: 0.7 }}
              animate={{ scale: 1, opacity: 0.82 }}
              transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
              src={splashCampusImg}
              alt="Illuminated university campus at twilight"
              referrerPolicy="no-referrer"
              onError={() => setSplashImgError(true)}
              className="w-full h-full object-cover object-center"
            />
          )}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(9,13,22,0.88) 0%, rgba(15,23,42,0.58) 42%, rgba(9,13,22,0.78) 72%, rgba(9,13,22,0.97) 100%)',
            }}
          />
        </div>

        {/* Minimal Top Header */}
        <div className="relative z-10 w-full max-w-6xl mx-auto px-6 pt-6 sm:pt-8 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-lg bg-white/10 backdrop-blur-md border border-white/15 flex items-center justify-center p-1.5">
              <StrideRunnerIcon variant="splash" className="w-full h-full" />
            </span>
            <span className="font-display font-bold text-base tracking-tight text-white">
              StrideCampus
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setLocalError(null);
              setAuthScreen('signin');
            }}
            className="text-xs font-semibold text-white/85 hover:text-white px-3.5 py-2 rounded-lg hover:bg-white/10 transition-colors"
          >
            Sign In
          </button>
        </div>

        {/* Center / Bottom Editorial Content */}
        <div className="relative z-10 w-full max-w-6xl mx-auto px-6 pb-10 sm:pb-14 pt-12 flex flex-col lg:flex-row lg:items-end justify-between gap-10">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-xl space-y-4"
          >
            <p className="text-xs font-semibold text-[#93C5FD] tracking-wide">
              Student Productivity · Habit Tracking
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.08]">
              Organise your semester, one day at a time.
            </h1>
            <p className="text-sm sm:text-base text-white/75 leading-relaxed max-w-md">
              Track coursework deadlines, build daily study and wellness habits, and measure your real
              consistency across every week.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-sm space-y-3"
          >
            <button
              type="button"
              onClick={() => {
                setLocalError(null);
                setAuthScreen('signup');
              }}
              className="w-full min-h-[48px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-[0.99] text-white text-sm font-semibold tracking-tight shadow-lg shadow-blue-950/40 transition-all flex items-center justify-center gap-2"
            >
              <span>Get Started</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setLocalError(null);
                setAuthScreen('signin');
              }}
              className="w-full min-h-[48px] rounded-xl bg-white/10 hover:bg-white/15 active:scale-[0.99] border border-white/20 text-white text-sm font-semibold backdrop-blur-md transition-all"
            >
              I already have an account
            </button>
          </motion.div>
        </div>
      </div>
    );
  }

  // --- SIGN IN / CREATE ACCOUNT / FORGOT PASSWORD ---
  return (
    <div className="min-h-screen bg-[#FAFBFD] dark:bg-[#0C0E12] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Desktop Left Campus Architectural Panel */}
        <div className="hidden lg:flex lg:col-span-6 relative rounded-2xl overflow-hidden bg-[#0B0F19] text-white flex-col justify-between p-10 border border-[#E5E7EB] dark:border-white/[0.08]">
          <div className="absolute inset-0 pointer-events-none select-none">
            {!splashImgError && (
              <img
                src={splashCampusImg}
                alt="University campus twilight view"
                referrerPolicy="no-referrer"
                onError={() => setSplashImgError(true)}
                className="w-full h-full object-cover object-center opacity-70"
              />
            )}
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(11,15,25,0.84) 0%, rgba(15,23,42,0.58) 48%, rgba(11,15,25,0.94) 100%)',
              }}
            />
          </div>

          <div className="relative z-10 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setAuthScreen('splash')}
              className="inline-flex items-center gap-2 text-xs font-medium text-white/80 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Welcome
            </button>
          </div>

          <div className="relative z-10 space-y-5 my-auto py-8">
            <span className="w-12 h-12 rounded-xl bg-white/10 backdrop-blur-md border border-white/15 inline-flex items-center justify-center p-2">
              <StrideRunnerIcon variant="splash" className="w-full h-full" />
            </span>
            <div className="space-y-2">
              <h2 className="font-display text-3xl font-extrabold tracking-tight">StrideCampus</h2>
              <p className="text-sm text-white/80 max-w-sm leading-relaxed">
                Calm daily planning for students—tasks, recurring habits, personal challenges, and
                real consistency tracking.
              </p>
            </div>
            <div className="pt-2 space-y-2 text-xs text-white/75">
              <p>01 · Daily agenda built around today&apos;s deadlines</p>
              <p>02 · Offline-resilient habit check-ins with streaks</p>
              <p>03 · Private personal progress &amp; XP milestones</p>
            </div>
          </div>

          <p className="relative z-10 text-xs text-white/60">StrideCampus Student Workspace</p>
        </div>

        {/* Right Auth Card */}
        <div className="lg:col-span-6 flex items-center justify-center">
          <AnimatePresence mode="wait">
            <motion.div
              key={authScreen}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-md rounded-2xl bg-white dark:bg-[#14171F] border border-[#E5E7EB] dark:border-white/[0.08] shadow-sm dark:shadow-none p-7 sm:p-8"
            >
              <div className="mb-3 lg:hidden">
                <button
                  type="button"
                  onClick={() => {
                    setLocalError(null);
                    setAuthScreen('splash');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back
                </button>
              </div>

              <div className="flex flex-col items-start mb-6">
                <div className="mb-4">
                  <BrandLogo size="md" />
                </div>
                {authScreen === 'signin' && (
                  <>
                    <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#111827] dark:text-[#F3F4F6]">
                      Sign in to StrideCampus
                    </h1>
                    <p className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                      Enter your credentials to continue where you left off.
                    </p>
                  </>
                )}
                {authScreen === 'signup' && (
                  <>
                    <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#111827] dark:text-[#F3F4F6]">
                      Create your account
                    </h1>
                    <p className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                      Start tracking your tasks and daily study habits.
                    </p>
                  </>
                )}
                {authScreen === 'forgot' && (
                  <>
                    <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#111827] dark:text-[#F3F4F6]">
                      Reset your password
                    </h1>
                    <p className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                      We&apos;ll send a recovery link to your email address.
                    </p>
                  </>
                )}
              </div>

              {(localError || authError) && (
                <div className="mb-4 rounded-lg border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
                  {localError || authError}
                </div>
              )}
              {authNotice && (
                <div className="mb-4 rounded-lg border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
                  {authNotice}
                </div>
              )}

              {authScreen === 'forgot' ? (
                <form onSubmit={(e) => void handleResetSubmit(e)} className="space-y-4">
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Email address"
                      aria-label="Email address"
                      className={`${inputClass} pl-10`}
                    />
                  </div>

                  <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>
                    {busy ? 'Sending Reset Link...' : 'Send Reset Link'}
                  </button>

                  <div className="pt-1 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setLocalError(null);
                        setAuthScreen('signin');
                      }}
                      className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline"
                    >
                      Back to Sign In
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-4">
                  <form
                    onSubmit={(e) =>
                      void (authScreen === 'signin'
                        ? handleSignInSubmit(e)
                        : handleSignUpSubmit(e))
                    }
                    className="space-y-3.5"
                  >
                    {authScreen === 'signup' && (
                      <div className="relative">
                        <UserIcon className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          maxLength={64}
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Full Name"
                          aria-label="Full Name"
                          className={`${inputClass} pl-10`}
                        />
                      </div>
                    )}

                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Email address"
                        aria-label="Email address"
                        className={`${inputClass} pl-10`}
                      />
                    </div>

                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Password"
                        aria-label="Password"
                        className={`${inputClass} pl-10 pr-11`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 rounded-md flex items-center justify-center text-[#9CA3AF] hover:text-[#111827] dark:hover:text-[#F3F4F6]"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    {authScreen === 'signup' && (
                      <label className="flex items-start gap-2.5 text-xs text-[#6B7280] dark:text-[#9CA3AF] cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          checked={acceptedTerms}
                          onChange={(e) => setAcceptedTerms(e.target.checked)}
                          className="mt-0.5 rounded border-[#D1D5DB] accent-[#2563EB]"
                        />
                        <span>
                          I agree to the{' '}
                          <span className="text-[#2563EB] dark:text-[#60A5FA] font-medium">
                            Terms of Service
                          </span>{' '}
                          and{' '}
                          <span className="text-[#2563EB] dark:text-[#60A5FA] font-medium">
                            Privacy Policy
                          </span>
                          .
                        </span>
                      </label>
                    )}

                    <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>
                      {busy
                        ? authScreen === 'signin'
                          ? 'Signing in...'
                          : 'Creating account...'
                        : authScreen === 'signin'
                        ? 'Sign In'
                        : 'Create Account'}
                    </button>
                  </form>

                  {authScreen === 'signin' && (
                    <>
                      <div className="text-center">
                        <button
                          type="button"
                          onClick={() => {
                            setLocalError(null);
                            setAuthScreen('forgot');
                          }}
                          className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline"
                        >
                          Forgot Password?
                        </button>
                      </div>

                      <div className="relative flex items-center py-0.5">
                        <div className="flex-1 border-t border-[#E5E7EB] dark:border-white/[0.08]" />
                        <span className="px-3 text-[11px] text-[#9CA3AF]">or continue with</span>
                        <div className="flex-1 border-t border-[#E5E7EB] dark:border-white/[0.08]" />
                      </div>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void onGoogleSignIn()}
                        className={`${btnSecondary} w-full`}
                      >
                        <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            fill="#4285F4"
                            d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.53 5.53 0 01-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.88-3c-1.07.72-2.45 1.15-4.05 1.15-3.12 0-5.76-2.11-6.7-4.95H1.29v3.1A12 12 0 0012 24z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.3 14.29A7.2 7.2 0 014.92 12c0-.79.14-1.57.38-2.29V6.61H1.29A12 12 0 000 12c0 1.94.46 3.77 1.29 5.39l4.01-3.1z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 001.29 6.61l4.01 3.1c.94-2.84 3.58-4.96 6.7-4.96z"
                          />
                        </svg>
                        <span>Continue with Google</span>
                      </button>
                    </>
                  )}

                  <p className="pt-1 text-center text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                    {authScreen === 'signin' ? (
                      <>
                        Don&apos;t have an account?{' '}
                        <button
                          type="button"
                          onClick={() => {
                            setLocalError(null);
                            setAuthScreen('signup');
                          }}
                          className="font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline"
                        >
                          Sign Up
                        </button>
                      </>
                    ) : (
                      <>
                        Already have an account?{' '}
                        <button
                          type="button"
                          onClick={() => {
                            setLocalError(null);
                            setAuthScreen('signin');
                          }}
                          className="font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline"
                        >
                          Sign In
                        </button>
                      </>
                    )}
                  </p>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
