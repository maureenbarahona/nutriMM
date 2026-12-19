import type { MiddlewareHandler } from 'hono';
import { Timestamp } from '@google-cloud/firestore';
import { getFirestoreDb } from '../firestore.js';
import type { SessionUser } from './session.js';

export interface QuotaCheckResult {
  allowed: boolean;
  count: number;
  limit: number;
  remaining: number;
}

export interface QuotaStore {
  consume: (
    uid: string,
    dateKey: string,
    limit: number,
    ipHash?: string
  ) => Promise<QuotaCheckResult>;
}

export function getUtcDateKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export const firestoreQuotaStore: QuotaStore = {
  async consume(
    uid: string,
    dateKey: string,
    limit: number,
    ipHash?: string
  ): Promise<QuotaCheckResult> {
    const db = getFirestoreDb();
    const userDocRef = db.collection('users').doc(uid).collection('quotas').doc(dateKey);
    const ipLimit = limit * 3;
    const ipDocRef =
      ipHash && ipHash !== 'unknown'
        ? db.collection('ipQuotas').doc(`${ipHash}_${dateKey}`)
        : null;

    return db.runTransaction(async (tx) => {
      const userSnap = await tx.get(userDocRef);
      const userCount = userSnap.exists ? Number(userSnap.get('count') || 0) : 0;

      if (userCount >= limit) {
        return { allowed: false, count: userCount, limit, remaining: 0 };
      }

      let ipCount = 0;
      if (ipDocRef) {
        const ipSnap = await tx.get(ipDocRef);
        ipCount = ipSnap.exists ? Number(ipSnap.get('count') || 0) : 0;
        if (ipCount >= ipLimit) {
          return { allowed: false, count: userCount, limit, remaining: 0 };
        }
      }

      const nextCount = userCount + 1;
      const expiresAt = Timestamp.fromDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
      tx.set(
        userDocRef,
        {
          count: nextCount,
          limit,
          updatedAt: Timestamp.now(),
          expiresAt,
        },
        { merge: true }
      );

      if (ipDocRef) {
        tx.set(
          ipDocRef,
          {
            count: ipCount + 1,
            limit: ipLimit,
            updatedAt: Timestamp.now(),
            expiresAt,
          },
          { merge: true }
        );
      }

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
}): MiddlewareHandler<{ Variables: { user: SessionUser; quota: QuotaCheckResult } }> {
  const store = options.store ?? firestoreQuotaStore;

  return async (c, next) => {
    const user = c.get('user');
    const result = await store.consume(user.uid, getUtcDateKey(), options.dailyLimit, user.ipHash);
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
