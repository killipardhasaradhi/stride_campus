import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  User as FirebaseUser,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BarChart3,
  Bell,
  Building2,
  CheckSquare,
  Compass,
  Flame,
  Gift,
  LayoutDashboard,
  LayoutGrid,
  Moon,
  Repeat,
  ShieldCheck,
  Smartphone,
  Sun,
  User as UserIcon,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from './lib/firebase';
import { BADGE_CATALOG, QuestDefinition } from './lib/catalog';
import {
  AccessibilityPrefs,
  AuditLogItem,
  ChallengeCreatorRole,
  ChallengeInviteItem,
  ChallengeItem,
  ChallengeNudgeItem,
  ChallengeParticipant,
  CheckInEditRecord,
  CheckInRecord,
  CollegeAnnouncement,
  CollegeItem,
  CompetitionEntryItem,
  CompetitionItem,
  CompetitionScope,
  FriendshipItem,
  GroupItem,
  GroupPostItem,
  HabitItem,
  NotificationItem,
  NotificationPrefs,
  OfflineCheckInDraft,
  OrganiserRequestItem,
  PrivacyLevel,
  QuietHoursPrefs,
  RedemptionItem,
  ReportItem,
  RewardItem,
  RoutineItem,
  SmartSocialAlert,
  SubtaskItem,
  SupportTicketItem,
  TaskItem,
  TaskPriority,
  TaskStatus,
  UserPrivateInfo,
  UserProfile,
  UserSessionItem,
  VerificationSubmission,
  VerificationType,
  XpLedgerEntry,
} from './types/platform';
import {
  calculateHabitStreaks,
  clearOfflineQueueIds,
  evaluateCheckInStatus,
  generateICSExport,
  getOfflineQueue,
  saveOfflineCheckInDraft,
  todayDateKey,
} from './engines/trackingEngine';
import {
  awardActivityXpOnce,
  DAILY_XP_CAP,
  getDailyXpEarned,
  getHabitXpValue,
  getTaskXpValue,
  xpProgressInCurrentLevel,
} from './engines/gamificationEngine';
import { buildSmartSocialAlerts } from './engines/socialAlertEngine';
import {
  clearPendingChallengeLink,
  readPendingChallengeLink,
  savePendingChallengeLink,
} from './hooks/usePWAInstall';
import { StoryCardPayload } from './lib/storyCardGenerator';
import { hasCompletedAppPermissionsSetup } from './hooks/useMobilePermissions';
import { TodayView } from './components/TodayView';
import { TasksView } from './components/TasksView';
import { HabitFormPayload, HabitsRoutinesView } from './components/HabitsRoutinesView';
import { ChallengesView } from './components/ChallengesView';
import { SocialGroupsView } from './components/SocialGroupsView';
import { CampusLeaguesView } from './components/CampusLeaguesView';
import { RewardsQuestsView } from './components/RewardsQuestsView';
import { AnalyticsAiView } from './components/AnalyticsAiView';
import { AccountNotificationsView } from './components/AccountNotificationsView';
import { AdminModerationView } from './components/AdminModerationView';
import { OnboardingView, SignInView } from './components/AuthOnboardingView';
import { BrandLockup, BrandLogo } from './components/BrandLogo';
import { HomeWidgetView } from './components/HomeWidgetView';
import { MobilePermissionsView } from './components/MobilePermissionsView';
import { ShareAchievementModal } from './components/ShareAchievementModal';
import { UserAvatar } from './components/UserAvatar';

type NavTab =
  | 'today'
  | 'tasks'
  | 'habits'
  | 'challenges'
  | 'social'
  | 'campus'
  | 'rewards'
  | 'analytics'
  | 'notifications'
  | 'account'
  | 'admin';

const sanitizeId = (raw: string): string =>
  raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);

export default function App() {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('today');
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [permissionsWizardOpen, setPermissionsWizardOpen] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineQueue, setOfflineQueue] = useState<OfflineCheckInDraft[]>(() => getOfflineQueue());
  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<string | null>(null);

  // Core Engine Data State
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [habits, setHabits] = useState<HabitItem[]>([]);
  const [routines, setRoutines] = useState<RoutineItem[]>([]);
  const [checkins, setCheckins] = useState<CheckInRecord[]>([]);
  const [xpLedger, setXpLedger] = useState<XpLedgerEntry[]>([]);
  const [challenges, setChallenges] = useState<ChallengeItem[]>([]);
  const [participations, setParticipations] = useState<ChallengeParticipant[]>([]);
  const [publicStudents, setPublicStudents] = useState<UserProfile[]>([]);
  const [friendships, setFriendships] = useState<FriendshipItem[]>([]);
  const [groups, setGroups] = useState<GroupItem[]>([]);
  const [groupFeeds, setGroupFeeds] = useState<Record<string, GroupPostItem[]>>({});
  const [colleges, setColleges] = useState<CollegeItem[]>([]);
  const [announcements, setAnnouncements] = useState<CollegeAnnouncement[]>([]);
  const [organiserRequest, setOrganiserRequest] = useState<OrganiserRequestItem | null>(null);
  const [competitions, setCompetitions] = useState<CompetitionItem[]>([]);
  const [rewards, setRewards] = useState<RewardItem[]>([]);
  const [redemptions, setRedemptions] = useState<RedemptionItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [submissions, setSubmissions] = useState<VerificationSubmission[]>([]);
  const [peerSubmissions, setPeerSubmissions] = useState<VerificationSubmission[]>([]);
  const [challengeInvites, setChallengeInvites] = useState<ChallengeInviteItem[]>([]);
  const [sharedFriendHabits, setSharedFriendHabits] = useState<HabitItem[]>([]);
  const [competitionEntries, setCompetitionEntries] = useState<
    Record<string, CompetitionEntryItem[]>
  >({});
  const [sessions, setSessions] = useState<UserSessionItem[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicketItem[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [allOrganiserRequests, setAllOrganiserRequests] = useState<OrganiserRequestItem[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);

  // Viral Sharing, Widget Mode, Nudges & Animated XP State
  const [isWidgetMode, setIsWidgetMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('mode') === 'widget';
  });
  const [initialRoomChallengeId, setInitialRoomChallengeId] = useState<string | null>(null);
  const [roomParticipantsMap, setRoomParticipantsMap] = useState<
    Record<string, ChallengeParticipant[]>
  >({});
  const [challengeNudges, setChallengeNudges] = useState<ChallengeNudgeItem[]>([]);
  const [dismissedAlertIds, setDismissedAlertIds] = useState<string[]>([]);
  const [lastXpGain, setLastXpGain] = useState<{
    id: number;
    xp: number;
    coins: number;
    label: string;
  } | null>(null);
  const [shareStoryPayload, setShareStoryPayload] = useState<StoryCardPayload | null>(null);

  const [currentSessionId] = useState<string>(() => {
    const key = 'stridecampus_session_id';
    const existing = typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
    if (existing) return existing;
    const created = `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    if (typeof window !== 'undefined') window.localStorage.setItem(key, created);
    return created;
  });

  // Onboarding Form State
  const [obDisplayName, setObDisplayName] = useState('');
  const [obUsername, setObUsername] = useState('');
  const [obAvatarId, setObAvatarId] = useState('scholar_owl');
  const [obPhotoDataUrl, setObPhotoDataUrl] = useState('');
  const [obCollegeName, setObCollegeName] = useState('');
  const [obDepartment, setObDepartment] = useState('');
  const [obYear, setObYear] = useState('');
  const [obGoals, setObGoals] = useState('Deep study, Daily reading, Consistent coding');
  const [obPrivacy, setObPrivacy] = useState<PrivacyLevel>('private');
  const [obShowOnLeaderboard, setObShowOnLeaderboard] = useState(false);
  const [obAddStarter, setObAddStarter] = useState(true);
  const [obSubmitting, setObSubmitting] = useState(false);

  const showToast = useCallback((text: string, tone: 'info' | 'error' = 'info') => {
    setToast({ text, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!lastXpGain) return;
    const timer = window.setTimeout(() => setLastXpGain(null), 3200);
    return () => window.clearTimeout(timer);
  }, [lastXpGain]);

  // Capture WhatsApp/Challenge deep-link params & widget/tab URL params before auth redirects
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const chParam = params.get('challenge');
    const joinParam = params.get('join');
    const tabParam = params.get('tab');
    const modeParam = params.get('mode');
    if (modeParam === 'widget') {
      setIsWidgetMode(true);
    }
    if (tabParam && ['today', 'habits', 'tasks', 'challenges', 'social', 'campus', 'rewards', 'analytics', 'notifications', 'account'].includes(tabParam)) {
      setActiveTab(tabParam as NavTab);
    }
    if (chParam || joinParam) {
      savePendingChallengeLink({
        challengeId: chParam || undefined,
        joinCode: joinParam || undefined,
        capturedAt: new Date().toISOString(),
      });
    }
  }, []);

  // Monitor Online/Offline Status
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

  // Apply Accessibility & Theme Classes (dark-first default unless explicitly switched to light)
  useEffect(() => {
    const acc = privateInfo?.accessibility;
    const root = document.documentElement;
    let isDark = true;
    try {
      const savedTheme = localStorage.getItem('stridecampus_theme');
      if (savedTheme === 'light') isDark = false;
      else if (savedTheme === 'dark') isDark = true;
      else if (typeof acc?.darkMode === 'boolean') isDark = acc.darkMode;
    } catch {
      if (typeof acc?.darkMode === 'boolean') isDark = acc.darkMode;
    }

    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    if (acc?.largeText) {
      root.classList.add('text-scale-lg');
    } else {
      root.classList.remove('text-scale-lg');
    }
    if (acc?.highContrast) {
      root.classList.add('high-contrast');
    } else {
      root.classList.remove('high-contrast');
    }
  }, [privateInfo?.accessibility]);

  const isAdminUser = useMemo(() => {
    if (!firebaseUser?.email || !firebaseUser.emailVerified) return false;
    return firebaseUser.email.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase();
  }, [firebaseUser]);

  useEffect(() => {
    if (activeTab === 'admin' && !isAdminUser) {
      setActiveTab('today');
    }
  }, [activeTab, isAdminUser]);

  // Helper: Load group feed
  const loadGroupFeed = useCallback(async (groupId: string) => {
    try {
      const q = query(
        collection(db, 'groups', groupId, 'feed'),
        orderBy('createdAt', 'desc'),
        limit(30)
      );
      const snap = await getDocs(q);
      const posts: GroupPostItem[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<GroupPostItem, 'id'>),
      }));
      setGroupFeeds((prev) => ({ ...prev, [groupId]: posts }));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `groups/${groupId}/feed`);
    }
  }, []);

  // Master Workspace Loader
  const loadWorkspaceData = useCallback(
    async (user: FirebaseUser) => {
      setLoadingWorkspace(true);
      try {
        await testConnection();

        const userSnap = await getDoc(doc(db, 'users', user.uid));
        if (!userSnap.exists()) {
          const suggestedUser = (user.email?.split('@')[0] || user.uid.slice(0, 10))
            .toLowerCase()
            .replace(/[^a-z0-9_.]/g, '_');
          setObDisplayName(user.displayName || 'Student');
          setObUsername(suggestedUser.length >= 2 ? suggestedUser.slice(0, 24) : 'student_1');
          setProfile(null);
          setNeedsOnboarding(true);
          setLoadingWorkspace(false);
          return;
        }

        const loadedProfile = userSnap.data() as UserProfile;
        setProfile(loadedProfile);
        setNeedsOnboarding(false);
        if (!hasCompletedAppPermissionsSetup(loadedProfile.uid)) {
          setPermissionsWizardOpen(true);
        }

        const privSnap = await getDoc(doc(db, 'users', user.uid, 'private', 'info'));
        if (privSnap.exists()) {
          const privData = privSnap.data() as UserPrivateInfo;
          let hasExplicitThemeChoice = false;
          try {
            hasExplicitThemeChoice = localStorage.getItem('stridecampus_theme') !== null;
          } catch {
            hasExplicitThemeChoice = false;
          }
          if (!hasExplicitThemeChoice) {
            setPrivateInfo({
              ...privData,
              accessibility: {
                largeText: Boolean(privData.accessibility?.largeText),
                highContrast: Boolean(privData.accessibility?.highContrast),
                darkMode: true,
              },
            });
          } else {
            setPrivateInfo(privData);
          }
        }

        const adminFlag = Boolean(
          user.email &&
            user.emailVerified &&
            user.email.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase()
        );

        // Fetch collections bounded & aligned strictly with firestore.rules list rules
        const [
          tasksSnap,
          habitsSnap,
          routinesSnap,
          checkinsSnap,
          ledgerSnap,
          pubChallengesSnap,
          myChallengesSnap,
          partsSnap,
          pubStudentsSnap,
          friendsSnap,
          groupsSnap,
          collegesSnap,
          compsSnap,
          rewardsSnap,
          redemptionsSnap,
          notifsSnap,
          subsSnap,
          peerSubsSnap,
          invitesSnap,
          pubHabitsSnap,
          sessionsSnap,
          ticketsSnap,
          reportsSnap,
          inNudgesSnap,
          outNudgesSnap,
        ] = await Promise.all([
          getDocs(query(collection(db, 'tasks'), where('ownerId', '==', user.uid), limit(100))),
          getDocs(query(collection(db, 'habits'), where('ownerId', '==', user.uid), limit(100))),
          getDocs(query(collection(db, 'routines'), where('ownerId', '==', user.uid), limit(50))),
          getDocs(query(collection(db, 'checkins'), where('ownerId', '==', user.uid), limit(250))),
          getDocs(query(collection(db, 'xpLedger'), where('ownerId', '==', user.uid), limit(150))),
          getDocs(query(collection(db, 'challenges'), where('visibility', '==', 'public'), limit(60))),
          getDocs(query(collection(db, 'challenges'), where('creatorId', '==', user.uid), limit(30))),
          getDocs(
            query(collection(db, 'challengeParticipants'), where('userId', '==', user.uid), limit(60))
          ),
          getDocs(query(collection(db, 'users'), where('privacyLevel', '==', 'public'), limit(50))),
          getDocs(
            query(
              collection(db, 'friendships'),
              where('participants', 'array-contains', user.uid),
              limit(60)
            )
          ),
          getDocs(
            query(collection(db, 'groups'), where('memberIds', 'array-contains', user.uid), limit(30))
          ),
          adminFlag
            ? getDocs(query(collection(db, 'colleges'), limit(50)))
            : getDocs(query(collection(db, 'colleges'), where('verified', '==', true), limit(50))),
          getDocs(query(collection(db, 'competitions'), limit(40))),
          getDocs(query(collection(db, 'rewards'), limit(40))),
          adminFlag
            ? getDocs(query(collection(db, 'redemptions'), limit(80)))
            : getDocs(
                query(collection(db, 'redemptions'), where('userId', '==', user.uid), limit(50))
              ),
          getDocs(query(collection(db, 'notifications'), where('userId', '==', user.uid), limit(60))),
          adminFlag
            ? getDocs(query(collection(db, 'verificationSubmissions'), limit(80)))
            : getDocs(
                query(
                  collection(db, 'verificationSubmissions'),
                  where('userId', '==', user.uid),
                  limit(50)
                )
              ),
          getDocs(
            query(
              collection(db, 'verificationSubmissions'),
              where('verifierId', '==', user.uid),
              limit(30)
            )
          ),
          getDocs(
            query(
              collection(db, 'challengeInvites'),
              where('recipientId', '==', user.uid),
              limit(30)
            )
          ),
          getDocs(query(collection(db, 'habits'), where('privacy', '==', 'public'), limit(60))),
          getDocs(query(collection(db, 'users', user.uid, 'sessions'), limit(15))),
          adminFlag
            ? getDocs(query(collection(db, 'supportTickets'), limit(60)))
            : getDocs(
                query(collection(db, 'supportTickets'), where('userId', '==', user.uid), limit(30))
              ),
          adminFlag
            ? getDocs(query(collection(db, 'reports'), limit(80)))
            : getDocs(query(collection(db, 'reports'), where('reporterId', '==', user.uid), limit(50))),
          getDocs(
            query(
              collection(db, 'challengeNudges'),
              where('recipientId', '==', user.uid),
              limit(30)
            )
          ),
          getDocs(
            query(
              collection(db, 'challengeNudges'),
              where('senderId', '==', user.uid),
              limit(30)
            )
          ),
        ]);

        setTasks(tasksSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TaskItem, 'id'>) })));
        setHabits(habitsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HabitItem, 'id'>) })));
        setRoutines(
          routinesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RoutineItem, 'id'>) }))
        );
        setCheckins(
          checkinsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CheckInRecord, 'id'>) }))
        );
        setXpLedger(
          ledgerSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<XpLedgerEntry, 'id'>) }))
        );

        const chMap = new Map<string, ChallengeItem>();
        [...pubChallengesSnap.docs, ...myChallengesSnap.docs].forEach((d) => {
          chMap.set(d.id, { id: d.id, ...(d.data() as Omit<ChallengeItem, 'id'>) });
        });
        setChallenges(Array.from(chMap.values()));

        setParticipations(
          partsSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ChallengeParticipant, 'id'>),
          }))
        );
        setPublicStudents(pubStudentsSnap.docs.map((d) => d.data() as UserProfile));
        setFriendships(
          friendsSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<FriendshipItem, 'id'>),
          }))
        );
        const loadedGroups = groupsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<GroupItem, 'id'>),
        }));
        setGroups(loadedGroups);
        if (loadedGroups.length > 0) {
          void loadGroupFeed(loadedGroups[0].id);
        }

        const loadedColleges = collegesSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CollegeItem, 'id'>),
        }));
        setColleges(loadedColleges);

        if (loadedProfile.collegeId) {
          const [orgSnap, annSnap] = await Promise.all([
            getDoc(doc(db, 'colleges', loadedProfile.collegeId, 'organisers', user.uid)),
            getDocs(
              query(collection(db, 'colleges', loadedProfile.collegeId, 'announcements'), limit(30))
            ),
          ]);
          setOrganiserRequest(
            orgSnap.exists()
              ? { id: orgSnap.id, ...(orgSnap.data() as Omit<OrganiserRequestItem, 'id'>) }
              : null
          );
          setAnnouncements(
            annSnap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<CollegeAnnouncement, 'id'>),
            }))
          );
        } else {
          setOrganiserRequest(null);
          setAnnouncements([]);
        }

        setCompetitions(
          compsSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<CompetitionItem, 'id'>),
          }))
        );
        setRewards(
          rewardsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RewardItem, 'id'>) }))
        );
        setRedemptions(
          redemptionsSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<RedemptionItem, 'id'>),
          }))
        );
        setNotifications(
          notifsSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<NotificationItem, 'id'>),
          }))
        );
        setSubmissions(
          subsSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<VerificationSubmission, 'id'>),
          }))
        );
        setPeerSubmissions(
          peerSubsSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<VerificationSubmission, 'id'>),
          }))
        );
        setChallengeInvites(
          invitesSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ChallengeInviteItem, 'id'>),
          }))
        );
        setSharedFriendHabits(
          pubHabitsSnap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<HabitItem, 'id'>) }))
            .filter((h) => h.ownerId !== user.uid)
        );
        setSupportTickets(
          ticketsSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SupportTicketItem, 'id'>),
          }))
        );
        setReports(
          reportsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReportItem, 'id'>) }))
        );
        const nudgeMap = new Map<string, ChallengeNudgeItem>();
        [...inNudgesSnap.docs, ...outNudgesSnap.docs].forEach((d) => {
          nudgeMap.set(d.id, { id: d.id, ...(d.data() as Omit<ChallengeNudgeItem, 'id'>) });
        });
        setChallengeNudges(Array.from(nudgeMap.values()));

        // Register or touch active browser session cleanly
        const loadedSessions = sessionsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<UserSessionItem, 'id'>),
        }));
        const ua = typeof navigator !== 'undefined' ? navigator.userAgent : 'Web';
        const deviceLabel = /Mobile|Android|iPhone/i.test(ua) ? 'Mobile Browser' : 'Desktop Browser';
        const platform = /Mac/i.test(ua)
          ? 'macOS'
          : /Win/i.test(ua)
          ? 'Windows'
          : /Android/i.test(ua)
          ? 'Android'
          : /iPhone|iPad/i.test(ua)
          ? 'iOS'
          : 'Web';
        const existingCurSess = loadedSessions.find((s) => s.id === currentSessionId);
        if (!existingCurSess) {
          await setDoc(doc(db, 'users', user.uid, 'sessions', currentSessionId), {
            userId: user.uid,
            deviceLabel,
            platform,
            revoked: false,
            lastActiveAt: serverTimestamp(),
            createdAt: serverTimestamp(),
          });
          setSessions([
            {
              id: currentSessionId,
              userId: user.uid,
              deviceLabel,
              platform,
              revoked: false,
            },
            ...loadedSessions,
          ]);
        } else {
          setSessions(loadedSessions);
        }

        // Resolve deep-linked Challenge Room (?challenge= & ?join= saved across PWA install/sign-in)
        const pendingLink = readPendingChallengeLink();
        const urlParams =
          typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
        const targetChallengeId = urlParams?.get('challenge') || pendingLink?.challengeId;
        const targetJoinCode = urlParams?.get('join') || pendingLink?.joinCode;

        if (targetChallengeId || targetJoinCode) {
          let resolvedCh: ChallengeItem | null = null;
          if (targetChallengeId) {
            const byId = await getDoc(doc(db, 'challenges', targetChallengeId));
            if (byId.exists()) {
              resolvedCh = { id: byId.id, ...(byId.data() as Omit<ChallengeItem, 'id'>) };
            }
          }
          if (!resolvedCh && targetJoinCode) {
            const normalizedCode = targetJoinCode.trim().toUpperCase();
            const codeDoc = await getDoc(doc(db, 'challengeCodes', normalizedCode));
            const mappedChallengeId = codeDoc.exists()
              ? (codeDoc.data() as { challengeId?: string }).challengeId
              : undefined;
            const lookupId = mappedChallengeId || targetJoinCode;
            const chSnap = await getDoc(doc(db, 'challenges', lookupId));
            if (chSnap.exists()) {
              resolvedCh = {
                id: chSnap.id,
                ...(chSnap.data() as Omit<ChallengeItem, 'id'>),
              };
            }
          }
          if (resolvedCh) {
            const finalCh = resolvedCh;
            setChallenges((prev) =>
              prev.some((c) => c.id === finalCh.id) ? prev : [finalCh, ...prev]
            );
            setIsWidgetMode(false);
            setActiveTab('challenges');
            setInitialRoomChallengeId(finalCh.id);
          } else {
            setActiveTab('challenges');
          }
          clearPendingChallengeLink();
          if (typeof window !== 'undefined' && (urlParams?.has('challenge') || urlParams?.has('join'))) {
            const cleaned = new URL(window.location.href);
            cleaned.searchParams.delete('challenge');
            cleaned.searchParams.delete('join');
            window.history.replaceState({}, '', cleaned.toString());
          }
        }

        if (adminFlag) {
          const [logsSnap, usersSnap] = await Promise.all([
            getDocs(query(collection(db, 'auditLogs'), limit(80))),
            getDocs(query(collection(db, 'users'), limit(100))),
          ]);
          setAuditLogs(
            logsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogItem, 'id'>) }))
          );
          setAllUsers(usersSnap.docs.map((d) => d.data() as UserProfile));
          const orgList: OrganiserRequestItem[] = [];
          for (const col of loadedColleges) {
            const cOrgSnap = await getDocs(
              query(collection(db, 'colleges', col.id, 'organisers'), limit(30))
            );
            cOrgSnap.docs.forEach((d) => {
              orgList.push({ id: d.id, ...(d.data() as Omit<OrganiserRequestItem, 'id'>) });
            });
          }
          setAllOrganiserRequests(orgList);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, 'workspace/load');
      } finally {
        setLoadingWorkspace(false);
      }
    },
    [loadGroupFeed, currentSessionId]
  );

  // Firebase Auth Listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        if (user.emailVerified) {
          void loadWorkspaceData(user);
        } else {
          setProfile(null);
          setPrivateInfo(null);
          setNeedsOnboarding(false);
        }
      } else {
        setProfile(null);
        setPrivateInfo(null);
        setNeedsOnboarding(false);
      }
    });
    return unsub;
  }, [loadWorkspaceData]);

  // Helper: Send Notification Respecting Quiet Hours & Preferences (NOT-11, NOT-12)
  const createNotificationIfEnabled = useCallback(
    async (
      uid: string,
      category: NotificationItem['category'],
      title: string,
      body: string
    ) => {
      const prefs = privateInfo?.notificationPrefs;
      if (prefs) {
        if (category === 'achievement' && !prefs.achievements) return;
        if (category === 'challenge' && !prefs.challengeUpdates) return;
        if (category === 'community' && !prefs.communityAnnouncements) return;
      }
      const id = sanitizeId(`notif_${uid}_${Date.now()}`);
      try {
        await setDoc(doc(db, 'notifications', id), {
          userId: uid,
          category,
          title: title.slice(0, 140),
          body: body.slice(0, 400),
          read: false,
          createdAt: serverTimestamp(),
        });
        setNotifications((prev) => [
          { id, userId: uid, category, title, body, read: false },
          ...prev,
        ]);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `notifications/${id}`);
      }
    },
    [privateInfo?.notificationPrefs]
  );

  // Helper: Check & Unlock Badges (GAM-04, GAM-08)
  const evaluateBadges = useCallback(
    async (
      currentProfile: UserProfile,
      nextCheckins: CheckInRecord[],
      nextTasks: TaskItem[],
      nextParticipations: ChallengeParticipant[],
      didRunRoutine: boolean
    ) => {
      const earned = new Set(currentProfile.badges || []);
      const newlyEarned: string[] = [];

      if (
        !earned.has('first_step') &&
        nextCheckins.some((c) => c.status === 'completed' || c.status === 'partial')
      ) {
        newlyEarned.push('first_step');
      }
      if (
        !earned.has('task_finisher') &&
        nextTasks.filter((t) => t.status === 'completed').length >= 3
      ) {
        newlyEarned.push('task_finisher');
      }
      if (!earned.has('routine_builder') && didRunRoutine) {
        newlyEarned.push('routine_builder');
      }
      if (!earned.has('streak_7') && (currentProfile.streakBest || 0) >= 7) {
        newlyEarned.push('streak_7');
      }
      if (!earned.has('streak_30') && (currentProfile.streakBest || 0) >= 30) {
        newlyEarned.push('streak_30');
      }
      if (!earned.has('challenge_runner') && nextParticipations.length >= 1) {
        newlyEarned.push('challenge_runner');
      }
      if (
        !earned.has('challenge_finisher') &&
        nextParticipations.some((p) => p.completed)
      ) {
        newlyEarned.push('challenge_finisher');
      }
      if (!earned.has('season_spring') && (currentProfile.xp || 0) >= 300) {
        newlyEarned.push('season_spring');
      }

      if (newlyEarned.length === 0) return;

      const updatedBadges = [...(currentProfile.badges || []), ...newlyEarned];
      try {
        await updateDoc(doc(db, 'users', currentProfile.uid), {
          badges: updatedBadges,
          updatedAt: serverTimestamp(),
        });
        setProfile((p) => (p ? { ...p, badges: updatedBadges } : p));
        for (const badgeId of newlyEarned) {
          const def = BADGE_CATALOG.find((b) => b.id === badgeId);
          if (def) {
            await createNotificationIfEnabled(
              currentProfile.uid,
              'achievement',
              `Badge Unlocked: ${def.title}`,
              def.criteria
            );
          }
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${currentProfile.uid}`);
      }
    },
    [createNotificationIfEnabled]
  );

  // Onboarding Submit (ACC-01..ACC-09)
  const handleCompleteOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setObSubmitting(true);
    const uid = firebaseUser.uid;
    const cleanUsername = obUsername
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_.]/g, '_')
      .slice(0, 30);
    const goalsList = obGoals
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);
    const role =
      (firebaseUser.email || '').toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase() &&
      firebaseUser.emailVerified
        ? 'admin'
        : 'student';

    try {
      const profilePayload: UserProfile = {
        uid,
        username: cleanUsername.length >= 2 ? cleanUsername : `student_${uid.slice(0, 6)}`,
        displayName: obDisplayName.trim() || 'Student',
        avatarId: obAvatarId,
        ...(obPhotoDataUrl ? { photoDataUrl: obPhotoDataUrl } : {}),
        avatarFrame: 'none',
        ...(obCollegeName.trim() ? { collegeName: obCollegeName.trim() } : {}),
        ...(obDepartment.trim() ? { department: obDepartment.trim() } : {}),
        ...(obYear.trim() ? { year: obYear.trim() } : {}),
        goals: goalsList,
        privacyLevel: obPrivacy,
        showOnLeaderboard: obShowOnLeaderboard,
        role,
        xp: 0,
        weeklyXp: 0,
        monthlyXp: 0,
        level: 1,
        coins: 0,
        streakBest: 0,
        unlockedItems: [],
        badges: [],
      };

      await setDoc(doc(db, 'users', uid), {
        ...profilePayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'users', uid, 'private', 'info'), {
        uid,
        email: firebaseUser.email || '',
        accountStatus: 'active',
        accessibility: {
          largeText: false,
          highContrast: false,
          darkMode:
            typeof window !== 'undefined'
              ? window.localStorage.getItem('stridecampus_theme') !== 'light'
              : true,
        },
        notificationPrefs: {
          habitReminders: true,
          taskDeadlines: true,
          routineReminders: true,
          challengeUpdates: true,
          socialAlerts: true,
          communityAnnouncements: true,
          achievements: true,
        },
        quietHours: { enabled: false, startHour: '22:00', endHour: '07:00' },
        updatedAt: serverTimestamp(),
      });

      const today = todayDateKey();

      if (obAddStarter) {
        // Starter 1-time tasks
        const t1Id = sanitizeId(`task_${uid}_starter1`);
        const t2Id = sanitizeId(`task_${uid}_starter2`);
        await Promise.all([
          setDoc(doc(db, 'tasks', t1Id), {
            ownerId: uid,
            title: 'Submit Mathematics Assignment',
            description: 'Review integration problems and upload PDF before deadline.',
            dueDate: today,
            priority: 'high',
            category: 'study',
            status: 'pending',
            subtasks: [
              { id: 's1', title: 'Complete exercise set A', done: false },
              { id: 's2', title: 'Export clean PDF', done: false },
            ],
            reminderEnabled: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
          setDoc(doc(db, 'tasks', t2Id), {
            ownerId: uid,
            title: 'Organise semester lecture notes',
            dueDate: today,
            priority: 'medium',
            category: 'personal',
            status: 'pending',
            reminderEnabled: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
        ]);

        // Starter measurable habits (with explicit targets & units per Rule #2)
        const h1Id = sanitizeId(`habit_${uid}_reading`);
        const h2Id = sanitizeId(`habit_${uid}_coding`);
        const h3Id = sanitizeId(`habit_${uid}_fitness`);
        await Promise.all([
          setDoc(doc(db, 'habits', h1Id), {
            ownerId: uid,
            title: 'Academic Reading',
            category: 'reading',
            habitMode: 'build',
            scheduleType: 'daily',
            targetValue: 20,
            unit: 'pages',
            minCompletion: 5,
            difficulty: 'medium',
            privacy: 'private',
            status: 'active',
            currentStreak: 0,
            bestStreak: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
          setDoc(doc(db, 'habits', h2Id), {
            ownerId: uid,
            title: 'Solve Programming Questions',
            category: 'coding',
            habitMode: 'build',
            scheduleType: 'daily',
            targetValue: 3,
            unit: 'questions',
            minCompletion: 1,
            difficulty: 'hard',
            privacy: 'private',
            status: 'active',
            currentStreak: 0,
            bestStreak: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
          setDoc(doc(db, 'habits', h3Id), {
            ownerId: uid,
            title: 'Campus Walk or Exercise',
            category: 'health',
            habitMode: 'build',
            scheduleType: 'flexible_weekly',
            weeklyTarget: 3,
            targetValue: 30,
            unit: 'minutes',
            minCompletion: 10,
            difficulty: 'easy',
            privacy: 'private',
            status: 'active',
            currentStreak: 0,
            bestStreak: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
        ]);

        // Starter routine
        const rId = sanitizeId(`routine_${uid}_morning`);
        await setDoc(doc(db, 'routines', rId), {
          ownerId: uid,
          title: 'Morning Focus Sequence',
          habitIds: [h1Id, h2Id],
          reminderTime: '07:30',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        // Starter public student challenge
        const chId = sanitizeId(`chl_${uid}_7day_reading`);
        await setDoc(doc(db, 'challenges', chId), {
          creatorId: uid,
          creatorRole: role === 'admin' ? 'platform' : 'student',
          title: '7-Day Consistent Reading Sprint',
          description: 'Read at least 15 minutes or 10 pages every day for 7 days.',
          category: 'reading',
          targetValue: 7,
          unit: 'sessions',
          durationDays: 7,
          startDate: today,
          visibility: 'public',
          maxParticipants: 200,
          verificationType: 'self',
          rulesSummary: 'One verified session per day. No duplicate logging.',
          status: 'active',
          participantCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      // If admin is onboarding, also provision starter verified college & virtual rewards
      if (role === 'admin') {
        const colId = 'col_national_tech';
        const colSnap = await getDoc(doc(db, 'colleges', colId));
        if (!colSnap.exists()) {
          await setDoc(doc(db, 'colleges', colId), {
            name: 'National Institute of Technology',
            city: 'Campus Central',
            domain: 'nit.edu',
            verified: true,
            memberCount: 1,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        const rw1Id = 'rw_avatar_theme_indigo';
        const rw1Snap = await getDoc(doc(db, 'rewards', rw1Id));
        if (!rw1Snap.exists()) {
          await Promise.all([
            setDoc(doc(db, 'rewards', rw1Id), {
              title: 'Indigo Academic Crest Frame',
              description: 'Unlockable digital badge crest for your student profile.',
              type: 'virtual_item',
              costCoins: 40,
              fulfilmentConfirmed: true,
              active: true,
              createdAt: serverTimestamp(),
            }),
            setDoc(doc(db, 'rewards', 'rw_avatar_pack_legends'), {
              title: 'Campus Focus Pack',
              description: 'Virtual milestone title and custom avatar emblem.',
              type: 'avatar_pack',
              costCoins: 75,
              fulfilmentConfirmed: true,
              active: true,
              createdAt: serverTimestamp(),
            }),
          ]);
        }
      }

      await loadWorkspaceData(firebaseUser);
      showToast('Welcome to StrideCampus! Your student workspace is ready.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${uid}`);
    } finally {
      setObSubmitting(false);
    }
  };

  // --- Engine 2: Tasks Handlers (TSK-01..TSK-12) ---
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
    if (!profile) return;
    const id = sanitizeId(`task_${profile.uid}_${Date.now()}`);
    try {
      await setDoc(doc(db, 'tasks', id), {
        ownerId: profile.uid,
        title: payload.title,
        ...(payload.description ? { description: payload.description } : {}),
        ...(payload.dueDate ? { dueDate: payload.dueDate } : {}),
        ...(payload.dueTime ? { dueTime: payload.dueTime } : {}),
        priority: payload.priority,
        category: payload.category,
        status: 'pending',
        ...(payload.subtasks.length > 0 ? { subtasks: payload.subtasks } : {}),
        reminderEnabled: payload.reminderEnabled,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const newTask: TaskItem = {
        id,
        ownerId: profile.uid,
        title: payload.title,
        description: payload.description || undefined,
        dueDate: payload.dueDate || undefined,
        dueTime: payload.dueTime || undefined,
        priority: payload.priority,
        category: payload.category,
        status: 'pending',
        subtasks: payload.subtasks.length > 0 ? payload.subtasks : undefined,
        reminderEnabled: payload.reminderEnabled,
      };
      setTasks((prev) => [newTask, ...prev]);
      showToast('One-time task created.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `tasks/${id}`);
    }
  };

  const handleToggleTask = async (task: TaskItem) => {
    if (!profile) return;
    const nextStatus: TaskStatus = task.status === 'completed' ? 'pending' : 'completed';
    const completedAt = nextStatus === 'completed' ? new Date().toISOString() : '';
    try {
      await updateDoc(doc(db, 'tasks', task.id), {
        status: nextStatus,
        completedAt,
        updatedAt: serverTimestamp(),
      });
      const nextTasks = tasks.map((t) =>
        t.id === task.id ? { ...t, status: nextStatus, completedAt } : t
      );
      setTasks(nextTasks);

      if (nextStatus === 'completed') {
        const today = todayDateKey();
        const dailyUsed = getDailyXpEarned(xpLedger, today);
        const rawXp = getTaskXpValue(task.priority);
        const res = await awardActivityXpOnce({
          uid: profile.uid,
          sourceType: 'task_complete',
          sourceId: task.id,
          rawXp,
          rawCoins: 5,
          reason: `Completed task: ${task.title}`,
          dateKey: today,
          currentXp: profile.xp,
          currentCoins: profile.coins,
          dailyXpUsed: dailyUsed,
        });
        if (res.awarded) {
          setProfile((p) =>
            p
              ? {
                  ...p,
                  xp: res.nextXp ?? p.xp + res.xpDelta,
                  weeklyXp: res.nextWeeklyXp ?? (p.weeklyXp || 0) + res.xpDelta,
                  monthlyXp: res.nextMonthlyXp ?? (p.monthlyXp || 0) + res.xpDelta,
                  coins: res.nextCoins ?? p.coins + res.coinsDelta,
                  level: res.nextLevel ?? Math.floor((p.xp + res.xpDelta) / 150) + 1,
                }
              : p
          );
          setXpLedger((prev) => [
            {
              id: sanitizeId(`${profile.uid}_task_complete_${task.id}`),
              ownerId: profile.uid,
              sourceType: 'task_complete',
              sourceId: task.id,
              xpDelta: res.xpDelta,
              coinsDelta: res.coinsDelta,
              reason: `Completed task: ${task.title}`,
              dateKey: today,
            },
            ...prev,
          ]);
          setLastXpGain({ id: Date.now(), xp: res.xpDelta, coins: res.coinsDelta, label: task.title });
          showToast(`Task completed · +${res.xpDelta} XP & +${res.coinsDelta} coins`);
        } else {
          showToast('Task marked completed.');
        }
        await evaluateBadges(profile, checkins, nextTasks, participations, false);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tasks/${task.id}`);
    }
  };

  const handleToggleSubtask = async (task: TaskItem, subtaskId: string) => {
    const updatedSubs = (task.subtasks || []).map((s) =>
      s.id === subtaskId ? { ...s, done: !s.done } : s
    );
    try {
      await updateDoc(doc(db, 'tasks', task.id), {
        subtasks: updatedSubs,
        updatedAt: serverTimestamp(),
      });
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, subtasks: updatedSubs } : t))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tasks/${task.id}`);
    }
  };

  const handleRescheduleTask = async (task: TaskItem, newDate: string) => {
    const nextHistory = [
      ...(task.history || []),
      { at: new Date().toISOString(), action: `Rescheduled to ${newDate}` },
    ].slice(-20);
    try {
      await updateDoc(doc(db, 'tasks', task.id), {
        dueDate: newDate,
        history: nextHistory,
        updatedAt: serverTimestamp(),
      });
      setTasks((prev) =>
        prev.map((t) =>
          t.id === task.id ? { ...t, dueDate: newDate, history: nextHistory } : t
        )
      );
      showToast(`Task rescheduled to ${newDate}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tasks/${task.id}`);
    }
  };

  const handleUpdateTask = async (
    task: TaskItem,
    updates: {
      title: string;
      description: string;
      dueDate: string;
      dueTime: string;
      priority: TaskPriority;
      category: string;
      subtasks: SubtaskItem[];
      reminderEnabled: boolean;
    }
  ) => {
    const nextHistory = [
      ...(task.history || []),
      { at: new Date().toISOString(), action: `Edited task details` },
    ].slice(-20);
    try {
      await updateDoc(doc(db, 'tasks', task.id), {
        title: updates.title,
        description: updates.description,
        dueDate: updates.dueDate,
        dueTime: updates.dueTime,
        priority: updates.priority,
        category: updates.category,
        subtasks: updates.subtasks,
        reminderEnabled: updates.reminderEnabled,
        history: nextHistory,
        updatedAt: serverTimestamp(),
      });
      setTasks((prev) =>
        prev.map((t) =>
          t.id === task.id
            ? {
                ...t,
                title: updates.title,
                description: updates.description || undefined,
                dueDate: updates.dueDate || undefined,
                dueTime: updates.dueTime || undefined,
                priority: updates.priority,
                category: updates.category,
                subtasks: updates.subtasks,
                reminderEnabled: updates.reminderEnabled,
                history: nextHistory,
              }
            : t
        )
      );
      showToast('Task updated.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tasks/${task.id}`);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      await deleteDoc(doc(db, 'tasks', taskId));
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      showToast('Task removed.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `tasks/${taskId}`);
    }
  };

  // --- Engine 2: Habits, Check-Ins & Routines (HAB-01..20, TRK-01..17) ---
  const handleCreateHabit = async (payload: HabitFormPayload) => {
    if (!profile) return;
    const id = sanitizeId(`habit_${profile.uid}_${Date.now()}`);
    const docBody = {
      ownerId: profile.uid,
      title: payload.title,
      category: payload.category,
      habitMode: payload.habitMode,
      scheduleType: payload.scheduleType,
      ...(payload.scheduleType === 'selected_days' ? { selectedDays: payload.selectedDays } : {}),
      ...(payload.scheduleType === 'flexible_weekly' ? { weeklyTarget: payload.weeklyTarget } : {}),
      ...(payload.startDate ? { startDate: payload.startDate } : {}),
      ...(payload.endDate ? { endDate: payload.endDate } : {}),
      targetValue: payload.targetValue,
      unit: payload.unit,
      minCompletion: payload.minCompletion,
      difficulty: payload.difficulty,
      priority: payload.priority,
      ...(payload.reminderTime ? { reminderTime: payload.reminderTime } : {}),
      privacy: payload.privacy,
      status: 'active' as const,
      ...(payload.stackedAfterId ? { stackedAfterId: payload.stackedAfterId } : {}),
      currentStreak: 0,
      bestStreak: 0,
    };

    try {
      await setDoc(doc(db, 'habits', id), {
        ...docBody,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setHabits((prev) => [{ id, ...docBody }, ...prev]);
      showToast('Habit saved with explicit measurable target.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `habits/${id}`);
    }
  };

  const handleUpdateHabit = async (habit: HabitItem, payload: HabitFormPayload) => {
    try {
      await updateDoc(doc(db, 'habits', habit.id), {
        title: payload.title,
        category: payload.category,
        habitMode: payload.habitMode,
        scheduleType: payload.scheduleType,
        selectedDays: payload.scheduleType === 'selected_days' ? payload.selectedDays : [],
        weeklyTarget: payload.scheduleType === 'flexible_weekly' ? payload.weeklyTarget : 3,
        startDate: payload.startDate || '',
        endDate: payload.endDate || '',
        targetValue: payload.targetValue,
        unit: payload.unit,
        minCompletion: payload.minCompletion,
        difficulty: payload.difficulty,
        priority: payload.priority,
        reminderTime: payload.reminderTime || '',
        privacy: payload.privacy,
        stackedAfterId: payload.stackedAfterId || '',
        updatedAt: serverTimestamp(),
      });
      setHabits((prev) =>
        prev.map((h) =>
          h.id === habit.id
            ? {
                ...h,
                ...payload,
                selectedDays:
                  payload.scheduleType === 'selected_days' ? payload.selectedDays : undefined,
                weeklyTarget:
                  payload.scheduleType === 'flexible_weekly' ? payload.weeklyTarget : undefined,
              }
            : h
        )
      );
      showToast('Habit updated.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `habits/${habit.id}`);
    }
  };

  const handleUpdateHabitStatus = async (
    habitId: string,
    status: 'active' | 'paused' | 'archived'
  ) => {
    try {
      await updateDoc(doc(db, 'habits', habitId), {
        status,
        updatedAt: serverTimestamp(),
      });
      setHabits((prev) => prev.map((h) => (h.id === habitId ? { ...h, status } : h)));
      showToast(`Habit ${status}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `habits/${habitId}`);
    }
  };

  const handleDeleteHabit = async (habitId: string) => {
    try {
      await deleteDoc(doc(db, 'habits', habitId));
      setHabits((prev) => prev.filter((h) => h.id !== habitId));
      showToast('Habit deleted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `habits/${habitId}`);
    }
  };

  const handleCreateRoutine = async (title: string, habitIds: string[], reminderTime: string) => {
    if (!profile) return;
    const id = sanitizeId(`routine_${profile.uid}_${Date.now()}`);
    try {
      await setDoc(doc(db, 'routines', id), {
        ownerId: profile.uid,
        title,
        habitIds,
        ...(reminderTime ? { reminderTime } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setRoutines((prev) => [
        { id, ownerId: profile.uid, title, habitIds, reminderTime },
        ...prev,
      ]);
      showToast('Habit routine created.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `routines/${id}`);
    }
  };

  const handleUpdateRoutineOrder = async (routine: RoutineItem, nextHabitIds: string[]) => {
    try {
      await updateDoc(doc(db, 'routines', routine.id), {
        habitIds: nextHabitIds,
        updatedAt: serverTimestamp(),
      });
      setRoutines((prev) =>
        prev.map((r) => (r.id === routine.id ? { ...r, habitIds: nextHabitIds } : r))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `routines/${routine.id}`);
    }
  };

  const handleUpdateRoutine = async (
    routine: RoutineItem,
    updates: { title: string; habitIds: string[]; reminderTime: string }
  ) => {
    try {
      await updateDoc(doc(db, 'routines', routine.id), {
        title: updates.title,
        habitIds: updates.habitIds,
        reminderTime: updates.reminderTime,
        updatedAt: serverTimestamp(),
      });
      setRoutines((prev) =>
        prev.map((r) => (r.id === routine.id ? { ...r, ...updates } : r))
      );
      showToast('Routine updated.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `routines/${routine.id}`);
    }
  };

  const handleDeleteRoutine = async (routineId: string) => {
    try {
      await deleteDoc(doc(db, 'routines', routineId));
      setRoutines((prev) => prev.filter((r) => r.id !== routineId));
      showToast('Routine deleted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `routines/${routineId}`);
    }
  };

  const performHabitCheckIn = useCallback(
    async (
      habit: HabitItem,
      value: number,
      dateKey: string,
      isRest = false,
      source: CheckInRecord['source'] = 'manual'
    ): Promise<boolean> => {
      if (!profile) return false;
      const status = isRest ? 'rest' : evaluateCheckInStatus(habit, value);
      const checkinId = sanitizeId(`${profile.uid}_${habit.id}_${dateKey}`);

      // Rule #14: Save locally when offline for duplicate-safe sync later
      if (!navigator.onLine) {
        const nextQ = saveOfflineCheckInDraft({
          id: checkinId,
          ownerId: profile.uid,
          habitId: habit.id,
          habitTitle: habit.title,
          dateKey,
          value,
          unit: habit.unit,
          status,
          queuedAt: new Date().toISOString(),
        });
        setOfflineQueue(nextQ);
        showToast('Saved offline. Check-in will sync cleanly when connection returns.');
        return true;
      }

      const ref = doc(db, 'checkins', checkinId);
      let existingSnap;
      try {
        existingSnap = await getDoc(ref);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `checkins/${checkinId}`);
      }

      let updatedRecord: CheckInRecord;

      if (existingSnap.exists()) {
        const prev = existingSnap.data() as CheckInRecord;
        const editEntry: CheckInEditRecord = {
          editedAt: new Date().toISOString(),
          prevValue: prev.value,
          newValue: value,
          prevStatus: prev.status,
          newStatus: status,
        };
        const nextEditHistory = [...(prev.editHistory || []), editEntry].slice(-20);

        try {
          await updateDoc(ref, {
            status,
            value,
            xpAwarded: typeof prev.xpAwarded === 'number' ? prev.xpAwarded : 0,
            editHistory: nextEditHistory,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `checkins/${checkinId}`);
        }
        updatedRecord = {
          ...prev,
          id: checkinId,
          status,
          value,
          editHistory: nextEditHistory,
        };
        showToast(`Updated check-in for ${habit.title} (edit recorded in history).`);
      } else {
        try {
          await setDoc(ref, {
            ownerId: profile.uid,
            habitId: habit.id,
            dateKey,
            status,
            value,
            unit: habit.unit,
            source,
            xpAwarded: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `checkins/${checkinId}`);
        }

        let awardedXp = 0;
        if (status === 'completed' || status === 'partial') {
          const today = todayDateKey();
          const dailyUsed = getDailyXpEarned(xpLedger, today);
          const rawXp = getHabitXpValue(habit.difficulty, status === 'partial');
          const rawCoins = status === 'completed' ? 8 : 4;

          const xpRes = await awardActivityXpOnce({
            uid: profile.uid,
            sourceType: 'habit_checkin',
            sourceId: checkinId,
            rawXp,
            rawCoins,
            reason: `${habit.title} (${value} ${habit.unit})`,
            dateKey: today,
            currentXp: profile.xp || 0,
            currentCoins: profile.coins || 0,
            dailyXpUsed: dailyUsed,
          });
          if (xpRes.awarded) {
            awardedXp = xpRes.xpDelta;
            try {
              await updateDoc(ref, {
                xpAwarded: awardedXp,
                updatedAt: serverTimestamp(),
              });
            } catch (err) {
              handleFirestoreError(err, OperationType.UPDATE, `checkins/${checkinId}`);
            }
            setProfile((p) =>
              p
                ? {
                    ...p,
                    xp: xpRes.nextXp ?? (p.xp || 0) + xpRes.xpDelta,
                    weeklyXp: xpRes.nextWeeklyXp ?? (p.weeklyXp || 0) + xpRes.xpDelta,
                    monthlyXp: xpRes.nextMonthlyXp ?? (p.monthlyXp || 0) + xpRes.xpDelta,
                    coins: xpRes.nextCoins ?? (p.coins || 0) + xpRes.coinsDelta,
                    level: xpRes.nextLevel ?? Math.floor(((p.xp || 0) + xpRes.xpDelta) / 150) + 1,
                  }
                : p
            );
            setXpLedger((prev) => [
              {
                id: sanitizeId(`${profile.uid}_habit_checkin_${checkinId}`),
                ownerId: profile.uid,
                sourceType: 'habit_checkin',
                sourceId: checkinId,
                xpDelta: xpRes.xpDelta,
                coinsDelta: xpRes.coinsDelta,
                reason: `${habit.title} (${value} ${habit.unit})`,
                dateKey: today,
              },
              ...prev,
            ]);
            setLastXpGain({
              id: Date.now(),
              xp: xpRes.xpDelta,
              coins: xpRes.coinsDelta,
              label: habit.title,
            });
            showToast(`${habit.title} logged · +${xpRes.xpDelta} XP & +${xpRes.coinsDelta} coins`);
          } else {
            showToast(`${habit.title} logged (daily XP cap ${DAILY_XP_CAP} reached).`);
          }
        } else if (status === 'rest') {
          showToast(`Planned rest day recorded for ${habit.title}. Streak protected.`);
        }

        updatedRecord = {
          id: checkinId,
          ownerId: profile.uid,
          habitId: habit.id,
          dateKey,
          status,
          value,
          unit: habit.unit,
          source,
          xpAwarded: awardedXp,
        };
      }

      const nextCheckins = [
        ...checkins.filter((c) => c.id !== checkinId),
        updatedRecord,
      ];
      setCheckins(nextCheckins);

      // Rule #11: Recompute streaks protecting rest and unscheduled days
      const habitCheckins = nextCheckins.filter((c) => c.habitId === habit.id);
      const { currentStreak, bestStreak } = calculateHabitStreaks(habit, habitCheckins);
      try {
        await updateDoc(doc(db, 'habits', habit.id), {
          currentStreak,
          bestStreak,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `habits/${habit.id}`);
      }
      setHabits((prev) =>
        prev.map((h) => (h.id === habit.id ? { ...h, currentStreak, bestStreak } : h))
      );

      let updatedProfile = profile;
      if (bestStreak > (profile.streakBest || 0)) {
        try {
          await updateDoc(doc(db, 'users', profile.uid), {
            streakBest: bestStreak,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${profile.uid}`);
        }
        updatedProfile = { ...profile, streakBest: bestStreak };
        setProfile(updatedProfile);
      }

      if (
        (status === 'completed' || status === 'partial') &&
        [7, 14, 21, 30, 50, 100].includes(currentStreak) &&
        currentStreak > (habit.currentStreak || 0)
      ) {
        setShareStoryPayload({
          kind: 'streak',
          title: `${currentStreak}-Day ${habit.title} Streak`,
          subtitle: 'Habit Milestone Unlocked',
          statLabel: 'CONSISTENT DAYS',
          statValue: `${currentStreak} DAYS`,
          footerLabel: 'Keep building daily habits on StrideCampus',
          displayName: updatedProfile.displayName,
          username: updatedProfile.username,
          collegeName: updatedProfile.collegeName,
          avatarId: updatedProfile.avatarId,
          photoDataUrl: updatedProfile.photoDataUrl,
          level: updatedProfile.level,
          xp: updatedProfile.xp,
          inviteUrl: typeof window !== 'undefined' ? window.location.origin : '',
        });
      }

      await evaluateBadges(
        updatedProfile,
        nextCheckins,
        tasks,
        participations,
        source === 'routine'
      );
      return true;
    },
    [profile, xpLedger, checkins, tasks, participations, evaluateBadges, showToast]
  );

  const handleLogHabit = async (
    habit: HabitItem,
    value: number,
    dateKey: string,
    isRest = false
  ) => {
    await performHabitCheckIn(habit, value, dateKey, isRest, 'manual');
  };

  // Rule #3: Completing a routine never creates duplicate habit completions
  const handleRunRoutine = async (routine: RoutineItem) => {
    if (!profile) return;
    const today = todayDateKey();
    let loggedCount = 0;
    for (const hid of routine.habitIds) {
      const habit = habits.find((h) => h.id === hid);
      if (!habit || habit.status !== 'active') continue;
      const existingToday = checkins.find(
        (c) => c.habitId === hid && c.dateKey === today && (c.status === 'completed' || c.status === 'partial')
      );
      if (existingToday) continue; // Skip already logged habits!
      await performHabitCheckIn(habit, habit.targetValue, today, false, 'routine');
      loggedCount += 1;
    }
    if (loggedCount === 0) {
      showToast('All steps in this routine were already completed today.');
    }
  };

  // Rule #14: Sync Offline Queue safely
  const handleSyncOfflineQueue = async () => {
    if (!navigator.onLine || offlineQueue.length === 0) return;
    const syncedIds: string[] = [];
    let failedCount = 0;
    try {
      for (const draft of offlineQueue) {
        const habit = habits.find((h) => h.id === draft.habitId);
        if (!habit) {
          syncedIds.push(draft.id);
          continue;
        }
        try {
          const ok = await performHabitCheckIn(
            habit,
            draft.value,
            draft.dateKey,
            draft.status === 'rest',
            'offline_sync'
          );
          if (ok) {
            syncedIds.push(draft.id);
          } else {
            failedCount += 1;
          }
        } catch {
          failedCount += 1;
        }
      }
      if (syncedIds.length > 0 && failedCount === 0) {
        showToast(`Synchronised ${syncedIds.length} offline check-in(s) safely.`);
      } else if (syncedIds.length > 0 && failedCount > 0) {
        showToast(
          `Synchronised ${syncedIds.length} offline check-in(s); ${failedCount} remain queued.`,
          'error'
        );
      } else if (failedCount > 0) {
        showToast('Unable to synchronise offline check-ins. Will retry when ready.', 'error');
      }
    } finally {
      if (syncedIds.length > 0) {
        setOfflineQueue(clearOfflineQueueIds(syncedIds));
      }
    }
  };

  // --- Engine 3: Challenges & Verification (CHL-01..22, VER-01..11) ---
  const handleCreateChallenge = async (payload: {
    title: string;
    description: string;
    category: string;
    targetValue: number;
    unit: string;
    durationDays: number;
    visibility: 'public' | 'private';
    verificationType: VerificationType;
    rulesSummary: string;
    creatorRole: ChallengeCreatorRole;
    maxParticipants: number;
    featured?: boolean;
    seasonTag?: string;
  }) => {
    if (!profile) return;
    const id = sanitizeId(`chl_${profile.uid}_${Date.now()}`);
    const inviteCode =
      payload.visibility === 'private'
        ? `SC${Math.random().toString(36).slice(2, 7).toUpperCase()}`
        : undefined;
    const today = todayDateKey();

    const docBody = {
      creatorId: profile.uid,
      creatorRole: payload.creatorRole,
      title: payload.title,
      ...(payload.description ? { description: payload.description } : {}),
      category: payload.category,
      targetValue: payload.targetValue,
      unit: payload.unit,
      durationDays: payload.durationDays,
      startDate: today,
      visibility: payload.visibility,
      ...(inviteCode ? { inviteCode } : {}),
      maxParticipants: payload.maxParticipants,
      verificationType: payload.verificationType,
      rulesSummary: payload.rulesSummary,
      ...(payload.creatorRole === 'organiser' && profile.collegeId
        ? { collegeId: profile.collegeId }
        : {}),
      ...(payload.featured ? { featured: true } : {}),
      ...(payload.seasonTag ? { seasonTag: payload.seasonTag } : {}),
      status: 'active' as const,
      participantCount: 0,
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'challenges', id), {
        ...docBody,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (inviteCode) {
        batch.set(doc(db, 'challengeCodes', inviteCode), {
          challengeId: id,
          creatorId: profile.uid,
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
      setChallenges((prev) => [{ id, ...docBody }, ...prev]);
      showToast('Challenge published.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `challenges/${id}`);
    }
  };

  const handleJoinChallenge = async (ch: ChallengeItem) => {
    if (!profile) return;
    const partId = sanitizeId(`${ch.id}_${profile.uid}`);
    const chRef = doc(db, 'challenges', ch.id);
    const partRef = doc(db, 'challengeParticipants', partId);

    try {
      const outcome = await runTransaction(db, async (tx) => {
        const [partSnap, chSnap] = await Promise.all([tx.get(partRef), tx.get(chRef)]);
        if (partSnap.exists()) {
          return { joined: false as const, reason: 'already_joined' as const };
        }
        if (!chSnap.exists()) {
          return { joined: false as const, reason: 'not_found' as const };
        }
        const chData = chSnap.data() as ChallengeItem;
        if (chData.status === 'flagged') {
          return { joined: false as const, reason: 'flagged' as const };
        }
        const currentCount = Number(chData.participantCount || 0);
        const maxParticipants = Number(chData.maxParticipants || 10000);
        if (currentCount >= maxParticipants) {
          return { joined: false as const, reason: 'full' as const };
        }

        tx.set(partRef, {
          challengeId: ch.id,
          userId: profile.uid,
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
        return { joined: true as const, nextCount: currentCount + 1 };
      });

      if (!outcome.joined) {
        if (outcome.reason === 'already_joined') {
          showToast('You have already joined this challenge.');
        } else if (outcome.reason === 'full') {
          showToast('This challenge has reached its participant limit.', 'error');
        } else {
          showToast('This challenge is currently unavailable.', 'error');
        }
        return;
      }

      const nextParts: ChallengeParticipant[] = [
        ...participations,
        {
          id: partId,
          challengeId: ch.id,
          userId: profile.uid,
          displayName: profile.displayName,
          username: profile.username,
          progressValue: 0,
          completed: false,
        },
      ];
      setParticipations(nextParts);
      setChallenges((prev) =>
        prev.map((c) => (c.id === ch.id ? { ...c, participantCount: outcome.nextCount } : c))
      );
      showToast(`Joined "${ch.title}".`);
      await evaluateBadges(profile, checkins, tasks, nextParts, false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `challengeParticipants/${partId}`);
    }
  };

  const handleLeaveChallenge = async (ch: ChallengeItem) => {
    if (!profile) return;
    const partId = sanitizeId(`${ch.id}_${profile.uid}`);
    const chRef = doc(db, 'challenges', ch.id);
    const partRef = doc(db, 'challengeParticipants', partId);

    try {
      const nextCount = await runTransaction(db, async (tx) => {
        const [partSnap, chSnap] = await Promise.all([tx.get(partRef), tx.get(chRef)]);
        if (!partSnap.exists()) {
          return ch.participantCount;
        }
        const currentCount = chSnap.exists()
          ? Number((chSnap.data() as ChallengeItem).participantCount || 0)
          : ch.participantCount;
        const updatedCount = Math.max(0, currentCount - 1);
        tx.delete(partRef);
        if (chSnap.exists() && currentCount > 0) {
          tx.update(chRef, {
            participantCount: updatedCount,
            updatedAt: serverTimestamp(),
          });
        }
        return updatedCount;
      });
      setParticipations((prev) => prev.filter((p) => p.id !== partId));
      setChallenges((prev) =>
        prev.map((c) => (c.id === ch.id ? { ...c, participantCount: nextCount } : c))
      );
      showToast(`Left "${ch.title}".`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `challengeParticipants/${partId}`);
    }
  };

  const handleLogChallengeProgress = async (
    ch: ChallengeItem,
    delta: number,
    evidenceNote?: string,
    evidenceUrl?: string,
    verifierId?: string,
    verifierName?: string
  ) => {
    if (!profile) return;
    if (
      (ch.verificationType === 'evidence' || ch.verificationType === 'organiser') &&
      !evidenceNote?.trim() &&
      !evidenceUrl
    ) {
      showToast('This challenge requires an evidence note or photo proof.', 'error');
      return;
    }
    if (ch.verificationType === 'friend' && !verifierId) {
      showToast('Select a connected friend to verify this progress check.', 'error');
      return;
    }

    const partId = sanitizeId(`${ch.id}_${profile.uid}`);
    const current = participations.find((p) => p.id === partId);
    if (!current) return;

    const nextProgress = current.progressValue + delta;
    const isCompleted = nextProgress >= ch.targetValue;
    const flaggedSuspicious = delta >= ch.targetValue && ch.durationDays >= 7;

    try {
      await updateDoc(doc(db, 'challengeParticipants', partId), {
        progressValue: nextProgress,
        completed: isCompleted,
        updatedAt: serverTimestamp(),
      });
      const nextParts = participations.map((p) =>
        p.id === partId ? { ...p, progressValue: nextProgress, completed: isCompleted } : p
      );
      setParticipations(nextParts);

      if (evidenceNote?.trim() || evidenceUrl || verifierId) {
        const subId = sanitizeId(`sub_${profile.uid}_${ch.id}_${Date.now()}`);
        await setDoc(doc(db, 'verificationSubmissions', subId), {
          userId: profile.uid,
          challengeId: ch.id,
          challengeTitle: ch.title,
          evidenceNote: (evidenceNote || 'Friend verification requested').trim(),
          ...(evidenceUrl ? { evidenceUrl } : {}),
          ...(verifierId ? { verifierId } : {}),
          ...(verifierName ? { verifierName } : {}),
          flaggedSuspicious,
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setSubmissions((prev) => [
          {
            id: subId,
            userId: profile.uid,
            challengeId: ch.id,
            challengeTitle: ch.title,
            evidenceNote: (evidenceNote || 'Friend verification requested').trim(),
            evidenceUrl,
            verifierId,
            verifierName,
            flaggedSuspicious,
            status: 'pending',
          },
          ...prev,
        ]);
      }

      if (isCompleted && !current.completed) {
        const today = todayDateKey();
        const res = await awardActivityXpOnce({
          uid: profile.uid,
          sourceType: 'challenge_complete',
          sourceId: ch.id,
          rawXp: 60,
          rawCoins: 25,
          reason: `Completed challenge: ${ch.title}`,
          dateKey: today,
          currentXp: profile.xp,
          currentCoins: profile.coins,
          dailyXpUsed: getDailyXpEarned(xpLedger, today),
        });
        let updatedProfile = profile;
        if (res.awarded) {
          updatedProfile = {
            ...profile,
            xp: profile.xp + res.xpDelta,
            weeklyXp: (profile.weeklyXp || 0) + res.xpDelta,
            monthlyXp: (profile.monthlyXp || 0) + res.xpDelta,
            coins: profile.coins + res.coinsDelta,
            level: Math.floor((profile.xp + res.xpDelta) / 150) + 1,
          };
          setProfile(updatedProfile);
          setLastXpGain({
            id: Date.now(),
            xp: res.xpDelta,
            coins: res.coinsDelta,
            label: ch.title,
          });
        }
        await evaluateBadges(updatedProfile, checkins, tasks, nextParts, false);
        setShareStoryPayload({
          kind: 'challenge',
          title: ch.title,
          subtitle: 'Challenge Completed',
          statLabel: 'GOAL CRUSHED',
          statValue: `${ch.targetValue} ${ch.unit}`,
          footerLabel: 'Join this challenge room on StrideCampus',
          displayName: updatedProfile.displayName,
          username: updatedProfile.username,
          collegeName: updatedProfile.collegeName,
          avatarId: updatedProfile.avatarId,
          photoDataUrl: updatedProfile.photoDataUrl,
          level: updatedProfile.level,
          xp: updatedProfile.xp,
          inviteUrl:
            typeof window !== 'undefined'
              ? `${window.location.origin}/?challenge=${encodeURIComponent(ch.id)}&join=${encodeURIComponent(ch.inviteCode || ch.id)}`
              : '',
        });
        showToast('Challenge completed! Story card & certificate unlocked.');
      } else {
        showToast(`Progress updated for "${ch.title}".`);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `challengeParticipants/${partId}`);
    }
  };

  const handleLoadRoomParticipants = useCallback(async (challengeId: string) => {
    try {
      const snap = await getDocs(
        query(
          collection(db, 'challengeParticipants'),
          where('challengeId', '==', challengeId),
          limit(50)
        )
      );
      const list: ChallengeParticipant[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ChallengeParticipant, 'id'>),
      }));
      setRoomParticipantsMap((prev) => ({ ...prev, [challengeId]: list }));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'challengeParticipants');
    }
  }, []);

  const handleSendChallengeNudge = async (
    ch: ChallengeItem,
    participant: ChallengeParticipant
  ) => {
    if (!profile || participant.userId === profile.uid) return;
    const dateKey = todayDateKey();
    const nudgeId = sanitizeId(`ndg_${ch.id}_${profile.uid}_${participant.userId}_${dateKey}`);
    const message = `${profile.displayName} poked you to log today's progress in "${ch.title}"!`;
    try {
      await setDoc(doc(db, 'challengeNudges', nudgeId), {
        challengeId: ch.id,
        challengeTitle: ch.title,
        senderId: profile.uid,
        senderName: profile.displayName,
        recipientId: participant.userId,
        recipientName: participant.displayName,
        dateKey,
        message,
        acknowledged: false,
        createdAt: serverTimestamp(),
      });
      setChallengeNudges((prev) => {
        if (prev.some((n) => n.id === nudgeId)) return prev;
        return [
          {
            id: nudgeId,
            challengeId: ch.id,
            challengeTitle: ch.title,
            senderId: profile.uid,
            senderName: profile.displayName,
            recipientId: participant.userId,
            recipientName: participant.displayName,
            dateKey,
            message,
            acknowledged: false,
          },
          ...prev,
        ];
      });
      showToast(`Nudge sent to ${participant.displayName}!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `challengeNudges/${nudgeId}`);
    }
  };

  const handleJoinByInviteCode = async (code: string) => {
    const cleaned = code.trim();
    if (!cleaned) return;
    try {
      const codeKey = cleaned.toUpperCase();
      let resolvedId: string | undefined;
      if (/^[a-zA-Z0-9_\-]+$/.test(codeKey)) {
        const codeDoc = await getDoc(doc(db, 'challengeCodes', codeKey));
        if (codeDoc.exists()) {
          resolvedId = (codeDoc.data() as { challengeId?: string }).challengeId;
        }
      }
      const lookupId = resolvedId || cleaned;
      if (!/^[a-zA-Z0-9_\-]+$/.test(lookupId)) {
        showToast('Invalid challenge invite code format.', 'error');
        return;
      }
      const chSnap = await getDoc(doc(db, 'challenges', lookupId));
      if (!chSnap.exists()) {
        showToast('No challenge found with that invite code.', 'error');
        return;
      }
      const ch = { id: chSnap.id, ...(chSnap.data() as Omit<ChallengeItem, 'id'>) };
      setChallenges((prev) => (prev.some((c) => c.id === ch.id) ? prev : [ch, ...prev]));
      await handleJoinChallenge(ch);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `challenges/${cleaned}`);
    }
  };

  const handleInviteFriendToChallenge = async (ch: ChallengeItem, friend: UserProfile) => {
    if (!profile) return;
    const invId = sanitizeId(`cinv_${ch.id}_${profile.uid}_${friend.uid}`);
    try {
      await setDoc(doc(db, 'challengeInvites', invId), {
        challengeId: ch.id,
        challengeTitle: ch.title,
        ...(ch.inviteCode ? { inviteCode: ch.inviteCode } : {}),
        senderId: profile.uid,
        senderName: profile.displayName,
        recipientId: friend.uid,
        status: 'pending',
        createdAt: serverTimestamp(),
      });
      showToast(`Challenge invite sent to ${friend.displayName}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `challengeInvites/${invId}`);
    }
  };

  const handleRespondChallengeInvite = async (inv: ChallengeInviteItem, accept: boolean) => {
    try {
      await updateDoc(doc(db, 'challengeInvites', inv.id), {
        status: accept ? 'accepted' : 'declined',
      });
      setChallengeInvites((prev) =>
        prev.map((item) =>
          item.id === inv.id ? { ...item, status: accept ? 'accepted' : 'declined' } : item
        )
      );
      if (accept) {
        const ch = challenges.find((c) => c.id === inv.challengeId);
        if (ch) {
          await handleJoinChallenge(ch);
        } else {
          await handleJoinByInviteCode(inv.inviteCode || inv.challengeId);
        }
      } else {
        showToast('Challenge invite declined.');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `challengeInvites/${inv.id}`);
    }
  };

  const handleReviewPeerSubmission = async (
    sub: VerificationSubmission,
    status: 'approved' | 'rejected'
  ) => {
    if (!profile) return;
    try {
      await updateDoc(doc(db, 'verificationSubmissions', sub.id), {
        status,
        reviewedBy: profile.uid,
        updatedAt: serverTimestamp(),
      });
      setPeerSubmissions((prev) =>
        prev.map((s) => (s.id === sub.id ? { ...s, status, reviewedBy: profile.uid } : s))
      );
      showToast(`Friend verification ${status}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `verificationSubmissions/${sub.id}`);
    }
  };

  const handleReportTarget = async (
    targetType: 'challenge' | 'submission' | 'community',
    targetId: string,
    reason: string
  ) => {
    if (!profile) return;
    const id = sanitizeId(`rep_${profile.uid}_${Date.now()}`);
    try {
      await setDoc(doc(db, 'reports', id), {
        reporterId: profile.uid,
        targetType,
        targetId,
        reason,
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setReports((prev) => [
        { id, reporterId: profile.uid, targetType, targetId, reason, status: 'open' },
        ...prev,
      ]);
      showToast('Report submitted for review.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `reports/${id}`);
    }
  };

  const handleAppealSubmission = async (sub: VerificationSubmission, reason: string) => {
    try {
      await updateDoc(doc(db, 'verificationSubmissions', sub.id), {
        status: 'appealed',
        appealReason: reason,
        updatedAt: serverTimestamp(),
      });
      setSubmissions((prev) =>
        prev.map((s) => (s.id === sub.id ? { ...s, status: 'appealed', appealReason: reason } : s))
      );
      showToast('Appeal submitted for second review.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `verificationSubmissions/${sub.id}`);
    }
  };

  // --- Engine 3: Friends & Private Groups (SOC-01..SOC-16) ---
  const handleSendFriendRequest = async (target: UserProfile) => {
    if (!profile) return;
    const pair = [profile.uid, target.uid].sort();
    const id = sanitizeId(`fr_${pair[0]}_${pair[1]}`);
    try {
      await setDoc(doc(db, 'friendships', id), {
        participants: pair,
        requesterId: profile.uid,
        recipientId: target.uid,
        requesterName: profile.displayName,
        recipientName: target.displayName,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setFriendships((prev) => [
        ...prev.filter((f) => f.id !== id),
        {
          id,
          participants: pair,
          requesterId: profile.uid,
          recipientId: target.uid,
          requesterName: profile.displayName,
          recipientName: target.displayName,
          status: 'pending',
        },
      ]);
      showToast(`Friend request sent to ${target.displayName}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `friendships/${id}`);
    }
  };

  const handleRespondFriendRequest = async (
    f: FriendshipItem,
    status: 'accepted' | 'blocked'
  ) => {
    try {
      await updateDoc(doc(db, 'friendships', f.id), {
        status,
        updatedAt: serverTimestamp(),
      });
      setFriendships((prev) => prev.map((item) => (item.id === f.id ? { ...item, status } : item)));
      showToast(status === 'accepted' ? 'Friend request accepted.' : 'Request declined.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `friendships/${f.id}`);
    }
  };

  const handleRemoveFriend = async (friendshipId: string) => {
    try {
      await deleteDoc(doc(db, 'friendships', friendshipId));
      setFriendships((prev) => prev.filter((f) => f.id !== friendshipId));
      showToast('Connection removed.');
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
    if (!profile) return;
    const id = sanitizeId(`grp_${profile.uid}_${Date.now()}`);
    try {
      await setDoc(doc(db, 'groups', id), {
        name: payload.name,
        ...(payload.description ? { description: payload.description } : {}),
        leaderId: profile.uid,
        memberIds: [profile.uid],
        privacy: 'private',
        sharedGoalTitle: payload.sharedGoalTitle,
        sharedGoalTarget: payload.sharedGoalTarget,
        sharedGoalProgress: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const newGroup: GroupItem = {
        id,
        name: payload.name,
        description: payload.description,
        leaderId: profile.uid,
        memberIds: [profile.uid],
        privacy: 'private',
        sharedGoalTitle: payload.sharedGoalTitle,
        sharedGoalTarget: payload.sharedGoalTarget,
        sharedGoalProgress: 0,
      };
      setGroups((prev) => [newGroup, ...prev]);
      showToast(`Private group "${payload.name}" created.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `groups/${id}`);
    }
  };

  const handlePostGroupMessage = async (
    groupId: string,
    message: string,
    postType: GroupPostItem['postType']
  ) => {
    if (!profile) return;
    const postId = sanitizeId(`post_${profile.uid}_${Date.now()}`);
    try {
      await setDoc(doc(db, 'groups', groupId, 'feed', postId), {
        authorId: profile.uid,
        authorName: profile.displayName,
        message,
        postType,
        cheersCount: 0,
        createdAt: serverTimestamp(),
      });
      setGroupFeeds((prev) => ({
        ...prev,
        [groupId]: [
          {
            id: postId,
            authorId: profile.uid,
            authorName: profile.displayName,
            message,
            postType,
            cheersCount: 0,
          },
          ...(prev[groupId] || []),
        ],
      }));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `groups/${groupId}/feed/${postId}`);
    }
  };

  const handleCheerGroupPost = async (groupId: string, post: GroupPostItem) => {
    try {
      await updateDoc(doc(db, 'groups', groupId, 'feed', post.id), {
        cheersCount: increment(1),
      });
      setGroupFeeds((prev) => ({
        ...prev,
        [groupId]: (prev[groupId] || []).map((p) =>
          p.id === post.id ? { ...p, cheersCount: p.cheersCount + 1 } : p
        ),
      }));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `groups/${groupId}/feed/${post.id}`);
    }
  };

  const handleContributeGroupGoal = async (group: GroupItem, amount: number) => {
    try {
      await updateDoc(doc(db, 'groups', group.id), {
        sharedGoalProgress: increment(amount),
        updatedAt: serverTimestamp(),
      });
      setGroups((prev) =>
        prev.map((g) =>
          g.id === group.id
            ? { ...g, sharedGoalProgress: (g.sharedGoalProgress || 0) + amount }
            : g
        )
      );
      showToast('Added contribution to shared group goal.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `groups/${group.id}`);
    }
  };

  const handleInviteToGroup = async (group: GroupItem, friend: UserProfile) => {
    try {
      await updateDoc(doc(db, 'groups', group.id), {
        memberIds: arrayUnion(friend.uid),
        updatedAt: serverTimestamp(),
      });
      setGroups((prev) =>
        prev.map((g) =>
          g.id === group.id && !g.memberIds.includes(friend.uid)
            ? { ...g, memberIds: [...g.memberIds, friend.uid] }
            : g
        )
      );
      showToast(`Added ${friend.displayName} to ${group.name}.`);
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
      setGroups((prev) =>
        prev.map((g) => (g.id === group.id ? { ...g, ...updates } : g))
      );
      showToast('Group settings updated.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `groups/${group.id}`);
    }
  };

  // --- Engine 3: Colleges, Organisers & Competitions (COM-01..14, CMP-01..16) ---
  const handleJoinCollege = async (col: CollegeItem) => {
    if (!profile) return;
    if (profile.collegeId === col.id) {
      showToast(`You are already a member of ${col.name}.`);
      return;
    }
    const colRef = doc(db, 'colleges', col.id);
    const userRef = doc(db, 'users', profile.uid);
    try {
      const nextMemberCount = await runTransaction(db, async (tx) => {
        const [colSnap, userSnap] = await Promise.all([tx.get(colRef), tx.get(userRef)]);
        if (!colSnap.exists()) {
          throw new Error('College not found.');
        }
        const colData = colSnap.data() as CollegeItem;
        if (!colData.verified) {
          throw new Error('Only verified colleges can be joined.');
        }
        const curUser = userSnap.exists() ? (userSnap.data() as UserProfile) : profile;
        if (curUser.collegeId === col.id) {
          return Number(colData.memberCount || 0);
        }
        const updatedCount = Number(colData.memberCount || 0) + 1;
        tx.update(colRef, {
          memberCount: updatedCount,
          updatedAt: serverTimestamp(),
        });
        tx.update(userRef, {
          collegeId: col.id,
          collegeName: colData.name,
          updatedAt: serverTimestamp(),
        });
        return updatedCount;
      });
      setProfile((p) => (p ? { ...p, collegeId: col.id, collegeName: col.name } : p));
      setColleges((prev) =>
        prev.map((c) => (c.id === col.id ? { ...c, memberCount: nextMemberCount } : c))
      );
      const annSnap = await getDocs(
        query(collection(db, 'colleges', col.id, 'announcements'), limit(30))
      );
      setAnnouncements(
        annSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CollegeAnnouncement, 'id'>),
        }))
      );
      showToast(`Joined ${col.name}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `colleges/${col.id}`);
    }
  };

  const handleRegisterCollege = async (name: string, city: string, domain: string) => {
    if (!profile) return;
    const id = sanitizeId(`col_${name.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${Date.now()}`);
    const verified = isAdminUser;
    try {
      await setDoc(doc(db, 'colleges', id), {
        name,
        ...(city ? { city } : {}),
        ...(domain ? { domain } : {}),
        verified,
        memberCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (verified) {
        setColleges((prev) => [...prev, { id, name, city, domain, verified: true, memberCount: 0 }]);
        showToast(`${name} created and verified.`);
      } else {
        showToast(`${name} submitted for administrator verification.`);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `colleges/${id}`);
    }
  };

  const handleApplyOrganiser = async (col: CollegeItem, department: string, reason: string) => {
    if (!profile) return;
    try {
      await setDoc(doc(db, 'colleges', col.id, 'organisers', profile.uid), {
        userId: profile.uid,
        displayName: profile.displayName,
        collegeId: col.id,
        collegeName: col.name,
        department,
        reason,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setOrganiserRequest({
        id: profile.uid,
        userId: profile.uid,
        displayName: profile.displayName,
        collegeId: col.id,
        collegeName: col.name,
        department,
        reason,
        status: 'pending',
      });
      showToast('Organiser application submitted for administrator review.');
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.CREATE,
        `colleges/${col.id}/organisers/${profile.uid}`
      );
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
    if (!profile) return;
    const id = sanitizeId(`ann_${profile.uid}_${Date.now()}`);
    try {
      await setDoc(doc(db, 'colleges', collegeId, 'announcements', id), {
        authorId: profile.uid,
        authorName: profile.displayName,
        title,
        body,
        subCommunity,
        ...(isEvent ? { isEvent: true } : {}),
        ...(eventDate ? { eventDate } : {}),
        ...(isEvent ? { rsvpUserIds: [] } : {}),
        createdAt: serverTimestamp(),
      });
      setAnnouncements((prev) => [
        {
          id,
          authorId: profile.uid,
          authorName: profile.displayName,
          title,
          body,
          subCommunity,
          isEvent,
          eventDate,
          rsvpUserIds: isEvent ? [] : undefined,
        },
        ...prev,
      ]);
      showToast('Official campus announcement posted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `colleges/${collegeId}/announcements/${id}`);
    }
  };

  const handleRsvpAnnouncement = async (collegeId: string, ann: CollegeAnnouncement) => {
    if (!profile) return;
    const current = ann.rsvpUserIds || [];
    const exists = current.includes(profile.uid);
    const nextIds = exists
      ? current.filter((uid) => uid !== profile.uid)
      : [...current, profile.uid];
    try {
      await updateDoc(doc(db, 'colleges', collegeId, 'announcements', ann.id), {
        rsvpUserIds: nextIds,
      });
      setAnnouncements((prev) =>
        prev.map((a) => (a.id === ann.id ? { ...a, rsvpUserIds: nextIds } : a))
      );
      showToast(exists ? 'RSVP removed.' : 'RSVP confirmed for campus event!');
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `colleges/${collegeId}/announcements/${ann.id}`
      );
    }
  };

  const handleCreateCompetition = async (payload: {
    title: string;
    scope: CompetitionScope;
    rules: string;
    collegeId?: string;
    season?: string;
  }) => {
    if (!profile) return;
    const id = sanitizeId(`cmp_${profile.uid}_${Date.now()}`);
    const today = todayDateKey();
    try {
      await setDoc(doc(db, 'competitions', id), {
        title: payload.title,
        scope: payload.scope,
        creatorId: profile.uid,
        ...(payload.collegeId ? { collegeId: payload.collegeId } : {}),
        ...(payload.season ? { season: payload.season } : {}),
        rules: payload.rules,
        startDate: today,
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCompetitions((prev) => [
        {
          id,
          title: payload.title,
          scope: payload.scope,
          creatorId: profile.uid,
          collegeId: payload.collegeId,
          season: payload.season,
          rules: payload.rules,
          startDate: today,
          status: 'open',
        },
        ...prev,
      ]);
      showToast('Competition launched.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `competitions/${id}`);
    }
  };

  const handleJoinCompetition = async (comp: CompetitionItem, teamName?: string) => {
    if (!profile) return;
    const resolvedTeam = teamName || profile.hostel || profile.department || 'Individual';
    try {
      await setDoc(doc(db, 'competitions', comp.id, 'entries', profile.uid), {
        participantId: profile.uid,
        participantName: profile.displayName,
        teamName: resolvedTeam,
        score: profile.xp,
        updatedAt: serverTimestamp(),
      });
      setCompetitionEntries((prev) => {
        const list = prev[comp.id] || [];
        const updated = {
          id: profile.uid,
          participantId: profile.uid,
          participantName: profile.displayName,
          teamName: resolvedTeam,
          score: profile.xp,
        };
        return {
          ...prev,
          [comp.id]: [updated, ...list.filter((e) => e.participantId !== profile.uid)],
        };
      });
      showToast(`Synced entry for "${comp.title}" (${profile.xp} XP · ${resolvedTeam}).`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `competitions/${comp.id}/entries/${profile.uid}`);
    }
  };

  const handleLoadCompetitionEntries = async (compId: string) => {
    try {
      const snap = await getDocs(
        query(collection(db, 'competitions', compId, 'entries'), limit(60))
      );
      setCompetitionEntries((prev) => ({
        ...prev,
        [compId]: snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CompetitionEntryItem, 'id'>),
        })),
      }));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `competitions/${compId}/entries`);
    }
  };

  const handleUpdateCompetition = async (
    comp: CompetitionItem,
    updates: { status: CompetitionItem['status']; winnerName?: string }
  ) => {
    try {
      await updateDoc(doc(db, 'competitions', comp.id), {
        status: updates.status,
        ...(updates.winnerName ? { winnerName: updates.winnerName } : {}),
        updatedAt: serverTimestamp(),
      });
      setCompetitions((prev) =>
        prev.map((c) =>
          c.id === comp.id
            ? { ...c, status: updates.status, winnerName: updates.winnerName }
            : c
        )
      );
      showToast(
        updates.status === 'completed'
          ? `Competition completed! Winner: ${updates.winnerName}`
          : `Competition status set to ${updates.status}.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `competitions/${comp.id}`);
    }
  };

  // --- Engine 4: Rewards Redemption (RWD-01..10, Rules #9 & #10) ---
  const handleRedeemReward = async (rw: RewardItem) => {
    if (!profile) return;
    if (rw.type === 'sponsored_reward' && !rw.fulfilmentConfirmed) {
      showToast('Sponsored reward cannot be redeemed until fulfilment is confirmed.', 'error');
      return;
    }
    if (profile.coins < rw.costCoins) {
      showToast('Not enough virtual coins.', 'error');
      return;
    }

    const rdId = sanitizeId(`rd_${profile.uid}_${rw.id}`);
    const rdRef = doc(db, 'redemptions', rdId);
    const rewardRef = doc(db, 'rewards', rw.id);
    const userRef = doc(db, 'users', profile.uid);
    const today = todayDateKey();

    try {
      const result = await runTransaction(db, async (tx) => {
        const [rdSnap, rewardSnap, userSnap] = await Promise.all([
          tx.get(rdRef),
          tx.get(rewardRef),
          tx.get(userRef),
        ]);

        if (rdSnap.exists()) {
          return { ok: false as const, message: 'Reward already redeemed.' };
        }
        if (!rewardSnap.exists()) {
          return { ok: false as const, message: 'Reward is no longer available.' };
        }
        const liveRw = rewardSnap.data() as RewardItem;
        if (!liveRw.active) {
          return { ok: false as const, message: 'This reward is currently inactive.' };
        }
        if (liveRw.expiresAt && liveRw.expiresAt < today) {
          return { ok: false as const, message: 'This reward offer has expired.' };
        }
        if (liveRw.type === 'sponsored_reward' && !liveRw.fulfilmentConfirmed) {
          return {
            ok: false as const,
            message: 'Sponsored reward cannot be redeemed until fulfilment is confirmed.',
          };
        }
        if (!userSnap.exists()) {
          return { ok: false as const, message: 'User profile not found.' };
        }

        const userData = userSnap.data() as UserProfile;
        const currentCoins = Number(userData.coins || 0);
        const cost = Number(liveRw.costCoins || 0);
        if (currentCoins < cost) {
          return { ok: false as const, message: 'Not enough virtual coins.' };
        }

        const fulfilmentStatus: RedemptionItem['fulfilmentStatus'] =
          liveRw.type === 'sponsored_reward' ? 'pending_verification' : 'unlocked';
        const nextCoins = currentCoins - cost;
        const nextUnlocked = Array.from(new Set([...(userData.unlockedItems || []), rw.id]));

        tx.set(rdRef, {
          userId: profile.uid,
          rewardId: rw.id,
          rewardTitle: liveRw.title,
          costCoins: cost,
          fulfilmentStatus,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        tx.update(userRef, {
          coins: nextCoins,
          unlockedItems: nextUnlocked,
          updatedAt: serverTimestamp(),
        });

        return {
          ok: true as const,
          nextCoins,
          nextUnlocked,
          cost,
          title: liveRw.title,
          fulfilmentStatus,
        };
      });

      if (!result.ok) {
        showToast(result.message, 'error');
        return;
      }

      setProfile((p) =>
        p
          ? {
              ...p,
              coins: result.nextCoins,
              unlockedItems: result.nextUnlocked,
            }
          : p
      );
      setRedemptions((prev) => [
        {
          id: rdId,
          userId: profile.uid,
          rewardId: rw.id,
          rewardTitle: result.title,
          costCoins: result.cost,
          fulfilmentStatus: result.fulfilmentStatus,
        },
        ...prev,
      ]);
      showToast(`Unlocked "${result.title}" using ${result.cost} virtual coins.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `redemptions/${rdId}`);
    }
  };

  // --- Engine 1 & Notifications: Account, Privacy, Export, ICS ---
  const handleMarkNotificationRead = async (notifId: string) => {
    try {
      await updateDoc(doc(db, 'notifications', notifId), { read: true });
      setNotifications((prev) =>
        prev.map((n) => (n.id === notifId ? { ...n, read: true } : n))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${notifId}`);
    }
  };

  const handleSaveProfile = async (updates: Partial<UserProfile>) => {
    if (!profile) return;
    try {
      const safePayload: Record<string, unknown> = {
        displayName: updates.displayName ?? profile.displayName,
        username: updates.username ?? profile.username,
        avatarId: updates.avatarId ?? profile.avatarId ?? 'scholar_owl',
        photoDataUrl: updates.photoDataUrl ?? profile.photoDataUrl ?? '',
        avatarFrame: updates.avatarFrame ?? profile.avatarFrame ?? 'none',
        department: updates.department ?? profile.department ?? '',
        hostel: updates.hostel ?? profile.hostel ?? '',
        batch: updates.batch ?? profile.batch ?? '',
        year: updates.year ?? profile.year ?? '',
        goals: updates.goals ?? profile.goals ?? [],
        privacyLevel: updates.privacyLevel ?? profile.privacyLevel,
        showOnLeaderboard: updates.showOnLeaderboard ?? profile.showOnLeaderboard,
        updatedAt: serverTimestamp(),
      };
      await updateDoc(doc(db, 'users', profile.uid), safePayload);
      setProfile((p) => (p ? { ...p, ...updates } : p));
      showToast('Profile and privacy settings saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${profile.uid}`);
    }
  };

  const handleEquipAvatarFrame = async (frameId: string) => {
    if (!profile) return;
    try {
      await updateDoc(doc(db, 'users', profile.uid), {
        avatarFrame: frameId,
        updatedAt: serverTimestamp(),
      });
      setProfile((p) => (p ? { ...p, avatarFrame: frameId } : p));
      showToast('Avatar frame equipped.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${profile.uid}`);
    }
  };

  const handleClaimQuest = async (quest: QuestDefinition) => {
    if (!profile) return;
    const today = todayDateKey();
    const sourceId = quest.metric === 'checkins_today' ? `${quest.id}_${today}` : quest.id;
    const res = await awardActivityXpOnce({
      uid: profile.uid,
      sourceType: 'quest_complete',
      sourceId,
      rawXp: quest.xpReward,
      rawCoins: quest.coinReward,
      reason: `Quest: ${quest.title}`,
      dateKey: today,
      currentXp: profile.xp,
      currentCoins: profile.coins,
      dailyXpUsed: getDailyXpEarned(xpLedger, today),
    });
    if (res.awarded) {
      setProfile((p) =>
        p
          ? {
              ...p,
              xp: p.xp + res.xpDelta,
              weeklyXp: (p.weeklyXp || 0) + res.xpDelta,
              monthlyXp: (p.monthlyXp || 0) + res.xpDelta,
              coins: p.coins + res.coinsDelta,
              level: Math.floor((p.xp + res.xpDelta) / 150) + 1,
            }
          : p
      );
      setXpLedger((prev) => [
        {
          id: sanitizeId(`${profile.uid}_quest_complete_${sourceId}`),
          ownerId: profile.uid,
          sourceType: 'quest_complete',
          sourceId,
          xpDelta: res.xpDelta,
          coinsDelta: res.coinsDelta,
          reason: `Quest: ${quest.title}`,
          dateKey: today,
        },
        ...prev,
      ]);
      showToast(`Quest claimed · +${res.xpDelta} XP & +${res.coinsDelta} coins!`);
    } else {
      showToast('Quest already claimed or daily XP cap reached.');
    }
  };

  const handleSavePreferences = async (updates: {
    accessibility?: AccessibilityPrefs;
    notificationPrefs?: NotificationPrefs;
    quietHours?: QuietHoursPrefs;
    accountStatus?: 'active' | 'deactivated';
  }) => {
    if (!profile) return;
    if (updates.accessibility && typeof updates.accessibility.darkMode === 'boolean') {
      try {
        localStorage.setItem(
          'stridecampus_theme',
          updates.accessibility.darkMode ? 'dark' : 'light'
        );
      } catch {
        // Ignore storage restrictions
      }
    }
    try {
      await updateDoc(doc(db, 'users', profile.uid, 'private', 'info'), {
        ...updates,
        updatedAt: serverTimestamp(),
      });
      setPrivateInfo((prev) =>
        prev ? { ...prev, ...updates } : { uid: profile.uid, accountStatus: 'active', ...updates }
      );
      showToast('Preferences updated.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${profile.uid}/private/info`);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    if (!profile) return;
    try {
      await updateDoc(doc(db, 'users', profile.uid, 'sessions', sessionId), {
        revoked: true,
        lastActiveAt: serverTimestamp(),
      });
      setSessions((prev) =>
        prev.map((s) => (s.id === sessionId ? { ...s, revoked: true } : s))
      );
      showToast('Session revoked.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${profile.uid}/sessions/${sessionId}`);
    }
  };

  const handleSubmitSupportTicket = async (payload: {
    subject: string;
    category: SupportTicketItem['category'];
    message: string;
  }) => {
    if (!profile) return;
    const id = sanitizeId(`tkt_${profile.uid}_${Date.now()}`);
    try {
      await setDoc(doc(db, 'supportTickets', id), {
        userId: profile.uid,
        userName: profile.displayName,
        subject: payload.subject,
        category: payload.category,
        message: payload.message,
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSupportTickets((prev) => [
        {
          id,
          userId: profile.uid,
          userName: profile.displayName,
          subject: payload.subject,
          category: payload.category,
          message: payload.message,
          status: 'open',
        },
        ...prev,
      ]);
      showToast('Support ticket submitted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `supportTickets/${id}`);
    }
  };

  const handleDeleteAccountPermanently = async () => {
    if (!firebaseUser || !profile) return;
    try {
      await Promise.all([
        ...tasks.map((t) => deleteDoc(doc(db, 'tasks', t.id))),
        ...habits.map((h) => deleteDoc(doc(db, 'habits', h.id))),
        ...routines.map((r) => deleteDoc(doc(db, 'routines', r.id))),
        ...notifications.map((n) => deleteDoc(doc(db, 'notifications', n.id))),
        ...participations.map((p) => deleteDoc(doc(db, 'challengeParticipants', p.id))),
        ...friendships.map((f) => deleteDoc(doc(db, 'friendships', f.id))),
        ...sessions.map((s) => deleteDoc(doc(db, 'users', profile.uid, 'sessions', s.id))),
        deleteDoc(doc(db, 'users', profile.uid, 'private', 'info')),
        deleteDoc(doc(db, 'users', profile.uid)),
      ]);
      try {
        await deleteUser(firebaseUser);
      } catch {
        await signOut(auth);
      }
      showToast('Account data deleted permanently.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${profile.uid}`);
    }
  };

  const handleExportPersonalData = () => {
    const bundle = {
      exportedAt: new Date().toISOString(),
      profile,
      privateInfo,
      tasks,
      habits,
      routines,
      checkins,
      xpLedger,
      participations,
      redemptions,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stridecampus-export-${todayDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Personal data exported as JSON.');
  };

  const handleExportICS = () => {
    const ics = generateICSExport(tasks, habits);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stridecampus-schedule-${todayDateKey()}.ics`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported tasks and habits as iCalendar (.ics).');
  };

  // --- Admin & Moderation Handlers (ADM-01..13) ---
  const writeAuditLog = async (
    action: string,
    targetType: string,
    targetId: string,
    details: string
  ) => {
    if (!firebaseUser) return;
    const id = sanitizeId(`log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
    await setDoc(doc(db, 'auditLogs', id), {
      actorId: firebaseUser.uid,
      actorEmail: firebaseUser.email || '',
      action,
      targetType,
      targetId,
      details,
      createdAt: serverTimestamp(),
    });
    setAuditLogs((prev) => [
      {
        id,
        actorId: firebaseUser.uid,
        actorEmail: firebaseUser.email || '',
        action,
        targetType,
        targetId,
        details,
      },
      ...prev,
    ]);
  };

  const handleVerifyCollege = async (col: CollegeItem, verified: boolean) => {
    try {
      await updateDoc(doc(db, 'colleges', col.id), {
        verified,
        updatedAt: serverTimestamp(),
      });
      setColleges((prev) => prev.map((c) => (c.id === col.id ? { ...c, verified } : c)));
      await writeAuditLog(
        verified ? 'verify_college' : 'revoke_college',
        'college',
        col.id,
        `${col.name} set verified=${verified}`
      );
      showToast(`${col.name} ${verified ? 'verified' : 'unverified'}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `colleges/${col.id}`);
    }
  };

  const handleReviewOrganiser = async (
    req: OrganiserRequestItem,
    status: 'approved' | 'rejected'
  ) => {
    if (!firebaseUser) return;
    try {
      await updateDoc(doc(db, 'colleges', req.collegeId, 'organisers', req.userId), {
        status,
        reviewedBy: firebaseUser.uid,
        updatedAt: serverTimestamp(),
      });
      setAllOrganiserRequests((prev) =>
        prev.map((r) => (r.userId === req.userId && r.collegeId === req.collegeId ? { ...r, status } : r))
      );
      if (req.userId === firebaseUser.uid) {
        setOrganiserRequest((prev) => (prev ? { ...prev, status } : prev));
      }
      await writeAuditLog(
        `organiser_${status}`,
        'organiser_request',
        req.userId,
        `${req.collegeName || req.collegeId}: ${status}`
      );
      showToast(`Organiser request ${status}.`);
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `colleges/${req.collegeId}/organisers/${req.userId}`
      );
    }
  };

  const handleResolveReport = async (
    rep: ReportItem,
    status: 'resolved' | 'dismissed',
    note: string
  ) => {
    if (!firebaseUser) return;
    try {
      await updateDoc(doc(db, 'reports', rep.id), {
        status,
        resolutionNote: note,
        reviewedBy: firebaseUser.uid,
        updatedAt: serverTimestamp(),
      });
      setReports((prev) => prev.map((r) => (r.id === rep.id ? { ...r, status, resolutionNote: note } : r)));
      await writeAuditLog(`report_${status}`, 'report', rep.id, note);
      showToast(`Report ${status}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reports/${rep.id}`);
    }
  };

  const handleReviewSubmission = async (
    sub: VerificationSubmission,
    status: 'approved' | 'rejected'
  ) => {
    if (!firebaseUser) return;
    try {
      await updateDoc(doc(db, 'verificationSubmissions', sub.id), {
        status,
        reviewedBy: firebaseUser.uid,
        updatedAt: serverTimestamp(),
      });
      setSubmissions((prev) => prev.map((s) => (s.id === sub.id ? { ...s, status } : s)));
      await writeAuditLog(`submission_${status}`, 'verification', sub.id, sub.challengeTitle || sub.challengeId);
      showToast(`Verification submission ${status}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `verificationSubmissions/${sub.id}`);
    }
  };

  const handleFulfilRedemption = async (rd: RedemptionItem) => {
    try {
      await updateDoc(doc(db, 'redemptions', rd.id), {
        fulfilmentStatus: 'fulfilled',
        updatedAt: serverTimestamp(),
      });
      setRedemptions((prev) =>
        prev.map((r) => (r.id === rd.id ? { ...r, fulfilmentStatus: 'fulfilled' } : r))
      );
      await writeAuditLog('fulfil_reward', 'redemption', rd.id, rd.rewardTitle);
      showToast(`Marked "${rd.rewardTitle}" as fulfilled.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `redemptions/${rd.id}`);
    }
  };

  const handleAdminCreateReward = async (payload: {
    title: string;
    description: string;
    type: RewardItem['type'];
    costCoins: number;
    sponsorName: string;
    fulfilmentConfirmed: boolean;
    expiresAt?: string;
  }) => {
    const id = sanitizeId(`rw_${Date.now()}`);
    try {
      await setDoc(doc(db, 'rewards', id), {
        title: payload.title,
        ...(payload.description ? { description: payload.description } : {}),
        type: payload.type,
        costCoins: payload.costCoins,
        ...(payload.sponsorName ? { sponsorName: payload.sponsorName } : {}),
        ...(payload.expiresAt ? { expiresAt: payload.expiresAt } : {}),
        fulfilmentConfirmed: payload.fulfilmentConfirmed,
        active: true,
        createdAt: serverTimestamp(),
      });
      setRewards((prev) => [
        {
          id,
          title: payload.title,
          description: payload.description,
          type: payload.type,
          costCoins: payload.costCoins,
          sponsorName: payload.sponsorName,
          expiresAt: payload.expiresAt,
          fulfilmentConfirmed: payload.fulfilmentConfirmed,
          active: true,
        },
        ...prev,
      ]);
      await writeAuditLog('create_reward', 'reward', id, payload.title);
      showToast(`Published reward "${payload.title}".`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `rewards/${id}`);
    }
  };

  const handleAdminWarnOrSuspendUser = async (
    targetUser: UserProfile,
    action: 'warn' | 'suspend' | 'activate',
    warningMessage: string
  ) => {
    try {
      const ref = doc(db, 'users', targetUser.uid, 'private', 'info');
      const snap = await getDoc(ref);
      const nextStatus = action === 'suspend' ? 'suspended' : 'active';
      if (snap.exists()) {
        await updateDoc(ref, {
          accountStatus: nextStatus,
          warningMessage: action === 'activate' ? '' : warningMessage,
          updatedAt: serverTimestamp(),
        });
      }
      await writeAuditLog(
        `user_${action}`,
        'user',
        targetUser.uid,
        warningMessage || `Account set to ${nextStatus}`
      );
      showToast(`User @${targetUser.username} updated (${action}).`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${targetUser.uid}/private/info`);
    }
  };

  const handleAdminFlagChallenge = async (ch: ChallengeItem, flagged: boolean) => {
    const nextStatus = flagged ? 'flagged' : 'active';
    try {
      await updateDoc(doc(db, 'challenges', ch.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      setChallenges((prev) =>
        prev.map((c) => (c.id === ch.id ? { ...c, status: nextStatus } : c))
      );
      await writeAuditLog(
        flagged ? 'flag_challenge' : 'unflag_challenge',
        'challenge',
        ch.id,
        ch.title
      );
      showToast(`Challenge "${ch.title}" ${flagged ? 'flagged' : 'restored'}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `challenges/${ch.id}`);
    }
  };

  const handleAdminReplyTicket = async (
    ticket: SupportTicketItem,
    status: SupportTicketItem['status'],
    reply: string
  ) => {
    try {
      await updateDoc(doc(db, 'supportTickets', ticket.id), {
        status,
        adminReply: reply,
        updatedAt: serverTimestamp(),
      });
      setSupportTickets((prev) =>
        prev.map((t) =>
          t.id === ticket.id ? { ...t, status, adminReply: reply } : t
        )
      );
      await writeAuditLog('resolve_ticket', 'supportTicket', ticket.id, reply);
      showToast('Support ticket resolved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `supportTickets/${ticket.id}`);
    }
  };

  const formatAuthError = (err: unknown): string => {
    const raw = err instanceof Error ? err.message : String(err);
    if (raw.includes('auth/operation-not-allowed')) {
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method → Email/Password). Use "Continue with Google" below or enable the provider.';
    }
    if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password')) {
      return 'Incorrect email or password. Please check your details or use Forgot password.';
    }
    if (raw.includes('auth/user-not-found')) {
      return 'No account found with that email. Switch to Sign Up or Continue with Google.';
    }
    if (raw.includes('auth/email-already-in-use')) {
      return 'An account with this email already exists. Try signing in instead.';
    }
    if (raw.includes('auth/weak-password')) {
      return 'Please choose a password with at least 6 characters.';
    }
    if (raw.includes('auth/popup-closed-by-user')) {
      return 'Google sign-in window was closed before completing.';
    }
    return raw || 'Unable to complete authentication.';
  };

  const smartAlerts = useMemo<SmartSocialAlert[]>(() => {
    if (!profile) return [];
    const raw = buildSmartSocialAlerts({
      profile,
      publicStudents,
      friendships,
      challenges,
      participations,
      nudges: challengeNudges,
      habits,
      checkins,
    });
    return raw.filter((a) => !dismissedAlertIds.includes(a.id));
  }, [
    profile,
    publicStudents,
    friendships,
    challenges,
    participations,
    challengeNudges,
    habits,
    checkins,
    dismissedAlertIds,
  ]);

  const sentNudgesToday = useMemo(() => {
    if (!profile) return [];
    const today = todayDateKey();
    return challengeNudges
      .filter((n) => n.senderId === profile.uid && n.dateKey === today)
      .map((n) => `${n.challengeId}_${n.recipientId}`);
  }, [challengeNudges, profile]);

  // --- Auth Gate Render ---
  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9] dark:bg-[#090B0E]">
        <div className="text-center flex flex-col items-center gap-3">
          <BrandLogo size="md" />
          <div className="space-y-0.5">
            <p className="font-display text-base font-semibold text-zinc-950 dark:text-white">
              StrideCampus
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Loading workspace...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <SignInView
        errorMessage={authError}
        statusMessage={authStatus}
        onSignIn={async () => {
          setAuthError(null);
          setAuthStatus(null);
          try {
            await signInWithPopup(auth, googleProvider);
          } catch (err) {
            setAuthError(formatAuthError(err));
          }
        }}
        onEmailSignIn={async (email, password) => {
          setAuthError(null);
          setAuthStatus(null);
          try {
            await signInWithEmailAndPassword(auth, email, password);
          } catch (err) {
            setAuthError(formatAuthError(err));
          }
        }}
        onEmailSignUp={async (displayName, email, password) => {
          setAuthError(null);
          setAuthStatus(null);
          try {
            const cred = await createUserWithEmailAndPassword(auth, email, password);
            if (displayName) {
              await updateProfile(cred.user, { displayName });
            }
            await sendEmailVerification(cred.user);
            setAuthStatus(
              `Verification link sent to ${email}. Please verify your email before entering.`
            );
          } catch (err) {
            setAuthError(formatAuthError(err));
          }
        }}
        onResetPassword={async (email) => {
          setAuthError(null);
          setAuthStatus(null);
          try {
            await sendPasswordResetEmail(auth, email);
            setAuthStatus(`Password reset link sent to ${email}. Check your inbox.`);
          } catch (err) {
            setAuthError(formatAuthError(err));
          }
        }}
      />
    );
  }

  if (!firebaseUser.emailVerified) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#090B0E] text-zinc-900 dark:text-zinc-100 flex items-center justify-center px-5 py-12">
        <div className="max-w-md w-full bg-white dark:bg-[#11141B] border border-zinc-200 dark:border-white/[0.08] rounded-xl p-7 text-center space-y-5">
          <div className="flex justify-center">
            <BrandLogo size="lg" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
              Verify your email
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
              We sent a verification link to{' '}
              <strong className="font-medium text-zinc-950 dark:text-white">
                {firebaseUser.email}
              </strong>
              . Open the link in your inbox, then continue below.
            </p>
          </div>
          {authStatus && (
            <p className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3.5 py-2.5">
              {authStatus}
            </p>
          )}
          {authError && (
            <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3.5 py-2.5">
              {authError}
            </p>
          )}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={async () => {
                setAuthError(null);
                try {
                  await firebaseUser.reload();
                  if (auth.currentUser?.emailVerified) {
                    setFirebaseUser({ ...auth.currentUser } as FirebaseUser);
                    void loadWorkspaceData(auth.currentUser);
                  } else {
                    setAuthError('Email is not verified yet. Please click the link in your inbox.');
                  }
                } catch (err) {
                  setAuthError(formatAuthError(err));
                }
              }}
              className="w-full min-h-[42px] py-2.5 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors"
            >
              I&apos;ve Verified — Continue
            </button>
            <button
              type="button"
              onClick={async () => {
                setAuthError(null);
                try {
                  await sendEmailVerification(firebaseUser);
                  setAuthStatus(`Verification email resent to ${firebaseUser.email}.`);
                } catch (err) {
                  setAuthError(formatAuthError(err));
                }
              }}
              className="w-full min-h-[40px] py-2 px-5 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#171B24] text-zinc-800 dark:text-zinc-200 text-xs font-medium hover:bg-zinc-50 dark:hover:bg-white/[0.06] transition-colors"
            >
              Resend Verification Email
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthError(null);
                setAuthStatus(null);
                void signOut(auth);
              }}
              className="w-full py-2 text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
            >
              Back to Sign In
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- Onboarding Screen (First-Time Student Setup) ---
  if (needsOnboarding) {
    return (
      <OnboardingView
        email={firebaseUser.email}
        obDisplayName={obDisplayName}
        setObDisplayName={setObDisplayName}
        obUsername={obUsername}
        setObUsername={setObUsername}
        obCollegeName={obCollegeName}
        setObCollegeName={setObCollegeName}
        obDepartment={obDepartment}
        setObDepartment={setObDepartment}
        obYear={obYear}
        setObYear={setObYear}
        obGoals={obGoals}
        setObGoals={setObGoals}
        obAvatarId={obAvatarId}
        setObAvatarId={setObAvatarId}
        obPhotoDataUrl={obPhotoDataUrl}
        setObPhotoDataUrl={setObPhotoDataUrl}
        obPrivacy={obPrivacy}
        setObPrivacy={setObPrivacy}
        obShowOnLeaderboard={obShowOnLeaderboard}
        setObShowOnLeaderboard={setObShowOnLeaderboard}
        obAddStarter={obAddStarter}
        setObAddStarter={setObAddStarter}
        obSubmitting={obSubmitting}
        onSubmit={handleCompleteOnboarding}
        onSignOut={() => {
          setAuthError(null);
          setAuthStatus(null);
          signOut(auth);
        }}
        errorMessage={authError}
      />
    );
  }

  if (loadingWorkspace || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9] dark:bg-[#090B0E]">
        <div className="text-center flex flex-col items-center gap-3">
          <BrandLogo size="md" />
          <div className="space-y-0.5">
            <p className="font-display text-base font-semibold text-zinc-950 dark:text-white">
              StrideCampus
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Opening workspace...</p>
          </div>
        </div>
      </div>
    );
  }
  const unreadNotifCount = notifications.filter((n) => !n.read).length;
  const todayDailyXp = getDailyXpEarned(xpLedger, todayDateKey());
  const levelStats = xpProgressInCurrentLevel(profile.xp);
  const levelProgressPct = levelStats.percent;
  const currentAcc: AccessibilityPrefs = privateInfo?.accessibility || {
    largeText: false,
    highContrast: false,
    darkMode:
      typeof window !== 'undefined'
        ? window.localStorage.getItem('stridecampus_theme') !== 'light'
        : true,
  };
  const isApprovedOrganiser = Boolean(
    (organiserRequest?.status === 'approved' &&
      organiserRequest.collegeId === profile.collegeId) ||
      isAdminUser
  );

  const handleDismissAlert = async (alert: SmartSocialAlert) => {
    setDismissedAlertIds((prev) => [...prev, alert.id]);
    if (alert.kind === 'social_nudge' && alert.id.startsWith('nudge_')) {
      const nudgeId = alert.id.slice('nudge_'.length);
      try {
        await updateDoc(doc(db, 'challengeNudges', nudgeId), { acknowledged: true });
        setChallengeNudges((prev) =>
          prev.map((n) => (n.id === nudgeId ? { ...n, acknowledged: true } : n))
        );
      } catch {
        // Already dismissed locally
      }
    }
  };

  const handleOpenAlertTarget = (alert: SmartSocialAlert) => {
    if (alert.challengeId) {
      setInitialRoomChallengeId(alert.challengeId);
    }
    setActiveTab(alert.targetTab as NavTab);
  };

  const handleOpenStreakStoryCard = (habit?: HabitItem) => {
    const targetHabit =
      habit ||
      [...habits]
        .filter((h) => (h.currentStreak || 0) >= 7)
        .sort((a, b) => (b.currentStreak || 0) - (a.currentStreak || 0))[0];
    const streakDays = targetHabit?.currentStreak || profile.streakBest || 7;
    setShareStoryPayload({
      kind: 'streak',
      title: targetHabit
        ? `${streakDays}-Day ${targetHabit.title} Streak`
        : `${streakDays}-Day Personal Best Streak`,
      subtitle: 'Habit Streak Milestone',
      statLabel: 'CONSISTENT DAYS',
      statValue: `${streakDays} DAYS`,
      footerLabel: 'Track your daily habits with friends on StrideCampus',
      displayName: profile.displayName,
      username: profile.username,
      collegeName: profile.collegeName,
      avatarId: profile.avatarId,
      photoDataUrl: profile.photoDataUrl,
      level: profile.level,
      xp: profile.xp,
      inviteUrl: typeof window !== 'undefined' ? window.location.origin : '',
    });
  };

  const handleOpenChallengeStoryCard = (ch: ChallengeItem, completed = false) => {
    const part = participations.find((p) => p.challengeId === ch.id);
    setShareStoryPayload({
      kind: 'challenge',
      title: ch.title,
      subtitle: completed ? 'Challenge Completed' : 'Challenge Room Invite',
      statLabel: completed ? 'GOAL ACHIEVED' : 'TARGET GOAL',
      statValue: completed
        ? `${part?.progressValue ?? ch.targetValue} ${ch.unit}`
        : `${ch.targetValue} ${ch.unit}`,
      footerLabel: 'Open direct challenge link on StrideCampus',
      displayName: profile.displayName,
      username: profile.username,
      collegeName: profile.collegeName,
      avatarId: profile.avatarId,
      photoDataUrl: profile.photoDataUrl,
      level: profile.level,
      xp: profile.xp,
      inviteUrl:
        typeof window !== 'undefined'
          ? `${window.location.origin}/?challenge=${encodeURIComponent(ch.id)}&join=${encodeURIComponent(ch.inviteCode || ch.id)}`
          : '',
    });
  };

  if (isWidgetMode) {
    return (
      <HomeWidgetView
        profile={profile}
        habits={habits}
        checkins={checkins}
        xpLedger={xpLedger}
        lastXpGain={lastXpGain}
        onLogHabit={handleLogHabit}
        onOpenFullApp={() => {
          setIsWidgetMode(false);
          if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            url.searchParams.delete('mode');
            window.history.replaceState({}, '', url.toString());
          }
        }}
      />
    );
  }

  // First-time Post-Sign-In Play Store / Mobile App Permissions Flow
  if (permissionsWizardOpen && !hasCompletedAppPermissionsSetup(profile.uid)) {
    return (
      <MobilePermissionsView
        uid={profile.uid}
        displayName={profile.displayName}
        onComplete={() => setPermissionsWizardOpen(false)}
      />
    );
  }

  type NavGroup = 'workspace' | 'community' | 'insights';

  const navItems: {
    id: NavTab;
    label: string;
    group: NavGroup;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'today', label: 'Home', group: 'workspace', icon: LayoutDashboard },
    { id: 'habits', label: 'Habits', group: 'workspace', icon: Repeat },
    { id: 'tasks', label: 'Tasks', group: 'workspace', icon: CheckSquare },
    { id: 'challenges', label: 'Challenges', group: 'community', icon: Compass },
    { id: 'social', label: 'Social', group: 'community', icon: Users },
    { id: 'campus', label: 'Campus', group: 'community', icon: Building2 },
    { id: 'rewards', label: 'Rewards', group: 'insights', icon: Gift },
    { id: 'analytics', label: 'Analytics', group: 'insights', icon: BarChart3 },
    {
      id: 'notifications',
      label: 'Activity',
      group: 'insights',
      icon: Bell,
      badge: unreadNotifCount > 0 ? unreadNotifCount : undefined,
    },
    { id: 'account', label: 'Settings', group: 'insights', icon: UserIcon },
    ...(isAdminUser
      ? [{ id: 'admin' as const, label: 'Admin', group: 'insights' as const, icon: ShieldCheck }]
      : []),
  ];

  const navGroups: { id: NavGroup; title: string }[] = [
    { id: 'workspace', title: 'You' },
    { id: 'community', title: 'Community' },
    { id: 'insights', title: 'Progress & Account' },
  ];

  const activeTitleMap: Record<NavTab, { title: string; subtitle: string }> = {
    today: {
      title: 'Home',
      subtitle: 'Today’s habits, tasks, and routines',
    },
    tasks: {
      title: 'Tasks',
      subtitle: 'Assignments, deadlines, and checklists',
    },
    habits: {
      title: 'Habits & Routines',
      subtitle: 'Daily habits, step sequences, and 14-day history',
    },
    challenges: {
      title: 'Challenges',
      subtitle: 'Personal, friend, and campus challenges',
    },
    social: {
      title: 'Friends & Groups',
      subtitle: 'Connect with students and private study groups',
    },
    campus: {
      title: 'Campus & Leagues',
      subtitle: 'Colleges, announcements, competitions, and standings',
    },
    rewards: {
      title: 'Rewards & Badges',
      subtitle: 'Level progress, unlocked badges, and store items',
    },
    analytics: {
      title: 'Analytics',
      subtitle: 'Weekly consistency trends and habit suggestions',
    },
    notifications: {
      title: 'Activity',
      subtitle: 'Notifications, reminders, and quiet hours',
    },
    account: {
      title: 'Settings',
      subtitle: 'Profile, privacy, display, and data export',
    },
    admin: {
      title: 'Admin Console',
      subtitle: 'College verification, moderation, rewards, and audit logs',
    },
  };

  const mobileTabs: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'today', label: 'Home', icon: LayoutDashboard },
    { id: 'habits', label: 'Habits', icon: Repeat },
    { id: 'tasks', label: 'Tasks', icon: CheckSquare },
    { id: 'challenges', label: 'Challenges', icon: Compass },
  ];
  const isMoreTabActive = [
    'social',
    'campus',
    'rewards',
    'analytics',
    'notifications',
    'account',
    'admin',
  ].includes(activeTab);

  return (
    <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#090B0E] text-zinc-900 dark:text-zinc-100 flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 border-r border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1016] sticky top-0 h-screen">
        <div className="h-14 px-4 flex items-center border-b border-zinc-200/80 dark:border-white/[0.07] shrink-0">
          <BrandLockup size="sm" />
        </div>

        <nav aria-label="Primary navigation" className="flex-1 px-2.5 py-3 space-y-4 overflow-y-auto">
          {navGroups.map((group, groupIdx) => (
            <div
              key={group.id}
              className={
                groupIdx > 0
                  ? 'pt-3 border-t border-zinc-200/70 dark:border-white/[0.07] space-y-0.5'
                  : 'space-y-0.5'
              }
            >
              <p className="px-3 pb-1 text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
                {group.title}
              </p>
              {navItems
                .filter((item) => item.group === group.id)
                .map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`relative w-full flex items-center justify-between gap-2.5 px-3 py-2 min-h-[38px] rounded-lg text-[13px] transition-colors ${
                        active
                          ? 'bg-blue-50/90 dark:bg-white/[0.07] text-zinc-950 dark:text-white font-semibold'
                          : 'font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/80 dark:hover:bg-white/[0.04] hover:text-zinc-950 dark:hover:text-zinc-100'
                      }`}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-blue-600 dark:bg-blue-500"
                        />
                      )}
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-[17px] h-[17px] shrink-0 ${
                            active
                              ? 'text-blue-600 dark:text-blue-400'
                              : 'text-zinc-400 dark:text-zinc-500'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge !== undefined && (
                        <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-rose-600 text-white text-[10px] font-mono font-semibold inline-flex items-center justify-center tabular-nums">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
            </div>
          ))}
        </nav>

        {/* Bottom Profile Summary */}
        <div className="p-3 border-t border-zinc-200/80 dark:border-white/[0.07] shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('account')}
            className="w-full p-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-white/[0.05] transition-colors text-left space-y-2"
          >
            <div className="flex items-center gap-2.5">
              <UserAvatar
                displayName={profile.displayName}
                avatarId={profile.avatarId}
                photoDataUrl={profile.photoDataUrl}
                avatarFrame={profile.avatarFrame}
                size="sm"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-zinc-950 dark:text-zinc-100 truncate">
                  {profile.displayName}
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums truncate">
                  Lv {profile.level} · {profile.xp} XP
                </p>
              </div>
            </div>
            <div className="h-1 rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden">
              <div
                className="h-full bg-blue-600 dark:bg-blue-500 rounded-full transition-all duration-300"
                style={{ width: `${levelProgressPct}%` }}
              />
            </div>
          </button>
        </div>
      </aside>

      {/* Mobile "Menu" Bottom Sheet */}
      {mobileMoreOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="More app sections"
        >
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={() => setMobileMoreOpen(false)}
          />
          <div className="relative z-10 w-full bg-white dark:bg-[#11141B] border-t border-zinc-200 dark:border-white/[0.1] rounded-t-2xl px-5 pt-3 pb-7 pb-safe max-h-[82vh] overflow-y-auto space-y-4">
            <div className="w-9 h-1 rounded-full bg-zinc-300 dark:bg-white/[0.18] mx-auto" />

            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-zinc-50 dark:bg-[#171B24] border border-zinc-200/80 dark:border-white/[0.07]">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('account');
                  setMobileMoreOpen(false);
                }}
                className="flex items-center gap-3 min-w-0 text-left flex-1"
              >
                <UserAvatar
                  displayName={profile.displayName}
                  avatarId={profile.avatarId}
                  photoDataUrl={profile.photoDataUrl}
                  avatarFrame={profile.avatarFrame}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-zinc-950 dark:text-white truncate">
                    {profile.displayName}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums truncate">
                    Lv {profile.level} · {profile.xp} XP · {todayDailyXp}/{DAILY_XP_CAP} today
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() =>
                  void handleSavePreferences({
                    accessibility: { ...currentAcc, darkMode: !currentAcc.darkMode },
                  })
                }
                aria-label={currentAcc.darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
                className="p-2.5 min-w-[44px] min-h-[44px] rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#0D1016] text-zinc-700 dark:text-zinc-200 flex items-center justify-center shrink-0"
              >
                {currentAcc.darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  { id: 'social' as NavTab, label: 'Social & Groups', icon: Users },
                  { id: 'campus' as NavTab, label: 'Campus & Leagues', icon: Building2 },
                  { id: 'rewards' as NavTab, label: 'Rewards & Quests', icon: Gift },
                  { id: 'analytics' as NavTab, label: 'Analytics & AI', icon: BarChart3 },
                  {
                    id: 'notifications' as NavTab,
                    label: 'Activity & Alerts',
                    icon: Bell,
                    badge: unreadNotifCount + smartAlerts.length,
                  },
                  { id: 'account' as NavTab, label: 'Settings & Profile', icon: UserIcon },
                ] as {
                  id: NavTab;
                  label: string;
                  icon: React.ComponentType<{ className?: string }>;
                  badge?: number;
                }[]
              ).map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMoreOpen(false);
                    }}
                    className={`flex items-center justify-between gap-2 px-3.5 py-3 min-h-[48px] rounded-xl border text-left transition-colors ${
                      active
                        ? 'border-blue-600 bg-blue-500/[0.1] text-blue-700 dark:text-blue-300 font-semibold'
                        : 'border-zinc-200 dark:border-white/[0.08] bg-zinc-50/70 dark:bg-[#171B24] text-zinc-800 dark:text-zinc-100 font-medium'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0 text-xs">
                      <Icon className="w-4 h-4 shrink-0 text-blue-600 dark:text-blue-400" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-mono font-semibold inline-flex items-center justify-center shrink-0">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  setIsWidgetMode(true);
                }}
                className="flex items-center gap-2.5 px-3.5 py-3 min-h-[48px] rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-zinc-50/70 dark:bg-[#171B24] text-zinc-800 dark:text-zinc-100 text-xs font-medium text-left"
              >
                <Smartphone className="w-4 h-4 shrink-0 text-blue-600 dark:text-blue-400" />
                <span className="truncate">Home Widget</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  setPermissionsWizardOpen(true);
                }}
                className="flex items-center gap-2.5 px-3.5 py-3 min-h-[48px] rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-zinc-50/70 dark:bg-[#171B24] text-zinc-800 dark:text-zinc-100 text-xs font-medium text-left"
              >
                <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span className="truncate">App Permissions</span>
              </button>

              {isAdminUser && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('admin');
                    setMobileMoreOpen(false);
                  }}
                  className="col-span-2 flex items-center justify-center gap-2 px-3.5 py-3 min-h-[48px] rounded-xl border border-blue-500/30 bg-blue-500/[0.08] text-blue-700 dark:text-blue-300 text-xs font-semibold"
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Open Admin Console</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main App Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Top Header */}
        <header className="h-14 bg-white/90 dark:bg-[#090B0E]/85 backdrop-blur-md border-b border-zinc-200/80 dark:border-white/[0.07] px-4 md:px-6 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="lg:hidden shrink-0">
              <BrandLogo size="sm" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-sm sm:text-[15px] font-semibold text-zinc-950 dark:text-white truncate">
                {activeTitleMap[activeTab].title}
              </h1>
              <p className="hidden xl:block text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                {activeTitleMap[activeTab].subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 text-xs">
            {!isOnline && (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 font-medium whitespace-nowrap shrink-0">
                <WifiOff className="w-3.5 h-3.5" />
                Offline
              </span>
            )}

            <button
              type="button"
              onClick={() =>
                void handleSavePreferences({
                  accessibility: { ...currentAcc, darkMode: !currentAcc.darkMode },
                })
              }
              aria-label={currentAcc.darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              title={currentAcc.darkMode ? 'Light mode' : 'Dark mode'}
              className="hidden lg:inline-flex w-9 h-9 rounded-lg items-center justify-center hover:bg-zinc-100 dark:hover:bg-white/[0.06] text-zinc-600 dark:text-zinc-300 transition-colors"
            >
              {currentAcc.darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('notifications')}
              aria-label="Open activity and notifications"
              className="relative w-10 h-10 rounded-lg flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-white/[0.06] text-zinc-600 dark:text-zinc-300 transition-colors"
            >
              <Bell className="w-[18px] h-[18px]" />
              {unreadNotifCount + smartAlerts.length > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-mono font-semibold flex items-center justify-center tabular-nums">
                  {unreadNotifCount + smartAlerts.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('account')}
              aria-label="Account settings"
              className="w-9 h-9 rounded-full flex items-center justify-center ring-1 ring-transparent hover:ring-zinc-300 dark:hover:ring-white/[0.15] transition-all shrink-0"
            >
              <UserAvatar
                displayName={profile.displayName}
                avatarId={profile.avatarId}
                photoDataUrl={profile.photoDataUrl}
                avatarFrame={profile.avatarFrame}
                size="sm"
              />
            </button>
          </div>
        </header>

        {!isOnline && (
          <div className="sm:hidden bg-amber-500/10 border-b border-amber-500/20 px-4 py-1.5 flex items-center justify-center gap-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
            <WifiOff className="w-3 h-3" />
            Offline mode — changes sync automatically
          </div>
        )}

        {/* Floating Feedback Toast */}
        {toast && (
          <div className="fixed bottom-20 lg:bottom-5 right-4 sm:right-5 z-50 max-w-sm w-full px-4 sm:px-0 pointer-events-none">
            <div
              role="status"
              className={`pointer-events-auto px-4 py-3 rounded-xl border text-xs flex items-center justify-between gap-3 ${
                toast.tone === 'error'
                  ? 'bg-rose-950/95 border-rose-500/40 text-rose-100'
                  : 'bg-[#171B24] border-white/[0.12] text-zinc-100'
              }`}
            >
              <span className="leading-snug">{toast.text}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss message"
                className="p-1 rounded-md text-zinc-400 hover:text-white shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Active Module Content */}
        <main className="flex-1 p-4 md:p-6 pb-24 lg:pb-8 max-w-6xl w-full mx-auto">
          {activeTab === 'today' && (
            <TodayView
              profile={profile}
              tasks={tasks}
              habits={habits}
              routines={routines}
              checkins={checkins}
              xpLedger={xpLedger}
              offlineQueue={offlineQueue}
              isOnline={isOnline}
              notificationPrefs={privateInfo?.notificationPrefs}
              quietHours={privateInfo?.quietHours}
              smartAlerts={smartAlerts}
              lastXpGain={lastXpGain}
              onDismissAlert={(alert) => void handleDismissAlert(alert)}
              onOpenAlertTarget={handleOpenAlertTarget}
              onOpenWidgetMode={() => setIsWidgetMode(true)}
              onShareStreakCard={handleOpenStreakStoryCard}
              onToggleTask={handleToggleTask}
              onLogHabit={handleLogHabit}
              onRunRoutine={handleRunRoutine}
              onSyncOfflineQueue={handleSyncOfflineQueue}
              onNavigate={(tab) => setActiveTab(tab as NavTab)}
            />
          )}

          {activeTab === 'tasks' && (
            <TasksView
              tasks={tasks}
              onCreateTask={handleCreateTask}
              onUpdateTask={handleUpdateTask}
              onToggleTask={handleToggleTask}
              onToggleSubtask={handleToggleSubtask}
              onRescheduleTask={handleRescheduleTask}
              onDeleteTask={handleDeleteTask}
              onExportICS={handleExportICS}
            />
          )}

          {activeTab === 'habits' && (
            <HabitsRoutinesView
              habits={habits}
              routines={routines}
              checkins={checkins}
              onCreateHabit={handleCreateHabit}
              onUpdateHabit={handleUpdateHabit}
              onUpdateHabitStatus={handleUpdateHabitStatus}
              onDeleteHabit={handleDeleteHabit}
              onCreateRoutine={handleCreateRoutine}
              onUpdateRoutine={handleUpdateRoutine}
              onDeleteRoutine={handleDeleteRoutine}
              onUpdateRoutineOrder={handleUpdateRoutineOrder}
              onRunRoutine={handleRunRoutine}
              onLogHabit={handleLogHabit}
              onShareStreakCard={handleOpenStreakStoryCard}
            />
          )}

          {activeTab === 'challenges' && (
            <ChallengesView
              profile={profile}
              isAdmin={isAdminUser}
              challenges={challenges}
              participations={participations}
              submissions={submissions.filter((s) => s.userId === profile.uid)}
              peerSubmissions={peerSubmissions}
              challengeInvites={challengeInvites}
              friends={friendships
                .filter((f) => f.status === 'accepted')
                .map((f) => {
                  const otherId = f.participants.find((id) => id !== profile.uid) || '';
                  return publicStudents.find((s) => s.uid === otherId);
                })
                .filter((u): u is UserProfile => Boolean(u))}
              roomParticipantsMap={roomParticipantsMap}
              sentNudgesToday={sentNudgesToday}
              initialRoomChallengeId={initialRoomChallengeId}
              onClearInitialRoom={() => setInitialRoomChallengeId(null)}
              onLoadRoomParticipants={handleLoadRoomParticipants}
              onSendChallengeNudge={handleSendChallengeNudge}
              onOpenShareCard={handleOpenChallengeStoryCard}
              isApprovedOrganiser={isApprovedOrganiser}
              onCreateChallenge={handleCreateChallenge}
              onJoinChallenge={handleJoinChallenge}
              onLeaveChallenge={handleLeaveChallenge}
              onLogChallengeProgress={handleLogChallengeProgress}
              onJoinByInviteCode={handleJoinByInviteCode}
              onInviteFriendToChallenge={handleInviteFriendToChallenge}
              onRespondChallengeInvite={handleRespondChallengeInvite}
              onReviewPeerSubmission={handleReviewPeerSubmission}
              onReportTarget={handleReportTarget}
              onAppealSubmission={handleAppealSubmission}
            />
          )}

          {activeTab === 'social' && (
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
              onLoadGroupFeed={loadGroupFeed}
              onInviteToGroup={handleInviteToGroup}
              onUpdateGroupSettings={handleUpdateGroupSettings}
              onLaunchGroupChallenge={() => setActiveTab('challenges')}
            />
          )}

          {activeTab === 'campus' && (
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

          {activeTab === 'rewards' && (
            <RewardsQuestsView
              profile={profile}
              rewards={rewards}
              redemptions={redemptions.filter((r) => r.userId === profile.uid)}
              xpLedger={xpLedger}
              checkinsTodayCount={
                checkins.filter(
                  (c) =>
                    c.dateKey === todayDateKey() &&
                    (c.status === 'completed' || c.status === 'partial')
                ).length
              }
              tasksCompletedCount={tasks.filter((t) => t.status === 'completed').length}
              joinedChallengesCount={participations.length}
              onRedeemReward={handleRedeemReward}
              onEquipAvatarFrame={handleEquipAvatarFrame}
              onClaimQuest={handleClaimQuest}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsAiView
              profile={profile}
              tasks={tasks}
              habits={habits}
              routines={routines}
              participations={participations}
              checkins={checkins}
              onAddRecommendedHabit={handleCreateHabit}
            />
          )}

          {(activeTab === 'notifications' || activeTab === 'account') && (
            <AccountNotificationsView
              mode={activeTab}
              profile={profile}
              isAdmin={isAdminUser}
              privateInfo={privateInfo}
              notifications={notifications}
              smartAlerts={smartAlerts}
              sessions={sessions}
              currentSessionId={currentSessionId}
              supportTickets={supportTickets.filter((t) => t.userId === profile.uid)}
              onOpenAlertTarget={handleOpenAlertTarget}
              onDismissAlert={(alert) => void handleDismissAlert(alert)}
              onOpenWidgetMode={() => setIsWidgetMode(true)}
              onOpenPermissionsSetup={() => setPermissionsWizardOpen(true)}
              onMarkNotificationRead={handleMarkNotificationRead}
              onSaveProfile={handleSaveProfile}
              onSavePreferences={handleSavePreferences}
              onRevokeSession={handleRevokeSession}
              onSubmitSupportTicket={handleSubmitSupportTicket}
              onDeleteAccountPermanently={handleDeleteAccountPermanently}
              onExportData={handleExportPersonalData}
              onSignOut={async () => {
                await signOut(auth);
              }}
            />
          )}

          {activeTab === 'admin' && isAdminUser && (
            <AdminModerationView
              colleges={colleges}
              organiserRequests={allOrganiserRequests}
              reports={reports}
              submissions={submissions}
              redemptions={redemptions}
              auditLogs={auditLogs}
              allUsers={allUsers}
              challenges={challenges}
              supportTickets={supportTickets}
              onVerifyCollege={handleVerifyCollege}
              onReviewOrganiser={handleReviewOrganiser}
              onResolveReport={handleResolveReport}
              onReviewSubmission={handleReviewSubmission}
              onFulfilRedemption={handleFulfilRedemption}
              onCreateReward={handleAdminCreateReward}
              onWarnOrSuspendUser={handleAdminWarnOrSuspendUser}
              onFlagChallenge={handleAdminFlagChallenge}
              onReplySupportTicket={handleAdminReplyTicket}
            />
          )}
        </main>
      </div>

      {/* Shareable Achievement Story / WhatsApp Status Card Modal */}
      {shareStoryPayload && (
        <ShareAchievementModal
          payload={shareStoryPayload}
          onClose={() => setShareStoryPayload(null)}
        />
      )}

      {/* Re-opened App Permissions Modal (from Settings or Menu) */}
      {permissionsWizardOpen && hasCompletedAppPermissionsSetup(profile.uid) && (
        <MobilePermissionsView
          uid={profile.uid}
          displayName={profile.displayName}
          isModal
          onComplete={() => setPermissionsWizardOpen(false)}
        />
      )}

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Quick mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-16 pb-safe bg-white/95 dark:bg-[#0D1016]/95 backdrop-blur-md border-t border-zinc-200 dark:border-white/[0.08] flex items-center justify-around px-1"
      >
        {mobileTabs.map((item) => {
          const Icon = item.icon;
          const active = !mobileMoreOpen && activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMoreOpen(false);
              }}
              className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-2 min-h-[48px] rounded-lg text-[11px] font-medium transition-colors ${
                active
                  ? 'text-blue-600 dark:text-blue-400 font-semibold'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMoreOpen((v) => !v)}
          aria-expanded={mobileMoreOpen}
          className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-2 min-h-[48px] rounded-lg text-[11px] font-medium transition-colors ${
            mobileMoreOpen || isMoreTabActive
              ? 'text-blue-600 dark:text-blue-400 font-semibold'
              : 'text-zinc-500 dark:text-zinc-400'
          }`}
        >
          <LayoutGrid className="w-5 h-5" />
          <span>Menu</span>
        </button>
      </nav>
    </div>
  );
}
