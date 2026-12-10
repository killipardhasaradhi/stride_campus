import {
  ChallengeItem,
  ChallengeNudgeItem,
  ChallengeParticipant,
  CheckInRecord,
  FriendshipItem,
  HabitItem,
  SmartSocialAlert,
  UserProfile,
} from '../types/platform';
import { isHabitScheduledOnDate, todayDateKey } from './trackingEngine';

export function computeChallengeRemainingHours(ch: ChallengeItem): number | null {
  let endMs: number | null = null;
  if (ch.endDate) {
    const parsed = Date.parse(`${ch.endDate}T23:59:59`);
    if (!Number.isNaN(parsed)) endMs = parsed;
  } else if (ch.startDate) {
    const startParsed = Date.parse(`${ch.startDate}T00:00:00`);
    if (!Number.isNaN(startParsed)) {
      endMs = startParsed + ch.durationDays * 86400000;
    }
  } else if (
    ch.createdAt &&
    typeof ch.createdAt === 'object' &&
    'toMillis' in (ch.createdAt as Record<string, unknown>)
  ) {
    const startMs = (ch.createdAt as { toMillis: () => number }).toMillis();
    endMs = startMs + ch.durationDays * 86400000;
  }
  if (endMs === null) return null;
  return (endMs - Date.now()) / 3600000;
}

export function buildSmartSocialAlerts(params: {
  profile: UserProfile;
  publicStudents: UserProfile[];
  friendships: FriendshipItem[];
  challenges: ChallengeItem[];
  participations: ChallengeParticipant[];
  nudges: ChallengeNudgeItem[];
  habits: HabitItem[];
  checkins: CheckInRecord[];
}): SmartSocialAlert[] {
  const {
    profile,
    publicStudents,
    friendships,
    challenges,
    participations,
    nudges,
    habits,
    checkins,
  } = params;
  const alerts: SmartSocialAlert[] = [];
  const today = todayDateKey();

  // 1. Incoming Social Nudges from challenge rooms today
  nudges
    .filter((n) => n.recipientId === profile.uid && n.dateKey === today && !n.acknowledged)
    .slice(0, 3)
    .forEach((n) => {
      alerts.push({
        id: `nudge_${n.id}`,
        kind: 'social_nudge',
        title: `${n.senderName} nudged you`,
        body: n.message || `Reminder in "${n.challengeTitle}" — log your progress today!`,
        targetTab: 'challenges',
        challengeId: n.challengeId,
        urgent: true,
      });
    });

  // 2. Leaderboard overtake / close-race alerts (ranked by XP)
  const acceptedFriendIds = new Set<string>();
  friendships
    .filter((f) => f.status === 'accepted')
    .forEach((f) => {
      f.participants.forEach((id) => {
        if (id !== profile.uid) acceptedFriendIds.add(id);
      });
    });

  const rankedPeers = [
    profile,
    ...publicStudents.filter((s) => s.uid !== profile.uid && s.showOnLeaderboard !== false),
  ].sort((a, b) => b.xp - a.xp);
  const myIndex = rankedPeers.findIndex((p) => p.uid === profile.uid);
  const personJustAhead = myIndex > 0 ? rankedPeers[myIndex - 1] : null;

  if (personJustAhead) {
    const gap = Math.max(1, personJustAhead.xp - profile.xp);
    const isFriend = acceptedFriendIds.has(personJustAhead.uid);
    const lastRankKey = `stridecampus_last_rank_${profile.uid}`;
    let prevRank: number | null = null;
    try {
      const raw = localStorage.getItem(lastRankKey);
      if (raw) prevRank = Number(raw);
      localStorage.setItem(lastRankKey, String(myIndex + 1));
    } catch {
      // ignore storage errors
    }
    const passedRecently = prevRank !== null && myIndex + 1 > prevRank;

    if (passedRecently || (isFriend && gap <= 80) || gap <= 40) {
      alerts.push({
        id: `lb_ahead_${personJustAhead.uid}`,
        kind: 'leaderboard_pass',
        title: passedRecently
          ? `${personJustAhead.displayName} just passed you!`
          : `Catch ${personJustAhead.displayName} (#${myIndex})`,
        body: `${isFriend ? 'Your friend ' : ''}${personJustAhead.displayName} is only ${gap} XP ahead on the leaderboard. Complete 1 habit or challenge check-in to move up!`,
        targetTab: 'campus',
        urgent: passedRecently,
      });
    }
  }

  // 3. Challenge ending in <= 3 hours (or final 12 hours window)
  const joinedParts = participations.filter((p) => p.userId === profile.uid && !p.completed);
  for (const part of joinedParts) {
    const ch = challenges.find((c) => c.id === part.challengeId);
    if (!ch || ch.status !== 'active') continue;
    const hoursLeft = computeChallengeRemainingHours(ch);
    if (hoursLeft !== null && hoursLeft > 0 && hoursLeft <= 12) {
      const urgent = hoursLeft <= 3;
      const hrs = Math.floor(hoursLeft);
      const mins = Math.max(1, Math.round((hoursLeft - hrs) * 60));
      alerts.push({
        id: `ending_${ch.id}`,
        kind: 'challenge_ending',
        title: urgent
          ? `"${ch.title}" ends in ${hrs > 0 ? `${hrs}h ` : ''}${mins}m!`
          : `Final day for "${ch.title}"`,
        body: `${part.progressValue}/${ch.targetValue} ${ch.unit} logged. Finish strong before the deadline closes!`,
        targetTab: 'challenges',
        challengeId: ch.id,
        urgent,
      });
    }
  }

  // 4. Evening Streak Protection Alert (at risk after 19:00)
  const hourNow = new Date().getHours();
  if (hourNow >= 19) {
    const todayCheckins = new Set(
      checkins
        .filter((c) => c.dateKey === today && c.status !== 'missed')
        .map((c) => c.habitId)
    );
    const atRiskHabit = habits
      .filter(
        (h) =>
          h.status === 'active' &&
          (h.currentStreak || 0) >= 3 &&
          isHabitScheduledOnDate(h, today) &&
          !todayCheckins.has(h.id)
      )
      .sort((a, b) => (b.currentStreak || 0) - (a.currentStreak || 0))[0];

    if (atRiskHabit) {
      alerts.push({
        id: `streak_risk_${atRiskHabit.id}`,
        kind: 'streak_protect',
        title: `Protect your ${atRiskHabit.currentStreak}-day streak`,
        body: `"${atRiskHabit.title}" hasn't been checked off yet today — log it before midnight.`,
        targetTab: 'today',
        urgent: true,
      });
    }
  }

  return alerts;
}
