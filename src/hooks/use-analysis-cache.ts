'use client';

import { useState, useEffect, useCallback } from 'react';
import type { FoodAnalysis } from '@/lib/types';
import { appStorage } from '@/lib/storage';

const CACHE_KEY = 'nutrimm-food-analysis-cache';
const CACHE_VERSION = '1.1';
const MAX_LRU_ENTRIES = 50;

interface CachedData extends FoodAnalysis {
  cachedAt: string;
  lastAccessedAt: number;
  version: string;
}

function normalizeCacheKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeForCache(data: FoodAnalysis): FoodAnalysis {
  // Never persist data:image/* URIs in storage
  const clean: FoodAnalysis = {
    foodItem: data.foodItem,
    nutrients: data.nutrients.map((n) => ({
      name: n.name,
      amount: n.amount,
      unit: n.unit,
    })),
    ...(data.dataSource && !data.dataSource.startsWith('data:image/')
      ? { dataSource: data.dataSource }
      : {}),
    ...(data.source ? { source: data.source } : {}),
    ...(data.glycemicIndex ? { glycemicIndex: data.glycemicIndex } : {}),
  };
  return clean;
}

function evictLru(entries: Record<string, CachedData>): Record<string, CachedData> {
  const keys = Object.keys(entries);
  if (keys.length <= MAX_LRU_ENTRIES) return entries;
  const sorted = keys.sort(
    (a, b) => (entries[b].lastAccessedAt || 0) - (entries[a].lastAccessedAt || 0)
  );
  const kept: Record<string, CachedData> = {};
  for (const k of sorted.slice(0, MAX_LRU_ENTRIES)) {
    kept[k] = entries[k];
  }
  return kept;
}

export function useAnalysisCache() {
  const [cache, setCache] = useState<Record<string, CachedData>>({});
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const saved = appStorage.get(CACHE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as Record<string, CachedData>;
        if (parsed && typeof parsed === 'object') {
          setCache(evictLru(parsed));
        }
      } catch (e) {
        console.error('Error al cargar la caché de análisis:', e);
      }
    }
    setIsLoaded(true);
  }, []);

  const saveToCache = useCallback((name: string, data: FoodAnalysis) => {
    const key = normalizeCacheKey(name);
    if (!key || !data.nutrients || data.nutrients.length === 0) return;

    const safeData = sanitizeForCache(data);
    setCache((prev) => {
      const now = Date.now();
      const next = evictLru({
        ...prev,
        [key]: {
          ...safeData,
          cachedAt: new Date(now).toISOString(),
          lastAccessedAt: now,
          version: CACHE_VERSION,
        },
      });
      appStorage.set(CACHE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const getFromCache = useCallback(
    (name: string): FoodAnalysis | null => {
      const key = normalizeCacheKey(name);
      if (!key) return null;
      const found = cache[key];
      if (!found) return null;

      // Update LRU timestamp
      const now = Date.now();
      const updated = {
        ...cache,
        [key]: { ...found, lastAccessedAt: now },
      };
      appStorage.set(CACHE_KEY, JSON.stringify(updated));

      return {
        foodItem: found.foodItem,
        nutrients: found.nutrients,
        dataSource: found.dataSource,
        source: found.source,
        glycemicIndex: found.glycemicIndex,
        isFromCache: true,
      };
    },
    [cache]
  );

  const clearCache = useCallback(() => {
    setCache({});
    appStorage.remove(CACHE_KEY);
  }, []);

  return { getFromCache, saveToCache, isLoaded, clearCache };
}
