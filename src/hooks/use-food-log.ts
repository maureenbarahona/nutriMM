'use client';

import { useState, useEffect, useCallback } from 'react';
import type { FoodLogItem, Nutrient } from '@/lib/types';
import { appStorage } from '@/lib/storage';

const STORAGE_KEY = 'nutrimm-food-log';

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
      appStorage.set(STORAGE_KEY, JSON.stringify(log));
    }
  }, [log, isLoaded]);

  const addFoodItem = useCallback(
    (item: { name: string; quantity: number; nutrients: Nutrient[] }) => {
      const newItem: FoodLogItem = {
        name: item.name,
        quantity: item.quantity,
        nutrients: item.nutrients,
        id: Date.now().toString(),
        createdAt: new Date().toISOString(),
      };
      setLog((prevLog) => [newItem, ...prevLog]);
    },
    []
  );

  const removeFoodItem = useCallback((id: string) => {
    setLog((prevLog) => prevLog.filter((item) => item.id !== id));
  }, []);

  return { log, addFoodItem, removeFoodItem, isLoaded };
}
