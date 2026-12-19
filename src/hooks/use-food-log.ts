'use client';

import { useState, useEffect, useCallback } from 'react';
import type { FoodLogItem, GlycemicIndexInfo, Nutrient } from '@/lib/types';
import { appStorage } from '@/lib/storage';

const STORAGE_KEY = 'nutrimm-food-log';

export interface AddFoodItemInput {
  name: string;
  quantity: number;
  nutrients: Nutrient[];
  thumbnail?: string;
  glycemicIndex?: GlycemicIndexInfo;
  source?: string;
  dataSource?: string;
  foodGroup?: string;
}

export function useFoodLog() {
  const [log, setLog] = useState<FoodLogItem[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    try {
      const itemsJSON = appStorage.get(STORAGE_KEY);
      if (itemsJSON) {
        const items = JSON.parse(itemsJSON);
        if (Array.isArray(items)) {
          setLog(items);
        }
      }
    } catch (error) {
      console.error('Failed to load food log from storage', error);
    }
    setIsLoaded(true);
  }, []);

  useEffect(() => {
    if (isLoaded) {
      const ok = appStorage.set(STORAGE_KEY, JSON.stringify(log));
      if (!ok) {
        // Quota fallback: strip thumbnails and retry so log data is never lost
        const withoutThumbnails = log.map((item) => {
          const copy = { ...item };
          delete copy.thumbnail;
          return copy;
        });
        appStorage.set(STORAGE_KEY, JSON.stringify(withoutThumbnails));
      }
    }
  }, [log, isLoaded]);

  const addFoodItem = useCallback((item: AddFoodItemInput) => {
    const newItem: FoodLogItem = {
      name: item.name,
      quantity: item.quantity,
      nutrients: item.nutrients,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
      ...(item.thumbnail ? { thumbnail: item.thumbnail } : {}),
      ...(item.glycemicIndex ? { glycemicIndex: item.glycemicIndex } : {}),
      ...(item.source ? { source: item.source } : {}),
      ...(item.dataSource ? { dataSource: item.dataSource } : {}),
      ...(item.foodGroup ? { foodGroup: item.foodGroup } : {}),
    };
    setLog((prevLog) => [newItem, ...prevLog]);
  }, []);

  /** Re-logs an existing entry into today in 1 tap without calling AI. */
  const repeatFoodItem = useCallback(
    (sourceItem: FoodLogItem) => {
      addFoodItem({
        name: sourceItem.name,
        quantity: sourceItem.quantity,
        nutrients: sourceItem.nutrients,
        thumbnail: sourceItem.thumbnail,
        glycemicIndex: sourceItem.glycemicIndex,
        source: sourceItem.source,
        dataSource: sourceItem.dataSource,
        foodGroup: sourceItem.foodGroup,
      });
    },
    [addFoodItem]
  );

  const removeFoodItem = useCallback((id: string) => {
    setLog((prevLog) => prevLog.filter((item) => item.id !== id));
  }, []);

  return { log, addFoodItem, repeatFoodItem, removeFoodItem, isLoaded };
}
