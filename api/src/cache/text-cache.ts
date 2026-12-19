import { Timestamp } from '@google-cloud/firestore';
import type { FoodAnalysis } from '../../../shared/schemas.js';
import { getFirestoreDb } from '../firestore.js';
import { resolveFoodTables } from '../db/country-map.js';
import { normalizeSearchText } from '../db/normalize.js';

export interface TextCacheStore {
  get: (key: string) => Promise<FoodAnalysis | null>;
  set: (key: string, value: FoodAnalysis, ttlDays?: number) => Promise<void>;
}

export function buildTextCacheKey(
  foodName: string,
  countryCode: string | undefined,
  locale: 'es' | 'en'
): string {
  const { primaryTable } = resolveFoodTables(countryCode);
  const norm = normalizeSearchText(foodName).replace(/\s+/g, '_').slice(0, 90);
  return `${primaryTable}_${locale}_${norm}`;
}

export const firestoreTextCacheStore: TextCacheStore = {
  async get(key: string): Promise<FoodAnalysis | null> {
    try {
      const snap = await getFirestoreDb().collection('textCache').doc(key).get();
      if (!snap.exists) return null;
      const expiresAt = snap.get('expiresAt') as Timestamp | undefined;
      if (expiresAt && expiresAt.toMillis() <= Date.now()) return null;
      const data = snap.get('data') as FoodAnalysis | undefined;
      return data ? { ...data, isFromCache: true } : null;
    } catch (error) {
      console.warn('Firestore textCache read failed (continuing without cache):', error);
      return null;
    }
  },

  async set(key: string, value: FoodAnalysis, ttlDays = 30): Promise<void> {
    if (!value.foodItem || value.nutrients.length === 0) return;
    try {
      const expiresAt = Timestamp.fromDate(
        new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000)
      );
      await getFirestoreDb()
        .collection('textCache')
        .doc(key)
        .set({
          data: {
            foodItem: value.foodItem,
            nutrients: value.nutrients,
            dataSource: value.dataSource,
            source: value.source,
            ...(value.glycemicIndex ? { glycemicIndex: value.glycemicIndex } : {}),
          },
          createdAt: Timestamp.now(),
          expiresAt,
        });
    } catch (error) {
      console.warn('Firestore textCache write failed (non-fatal):', error);
    }
  },
};
