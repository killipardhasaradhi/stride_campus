import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  User,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile as updateAuthProfile,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Award,
  BarChart3,
  Bell,
  Building2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Coins,
  HelpCircle,
  Home,
  Info,
  LogOut,
  MailCheck,
  Repeat,
  Settings,
  ShieldCheck,
  Smartphone,
  Timer,
  Trophy,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { AccountNotificationsView, ThemeChoice } from './components/AccountNotificationsView';
import { AdminModerationView } from './components/AdminModerationView';
import { AnalyticsAiView } from './components/AnalyticsAiView';
import { AuthOnboardingView } from './components/AuthOnboardingView';
import { BrandLockup, BrandLogo, InitialAvatar } from './components/BrandLogo';
import { CampusLeaguesView } from './components/CampusLeaguesView';
import { ChallengesView } from './components/ChallengesView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FocusTimerModal } from './components/FocusTimerModal';
import { AiHabitRecommendation, HabitsRoutinesView } from './components/HabitsRoutinesView';
import { HomeWidgetView } from './components/HomeWidgetView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RewardsQuestsView } from './components/RewardsQuestsView';
import { SocialGroupsView } from './components/SocialGroupsView';
import { TasksView } from './components/TasksView';
import { TodayView } from './components/TodayView';
import {
  OfflineBanner,
  Surface,
  btnPrimary,
  btnSecondary,
} from './components/ui/Primitives';
import { CelebrationProvider, useCelebration } from './components/ui/RewardAnimations';
import { V1AccountView, V1PrimaryTab, V1_NAV_TABS } from './config/v1Scope';
import {
  awardActivityXpOnce,
  computeLevelFromXp,
  getDailyXpEarned,
  getHabitXpValue,
  getTaskXpValue,
  xpProgressInCurrentLevel,
} from './engines/gamificationEngine';
import {
  calculateHabitStreaks,
  clearOfflineQueueIds,
  evaluateCheckInStatus,
  getOfflineQueue,
  isTaskOverdue,
  saveOfflineCheckInDraft,
  shiftDateKey,
  todayDateKey,
} from './engines/trackingEngine';
import { BuiltInStoreItem, QuestDefinition } from './lib/catalog';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  testConnection,
} from './lib/firebase';
import {
  AccessibilityPrefs,
  AuditLogItem,
  ChallengeItem,
  ChallengeParticipant,
  CheckInRecord,
  CheckInStatus,
  CoachInsight,
  CollegeAnnouncement,
  CollegeItem,
  CompetitionEntryItem,
  CompetitionItem,
  CompetitionScope,
  FriendshipItem,
  GroupItem,
  GroupPostItem,
  HabitDifficulty,
  HabitItem,
  HabitMode,
  HabitScheduleType,
  NotificationItem,
  NotificationPrefs,
  OfflineCheckInDraft,
  OrganiserRequestItem,
  PrivacyLevel,
  QuietHoursPrefs,
  RedemptionItem,
  ReportItem,
  RewardItem,
  SubtaskItem,
  SupportTicketItem,
  TaskItem,
  TaskPriority,
  TimetableSlot,
  UserPrivateInfo,
  UserProfile,
  UserSessionItem,
  XpLedgerEntry,
} from './types/platform';

type ActiveDestination = V1PrimaryTab | V1AccountView | 'social' | 'campus' | 'rewards';

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function getAuthErrorMessage(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Incorrect email or password. Please check your credentials and try again.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (code === 'auth/weak-password') {
    return 'Please choose a password with at least 6 characters.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Sign-in window was closed before finishing.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Email/password sign-in is not yet enabled in Firebase Console. Use Continue with Google or enable Email/Password in Firebase Authentication.';
  }
  return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
}

function resolveInitialTheme(): ThemeChoice {
  try {
    const saved = localStorage.getItem('stridecampus_theme');
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

function resolveInitialTab(): ActiveDestination {
  try {
    const tab = new URLSearchParams(window.location.search).get('tab');
    if (tab && (V1_NAV_TABS as readonly string[]).includes(tab)) {
      return tab as V1PrimaryTab;
    }
  } catch {
    // ignore
  }
  return 'home';
}

function resolveInitialWidgetMode(): boolean {
  try {
    return new URLSearchParams(window.location.search).get('mode') === 'widget';
  } catch {
    return false;
  }
}

function resolveInitialFocusOpen(): boolean {
  try {
    return new URLSearchParams(window.location.search).get('focus') === '1';
  } catch {
    return false;
  }
}

function InnerApp() {
  // 1. Auth & Bootstrap state (all hooks strictly at top!)
  const [authReady, setAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // 2. Profile & Private state
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);

  // 3. Core Domain Collections
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [habits, setHabits] = useState<HabitItem[]>([]);
  const [checkins, setCheckins] = useState<CheckInRecord[]>([]);
  const [xpLedger, setXpLedger] = useState<XpLedgerEntry[]>([]);
  const [challenges, setChallenges] = useState<ChallengeItem[]>([]);
  const [myParticipations, setMyParticipations] = useState<ChallengeParticipant[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [sessions, setSessions] = useState<UserSessionItem[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicketItem[]>([]);

  // 3b. Social, Campus, Leagues & Rewards Collections
  const [publicStudents, setPublicStudents] = useState<UserProfile[]>([]);
  const [sharedFriendHabits, setSharedFriendHabits] = useState<HabitItem[]>([]);
  const [friendships, setFriendships] = useState<FriendshipItem[]>([]);
  const [groups, setGroups] = useState<GroupItem[]>([]);
  const [groupFeeds, setGroupFeeds] = useState<Record<string, GroupPostItem[]>>({});
  const [colleges, setColleges] = useState<CollegeItem[]>([]);
  const [announcements, setAnnouncements] = useState<CollegeAnnouncement[]>([]);
  const [organiserRequest, setOrganiserRequest] = useState<OrganiserRequestItem | null>(null);
  const [competitions, setCompetitions] = useState<CompetitionItem[]>([]);
  const [competitionEntries, setCompetitionEntries] = useState<Record<string, CompetitionEntryItem[]>>({});
  const [rewards, setRewards] = useState<RewardItem[]>([]);
  const [redemptions, setRedemptions] = useState<RedemptionItem[]>([]);

  // 4. Essential Admin Collections (only subscribed if admin)
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);

  // 5. Navigation, Theme, Focus Timer, Widget Mode, Offline, Reward Animations
  const { triggerBurst, triggerMilestone } = useCelebration();
  const [activeDest, setActiveDest] = useState<ActiveDestination>(resolveInitialTab);
  const [widgetMode, setWidgetMode] = useState<boolean>(resolveInitialWidgetMode);
  const [focusModalOpen, setFocusModalOpen] = useState<boolean>(resolveInitialFocusOpen);
  const [focusTarget, setFocusTarget] = useState<{ kind: 'task' | 'habit'; id: string } | null>(null);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [themeChoice, setThemeChoice] = useState<ThemeChoice>(resolveInitialTheme);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineQueue, setOfflineQueue] = useState<OfflineCheckInDraft[]>(() => getOfflineQueue());
  const [syncingOffline, setSyncingOffline] = useState(false);
  const inFlightCheckinsRef = useRef<Set<string>>(new Set());
  const adminSeededRef = useRef(false);

  // Apply Light / Dark / System theme cleanly
  useEffect(() => {
    const apply = () => {
      const prefersDark =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      const shouldBeDark = themeChoice === 'dark' || (themeChoice === 'system' && prefersDark);
      document.documentElement.classList.toggle('dark', shouldBeDark);
      try {
        localStorage.setItem('stridecampus_theme', themeChoice);
      } catch {
        // ignore
      }
    };
    apply();
    if (themeChoice !== 'system' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => apply();
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [themeChoice]);

  // Apply Accessibility classes
  useEffect(() => {
    const acc = privateInfo?.accessibility;
    document.documentElement.classList.toggle('text-scale-lg', Boolean(acc?.largeText));
    document.documentElement.classList.toggle('high-contrast', Boolean(acc?.highContrast));
  }, [privateInfo?.accessibility]);

  // Online / offline listeners
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Firebase Auth listener + startup connection check
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (user) => {
      setFbUser(user);
      setAuthReady(true);
      if (!user) {
        setProfile(null);
        setPrivateInfo(null);
        setProfileLoaded(true);
        setTasks([]);
        setHabits([]);
        setCheckins([]);
        setXpLedger([]);
        setChallenges([]);
        setMyParticipations([]);
        setNotifications([]);
        setSessions([]);
        setSupportTickets([]);
        setPublicStudents([]);
        setSharedFriendHabits([]);
        setFriendships([]);
        setGroups([]);
        setGroupFeeds({});
        setColleges([]);
        setAnnouncements([]);
        setOrganiserRequest(null);
        setCompetitions([]);
        setCompetitionEntries({});
        setRewards([]);
        setRedemptions([]);
        setAdminUsers([]);
        setReports([]);
        setAuditLogs([]);
      } else {
        setProfileLoaded(false);
      }
    });
    return () => unsub();
  }, []);

  const isVerified = Boolean(fbUser?.emailVerified);
  const isAdminUser = Boolean(
    fbUser?.emailVerified &&
      fbUser.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase()
  );

  // Subscribe to current user's profile & private info
  useEffect(() => {
    if (!fbUser || !isVerified) return;
    const uid = fbUser.uid;

    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setProfile({ uid: snap.id, ...(snap.data() as Omit<UserProfile, 'uid'>) });
        } else {
          setProfile(null);
        }
        setProfileLoaded(true);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
    );

    const unsubPrivate = onSnapshot(
      doc(db, 'users', uid, 'private', 'info'),
      (snap) => {
        if (snap.exists()) {
          setPrivateInfo(snap.data() as UserPrivateInfo);
        } else {
          setPrivateInfo(null);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}/private/info`)
    );

    return () => {
      unsubProfile();
      unsubPrivate();
    };
  }, [fbUser, isVerified]);

  // Register current browser session once profile exists
  useEffect(() => {
    if (!fbUser || !isVerified || !profile) return;
    const uid = fbUser.uid;
    let sessionId = '';
    try {
      sessionId = localStorage.getItem('stridecampus_session_id') || '';
      if (!sessionId) {
        sessionId = makeId('sess');
        localStorage.setItem('stridecampus_session_id', sessionId);
      }
    } catch {
      sessionId = makeId('sess');
    }
    const platform =
      typeof navigator !== 'undefined' ? (navigator.platform || 'Web').slice(0, 40) : 'Web';
    const deviceLabel = /mobile|android|iphone|ipad/i.test(navigator.userAgent || '')
      ? 'Mobile Browser'
      : 'Desktop Browser';

    const ref = doc(db, 'users', uid, 'sessions', sessionId);
    void (async () => {
      try {
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          await setDoc(ref, {
            userId: uid,
            deviceLabel,
            platform,
            revoked: false,
            lastActiveAt: serverTimestamp(),
            createdAt: serverTimestamp(),
          });
        } else {
          await updateDoc(ref, { lastActiveAt: serverTimestamp() });
        }
      } catch {
        // non-blocking session heartbeat
      }
    })();
  }, [fbUser, isVerified, profile?.uid]);

  // Subscribe strictly to V1.0 Firestore collections
  useEffect(() => {
    if (!fbUser || !isVerified || !profile) return;
    const uid = fbUser.uid;
    const unsubs: (() => void)[] = [];

    unsubs.push(
      onSnapshot(
        query(collection(db, 'tasks'), where('ownerId', '==', uid), limit(100)),
        (snap) => {
          setTasks(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TaskItem, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'tasks')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'habits'), where('ownerId', '==', uid), limit(100)),
        (snap) => {
          setHabits(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HabitItem, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'habits')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'checkins'), where('ownerId', '==', uid), limit(250)),
        (snap) => {
          setCheckins(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CheckInRecord, 'id'>) }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'checkins')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'xpLedger'), where('ownerId', '==', uid), limit(200)),
        (snap) => {
          setXpLedger(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<XpLedgerEntry, 'id'>) }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'xpLedger')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'challenges'), where('visibility', '==', 'public'), limit(50)),
        (snap) => {
          setChallenges(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChallengeItem, 'id'>) }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'challenges')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'challengeParticipants'), where('userId', '==', uid), limit(50)),
        (snap) => {
          setMyParticipations(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChallengeParticipant, 'id'>) }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'challengeParticipants')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'notifications'), where('userId', '==', uid), limit(50)),
        (snap) => {
          setNotifications(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'users', uid, 'sessions'), limit(15)),
        (snap) => {
          setSessions(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserSessionItem, 'id'>) }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/sessions`)
      )
    );

    unsubs.push(
      onSnapshot(
        isAdminUser
          ? query(collection(db, 'supportTickets'), limit(50))
          : query(collection(db, 'supportTickets'), where('userId', '==', uid), limit(25)),
        (snap) => {
          setSupportTickets(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SupportTicketItem, 'id'>) }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'supportTickets')
      )
    );

    // Social, Campus, Competitions & Marketplace subscriptions
    unsubs.push(
      onSnapshot(
        query(collection(db, 'users'), where('privacyLevel', '==', 'public'), limit(60)),
        (snap) => {
          setPublicStudents(
            snap.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<UserProfile, 'uid'>) }))
          );
        },
        () => setPublicStudents([])
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'habits'), where('privacy', '==', 'public'), limit(60)),
        (snap) => {
          setSharedFriendHabits(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HabitItem, 'id'>) }))
          );
        },
        () => setSharedFriendHabits([])
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'friendships'), where('participants', 'array-contains', uid), limit(60)),
        (snap) => {
          setFriendships(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FriendshipItem, 'id'>) }))
          );
        },
        () => setFriendships([])
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'groups'), where('memberIds', 'array-contains', uid), limit(30)),
        (snap) => {
          setGroups(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GroupItem, 'id'>) }))
          );
        },
        () => setGroups([])
      )
    );

    unsubs.push(
      onSnapshot(
        isAdminUser
          ? query(collection(db, 'colleges'), limit(40))
          : query(collection(db, 'colleges'), where('verified', '==', true), limit(40)),
        (snap) => {
          setColleges(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CollegeItem, 'id'>) }))
          );
        },
        () => setColleges([])
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'competitions'), limit(40)),
        (snap) => {
          setCompetitions(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CompetitionItem, 'id'>) }))
          );
        },
        () => setCompetitions([])
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'rewards'), where('active', '==', true), limit(40)),
        (snap) => {
          setRewards(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RewardItem, 'id'>) }))
          );
        },
        () => setRewards([])
      )
    );

    unsubs.push(
      onSnapshot(
        isAdminUser
          ? query(collection(db, 'redemptions'), limit(50))
          : query(collection(db, 'redemptions'), where('userId', '==', uid), limit(50)),
        (snap) => {
          setRedemptions(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RedemptionItem, 'id'>) }))
          );
        },
        () => setRedemptions([])
      )
    );

    if (isAdminUser) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), limit(80)),
          (snap) => {
            setAdminUsers(
              snap.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<UserProfile, 'uid'>) }))
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'users')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'reports'), limit(50)),
          (snap) => {
            setReports(
              snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReportItem, 'id'>) }))
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'reports')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'auditLogs'), limit(50)),
          (snap) => {
            setAuditLogs(
              snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogItem, 'id'>) }))
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'auditLogs')
        )
      );
    }

    return () => unsubs.forEach((fn) => fn());
  }, [fbUser, isVerified, profile?.uid, isAdminUser]);

  // Subscribe to joined college announcements & organiser status
  useEffect(() => {
    if (!fbUser || !isVerified || !profile?.collegeId) {
      setAnnouncements([]);
      setOrganiserRequest(null);
      return;
    }
    const cId = profile.collegeId;
    const unsubAnn = onSnapshot(
      query(collection(db, 'colleges', cId, 'announcements'), limit(30)),
      (snap) => {
        setAnnouncements(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CollegeAnnouncement, 'id'>) }))
        );
      },
      () => setAnnouncements([])
    );
    const unsubOrg = onSnapshot(
      doc(db, 'colleges', cId, 'organisers', fbUser.uid),
      (snap) => {
        if (snap.exists()) {
          setOrganiserRequest({
            id: snap.id,
            ...(snap.data() as Omit<OrganiserRequestItem, 'id'>),
          });
        } else {
          setOrganiserRequest(null);
        }
      },
      () => setOrganiserRequest(null)
    );
    return () => {
      unsubAnn();
      unsubOrg();
    };
  }, [fbUser?.uid, isVerified, profile?.collegeId]);

  // One-time starter seeding of verified colleges & marketplace rewards when admin signs in
  useEffect(() => {
    if (!fbUser || !isAdminUser || !profile || adminSeededRef.current) return;
    adminSeededRef.current = true;
    void (async () => {
      try {
        const rewardSnap = await getDocs(query(collection(db, 'rewards'), limit(1)));
        if (rewardSnap.empty) {
          const starterRewards = [
            {
              id: 'rw_campus_badge_pack',
              title: 'Scholar Crest Showcase',
              description: 'Display an exclusive Scholar Crest verification seal in squad leaderboards.',
              type: 'virtual_item',
              costCoins: 75,
              fulfilmentConfirmed: true,
              active: true,
            },
            {
              id: 'rw_campus_cafe_perk',
              title: 'Campus Coffee Voucher ($5)',
              description: 'Redeemable at participating campus cafes upon organiser verification.',
              type: 'sponsored_reward',
              costCoins: 250,
              sponsorName: 'Campus Brew Co.',
              fulfilmentConfirmed: true,
              active: true,
            },
            {
              id: 'rw_bookstore_credit',
              title: 'Semester Textbook Credit ($10)',
              description: 'Partner bookstore voucher for verified seasonal consistency earners.',
              type: 'sponsored_reward',
              costCoins: 450,
              sponsorName: 'University Press',
              fulfilmentConfirmed: true,
              active: true,
            },
          ];
          const batch = writeBatch(db);
          starterRewards.forEach((rw) => {
            batch.set(doc(db, 'rewards', rw.id), {
              title: rw.title,
              description: rw.description,
              type: rw.type,
              costCoins: rw.costCoins,
              ...(rw.sponsorName ? { sponsorName: rw.sponsorName } : {}),
              fulfilmentConfirmed: rw.fulfilmentConfirmed,
              active: rw.active,
              createdAt: serverTimestamp(),
            });
          });
          await batch.commit();
        }
        const colSnap = await getDocs(query(collection(db, 'colleges'), limit(1)));
        if (colSnap.empty) {
          const starterColleges = [
            { id: 'col_iit_delhi', name: 'IIT Delhi Campus', city: 'New Delhi', domain: 'iitd.ac.in' },
            { id: 'col_nit_trichy', name: 'NIT Tiruchirappalli', city: 'Tiruchirappalli', domain: 'nitt.edu' },
            { id: 'col_state_tech', name: 'State Institute of Technology', city: 'Bengaluru', domain: 'sit.edu' },
          ];
          const batch = writeBatch(db);
          starterColleges.forEach((col) => {
            batch.set(doc(db, 'colleges', col.id), {
              name: col.name,
              city: col.city,
              domain: col.domain,
              verified: true,
              memberCount: 0,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          });
          await batch.commit();
        }
      } catch {
        // non-blocking starter seed
      }
    })();
  }, [fbUser?.uid, isAdminUser, profile?.uid]);

  const dailyXpUsed = useMemo(
    () => getDailyXpEarned(xpLedger, todayDateKey()),
    [xpLedger]
  );

  const unreadNotifCount = useMemo(
    () =>
      notifications.filter(
        (n) =>
          !n.read &&
          (n.category === 'habit' ||
            n.category === 'task' ||
            n.category === 'challenge' ||
            n.category === 'achievement')
      ).length,
    [notifications]
  );

  // Helper: Create personal notification if preference enabled
  const pushNotification = useCallback(
    async (
      uid: string,
      category: 'habit' | 'task' | 'challenge' | 'achievement',
      title: string,
      body: string
    ) => {
      try {
        const nid = makeId('ntf');
        await setDoc(doc(db, 'notifications', nid), {
          userId: uid,
          category,
          title: title.slice(0, 120),
          body: body.slice(0, 300),
          read: false,
          createdAt: serverTimestamp(),
        });
      } catch {
        // non-blocking
      }
    },
    []
  );

  // Helper: Unlock V1 milestone badge safely
  const maybeUnlockBadge = useCallback(
    async (
      uid: string,
      badgeId: string,
      label: string,
      existingBadges: string[] = [],
      silentMilestone = false
    ): Promise<boolean> => {
      if (existingBadges.includes(badgeId)) return false;
      try {
        await updateDoc(doc(db, 'users', uid), {
          badges: [...existingBadges, badgeId].slice(0, 50),
          updatedAt: serverTimestamp(),
        });
        await pushNotification(
          uid,
          'achievement',
          `Badge Unlocked: ${label}`,
          `You earned the "${label}" personal milestone badge.`
        );
        if (!silentMilestone) {
          triggerMilestone({
            kind: 'badge',
            title: label,
            subtitle: 'Badge Unlocked',
          });
        }
        return true;
      } catch {
        // non-blocking
        return false;
      }
    },
    [pushNotification, triggerMilestone]
  );

  // --- AUTH HANDLERS ---
  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthNotice(null);
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(getAuthErrorMessage(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailSignIn = async (email: string, password: string) => {
    setAuthError(null);
    setAuthNotice(null);
    setAuthBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      setAuthError(getAuthErrorMessage(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailSignUp = async (email: string, password: string, displayName: string) => {
    setAuthError(null);
    setAuthNotice(null);
    setAuthBusy(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateAuthProfile(cred.user, { displayName });
      await sendEmailVerification(cred.user);
      setAuthNotice('Verification email sent. Please verify your email address to continue.');
    } catch (err) {
      setAuthError(getAuthErrorMessage(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResetPassword = async (email: string) => {
    setAuthError(null);
    setAuthNotice(null);
    setAuthBusy(true);
    try {
      await sendPasswordResetEmail(auth, email);
      setAuthNotice('Password reset link sent. Check your inbox and spam folder.');
    } catch (err) {
      setAuthError(getAuthErrorMessage(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCompleteOnboarding = async (payload: {
    displayName: string;
    username: string;
    department: string;
    year: string;
    goals: string[];
    privacyLevel: PrivacyLevel;
  }) => {
    if (!fbUser) return;
    setAuthBusy(true);
    setAuthError(null);
    try {
      const uid = fbUser.uid;
      const role = isAdminUser ? 'admin' : 'student';
      const batch = writeBatch(db);
      batch.set(doc(db, 'users', uid), {
        uid,
        username: payload.username,
        displayName: payload.displayName,
        department: payload.department,
        year: payload.year,
        goals: payload.goals,
        privacyLevel: payload.privacyLevel,
        showOnLeaderboard: false,
        role,
        xp: 0,
        weeklyXp: 0,
        monthlyXp: 0,
        level: 1,
        coins: 0,
        streakBest: 0,
        streakFreezes: 1,
        focusMinutes: 0,
        badges: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'users', uid, 'private', 'info'), {
        uid,
        email: fbUser.email || '',
        accountStatus: 'active',
        accessibility: { largeText: false, highContrast: false, darkMode: themeChoice === 'dark' },
        notificationPrefs: {
          habitReminders: true,
          taskDeadlines: true,
          routineReminders: false,
          challengeUpdates: true,
          socialAlerts: false,
          communityAnnouncements: false,
          achievements: true,
        },
        quietHours: { enabled: false, startHour: '22:00', endHour: '07:00' },
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      triggerBurst({ kind: 'action' });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not save your profile.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    setAccountMenuOpen(false);
    await signOut(auth);
  };

  // --- TASK HANDLERS ---
  const handleCreateTask = async (payload: {
    title: string;
    description: string;
    dueDate: string;
    dueTime: string;
    priority: TaskPriority;
    category: string;
    subtasks: SubtaskItem[];
    reminderEnabled: boolean;
  }) => {
    if (!fbUser) return;
    const id = makeId('tsk');
    try {
      await setDoc(doc(db, 'tasks', id), {
        ownerId: fbUser.uid,
        title: payload.title,
        description: payload.description,
        dueDate: payload.dueDate,
        dueTime: payload.dueTime,
        priority: payload.priority,
        category: payload.category,
        status: 'pending',
        subtasks: payload.subtasks,
        reminderEnabled: payload.reminderEnabled,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      triggerBurst({ kind: 'action' });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `tasks/${id}`);
    }
  };

  const handleUpdateTask = async (task: TaskItem, updates: Partial<TaskItem>) => {
    try {
      const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.title !== undefined) clean.title = updates.title;
      if (updates.description !== undefined) clean.description = updates.description;
      if (updates.dueDate !== undefined) clean.dueDate = updates.dueDate;
      if (updates.dueTime !== undefined) clean.dueTime = updates.dueTime;
      if (updates.priority !== undefined) clean.priority = updates.priority;
      if (updates.category !== undefined) clean.category = updates.category;
      if (updates.status !== undefined) clean.status = updates.status;
      if (updates.subtasks !== undefined) clean.subtasks = updates.subtasks;
      if (updates.reminderEnabled !== undefined) clean.reminderEnabled = updates.reminderEnabled;
      if (updates.completedAt !== undefined) clean.completedAt = updates.completedAt;
      await updateDoc(doc(db, 'tasks', task.id), clean);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tasks/${task.id}`);
    }
  };

  const handleToggleTask = async (task: TaskItem) => {
    if (!fbUser || !profile) return;
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    const completedAt = nextStatus === 'completed' ? new Date().toISOString() : '';
    try {
      await updateDoc(doc(db, 'tasks', task.id), {
        status: nextStatus,
        completedAt,
        updatedAt: serverTimestamp(),
      });

      if (nextStatus === 'completed') {
        const rawXp = getTaskXpValue(task.priority);
        const prevLevel = computeLevelFromXp(profile.xp || 0);
        const res = await awardActivityXpOnce({
          uid: fbUser.uid,
          sourceType: 'task_complete',
          sourceId: task.id,
          rawXp,
          rawCoins: 5,
          reason: `Completed task: ${task.title}`,
          dateKey: todayDateKey(),
          currentXp: profile.xp || 0,
          currentCoins: profile.coins || 0,
          dailyXpUsed,
        });
        triggerBurst({
          kind: 'task',
          xpDelta: res.awarded ? res.xpDelta : 0,
          coinsDelta: res.awarded ? res.coinsDelta : 0,
        });

        const completedCount = tasks.filter((t) => t.status === 'completed').length + 1;
        let unlockedBadge = false;
        if (completedCount >= 3) {
          unlockedBadge = await maybeUnlockBadge(
            fbUser.uid,
            'task_finisher',
            'Task Finisher',
            profile.badges
          );
        }
        if (!unlockedBadge && res.awarded && res.nextLevel && res.nextLevel > prevLevel) {
          triggerMilestone({
            kind: 'level_up',
            title: `Level ${res.nextLevel} Reached`,
            subtitle: 'Level Up',
            xpDelta: res.xpDelta,
          });
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tasks/${task.id}`);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      await deleteDoc(doc(db, 'tasks', taskId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `tasks/${taskId}`);
    }
  };

  // --- HABIT & CHECK-IN HANDLERS ---
  const handleCreateHabit = async (payload: {
    title: string;
    category: string;
    habitMode: HabitMode;
    scheduleType: HabitScheduleType;
    selectedDays?: number[];
    weeklyTarget?: number;
    targetValue: number;
    unit: string;
    minCompletion: number;
    difficulty: HabitDifficulty;
    reminderTime?: string;
  }) => {
    if (!fbUser) return;
    const id = makeId('hab');
    const safeTarget = Number.isFinite(payload.targetValue)
      ? Math.max(1, Math.min(100000, payload.targetValue))
      : 1;
    const safeMin = Number.isFinite(payload.minCompletion)
      ? Math.max(0, Math.min(safeTarget, payload.minCompletion))
      : 0;
    const safeTitle = payload.title.trim().slice(0, 140) || 'Habit';
    const safeCategory = payload.category.trim().slice(0, 40) || 'study';
    const safeUnit = payload.unit.trim().slice(0, 32) || 'sessions';

    const data: Record<string, unknown> = {
      ownerId: fbUser.uid,
      title: safeTitle,
      category: safeCategory,
      habitMode: payload.habitMode,
      scheduleType: payload.scheduleType,
      targetValue: safeTarget,
      unit: safeUnit,
      minCompletion: safeMin,
      difficulty: payload.difficulty,
      privacy: 'private',
      status: 'active',
      currentStreak: 0,
      bestStreak: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (payload.selectedDays && payload.selectedDays.length > 0) {
      data.selectedDays = payload.selectedDays
        .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
        .slice(0, 7);
    }
    if (payload.weeklyTarget !== undefined) {
      const wt = Number(payload.weeklyTarget);
      if (Number.isFinite(wt)) {
        data.weeklyTarget = Math.max(1, Math.min(7, Math.round(wt)));
      }
    }
    if (payload.reminderTime) {
      data.reminderTime = payload.reminderTime.trim().slice(0, 16);
    }

    try {
      await setDoc(doc(db, 'habits', id), data);
      triggerBurst({ kind: 'action' });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `habits/${id}`);
    }
  };

  const handleUpdateHabit = async (habit: HabitItem, updates: Partial<HabitItem>) => {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.title !== undefined) clean.title = updates.title.trim().slice(0, 140) || habit.title;
    if (updates.category !== undefined) clean.category = updates.category.trim().slice(0, 40) || habit.category;
    if (updates.habitMode !== undefined) clean.habitMode = updates.habitMode;
    if (updates.scheduleType !== undefined) clean.scheduleType = updates.scheduleType;
    if (updates.selectedDays !== undefined) {
      clean.selectedDays = updates.selectedDays
        .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
        .slice(0, 7);
    }
    if (updates.weeklyTarget !== undefined && Number.isFinite(updates.weeklyTarget)) {
      clean.weeklyTarget = Math.max(1, Math.min(7, Math.round(updates.weeklyTarget)));
    }
    const nextTarget =
      updates.targetValue !== undefined && Number.isFinite(updates.targetValue)
        ? Math.max(1, Math.min(100000, updates.targetValue))
        : habit.targetValue;
    if (updates.targetValue !== undefined) clean.targetValue = nextTarget;
    if (updates.unit !== undefined) clean.unit = updates.unit.trim().slice(0, 32) || 'sessions';
    if (updates.minCompletion !== undefined && Number.isFinite(updates.minCompletion)) {
      clean.minCompletion = Math.max(0, Math.min(nextTarget, updates.minCompletion));
    }
    if (updates.difficulty !== undefined) clean.difficulty = updates.difficulty;
    if (updates.reminderTime !== undefined) clean.reminderTime = updates.reminderTime.trim().slice(0, 16);
    if (updates.status !== undefined) clean.status = updates.status;

    try {
      await updateDoc(doc(db, 'habits', habit.id), clean);
      triggerBurst({ kind: 'action' });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `habits/${habit.id}`);
    }
  };

  const handleDeleteHabit = async (habitId: string) => {
    try {
      await deleteDoc(doc(db, 'habits', habitId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `habits/${habitId}`);
    }
  };

  const handleLogHabit = async (
    habit: HabitItem,
    value: number,
    explicitStatus?: CheckInStatus,
    source: 'manual' | 'offline_sync' = 'manual',
    dateKey: string = todayDateKey()
  ) => {
    if (!fbUser || !profile) return;
    const safeDateKey = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(dateKey) ? dateKey : todayDateKey();
    const safeValue = Number.isFinite(value) ? Math.max(0, Math.min(100000, value)) : 0;
    const safeUnit = (habit.unit || 'sessions').trim().slice(0, 32) || 'sessions';
    const status: CheckInStatus = explicitStatus || evaluateCheckInStatus(habit, safeValue);
    const docId = `${fbUser.uid}_${habit.id}_${safeDateKey}`
      .replace(/[^a-zA-Z0-9_\-]/g, '_')
      .slice(0, 128);

    // Queue locally if offline
    if (!isOnline && source !== 'offline_sync') {
      const next = saveOfflineCheckInDraft({
        id: docId,
        ownerId: fbUser.uid,
        habitId: habit.id,
        habitTitle: habit.title,
        dateKey: safeDateKey,
        value: safeValue,
        unit: safeUnit,
        status,
        queuedAt: new Date().toISOString(),
      });
      setOfflineQueue(next);
      triggerBurst({ kind: 'action' });
      return;
    }

    if (inFlightCheckinsRef.current.has(docId)) return;
    inFlightCheckinsRef.current.add(docId);

    try {
      const isPositive = status === 'completed' || status === 'partial';
      const rawXp = isPositive ? getHabitXpValue(habit.difficulty, status === 'partial') : 0;
      const rawCoins = isPositive ? 5 : 0;
      let xpAwarded = 0;
      let coinsAwarded = 0;

      if (rawXp > 0) {
        const xpRes = await awardActivityXpOnce({
          uid: fbUser.uid,
          sourceType: 'habit_checkin',
          sourceId: `${habit.id}_${safeDateKey}`,
          rawXp,
          rawCoins,
          reason: `Habit check-in: ${habit.title}`,
          dateKey: safeDateKey,
          currentXp: profile.xp || 0,
          currentCoins: profile.coins || 0,
          dailyXpUsed,
        });
        xpAwarded = Math.max(0, Math.min(250, xpRes.xpDelta));
        coinsAwarded = Math.max(0, xpRes.coinsDelta);
      }

      const ref = doc(db, 'checkins', docId);
      try {
        await runTransaction(db, async (tx) => {
          const existingSnap = await tx.get(ref);
          if (existingSnap.exists()) {
            const prev = existingSnap.data() as CheckInRecord;
            const prevHistory = Array.isArray(prev.editHistory) ? prev.editHistory : [];
            const nextHistory = [
              ...prevHistory.slice(-18),
              {
                editedAt: new Date().toISOString(),
                prevValue: Number.isFinite(prev.value) ? prev.value : 0,
                newValue: safeValue,
                prevStatus: prev.status,
                newStatus: status,
              },
            ];
            const prevXp = Number.isFinite(prev.xpAwarded) ? prev.xpAwarded : 0;
            tx.update(ref, {
              status,
              value: safeValue,
              xpAwarded: Math.min(250, Math.max(prevXp, xpAwarded)),
              editHistory: nextHistory,
              updatedAt: serverTimestamp(),
            });
          } else {
            tx.set(ref, {
              ownerId: fbUser.uid,
              habitId: habit.id,
              dateKey: safeDateKey,
              status,
              value: safeValue,
              unit: safeUnit,
              source,
              xpAwarded,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `checkins/${docId}`);
      }

      // Recompute streaks and persist
      const syntheticRecord: CheckInRecord = {
        id: docId,
        ownerId: fbUser.uid,
        habitId: habit.id,
        dateKey: safeDateKey,
        status,
        value: safeValue,
        unit: safeUnit,
        source,
        xpAwarded,
      };
      const habitHistory = [
        ...checkins.filter((c) => c.habitId === habit.id && c.dateKey !== safeDateKey),
        syntheticRecord,
      ];
      const nextStreaks = calculateHabitStreaks(habit, habitHistory, todayDateKey());

      try {
        await updateDoc(doc(db, 'habits', habit.id), {
          currentStreak: nextStreaks.currentStreak,
          bestStreak: nextStreaks.bestStreak,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `habits/${habit.id}`);
      }

      if (nextStreaks.bestStreak > (profile.streakBest || 0)) {
        try {
          await updateDoc(doc(db, 'users', fbUser.uid), {
            streakBest: nextStreaks.bestStreak,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${fbUser.uid}`);
        }
      }

      const prevLevel = computeLevelFromXp(profile.xp || 0);
      let unlockedBadge = false;
      if (isPositive) {
        unlockedBadge =
          (await maybeUnlockBadge(fbUser.uid, 'first_step', 'First Check-In', profile.badges)) ||
          unlockedBadge;
        if (nextStreaks.currentStreak >= 7) {
          unlockedBadge =
            (await maybeUnlockBadge(
              fbUser.uid,
              'streak_7',
              '7-Day Consistency',
              profile.badges
            )) || unlockedBadge;
        }
        if (nextStreaks.bestStreak >= 30) {
          unlockedBadge =
            (await maybeUnlockBadge(
              fbUser.uid,
              'streak_30',
              '30-Day Mastery',
              profile.badges
            )) || unlockedBadge;
        }
      }

      if (source !== 'offline_sync') {
        triggerBurst({
          kind: status === 'rest' ? 'action' : 'habit',
          xpDelta: xpAwarded,
          coinsDelta: coinsAwarded,
        });
        if (!unlockedBadge && xpAwarded > 0) {
          const nextLevel = computeLevelFromXp((profile.xp || 0) + xpAwarded);
          if (nextLevel > prevLevel) {
            triggerMilestone({
              kind: 'level_up',
              title: `Level ${nextLevel} Reached`,
              subtitle: 'Level Up',
              xpDelta: xpAwarded,
            });
          }
        }
      }
    } finally {
      inFlightCheckinsRef.current.delete(docId);
    }
  };

  // Sync offline queue
  const handleSyncOfflineQueue = useCallback(async () => {
    if (!fbUser || !isOnline) return;
    const drafts = getOfflineQueue().filter((d) => d.ownerId === fbUser.uid);
    if (drafts.length === 0) return;
    setSyncingOffline(true);
    const syncedIds: string[] = [];
    try {
      for (const draft of drafts) {
        const habit = habits.find((h) => h.id === draft.habitId);
        if (!habit) {
          syncedIds.push(draft.id);
          continue;
        }
        try {
          await handleLogHabit(habit, draft.value, draft.status, 'offline_sync', draft.dateKey);
          syncedIds.push(draft.id);
        } catch {
          // keep failed item in queue for next retry
        }
      }
      if (syncedIds.length > 0) {
        const remaining = clearOfflineQueueIds(syncedIds);
        setOfflineQueue(remaining);
        triggerBurst({ kind: 'habit' });
      }
    } finally {
      setSyncingOffline(false);
    }
  }, [fbUser, isOnline, habits]);

  useEffect(() => {
    if (isOnline && fbUser && profile && offlineQueue.length > 0 && habits.length > 0) {
      void handleSyncOfflineQueue();
    }
  }, [isOnline, fbUser?.uid, profile?.uid, habits.length]);

  // --- CHALLENGE HANDLERS (V1 PERSONAL CHALLENGES) ---
  const handleJoinChallenge = async (challenge: ChallengeItem) => {
    if (!fbUser || !profile) return;
    const chRef = doc(db, 'challenges', challenge.id);
    const partId = `${challenge.id}_${fbUser.uid}`;
    const partRef = doc(db, 'challengeParticipants', partId);

    try {
      await runTransaction(db, async (tx) => {
        const [chSnap, partSnap] = await Promise.all([tx.get(chRef), tx.get(partRef)]);
        if (!chSnap.exists() || partSnap.exists()) return;
        const currentCount = Number(chSnap.data().participantCount) || 0;
        tx.set(partRef, {
          challengeId: challenge.id,
          userId: fbUser.uid,
          displayName: profile.displayName,
          username: profile.username,
          progressValue: 0,
          completed: false,
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        tx.update(chRef, {
          participantCount: currentCount + 1,
          updatedAt: serverTimestamp(),
        });
      });
      await maybeUnlockBadge(fbUser.uid, 'challenge_runner', 'Challenge Explorer', profile.badges);
      triggerBurst({ kind: 'challenge' });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `challengeParticipants/${partId}`);
    }
  };

  const handleCreateChallenge = async (payload: {
    title: string;
    description: string;
    category: string;
    targetValue: number;
    unit: string;
    durationDays: number;
    rulesSummary: string;
  }) => {
    if (!fbUser || !profile) return;
    const id = makeId('chl');
    const newChallenge: ChallengeItem = {
      id,
      creatorId: fbUser.uid,
      creatorRole: isAdminUser ? 'platform' : 'student',
      title: payload.title,
      description: payload.description,
      category: payload.category,
      targetValue: payload.targetValue,
      unit: payload.unit,
      durationDays: payload.durationDays,
      visibility: 'public',
      verificationType: 'self',
      rulesSummary: payload.rulesSummary,
      status: 'active',
      participantCount: 0,
    };

    try {
      await setDoc(doc(db, 'challenges', id), {
        creatorId: newChallenge.creatorId,
        creatorRole: newChallenge.creatorRole,
        title: newChallenge.title,
        description: newChallenge.description,
        category: newChallenge.category,
        targetValue: newChallenge.targetValue,
        unit: newChallenge.unit,
        durationDays: newChallenge.durationDays,
        visibility: 'public',
        verificationType: 'self',
        rulesSummary: newChallenge.rulesSummary,
        status: 'active',
        participantCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await handleJoinChallenge(newChallenge);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `challenges/${id}`);
    }
  };

  const handleLeaveChallenge = async (challenge: ChallengeItem) => {
    if (!fbUser) return;
    const chRef = doc(db, 'challenges', challenge.id);
    const partId = `${challenge.id}_${fbUser.uid}`;
    const partRef = doc(db, 'challengeParticipants', partId);

    try {
      await runTransaction(db, async (tx) => {
        const [chSnap, partSnap] = await Promise.all([tx.get(chRef), tx.get(partRef)]);
        if (!partSnap.exists()) return;
        tx.delete(partRef);
        if (chSnap.exists()) {
          const currentCount = Number(chSnap.data().participantCount) || 0;
          tx.update(chRef, {
            participantCount: currentCount > 0 ? currentCount - 1 : 0,
            updatedAt: serverTimestamp(),
          });
        }
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `challengeParticipants/${partId}`);
    }
  };

  const handleLogChallengeProgress = async (
    challenge: ChallengeItem,
    participation: ChallengeParticipant,
    incrementVal: number
  ) => {
    if (!fbUser || !profile) return;
    const nextValue = Math.min(
      challenge.targetValue * 2,
      (participation.progressValue || 0) + Math.max(1, incrementVal)
    );
    const reachedTarget = nextValue >= challenge.targetValue;

    try {
      await updateDoc(doc(db, 'challengeParticipants', participation.id), {
        progressValue: nextValue,
        completed: reachedTarget,
        updatedAt: serverTimestamp(),
      });

      if (reachedTarget && !participation.completed) {
        const xpRes = await awardActivityXpOnce({
          uid: fbUser.uid,
          sourceType: 'challenge_complete',
          sourceId: challenge.id,
          rawXp: 60,
          rawCoins: 20,
          reason: `Completed challenge: ${challenge.title}`,
          dateKey: todayDateKey(),
          currentXp: profile.xp || 0,
          currentCoins: profile.coins || 0,
          dailyXpUsed,
        });
        await maybeUnlockBadge(
          fbUser.uid,
          'challenge_finisher',
          'Challenge Finisher',
          profile.badges,
          true
        );
        await pushNotification(
          fbUser.uid,
          'challenge',
          'Challenge Completed!',
          `You completed "${challenge.title}"${xpRes.awarded ? ` (+${xpRes.xpDelta} XP)` : ''}.`
        );
        triggerBurst({
          kind: 'challenge',
          xpDelta: xpRes.awarded ? xpRes.xpDelta : 0,
          coinsDelta: xpRes.awarded ? xpRes.coinsDelta : 0,
        });
        triggerMilestone({
          kind: 'challenge',
          title: challenge.title,
          subtitle: 'Challenge Completed',
          xpDelta: xpRes.awarded ? xpRes.xpDelta : undefined,
        });
      } else {
        triggerBurst({ kind: 'challenge' });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `challengeParticipants/${participation.id}`);
    }
  };

  const handleReportChallenge = async (challenge: ChallengeItem, reason: string) => {
    if (!fbUser) return;
    const id = makeId('rep');
    try {
      await setDoc(doc(db, 'reports', id), {
        reporterId: fbUser.uid,
        targetType: 'challenge',
        targetId: challenge.id,
        reason: reason.slice(0, 500),
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      triggerBurst({ kind: 'action' });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `reports/${id}`);
    }
  };

  // --- ACCOUNT, SETTINGS, NOTIFICATIONS, SUPPORT HANDLERS ---
  const handleUpdateProfile = async (updates: Partial<UserProfile>) => {
    if (!fbUser) return;
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.displayName !== undefined) clean.displayName = updates.displayName;
    if (updates.username !== undefined) clean.username = updates.username;
    if (updates.department !== undefined) clean.department = updates.department;
    if (updates.year !== undefined) clean.year = updates.year;
    if (updates.privacyLevel !== undefined) clean.privacyLevel = updates.privacyLevel;
    try {
      await updateDoc(doc(db, 'users', fbUser.uid), clean);
      triggerBurst({ kind: 'action' });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${fbUser.uid}`);
    }
  };

  const handleUpdatePrivatePrefs = async (updates: {
    accessibility?: AccessibilityPrefs;
    notificationPrefs?: NotificationPrefs;
    quietHours?: QuietHoursPrefs;
    aiConsentGranted?: boolean;
    timetableSlots?: TimetableSlot[];
  }) => {
    if (!fbUser) return;
    const ref = doc(db, 'users', fbUser.uid, 'private', 'info');
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, { ...updates, updatedAt: serverTimestamp() });
      } else {
        await setDoc(ref, {
          uid: fbUser.uid,
          email: fbUser.email || '',
          accountStatus: 'active',
          ...updates,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${fbUser.uid}/private/info`);
    }
  };

  // --- FOCUS TIMER, SMART BALANCER, STREAK SHIELDS, MARKETPLACE & AI COACH ---
  const handleOpenFocusTimer = (target?: { kind: 'task' | 'habit'; id: string }) => {
    setFocusTarget(target || null);
    setFocusModalOpen(true);
  };

  const handleCompleteFocusSession = async (payload: {
    minutes: number;
    mode: 'focus' | 'break';
    linkedKind?: 'task' | 'habit';
    linkedId?: string;
    markLinkedDone: boolean;
  }) => {
    if (!fbUser || !profile) return;
    const safeMinutes = Math.max(1, Math.min(180, Math.round(payload.minutes)));

    if (payload.mode === 'focus') {
      const xpVal = safeMinutes >= 45 ? 35 : safeMinutes >= 20 ? 20 : 15;
      const coinVal = safeMinutes >= 45 ? 20 : safeMinutes >= 20 ? 10 : 8;

      const xpRes = await awardActivityXpOnce({
        uid: fbUser.uid,
        sourceType: 'focus_session',
        sourceId: `focus_${Date.now().toString(36)}`,
        rawXp: xpVal,
        rawCoins: coinVal,
        reason: `Focus session (${safeMinutes}m)`,
        dateKey: todayDateKey(),
        currentXp: profile.xp || 0,
        currentCoins: profile.coins || 0,
        dailyXpUsed,
      });

      try {
        const nextFocusTotal = Math.min(1000000, (profile.focusMinutes || 0) + safeMinutes);
        await updateDoc(doc(db, 'users', fbUser.uid), {
          focusMinutes: nextFocusTotal,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${fbUser.uid}`);
      }

      triggerBurst({
        kind: 'action',
        xpDelta: xpRes.awarded ? xpRes.xpDelta : 0,
        coinsDelta: xpRes.awarded ? xpRes.coinsDelta : 0,
      });
    } else {
      triggerBurst({ kind: 'action' });
    }

    if (payload.markLinkedDone && payload.linkedId) {
      if (payload.linkedKind === 'task') {
        const t = tasks.find((item) => item.id === payload.linkedId);
        if (t && t.status === 'pending') {
          await handleToggleTask(t);
        }
      } else if (payload.linkedKind === 'habit') {
        const h = habits.find((item) => item.id === payload.linkedId);
        if (h) {
          await handleLogHabit(h, h.targetValue);
        }
      }
    }
  };

  const handleBalanceOverload = async (tasksToMove: TaskItem[]) => {
    if (!fbUser || tasksToMove.length === 0) return;
    const today = todayDateKey();
    const priorityScore = (p: TaskPriority) => (p === 'high' ? 3 : p === 'medium' ? 2 : 1);
    const sorted = [...tasksToMove].sort((a, b) => priorityScore(b.priority) - priorityScore(a.priority));
    const overflow = sorted.slice(3);
    if (overflow.length === 0) return;

    const batch = writeBatch(db);
    overflow.forEach((task, idx) => {
      const targetOffset = (idx % 3) + 1;
      const nextDate = shiftDateKey(today, targetOffset);
      const prevHist = Array.isArray(task.history) ? task.history.slice(-20) : [];
      batch.update(doc(db, 'tasks', task.id), {
        dueDate: nextDate,
        history: [...prevHist, { at: new Date().toISOString(), action: `Balanced to ${nextDate}` }],
        updatedAt: serverTimestamp(),
      });
    });
    try {
      await batch.commit();
      triggerBurst({ kind: 'action' });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'tasks');
    }
  };

  const handleProtectHabitStreak = async (habit: HabitItem) => {
    if (!fbUser || !profile) return;
    const today = todayDateKey();
    const docId = `${fbUser.uid}_${habit.id}_${today}`
      .replace(/[^a-zA-Z0-9_\-]/g, '_')
      .slice(0, 128);
    const userRef = doc(db, 'users', fbUser.uid);
    const checkinRef = doc(db, 'checkins', docId);
    const safeUnit = (habit.unit || 'sessions').trim().slice(0, 32) || 'sessions';

    try {
      const consumed = await runTransaction(db, async (tx) => {
        const [uSnap, cSnap] = await Promise.all([tx.get(userRef), tx.get(checkinRef)]);
        if (!uSnap.exists()) return false;
        const freezes = Number(uSnap.data().streakFreezes) || 0;
        if (freezes < 1) return false;
        if (cSnap.exists()) {
          const prev = cSnap.data() as CheckInRecord;
          if (prev.status === 'completed' || prev.status === 'rest') {
            return false;
          }
          const prevHistory = Array.isArray(prev.editHistory) ? prev.editHistory.slice(-18) : [];
          tx.update(checkinRef, {
            status: 'rest',
            value: 0,
            xpAwarded: prev.xpAwarded || 0,
            editHistory: [
              ...prevHistory,
              {
                editedAt: new Date().toISOString(),
                prevValue: Number.isFinite(prev.value) ? prev.value : 0,
                newValue: 0,
                prevStatus: prev.status,
                newStatus: 'rest',
              },
            ],
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.set(checkinRef, {
            ownerId: fbUser.uid,
            habitId: habit.id,
            dateKey: today,
            status: 'rest',
            value: 0,
            unit: safeUnit,
            source: 'manual',
            xpAwarded: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        tx.update(userRef, {
          streakFreezes: freezes - 1,
          updatedAt: serverTimestamp(),
        });
        return true;
      });

      if (!consumed) return;

      const syntheticRecord: CheckInRecord = {
        id: docId,
        ownerId: fbUser.uid,
        habitId: habit.id,
        dateKey: today,
        status: 'rest',
        value: 0,
        unit: safeUnit,
        source: 'manual',
        xpAwarded: 0,
      };
      const habitHistory = [
        ...checkins.filter((c) => c.habitId === habit.id && c.dateKey !== today),
        syntheticRecord,
      ];
      const nextStreaks = calculateHabitStreaks(habit, habitHistory, today);
      await updateDoc(doc(db, 'habits', habit.id), {
        currentStreak: nextStreaks.currentStreak,
        bestStreak: nextStreaks.bestStreak,
        updatedAt: serverTimestamp(),
      });
      triggerBurst({ kind: 'action' });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `checkins/${docId}`);
    }
  };

  const handleBuyStoreItem = async (item: BuiltInStoreItem) => {
    if (!fbUser || !profile) return;
    const userRef = doc(db, 'users', fbUser.uid);
    try {
      const ok = await runTransaction(db, async (tx) => {
        const uSnap = await tx.get(userRef);
        if (!uSnap.exists()) return false;
        const uData = uSnap.data() as UserProfile;
        const curCoins = Number(uData.coins) || 0;
        if (curCoins < item.costCoins) return false;
        const updates: Record<string, unknown> = {
          coins: curCoins - item.costCoins,
          updatedAt: serverTimestamp(),
        };
        if (item.kind === 'streak_freeze') {
          const curFreezes = Number(uData.streakFreezes) || 0;
          const add = Math.max(1, Math.min(3, item.freezeAmount || 1));
          updates.streakFreezes = Math.min(20, curFreezes + add);
        } else {
          const prevUnlocked = Array.isArray(uData.unlockedItems) ? uData.unlockedItems : [];
          if (prevUnlocked.includes(item.id)) return false;
          updates.unlockedItems = [...prevUnlocked, item.id].slice(0, 50);
          if (item.frameId) {
            // Equip happens via separate profile update or user clicks equip
          }
        }
        tx.update(userRef, updates);
        return true;
      });
      if (ok) {
        triggerBurst({ kind: 'action' });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${fbUser.uid}`);
    }
  };

  const handleRedeemReward = async (reward: RewardItem) => {
    if (!fbUser || !profile) return;
    const redId = `rd_${fbUser.uid}_${reward.id}`;
    const userRef = doc(db, 'users', fbUser.uid);
    const redRef = doc(db, 'redemptions', redId);
    try {
      const ok = await runTransaction(db, async (tx) => {
        const [uSnap, rSnap] = await Promise.all([tx.get(userRef), tx.get(redRef)]);
        if (!uSnap.exists() || rSnap.exists()) return false;
        const uData = uSnap.data() as UserProfile;
        const curCoins = Number(uData.coins) || 0;
        if (curCoins < reward.costCoins) return false;

        const updates: Record<string, unknown> = {
          coins: curCoins - reward.costCoins,
          updatedAt: serverTimestamp(),
        };
        if (reward.type !== 'sponsored_reward') {
          const prevUnlocked = Array.isArray(uData.unlockedItems) ? uData.unlockedItems : [];
          if (!prevUnlocked.includes(reward.id)) {
            updates.unlockedItems = [...prevUnlocked, reward.id].slice(0, 50);
          }
        }
        tx.update(userRef, updates);
        tx.set(redRef, {
          userId: fbUser.uid,
          rewardId: reward.id,
          rewardTitle: reward.title.slice(0, 120),
          costCoins: reward.costCoins,
          fulfilmentStatus: reward.type === 'sponsored_reward' ? 'pending_verification' : 'unlocked',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return true;
      });
      if (ok) {
        triggerBurst({ kind: 'challenge' });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `redemptions/${redId}`);
    }
  };

  const handleClaimQuest = async (quest: QuestDefinition) => {
    if (!fbUser || !profile) return;
    const today = todayDateKey();
    const res = await awardActivityXpOnce({
      uid: fbUser.uid,
      sourceType: 'quest_complete',
      sourceId: `${quest.id}_${today}`,
      rawXp: quest.xpReward,
      rawCoins: quest.coinReward,
      reason: `Quest claimed: ${quest.title}`,
      dateKey: today,
      currentXp: profile.xp || 0,
      currentCoins: profile.coins || 0,
      dailyXpUsed,
    });
    if (res.awarded) {
      triggerBurst({ kind: 'challenge', xpDelta: res.xpDelta, coinsDelta: res.coinsDelta });
    }
  };

  const handleEquipAvatarFrame = async (frameId: string) => {
    if (!fbUser) return;
    try {
      await updateDoc(doc(db, 'users', fbUser.uid), {
        avatarFrame: frameId,
        updatedAt: serverTimestamp(),
      });
      triggerBurst({ kind: 'action' });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${fbUser.uid}`);
    }
  };

  // --- AI COACH, TASK BREAKDOWN & HABIT IDEAS ---
  const callProtectedAiEndpoint = async <T,>(path: string, body: Record<string, unknown>): Promise<T> => {
    if (!fbUser) throw new Error('Sign in required.');
    const token = await fbUser.getIdToken();
    const resp = await fetch(path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
    const data = (await resp.json()) as T & { error?: string };
    if (!resp.ok) {
      throw new Error(data.error || 'AI service returned an error.');
    }
    return data;
  };

  const handleRequestStudyCoach = async (): Promise<CoachInsight> => {
    if (!profile) throw new Error('Profile missing.');
    const today = todayDateKey();
    const weekStart = shiftDateKey(today, -6);
    const recentCheckins = checkins.filter(
      (c) => c.dateKey >= weekStart && (c.status === 'completed' || c.status === 'partial')
    ).length;
    const scheduledCap = Math.max(1, habits.filter((h) => h.status === 'active').length * 7);
    const completionRate = Math.min(100, Math.round((recentCheckins / scheduledCap) * 100));
    const tasksCompleted = tasks.filter((t) => t.status === 'completed').length;
    const openTasks = tasks.filter((t) => t.status === 'pending').length;
    const overdueTasks = tasks.filter((t) => isTaskOverdue(t, today)).length;
    const topCategories = Array.from(new Set(habits.map((h) => h.category).filter(Boolean))).slice(0, 5);

    const data = await callProtectedAiEndpoint<{ coach: CoachInsight }>('/api/ai/study-coach', {
      consentGranted: Boolean(privateInfo?.aiConsentGranted),
      completionRate,
      tasksCompleted,
      openTasks,
      overdueTasks,
      focusMinutes: profile.focusMinutes || 0,
      bestStreak: profile.streakBest || 0,
      topCategories,
      academicContext: `${profile.department || 'General'} ${profile.year || 'Student'}`.trim(),
    });
    return data.coach;
  };

  const handleGenerateAiSubtasks = async (payload: {
    taskTitle: string;
    notes: string;
    category: string;
  }): Promise<string[]> => {
    const data = await callProtectedAiEndpoint<{ subtasks: string[] }>('/api/ai/task-breakdown', {
      consentGranted: Boolean(privateInfo?.aiConsentGranted),
      ...payload,
    });
    return data.subtasks;
  };

  const handleGenerateAiRecommendations = async (): Promise<AiHabitRecommendation[]> => {
    if (!profile) return [];
    const data = await callProtectedAiEndpoint<{ recommendations: AiHabitRecommendation[] }>(
      '/api/ai/recommendations',
      {
        consentGranted: Boolean(privateInfo?.aiConsentGranted),
        goals: profile.goals || ['Study consistency', 'Health'],
        currentHabitTitles: habits.map((h) => h.title).slice(0, 15),
        struggleCategories: [],
        academicContext: `${profile.department || 'University'} ${profile.year || 'Student'}`.trim(),
      }
    );
    return data.recommendations;
  };

  // --- SOCIAL SQUADS, CAMPUS COMMUNITIES & LEAGUES HANDLERS ---
  const handleSendFriendRequest = async (target: UserProfile) => {
    if (!fbUser || !profile) return;
    const [a, b] = [fbUser.uid, target.uid].sort();
    const id = `fr_${a}_${b}`;
    try {
      await setDoc(doc(db, 'friendships', id), {
        participants: [a, b],
        requesterId: fbUser.uid,
        recipientId: target.uid,
        requesterName: profile.displayName.slice(0, 64),
        recipientName: target.displayName.slice(0, 64),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      triggerBurst({ kind: 'action' });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `friendships/${id}`);
    }
  };

  const handleRespondFriendRequest = async (f: FriendshipItem, status: 'accepted' | 'blocked') => {
    try {
      await updateDoc(doc(db, 'friendships', f.id), {
        status,
        updatedAt: serverTimestamp(),
      });
      if (status === 'accepted') triggerBurst({ kind: 'action' });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `friendships/${f.id}`);
    }
  };

  const handleRemoveFriend = async (friendshipId: string) => {
    try {
      await deleteDoc(doc(db, 'friendships', friendshipId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `friendships/${friendshipId}`);
    }
  };

  const handleCreateGroup = async (payload: {
    name: string;
    description: string;
    sharedGoalTitle: string;
    sharedGoalTarget: number;
  }) => {
    if (!fbUser) return;
    const id = makeId('grp');
    try {
      await setDoc(doc(db, 'groups', id), {
        name: payload.name.slice(0, 100),
        description: payload.description.slice(0, 400),
        leaderId: fbUser.uid,
        moderatorIds: [],
        memberIds: [fbUser.uid],
        privacy: 'invite_only',
        sharedGoalTitle: payload.sharedGoalTitle.slice(0, 120),
        sharedGoalTarget: Math.max(1, payload.sharedGoalTarget),
        sharedGoalProgress: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      triggerBurst({ kind: 'action' });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `groups/${id}`);
    }
  };

  const handleLoadGroupFeed = async (groupId: string) => {
    try {
      const snap = await getDocs(query(collection(db, 'groups', groupId, 'feed'), limit(40)));
      setGroupFeeds((prev) => ({
        ...prev,
        [groupId]: snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<GroupPostItem, 'id'>),
        })),
      }));
    } catch {
      // ignore
    }
  };

  const handlePostGroupMessage = async (
    groupId: string,
    message: string,
    postType: GroupPostItem['postType']
  ) => {
    if (!fbUser || !profile) return;
    const postId = makeId('pst');
    try {
      await setDoc(doc(db, 'groups', groupId, 'feed', postId), {
        authorId: fbUser.uid,
        authorName: profile.displayName.slice(0, 64),
        message: message.slice(0, 500),
        postType,
        cheersCount: 0,
        createdAt: serverTimestamp(),
      });
      await handleLoadGroupFeed(groupId);
      triggerBurst({ kind: 'action' });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `groups/${groupId}/feed/${postId}`);
    }
  };

  const handleCheerGroupPost = async (groupId: string, post: GroupPostItem) => {
    try {
      await updateDoc(doc(db, 'groups', groupId, 'feed', post.id), {
        cheersCount: (post.cheersCount || 0) + 1,
      });
      await handleLoadGroupFeed(groupId);
      triggerBurst({ kind: 'action' });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `groups/${groupId}/feed/${post.id}`);
    }
  };

  const handleContributeGroupGoal = async (group: GroupItem, amount: number) => {
    try {
      await updateDoc(doc(db, 'groups', group.id), {
        sharedGoalProgress: (group.sharedGoalProgress || 0) + Math.max(1, amount),
        updatedAt: serverTimestamp(),
      });
      triggerBurst({ kind: 'action' });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `groups/${group.id}`);
    }
  };

  const handleInviteToGroup = async (group: GroupItem, friend: UserProfile) => {
    if (group.memberIds.includes(friend.uid)) return;
    try {
      await updateDoc(doc(db, 'groups', group.id), {
        memberIds: [...group.memberIds, friend.uid].slice(0, 50),
        updatedAt: serverTimestamp(),
      });
      triggerBurst({ kind: 'action' });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `groups/${group.id}`);
    }
  };

  const handleUpdateGroupSettings = async (
    group: GroupItem,
    updates: { privacy?: 'private' | 'invite_only'; moderatorIds?: string[] }
  ) => {
    try {
      await updateDoc(doc(db, 'groups', group.id), {
        ...updates,
        updatedAt: serverTimestamp(),
      });
      triggerBurst({ kind: 'action' });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `groups/${group.id}`);
    }
  };

  const handleJoinCollege = async (college: CollegeItem) => {
    if (!fbUser) return;
    const userRef = doc(db, 'users', fbUser.uid);
    const colRef = doc(db, 'colleges', college.id);
    try {
      await runTransaction(db, async (tx) => {
        const [uSnap, cSnap] = await Promise.all([tx.get(userRef), tx.get(colRef)]);
        if (!uSnap.exists() || !cSnap.exists()) return;
        const alreadySame = uSnap.data().collegeId === college.id;
        tx.update(userRef, {
          collegeId: college.id,
          collegeName: college.name.slice(0, 120),
          updatedAt: serverTimestamp(),
        });
        if (!alreadySame && cSnap.data().verified === true) {
          tx.update(colRef, {
            memberCount: (Number(cSnap.data().memberCount) || 0) + 1,
            updatedAt: serverTimestamp(),
          });
        }
      });
      triggerBurst({ kind: 'action' });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `colleges/${college.id}`);
    }
  };

  const handleRegisterCollege = async (name: string, city: string, domain: string) => {
    if (!fbUser) return;
    const id = makeId('col');
    try {
      await setDoc(doc(db, 'colleges', id), {
        name: name.slice(0, 120),
        city: city.slice(0, 80),
        domain: domain.slice(0, 80),
        verified: isAdminUser,
        memberCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      triggerBurst({ kind: 'action' });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `colleges/${id}`);
    }
  };

  const handleApplyOrganiser = async (college: CollegeItem, department: string, reason: string) => {
    if (!fbUser || !profile) return;
    try {
      await setDoc(doc(db, 'colleges', college.id, 'organisers', fbUser.uid), {
        userId: fbUser.uid,
        displayName: profile.displayName.slice(0, 64),
        collegeId: college.id,
        collegeName: college.name.slice(0, 120),
        department: department.slice(0, 80),
        reason: reason.slice(0, 400),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      triggerBurst({ kind: 'action' });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `colleges/${college.id}/organisers/${fbUser.uid}`);
    }
  };

  const handlePostAnnouncement = async (
    collegeId: string,
    title: string,
    body: string,
    subCommunity: string,
    isEvent?: boolean,
    eventDate?: string
  ) => {
    if (!fbUser || !profile) return;
    const annId = makeId('ann');
    try {
      await setDoc(doc(db, 'colleges', collegeId, 'announcements', annId), {
        authorId: fbUser.uid,
        authorName: profile.displayName.slice(0, 64),
        title: title.slice(0, 140),
        body: body.slice(0, 1000),
        subCommunity: subCommunity.slice(0, 80),
        isEvent: Boolean(isEvent),
        ...(eventDate ? { eventDate: eventDate.slice(0, 32) } : {}),
        rsvpUserIds: [],
        createdAt: serverTimestamp(),
      });
      triggerBurst({ kind: 'action' });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `colleges/${collegeId}/announcements/${annId}`);
    }
  };

  const handleRsvpAnnouncement = async (collegeId: string, ann: CollegeAnnouncement) => {
    if (!fbUser) return;
    const current = Array.isArray(ann.rsvpUserIds) ? ann.rsvpUserIds : [];
    const next = current.includes(fbUser.uid)
      ? current.filter((u) => u !== fbUser.uid)
      : [...current, fbUser.uid].slice(0, 500);
    try {
      await updateDoc(doc(db, 'colleges', collegeId, 'announcements', ann.id), {
        rsvpUserIds: next,
      });
      triggerBurst({ kind: 'action' });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `colleges/${collegeId}/announcements/${ann.id}`);
    }
  };

  const handleCreateCompetition = async (payload: {
    title: string;
    scope: CompetitionScope;
    rules: string;
    collegeId?: string;
    season?: string;
  }) => {
    if (!fbUser) return;
    const id = makeId('cmp');
    try {
      await setDoc(doc(db, 'competitions', id), {
        title: payload.title.slice(0, 140),
        scope: payload.scope,
        creatorId: fbUser.uid,
        ...(payload.collegeId ? { collegeId: payload.collegeId.slice(0, 64) } : {}),
        ...(payload.season ? { season: payload.season.slice(0, 48) } : {}),
        rules: payload.rules.slice(0, 600),
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      triggerBurst({ kind: 'challenge' });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `competitions/${id}`);
    }
  };

  const handleLoadCompetitionEntries = async (compId: string) => {
    try {
      const snap = await getDocs(query(collection(db, 'competitions', compId, 'entries'), limit(50)));
      setCompetitionEntries((prev) => ({
        ...prev,
        [compId]: snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CompetitionEntryItem, 'id'>),
        })),
      }));
    } catch {
      // ignore
    }
  };

  const handleJoinCompetition = async (comp: CompetitionItem, teamName?: string) => {
    if (!fbUser || !profile) return;
    const entryRef = doc(db, 'competitions', comp.id, 'entries', fbUser.uid);
    try {
      await setDoc(entryRef, {
        participantId: fbUser.uid,
        participantName: profile.displayName.slice(0, 64),
        ...(teamName ? { teamName: teamName.slice(0, 80) } : {}),
        score: Math.max(0, profile.xp || 0),
        updatedAt: serverTimestamp(),
      });
      await handleLoadCompetitionEntries(comp.id);
      triggerBurst({ kind: 'challenge' });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `competitions/${comp.id}/entries/${fbUser.uid}`);
    }
  };

  const handleUpdateCompetition = async (
    comp: CompetitionItem,
    updates: { status: CompetitionItem['status']; winnerName?: string }
  ) => {
    try {
      await updateDoc(doc(db, 'competitions', comp.id), {
        status: updates.status,
        ...(updates.winnerName ? { winnerName: updates.winnerName.slice(0, 80) } : {}),
        updatedAt: serverTimestamp(),
      });
      triggerBurst({ kind: 'action' });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `competitions/${comp.id}`);
    }
  };

  const handleReportTarget = async (
    targetType: 'community',
    targetId: string,
    reason: string
  ) => {
    if (!fbUser) return;
    const id = makeId('rep');
    try {
      await setDoc(doc(db, 'reports', id), {
        reporterId: fbUser.uid,
        targetType,
        targetId: targetId.slice(0, 128),
        reason: reason.slice(0, 600),
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      triggerBurst({ kind: 'action' });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `reports/${id}`);
    }
  };

  const handleMarkNotificationRead = async (id: string) => {
    try {
      await updateDoc(doc(db, 'notifications', id), { read: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${id}`);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    const unread = notifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    try {
      const batch = writeBatch(db);
      unread.forEach((n) => batch.update(doc(db, 'notifications', n.id), { read: true }));
      await batch.commit();
      triggerBurst({ kind: 'action' });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'notifications');
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    if (!fbUser) return;
    try {
      await updateDoc(doc(db, 'users', fbUser.uid, 'sessions', sessionId), {
        revoked: true,
        lastActiveAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${fbUser.uid}/sessions/${sessionId}`);
    }
  };

  const handleExportPersonalData = () => {
    if (!profile) return;
    const payload = {
      exportedAt: new Date().toISOString(),
      appVersion: 'StrideCampus V1.0',
      profile,
      tasks,
      habits,
      checkins,
      xpLedger,
      challengeParticipations: myParticipations,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stridecampus-data-${todayDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    triggerBurst({ kind: 'action' });
  };

  const handleDeactivateAccount = async () => {
    if (!fbUser) return;
    try {
      await updateDoc(doc(db, 'users', fbUser.uid, 'private', 'info'), {
        accountStatus: 'deactivated',
        updatedAt: serverTimestamp(),
      });
      await signOut(auth);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${fbUser.uid}/private/info`);
    }
  };

  const handleDeleteAccount = async () => {
    if (!fbUser) return;
    const uid = fbUser.uid;
    try {
      const ownCollections = [
        query(collection(db, 'tasks'), where('ownerId', '==', uid)),
        query(collection(db, 'habits'), where('ownerId', '==', uid)),
        query(collection(db, 'notifications'), where('userId', '==', uid)),
        query(collection(db, 'challengeParticipants'), where('userId', '==', uid)),
        query(collection(db, 'users', uid, 'sessions')),
      ];
      for (const q of ownCollections) {
        const snap = await getDocs(q);
        for (const d of snap.docs) {
          await deleteDoc(d.ref);
        }
      }
      await deleteDoc(doc(db, 'users', uid, 'private', 'info'));
      await deleteDoc(doc(db, 'users', uid));
      try {
        await deleteUser(fbUser);
      } catch {
        await signOut(auth);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
    }
  };

  const handleSubmitSupportTicket = async (payload: {
    subject: string;
    category: SupportTicketItem['category'];
    message: string;
  }) => {
    if (!fbUser || !profile) return;
    const id = makeId('tkt');
    try {
      await setDoc(doc(db, 'supportTickets', id), {
        userId: fbUser.uid,
        userName: profile.displayName,
        subject: payload.subject,
        category: payload.category,
        message: payload.message,
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      triggerBurst({ kind: 'action' });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `supportTickets/${id}`);
    }
  };

  // --- ADMIN HANDLERS ---
  const writeAuditLog = async (action: string, targetType: string, targetId: string, details: string) => {
    if (!fbUser || !isAdminUser) return;
    try {
      await setDoc(doc(db, 'auditLogs', makeId('aud')), {
        actorId: fbUser.uid,
        actorEmail: fbUser.email || '',
        action,
        targetType,
        targetId,
        details: details.slice(0, 400),
        createdAt: serverTimestamp(),
      });
    } catch {
      // non-blocking
    }
  };

  const handleResolveReport = async (
    rep: ReportItem,
    status: 'resolved' | 'dismissed',
    note: string
  ) => {
    if (!fbUser || !isAdminUser) return;
    await updateDoc(doc(db, 'reports', rep.id), {
      status,
      resolutionNote: note,
      reviewedBy: fbUser.uid,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(`report_${status}`, rep.targetType, rep.targetId, note);
    triggerBurst({ kind: 'action' });
  };

  const handleFlagChallenge = async (ch: ChallengeItem, flagged: boolean) => {
    if (!isAdminUser) return;
    const nextStatus = flagged ? 'flagged' : 'active';
    await updateDoc(doc(db, 'challenges', ch.id), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(flagged ? 'flag_challenge' : 'unflag_challenge', 'challenge', ch.id, ch.title);
    triggerBurst({ kind: 'action' });
  };

  const handleWarnOrSuspendUser = async (
    targetUser: UserProfile,
    action: 'warn' | 'suspend' | 'activate',
    warningMessage: string
  ) => {
    if (!isAdminUser) return;
    const ref = doc(db, 'users', targetUser.uid, 'private', 'info');
    const snap = await getDoc(ref);
    const nextStatus = action === 'suspend' ? 'suspended' : 'active';
    if (snap.exists()) {
      await updateDoc(ref, {
        accountStatus: nextStatus,
        warningMessage: action === 'activate' ? '' : warningMessage.slice(0, 500),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid: targetUser.uid,
        accountStatus: nextStatus,
        warningMessage: action === 'activate' ? '' : warningMessage.slice(0, 500),
        updatedAt: serverTimestamp(),
      });
    }
    await writeAuditLog(`user_${action}`, 'user', targetUser.uid, warningMessage || action);
    triggerBurst({ kind: 'action' });
  };

  const handleReplySupportTicket = async (
    ticket: SupportTicketItem,
    status: SupportTicketItem['status'],
    reply: string
  ) => {
    if (!isAdminUser) return;
    await updateDoc(doc(db, 'supportTickets', ticket.id), {
      status,
      adminReply: reply.slice(0, 600),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog('support_reply', 'supportTicket', ticket.id, reply);
    triggerBurst({ kind: 'action' });
  };

  // --- RENDER GATES (Strictly AFTER all hooks!) ---

  // 1. Splash / Loading screen
  if (!authReady || (fbUser && isVerified && !profileLoaded)) {
    return (
      <div className="min-h-screen bg-[#FAFBFD] dark:bg-[#0C0E12] flex flex-col items-center justify-center p-6 gap-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.25 }}
          className="flex flex-col items-center gap-3"
        >
          <BrandLogo size="lg" />
          <div className="text-center space-y-1">
            <p className="font-display font-bold text-base text-[#111827] dark:text-[#F3F4F6]">
              StrideCampus
            </p>
            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">Loading your workspace...</p>
          </div>
        </motion.div>
      </div>
    );
  }

  // 2. Unauthenticated -> Auth view
  if (!fbUser) {
    return (
      <AuthOnboardingView
        mode="auth"
        authError={authError}
        authNotice={authNotice}
        busy={authBusy}
        onGoogleSignIn={handleGoogleSignIn}
        onEmailSignIn={handleEmailSignIn}
        onEmailSignUp={handleEmailSignUp}
        onResetPassword={handleResetPassword}
        onCompleteOnboarding={handleCompleteOnboarding}
      />
    );
  }

  // 3. Signed in but email not verified
  if (!isVerified) {
    return (
      <div className="min-h-screen bg-[#FAFBFD] dark:bg-[#0C0E12] flex items-center justify-center p-4">
        <Surface className="w-full max-w-md p-6 sm:p-7 space-y-5 text-center">
          <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] dark:bg-[#2563EB]/15 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center mx-auto">
            <MailCheck className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-[#111827] dark:text-[#F3F4F6]">
              Verify your email
            </h1>
            <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] leading-relaxed">
              We sent a verification link to <strong>{fbUser.email}</strong>. Verify your email to
              unlock your StrideCampus workspace.
            </p>
          </div>

          {authNotice && (
            <p className="text-xs text-[#059669] dark:text-[#34D399]">{authNotice}</p>
          )}
          {authError && <p className="text-xs text-[#DC2626] dark:text-[#F87171]">{authError}</p>}

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={async () => {
                setAuthError(null);
                await reload(fbUser);
                if (auth.currentUser?.emailVerified) {
                  setFbUser({ ...auth.currentUser });
                } else {
                  setAuthError('Not verified yet. Open the link in your inbox, then tap again.');
                }
              }}
              className={`${btnPrimary} w-full`}
            >
              I&apos;ve Verified My Email
            </button>
            <button
              type="button"
              onClick={async () => {
                setAuthError(null);
                try {
                  await sendEmailVerification(fbUser);
                  setAuthNotice('Verification email resent.');
                } catch (err) {
                  setAuthError(getAuthErrorMessage(err));
                }
              }}
              className={`${btnSecondary} w-full`}
            >
              Resend Verification Email
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="text-xs font-medium text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6] pt-1"
            >
              Sign out
            </button>
          </div>
        </Surface>
      </div>
    );
  }

  // 4. Verified user without profile -> Simplified V1 Onboarding
  if (!profile) {
    return (
      <AuthOnboardingView
        mode="onboarding"
        authError={authError}
        authNotice={authNotice}
        busy={authBusy}
        defaultDisplayName={fbUser.displayName || ''}
        defaultEmail={fbUser.email || ''}
        onGoogleSignIn={handleGoogleSignIn}
        onEmailSignIn={handleEmailSignIn}
        onEmailSignUp={handleEmailSignUp}
        onResetPassword={handleResetPassword}
        onCompleteOnboarding={handleCompleteOnboarding}
        onLogout={handleLogout}
      />
    );
  }

  // 5. Suspended account gate
  if (privateInfo?.accountStatus === 'suspended') {
    return (
      <div className="min-h-screen bg-[#FAFBFD] dark:bg-[#0C0E12] flex items-center justify-center p-4">
        <Surface className="w-full max-w-md p-6 space-y-4 text-center">
          <h1 className="text-lg font-bold text-[#DC2626] dark:text-[#F87171]">
            Account Suspended
          </h1>
          <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF]">
            {privateInfo.warningMessage ||
              'Your account has been suspended pending platform review.'}
          </p>
          <button type="button" onClick={() => void handleLogout()} className={`${btnSecondary} w-full`}>
            Sign Out
          </button>
        </Surface>
      </div>
    );
  }

  // --- MAIN APPLICATION SHELL ---
  const primaryNavItems: {
    id: V1PrimaryTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'tasks', label: 'Tasks', icon: CheckSquare },
    { id: 'habits', label: 'Habits', icon: Repeat },
    { id: 'challenges', label: 'Challenges', icon: Trophy },
    { id: 'progress', label: 'Progress', icon: BarChart3 },
  ];

  const navigateTo = (dest: ActiveDestination) => {
    setActiveDest(dest);
    setAccountMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const levelInfo = xpProgressInCurrentLevel(profile.xp || 0);
  const todayStr = todayDateKey();
  const checkinsTodayCount = checkins.filter(
    (c) => c.dateKey === todayStr && (c.status === 'completed' || c.status === 'partial')
  ).length;
  const tasksCompletedCount = tasks.filter((t) => t.status === 'completed').length;

  // Quick Home-Screen Widget Mode (?mode=widget or toggled from menu)
  if (widgetMode) {
    return (
      <>
        <HomeWidgetView
          profile={profile}
          habits={habits}
          checkins={checkins}
          xpLedger={xpLedger}
          onLogHabit={async (habit, val, dk, isRest) => {
            await handleLogHabit(habit, val, isRest ? 'rest' : undefined, 'manual', dk);
          }}
          onOpenFullApp={() => setWidgetMode(false)}
          onOpenFocusTimer={() => handleOpenFocusTimer()}
        />
        <FocusTimerModal
          open={focusModalOpen}
          onClose={() => setFocusModalOpen(false)}
          tasks={tasks}
          habits={habits}
          initialTarget={focusTarget}
          profileFocusMinutes={profile.focusMinutes || 0}
          onCompleteSession={handleCompleteFocusSession}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFBFD] dark:bg-[#0C0E12] text-[#111827] dark:text-[#F3F4F6] flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar (256px, 5 primary destinations + Account trigger) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-white dark:bg-[#11141B] border-r border-[#E5E7EB] dark:border-white/[0.08] z-30">
        <div className="h-16 px-5 flex items-center border-b border-[#E5E7EB] dark:border-white/[0.08]">
          <button type="button" onClick={() => navigateTo('home')} className="text-left">
            <BrandLockup size="sm" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Primary navigation">
          {primaryNavItems.map(({ id, label, icon: Icon }) => {
            const active = activeDest === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigateTo(id)}
                className={`relative w-full min-h-[42px] px-3.5 rounded-lg flex items-center gap-3 text-sm font-medium transition-colors ${
                  active
                    ? 'text-[#2563EB] dark:text-[#60A5FA] font-semibold'
                    : 'text-[#6B7280] dark:text-[#9CA3AF] hover:bg-[#F3F4F6] dark:hover:bg-[#1A1E29] hover:text-[#111827] dark:hover:text-[#F3F4F6]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="desktopActiveNav"
                    transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                    className="absolute inset-0 rounded-lg bg-[#EFF6FF] dark:bg-[#2563EB]/15 border border-[#2563EB]/15 dark:border-[#60A5FA]/15"
                  />
                )}
                <Icon className="relative z-10 w-4.5 h-4.5 shrink-0" />
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 space-y-2 border-t border-[#E5E7EB] dark:border-white/[0.08]">
          <div className="px-1">
            <PWAInstallButton compact />
          </div>

          <button
            type="button"
            onClick={() => navigateTo('notifications')}
            className={`w-full min-h-[42px] px-3.5 rounded-lg flex items-center justify-between gap-2 text-sm font-medium transition-colors ${
              activeDest === 'notifications'
                ? 'bg-[#EFF6FF] text-[#2563EB] dark:bg-[#2563EB]/15 dark:text-[#60A5FA] font-semibold'
                : 'text-[#6B7280] dark:text-[#9CA3AF] hover:bg-[#F3F4F6] dark:hover:bg-[#1A1E29]'
            }`}
          >
            <span className="inline-flex items-center gap-3">
              <Bell className="w-4 h-4 shrink-0" />
              Notifications
            </span>
            {unreadNotifCount > 0 && (
              <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#DC2626] text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setAccountMenuOpen(true)}
            className="w-full min-h-[50px] px-3 py-2 rounded-lg flex items-center gap-3 hover:bg-[#F3F4F6] dark:hover:bg-[#1A1E29] transition-colors text-left"
          >
            <InitialAvatar name={profile.displayName} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#111827] dark:text-[#F3F4F6] truncate">
                {profile.displayName}
              </p>
              <motion.p
                key={`sidebar-xp-${profile.xp || 0}`}
                initial={{ scale: 1.08, color: '#059669' }}
                animate={{ scale: 1, color: '#6B7280' }}
                transition={{ duration: 0.35 }}
                className="text-[11px] dark:text-[#9CA3AF] tabular-nums truncate"
              >
                Level {levelInfo.level} · {(profile.xp || 0).toLocaleString()} XP · {profile.coins || 0}c
              </motion.p>
            </div>
          </button>
        </div>
      </aside>

      {/* Mobile Compact Header (< lg, 56px) */}
      <header className="lg:hidden sticky top-0 z-30 h-14 px-4 bg-[#FAFBFD]/90 dark:bg-[#0C0E12]/90 backdrop-blur-md border-b border-[#E5E7EB]/90 dark:border-white/[0.08] flex items-center justify-between gap-3">
        <button type="button" onClick={() => navigateTo('home')} className="text-left">
          <BrandLockup size="sm" />
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleOpenFocusTimer()}
            aria-label="Open Focus Timer"
            className="w-10 h-10 rounded-lg flex items-center justify-center text-[#2563EB] dark:text-[#60A5FA] hover:bg-[#F3F4F6] dark:hover:bg-[#1A1E29]"
          >
            <Timer className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => navigateTo('notifications')}
            aria-label="Notifications"
            className="relative w-10 h-10 rounded-lg flex items-center justify-center text-[#6B7280] dark:text-[#9CA3AF] hover:bg-[#F3F4F6] dark:hover:bg-[#1A1E29]"
          >
            <Bell className="w-5 h-5" />
            {unreadNotifCount > 0 && (
              <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setAccountMenuOpen(true)}
            aria-label="Open account menu"
            className="w-10 h-10 rounded-full flex items-center justify-center"
          >
            <InitialAvatar name={profile.displayName} size="sm" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 lg:pl-64 pb-24 lg:pb-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5">
          {privateInfo?.warningMessage && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-50 dark:bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
              Account notice: {privateInfo.warningMessage}
            </div>
          )}

          <OfflineBanner
            isOnline={isOnline}
            queuedCount={offlineQueue.filter((d) => d.ownerId === fbUser.uid).length}
            onSync={handleSyncOfflineQueue}
            syncing={syncingOffline}
          />

          {(activeDest === 'social' || activeDest === 'campus' || activeDest === 'rewards') && (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  navigateTo(activeDest === 'rewards' ? 'progress' : 'challenges')
                }
                className={`${btnSecondary} min-h-[36px] px-3 text-xs`}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <span className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                {activeDest === 'social'
                  ? 'Study Partners & Squads'
                  : activeDest === 'campus'
                    ? 'Campus & Leagues'
                    : 'Coins & Rewards Store'}
              </span>
            </div>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={activeDest}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
            >
              {activeDest === 'home' && (
                <TodayView
                  profile={profile}
                  tasks={tasks}
                  habits={habits}
                  checkins={checkins}
                  dailyXpUsed={dailyXpUsed}
                  timetableSlots={privateInfo?.timetableSlots || []}
                  onToggleTask={handleToggleTask}
                  onQuickLogHabit={(h, v) => handleLogHabit(h, v)}
                  onNavigateTab={(tab) => navigateTo(tab)}
                  onOpenAccountMenu={() => setAccountMenuOpen(true)}
                  onOpenFocusTimer={handleOpenFocusTimer}
                  onBalanceOverload={handleBalanceOverload}
                  onProtectHabitStreak={handleProtectHabitStreak}
                />
              )}

              {activeDest === 'tasks' && (
                <TasksView
                  tasks={tasks}
                  timetableSlots={privateInfo?.timetableSlots || []}
                  aiConsentGranted={Boolean(privateInfo?.aiConsentGranted)}
                  onCreateTask={handleCreateTask}
                  onUpdateTask={handleUpdateTask}
                  onToggleTask={handleToggleTask}
                  onDeleteTask={handleDeleteTask}
                  onSaveTimetable={(slots) => handleUpdatePrivatePrefs({ timetableSlots: slots })}
                  onToggleAiConsent={(next) => handleUpdatePrivatePrefs({ aiConsentGranted: next })}
                  onStartFocus={(task) => handleOpenFocusTimer({ kind: 'task', id: task.id })}
                  onBalanceOverload={handleBalanceOverload}
                  onGenerateAiSubtasks={handleGenerateAiSubtasks}
                />
              )}

              {activeDest === 'habits' && (
                <HabitsRoutinesView
                  habits={habits}
                  checkins={checkins}
                  streakFreezes={profile.streakFreezes || 0}
                  aiConsentGranted={Boolean(privateInfo?.aiConsentGranted)}
                  onCreateHabit={handleCreateHabit}
                  onUpdateHabit={handleUpdateHabit}
                  onDeleteHabit={handleDeleteHabit}
                  onLogHabit={(h, v, s) => handleLogHabit(h, v, s)}
                  onProtectHabitStreak={handleProtectHabitStreak}
                  onStartFocus={(habit) => handleOpenFocusTimer({ kind: 'habit', id: habit.id })}
                  onToggleAiConsent={(next) => handleUpdatePrivatePrefs({ aiConsentGranted: next })}
                  onGenerateAiRecommendations={handleGenerateAiRecommendations}
                />
              )}

              {activeDest === 'challenges' && (
                <ChallengesView
                  uid={fbUser.uid}
                  challenges={challenges}
                  myParticipations={myParticipations}
                  onCreateChallenge={handleCreateChallenge}
                  onJoinChallenge={handleJoinChallenge}
                  onLeaveChallenge={handleLeaveChallenge}
                  onLogChallengeProgress={handleLogChallengeProgress}
                  onReportChallenge={handleReportChallenge}
                  onNavigateSocial={() => navigateTo('social')}
                  onNavigateCampus={() => navigateTo('campus')}
                />
              )}

              {activeDest === 'progress' && (
                <AnalyticsAiView
                  profile={profile}
                  tasks={tasks}
                  habits={habits}
                  checkins={checkins}
                  xpLedger={xpLedger}
                  aiConsentGranted={Boolean(privateInfo?.aiConsentGranted)}
                  onStartNow={() => navigateTo('home')}
                  onToggleAiConsent={(next) => handleUpdatePrivatePrefs({ aiConsentGranted: next })}
                  onRequestStudyCoach={handleRequestStudyCoach}
                  onOpenRewards={() => navigateTo('rewards')}
                />
              )}

              {activeDest === 'social' && (
                <SocialGroupsView
                  profile={profile}
                  publicStudents={publicStudents}
                  friendships={friendships}
                  groups={groups}
                  groupFeeds={groupFeeds}
                  sharedFriendHabits={sharedFriendHabits}
                  onSendFriendRequest={handleSendFriendRequest}
                  onRespondFriendRequest={handleRespondFriendRequest}
                  onRemoveFriend={handleRemoveFriend}
                  onCreateGroup={handleCreateGroup}
                  onPostGroupMessage={handlePostGroupMessage}
                  onCheerGroupPost={handleCheerGroupPost}
                  onContributeGroupGoal={handleContributeGroupGoal}
                  onLoadGroupFeed={handleLoadGroupFeed}
                  onInviteToGroup={handleInviteToGroup}
                  onUpdateGroupSettings={handleUpdateGroupSettings}
                  onLaunchGroupChallenge={() => navigateTo('challenges')}
                />
              )}

              {activeDest === 'campus' && (
                <CampusLeaguesView
                  profile={profile}
                  isAdmin={isAdminUser}
                  colleges={colleges}
                  announcements={announcements}
                  organiserRequest={organiserRequest}
                  competitions={competitions}
                  competitionEntries={competitionEntries}
                  challenges={challenges}
                  groups={groups}
                  publicStudents={publicStudents}
                  friendships={friendships}
                  onJoinCollege={handleJoinCollege}
                  onRegisterCollege={handleRegisterCollege}
                  onApplyOrganiser={handleApplyOrganiser}
                  onPostAnnouncement={handlePostAnnouncement}
                  onRsvpAnnouncement={handleRsvpAnnouncement}
                  onCreateCompetition={handleCreateCompetition}
                  onJoinCompetition={handleJoinCompetition}
                  onLoadCompetitionEntries={handleLoadCompetitionEntries}
                  onUpdateCompetition={handleUpdateCompetition}
                  onReportTarget={handleReportTarget}
                />
              )}

              {activeDest === 'rewards' && (
                <RewardsQuestsView
                  profile={profile}
                  rewards={rewards}
                  redemptions={redemptions}
                  xpLedger={xpLedger}
                  checkinsTodayCount={checkinsTodayCount}
                  tasksCompletedCount={tasksCompletedCount}
                  joinedChallengesCount={myParticipations.length}
                  onRedeemReward={handleRedeemReward}
                  onBuyStoreItem={handleBuyStoreItem}
                  onEquipAvatarFrame={handleEquipAvatarFrame}
                  onClaimQuest={handleClaimQuest}
                />
              )}

              {(activeDest === 'profile' ||
                activeDest === 'settings' ||
                activeDest === 'notifications' ||
                activeDest === 'help') && (
                <AccountNotificationsView
                  section={activeDest}
                  profile={profile}
                  privateInfo={privateInfo}
                  notifications={notifications}
                  sessions={sessions}
                  supportTickets={supportTickets}
                  themeChoice={themeChoice}
                  isOnline={isOnline}
                  offlineQueueCount={offlineQueue.filter((d) => d.ownerId === fbUser.uid).length}
                  syncingOffline={syncingOffline}
                  onChangeTheme={setThemeChoice}
                  onUpdateProfile={handleUpdateProfile}
                  onUpdatePrivatePrefs={handleUpdatePrivatePrefs}
                  onMarkNotificationRead={handleMarkNotificationRead}
                  onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
                  onRevokeSession={handleRevokeSession}
                  onSyncOffline={handleSyncOfflineQueue}
                  onExportPersonalData={handleExportPersonalData}
                  onDeactivateAccount={handleDeactivateAccount}
                  onDeleteAccount={handleDeleteAccount}
                  onSubmitSupportTicket={handleSubmitSupportTicket}
                  onLogout={handleLogout}
                />
              )}

              {activeDest === 'admin' && isAdminUser && (
                <AdminModerationView
                  reports={reports}
                  auditLogs={auditLogs}
                  allUsers={adminUsers}
                  challenges={challenges}
                  supportTickets={supportTickets}
                  onResolveReport={handleResolveReport}
                  onWarnOrSuspendUser={handleWarnOrSuspendUser}
                  onFlagChallenge={handleFlagChallenge}
                  onReplySupportTicket={handleReplySupportTicket}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Mobile Fixed Bottom 5-Tab Bar (< lg) */}
      <nav
        aria-label="Mobile primary navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/92 dark:bg-[#11141B]/92 backdrop-blur-md border-t border-[#E5E7EB] dark:border-white/[0.08] pb-safe"
      >
        <div className="grid grid-cols-5 h-16">
          {primaryNavItems.map(({ id, label, icon: Icon }) => {
            const active = activeDest === id;
            return (
              <motion.button
                key={id}
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => navigateTo(id)}
                className={`relative flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors ${
                  active
                    ? 'text-[#2563EB] dark:text-[#60A5FA]'
                    : 'text-[#6B7280] dark:text-[#9CA3AF]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobileBottomActiveTab"
                    transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                    className="absolute top-0 w-7 h-[2.5px] rounded-b-full bg-[#2563EB] dark:bg-[#60A5FA]"
                  />
                )}
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-semibold leading-none">{label}</span>
              </motion.button>
            );
          })}
        </div>
      </nav>

      {/* Focus Timer & Ambient Sound Modal */}
      <FocusTimerModal
        open={focusModalOpen}
        onClose={() => setFocusModalOpen(false)}
        tasks={tasks}
        habits={habits}
        initialTarget={focusTarget}
        profileFocusMinutes={profile.focusMinutes || 0}
        onCompleteSession={handleCompleteFocusSession}
      />

      {/* Account Menu Sheet */}
      <AnimatePresence>
        {accountMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setAccountMenuOpen(false);
            }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Account menu"
          >
            <motion.div
              initial={{ opacity: 0, y: 28, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
              className="w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl bg-[#11141B] text-[#F3F4F6] border border-white/[0.1] overflow-hidden shadow-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
            >
              {/* Mobile drag handle */}
              <div className="sm:hidden -mt-2 flex justify-center">
                <span className="w-9 h-1 rounded-full bg-white/20" />
              </div>

              {/* Top Close Button + Centered Profile Hero */}
              <div className="relative flex flex-col items-center text-center pt-1">
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen(false)}
                  aria-label="Close account menu"
                  className="absolute right-0 top-0 w-9 h-9 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/[0.08] transition-colors"
                >
                  <X className="w-4.5 h-4.5" />
                </button>

                <InitialAvatar name={profile.displayName} size="xl" />

                <h2 className="mt-3 text-lg font-bold tracking-tight text-white">
                  {profile.displayName}
                </h2>
                <motion.p
                  key={`sheet-xp-${profile.xp || 0}`}
                  initial={{ scale: 1.1, color: '#34D399' }}
                  animate={{ scale: 1, color: '#9CA3AF' }}
                  transition={{ duration: 0.35 }}
                  className="text-xs tabular-nums mt-0.5"
                >
                  Level {levelInfo.level} · {(profile.xp || 0).toLocaleString()} XP · {profile.coins || 0} Coins · {profile.streakFreezes || 0} Shields
                </motion.p>

                <div className="mt-3 w-full max-w-[230px] h-2 rounded-full bg-white/[0.08] overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.max(10, levelInfo.percent)}%` }}
                    transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                    className="h-full rounded-full bg-[#2563EB]"
                  />
                </div>
              </div>

              {/* Quick Tools & Community Gateways */}
              <div className="rounded-xl bg-[#181C26] border border-white/[0.07] divide-y divide-white/[0.07] overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    handleOpenFocusTimer();
                  }}
                  className="w-full min-h-[44px] px-4 flex items-center justify-between gap-3 text-sm font-medium text-[#F3F4F6] hover:bg-white/[0.05] transition-colors"
                >
                  <span className="inline-flex items-center gap-3">
                    <Timer className="w-4 h-4 text-[#60A5FA]" />
                    <span>Focus Timer</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#6B7280]" />
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('rewards')}
                  className="w-full min-h-[44px] px-4 flex items-center justify-between gap-3 text-sm font-medium text-[#F3F4F6] hover:bg-white/[0.05] transition-colors"
                >
                  <span className="inline-flex items-center gap-3">
                    <Coins className="w-4 h-4 text-amber-400" />
                    <span>Rewards &amp; Streak Shields</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#6B7280]" />
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('social')}
                  className="w-full min-h-[44px] px-4 flex items-center justify-between gap-3 text-sm font-medium text-[#F3F4F6] hover:bg-white/[0.05] transition-colors"
                >
                  <span className="inline-flex items-center gap-3">
                    <Users className="w-4 h-4 text-[#34D399]" />
                    <span>Study Partners &amp; Squads</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#6B7280]" />
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('campus')}
                  className="w-full min-h-[44px] px-4 flex items-center justify-between gap-3 text-sm font-medium text-[#F3F4F6] hover:bg-white/[0.05] transition-colors"
                >
                  <span className="inline-flex items-center gap-3">
                    <Building2 className="w-4 h-4 text-[#60A5FA]" />
                    <span>Campus &amp; Leagues</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#6B7280]" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    setWidgetMode(true);
                  }}
                  className="w-full min-h-[44px] px-4 flex items-center justify-between gap-3 text-sm font-medium text-[#F3F4F6] hover:bg-white/[0.05] transition-colors"
                >
                  <span className="inline-flex items-center gap-3">
                    <Smartphone className="w-4 h-4 text-[#9CA3AF]" />
                    <span>Quick Widget Mode</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#6B7280]" />
                </button>
              </div>

              {/* Grouped Account Menu Rows */}
              <div className="rounded-xl bg-[#181C26] border border-white/[0.07] divide-y divide-white/[0.07] overflow-hidden">
                {(
                  [
                    { id: 'profile', label: 'Profile', icon: UserIcon },
                    { id: 'settings', label: 'Settings', icon: Settings },
                    {
                      id: 'notifications',
                      label: 'Notifications',
                      icon: Bell,
                      badge: unreadNotifCount,
                    },
                    { id: 'help', label: 'Help & Support', icon: HelpCircle },
                    { id: 'help', label: 'About StrideCampus', icon: Info },
                    ...(isAdminUser
                      ? [{ id: 'admin' as const, label: 'Admin Console', icon: ShieldCheck }]
                      : []),
                  ] as {
                    id: V1AccountView;
                    label: string;
                    icon: React.ComponentType<{ className?: string }>;
                    badge?: number;
                  }[]
                ).map(({ id, label, icon: Icon, badge }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => navigateTo(id)}
                    className="w-full min-h-[44px] px-4 flex items-center justify-between gap-3 text-sm font-medium text-[#F3F4F6] hover:bg-white/[0.05] transition-colors"
                  >
                    <span className="inline-flex items-center gap-3">
                      <Icon className="w-4.5 h-4.5 text-[#9CA3AF]" />
                      <span>{label}</span>
                    </span>
                    <span className="inline-flex items-center gap-2">
                      {badge && badge > 0 ? (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#DC2626] text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                          {badge > 9 ? '9+' : badge}
                        </span>
                      ) : null}
                      <ChevronRight className="w-4 h-4 text-[#6B7280]" />
                    </span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => void handleLogout()}
                className="w-full min-h-[46px] rounded-xl bg-[#DC2626]/15 hover:bg-[#DC2626]/25 border border-[#DC2626]/25 text-[#F87171] text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Log Out</span>
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <CelebrationProvider>
          <InnerApp />
        </CelebrationProvider>
      </ErrorBoundary>
    </MotionConfig>
  );
}

export default App;
