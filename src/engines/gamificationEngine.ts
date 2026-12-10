import {
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { HabitDifficulty, XpLedgerEntry } from '../types/platform';

// GAM-03 & Rule #7: Transparent Level Progression Rules
export const DAILY_XP_CAP = 300;
export const XP_PER_LEVEL = 150;

export function computeLevelFromXp(totalXp: number): number {
  if (totalXp <= 0) return 1;
  return Math.floor(totalXp / XP_PER_LEVEL) + 1;
}

export function xpProgressInCurrentLevel(totalXp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  percent: number;
} {
  const level = computeLevelFromXp(totalXp);
  const currentLevelXp = totalXp % XP_PER_LEVEL;
  const percent = Math.min(100, Math.round((currentLevelXp / XP_PER_LEVEL) * 100));
  return { level, currentLevelXp, nextLevelXp: XP_PER_LEVEL, percent };
}

export function getHabitXpValue(difficulty: HabitDifficulty, isPartial: boolean): number {
  const base = difficulty === 'hard' ? 35 : difficulty === 'medium' ? 25 : 15;
  return isPartial ? Math.max(5, Math.round(base * 0.5)) : base;
}

export function getTaskXpValue(priority: 'low' | 'medium' | 'high'): number {
  return priority === 'high' ? 30 : priority === 'medium' ? 20 : 10;
}

export function getDailyXpEarned(ledger: XpLedgerEntry[], dateKey: string): number {
  return ledger
    .filter((entry) => entry.dateKey === dateKey)
    .reduce((sum, entry) => sum + entry.xpDelta, 0);
}

// Engine 4 (GAM-17, GAM-18, Rules #4 & #13):
// Deterministic idempotent XP award: one activity = one ledger record = one XP award.
export async function awardActivityXpOnce(params: {
  uid: string;
  sourceType: XpLedgerEntry['sourceType'];
  sourceId: string;
  rawXp: number;
  rawCoins: number;
  reason: string;
  dateKey: string;
  currentXp: number;
  currentCoins: number;
  dailyXpUsed: number;
}): Promise<{ awarded: boolean; xpDelta: number; coinsDelta: number }> {
  const {
    uid,
    sourceType,
    sourceId,
    rawXp,
    rawCoins,
    reason,
    dateKey,
    currentXp,
    dailyXpUsed,
  } = params;

  const safeId = `${uid}_${sourceType}_${sourceId}`.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  const ledgerRef = doc(db, 'xpLedger', safeId);

  try {
    const existingSnap = await getDoc(ledgerRef);
    if (existingSnap.exists()) {
      // Rule #4 & #13: Already awarded — never award duplicate XP
      return { awarded: false, xpDelta: 0, coinsDelta: 0 };
    }

    const remainingDailyCap = Math.max(0, DAILY_XP_CAP - dailyXpUsed);
    const xpDelta = Math.min(rawXp, remainingDailyCap);
    const coinsDelta = xpDelta > 0 ? rawCoins : 0;

    if (xpDelta === 0 && coinsDelta === 0) {
      return { awarded: false, xpDelta: 0, coinsDelta: 0 };
    }

    await setDoc(ledgerRef, {
      ownerId: uid,
      sourceType,
      sourceId: sourceId.slice(0, 140),
      xpDelta,
      coinsDelta,
      reason: reason.slice(0, 180),
      dateKey,
      createdAt: serverTimestamp(),
    });

    const nextXp = currentXp + xpDelta;
    const nextLevel = computeLevelFromXp(nextXp);

    await updateDoc(doc(db, 'users', uid), {
      xp: increment(xpDelta),
      weeklyXp: increment(xpDelta),
      monthlyXp: increment(xpDelta),
      coins: increment(coinsDelta),
      level: nextLevel,
      updatedAt: serverTimestamp(),
    });

    return { awarded: true, xpDelta, coinsDelta };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `xpLedger/${safeId}`);
  }
}
