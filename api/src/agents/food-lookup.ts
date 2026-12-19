import type { Nutrient } from '../../../shared/schemas.js';

export interface FoodDbRecord {
  id: string;
  countryTable: string; // e.g. 'INCAP' | 'USDA'
  nameLocal: string;
  nameEn: string;
  category: string;
  nutrientsPer100g: Nutrient[];
  kcalPer100g: number;
  glycemicIndex: number | null;
  sourceRef: string;
  score: number;
}

export type FoodLookupFn = (
  query: string,
  countryCode?: string,
  topK?: number
) => Promise<FoodDbRecord[]> | FoodDbRecord[];

/**
 * Phase 2 placeholder lookup — returns empty until Phase 3 connects SQLite FTS5.
 */
export const emptyFoodLookup: FoodLookupFn = () => [];
