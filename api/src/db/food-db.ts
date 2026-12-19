import Database from 'better-sqlite3';
import type { Nutrient } from '../../../shared/schemas.js';
import type { FoodDbRecord, FoodLookupFn } from '../agents/food-lookup.js';
import { resolveFoodTables, type FoodTableId } from './country-map.js';
import { buildFtsMatchQuery } from './normalize.js';

interface FoodRow {
  id: string;
  country_table: string;
  name_local: string;
  name_en: string;
  aliases: string;
  category: string;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number;
  sugar: number | null;
  sodium: number | null;
  calcium: number | null;
  iron: number | null;
  zinc: number | null;
  vitamin_a: number | null;
  vitamin_c: number | null;
  potassium: number | null;
  water_pct: number | null;
  glycemic_index: number | null;
  source_ref: string;
  bm25_score: number;
}

function rowToNutrients(row: FoodRow): Nutrient[] {
  const list: Nutrient[] = [
    { name: 'Energía', amount: row.kcal, unit: 'kcal' },
    { name: 'Proteína', amount: row.protein, unit: 'g' },
    { name: 'Grasa Total', amount: row.fat, unit: 'g' },
    { name: 'Carbohidratos Totales', amount: row.carbs, unit: 'g' },
    { name: 'Fibra Dietética', amount: row.fiber, unit: 'g' },
  ];

  const optional: Array<[string, number | null, string]> = [
    ['Azúcares', row.sugar, 'g'],
    ['Agua', row.water_pct, '%'],
    ['Sodio', row.sodium, 'mg'],
    ['Potasio', row.potassium, 'mg'],
    ['Calcio', row.calcium, 'mg'],
    ['Hierro', row.iron, 'mg'],
    ['Zinc', row.zinc, 'mg'],
    ['Vitamina A', row.vitamin_a, 'μg RAE'],
    ['Vitamina C', row.vitamin_c, 'mg'],
  ];

  for (const [name, amount, unit] of optional) {
    if (amount !== null) list.push({ name, amount, unit });
  }
  return list;
}

function toFoodDbRecord(row: FoodRow): FoodDbRecord {
  // SQLite bm25() returns negative values where closer to 0 is a worse match and more negative is better,
  // or small magnitude depending on corpus size. Convert to a normalized positive score in (0, 1].
  const score = Number((1 / (1 + Math.abs(row.bm25_score))).toFixed(4));
  return {
    id: row.id,
    countryTable: row.country_table,
    nameLocal: row.name_local,
    nameEn: row.name_en,
    category: row.category,
    nutrientsPer100g: rowToNutrients(row),
    kcalPer100g: row.kcal,
    glycemicIndex: row.glycemic_index,
    sourceRef: row.source_ref,
    score,
  };
}

export function createSqliteFoodLookup(dbPath: string): {
  lookupFood: FoodLookupFn;
  close: () => void;
} {
  const db = new Database(dbPath, { readonly: true, fileMustExist: true });

  const searchStmt = db.prepare(`
    SELECT f.*, bm25(foods_fts, 0, 0, 4.0, 3.0, 2.0, 0.5) AS bm25_score
    FROM foods_fts
    JOIN foods f ON f.id = foods_fts.id
    WHERE foods_fts MATCH ? AND f.country_table = ?
    ORDER BY bm25_score ASC
    LIMIT ?
  `);

  function queryTable(rawQuery: string, table: FoodTableId, topK: number): FoodDbRecord[] {
    const andQuery = buildFtsMatchQuery(rawQuery, 'AND');
    if (!andQuery) return [];

    let rows = searchStmt.all(andQuery, table, topK) as FoodRow[];
    if (rows.length === 0 && andQuery.includes(' AND ')) {
      const orQuery = buildFtsMatchQuery(rawQuery, 'OR');
      if (orQuery) {
        rows = searchStmt.all(orQuery, table, topK) as FoodRow[];
      }
    }
    return rows.map(toFoodDbRecord);
  }

  const lookupFood: FoodLookupFn = (query, countryCode, topK = 5) => {
    const { primaryTable, fallbackTable } = resolveFoodTables(countryCode);
    const primary = queryTable(query, primaryTable, topK);
    if (primary.length > 0 || !fallbackTable) {
      return primary;
    }
    return queryTable(query, fallbackTable, topK);
  };

  return {
    lookupFood,
    close: () => db.close(),
  };
}
