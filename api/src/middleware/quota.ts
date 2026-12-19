import type { MiddlewareHandler } from 'hono';
import { Timestamp } from 'firebase-admin/firestore';
import { getAdminDb } from '../firebase.js';
import type { AuthUser } from './auth.js';

export interface QuotaCheckResult {
  allowed: boolean;
  count: number;
  limit: number;
  remaining: number;
}

export interface QuotaStore {
  consume: (uid: string, dateKey: string, limit: number) => Promise<QuotaCheckResult>;
}

export function getUtcDateKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export const firestoreQuotaStore: QuotaStore = {
  async consume(uid: string, dateKey: string, limit: number): Promise<QuotaCheckResult> {
    const db = getAdminDb();
    const docRef = db.collection('users').doc(uid).collection('quotas').doc(dateKey);

    return db.runTransaction(async (tx) => {
      const snap = await tx.get(docRef);
      const current = snap.exists ? Number(snap.get('count') || 0) : 0;

      if (current >= limit) {
        return { allowed: false, count: current, limit, remaining: 0 };
      }

      const nextCount = current + 1;
      const expiresAt = Timestamp.fromDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
      tx.set(
        docRef,
        {
          count: nextCount,
          limit,
          updatedAt: Timestamp.now(),
          expiresAt,
        },
        { merge: true }
      );

      return {
        allowed: true,
        count: nextCount,
        limit,
        remaining: Math.max(0, limit - nextCount),
      };
    });
  },
};

export function createQuotaMiddleware(options: {
  dailyLimit: number;
  store?: QuotaStore;
}): MiddlewareHandler<{ Variables: { user: AuthUser; quota: QuotaCheckResult } }> {
  const store = options.store ?? firestoreQuotaStore;

  return async (c, next) => {
    const user = c.get('user');
    const customLimit =
      typeof user.claims.dailyQuota === 'number' && user.claims.dailyQuota > 0
        ? user.claims.dailyQuota
        : options.dailyLimit;

    const result = await store.consume(user.uid, getUtcDateKey(), customLimit);
    c.header('X-Quota-Limit', String(result.limit));
    c.header('X-Quota-Remaining', String(result.remaining));

    if (!result.allowed) {
      return c.json(
        {
          error: 'Actions.rateLimitError',
          message: 'Daily quota exceeded.',
          limit: result.limit,
          remaining: 0,
        },
        429
      );
    }

    c.set('quota', result);
    await next();
  };
}
