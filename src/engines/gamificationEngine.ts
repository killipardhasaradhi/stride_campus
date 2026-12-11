import {
  doc,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { HabitDifficulty, XpLedgerEntry } from '../types/platform';

// Transparent Level Progression Rules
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

// Deterministic atomic idempotent XP award:
// Reads ledger + user doc and commits xpLedger + user balance updates in a single Firestore transaction.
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
}): Promise<{
  awarded: boolean;
  xpDelta: number;
  coinsDelta: number;
  nextXp?: number;
  nextWeeklyXp?: number;
  nextMonthlyXp?: number;
  nextCoins?: number;
  nextLevel?: number;
}> {
  const {
    uid,
    sourceType,
    sourceId,
    rawXp,
    rawCoins,
    reason,
    dateKey,
    dailyXpUsed,
  } = params;

  const safeId = `${uid}_${sourceType}_${sourceId}`.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  const ledgerRef = doc(db, 'xpLedger', safeId);
  const userRef = doc(db, 'users', uid);

  try {
    return await runTransaction(db, async (tx) => {
      const [existingSnap, userSnap] = await Promise.all([
        tx.get(ledgerRef),
        tx.get(userRef),
      ]);

      if (existingSnap.exists()) {
        return { awarded: false, xpDelta: 0, coinsDelta: 0 };
      }
      if (!userSnap.exists()) {
        throw new Error('User profile does not exist.');
      }

      const remainingDailyCap = Math.max(0, DAILY_XP_CAP - Math.max(0, dailyXpUsed));
      const xpDelta = Math.min(Math.max(0, rawXp), remainingDailyCap);
      const coinsDelta = xpDelta > 0 ? Math.max(0, rawCoins) : 0;

      if (xpDelta === 0 && coinsDelta === 0) {
        return { awarded: false, xpDelta: 0, coinsDelta: 0 };
      }

      const uData = userSnap.data() as Record<string, unknown>;
      const baseXp = typeof uData.xp === 'number' && Number.isFinite(uData.xp) ? uData.xp : 0;
      const baseWeeklyXp =
        typeof uData.weeklyXp === 'number' && Number.isFinite(uData.weeklyXp) ? uData.weeklyXp : 0;
      const baseMonthlyXp =
        typeof uData.monthlyXp === 'number' && Number.isFinite(uData.monthlyXp)
          ? uData.monthlyXp
          : 0;
      const baseCoins =
        typeof uData.coins === 'number' && Number.isFinite(uData.coins) ? uData.coins : 0;

      const nextXp = baseXp + xpDelta;
      const nextWeeklyXp = baseWeeklyXp + xpDelta;
      const nextMonthlyXp = baseMonthlyXp + xpDelta;
      const nextCoins = baseCoins + coinsDelta;
      const nextLevel = computeLevelFromXp(nextXp);

      tx.set(ledgerRef, {
        ownerId: uid,
        sourceType,
        sourceId: sourceId.slice(0, 140),
        xpDelta,
        coinsDelta,
        reason: reason.slice(0, 180),
        dateKey,
        createdAt: serverTimestamp(),
      });

      tx.update(userRef, {
        xp: nextXp,
        weeklyXp: nextWeeklyXp,
        monthlyXp: nextMonthlyXp,
        coins: nextCoins,
        level: nextLevel,
        updatedAt: serverTimestamp(),
      });

      return {
        awarded: true,
        xpDelta,
        coinsDelta,
        nextXp,
        nextWeeklyXp,
        nextMonthlyXp,
        nextCoins,
        nextLevel,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `xpLedger/${safeId}`);
  }
}
