export type FoodTableId = 'INCAP' | 'USDA';

export interface CountryTableResolution {
  countryCode: string;
  primaryTable: FoodTableId;
  fallbackTable: FoodTableId | null;
}

/**
 * Single source of truth mapping ISO-3166-1 alpha-2 country codes to food composition tables.
 * Central America & Panama use INCAP with USDA fallback; all other countries use USDA.
 */
export const COUNTRY_TO_TABLE: Record<string, FoodTableId> = {
  GT: 'INCAP', // Guatemala
  HN: 'INCAP', // Honduras
  SV: 'INCAP', // El Salvador
  NI: 'INCAP', // Nicaragua
  CR: 'INCAP', // Costa Rica
  PA: 'INCAP', // Panamá
  BZ: 'INCAP', // Belice
};

export const DEFAULT_FALLBACK_TABLE: FoodTableId = 'USDA';

export function resolveFoodTables(countryCode?: string): CountryTableResolution {
  const normalized = (countryCode || '').trim().toUpperCase();
  const primary = COUNTRY_TO_TABLE[normalized];

  if (primary) {
    return {
      countryCode: normalized,
      primaryTable: primary,
      fallbackTable: primary === DEFAULT_FALLBACK_TABLE ? null : DEFAULT_FALLBACK_TABLE,
    };
  }

  return {
    countryCode: normalized || 'US',
    primaryTable: DEFAULT_FALLBACK_TABLE,
    fallbackTable: null,
  };
}
