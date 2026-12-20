import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { normalizeSearchText } from '../src/db/normalize.js';

const SCHEMA_SQL = `
CREATE TABLE foods (
  id TEXT PRIMARY KEY,
  country_table TEXT NOT NULL,
  name_local TEXT NOT NULL,
  name_en TEXT NOT NULL DEFAULT '',
  aliases TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  kcal REAL NOT NULL,
  protein REAL NOT NULL,
  fat REAL NOT NULL,
  carbs REAL NOT NULL,
  fiber REAL NOT NULL,
  sugar REAL,
  sodium REAL,
  calcium REAL,
  iron REAL,
  zinc REAL,
  vitamin_a REAL,
  vitamin_c REAL,
  potassium REAL,
  water_pct REAL,
  glycemic_index REAL,
  source_ref TEXT NOT NULL
);

CREATE INDEX idx_foods_table ON foods(country_table);

CREATE VIRTUAL TABLE foods_fts USING fts5(
  id UNINDEXED,
  country_table UNINDEXED,
  name_local_norm,
  name_en_norm,
  aliases_norm,
  category_norm,
  tokenize = 'unicode61 remove_diacritics 2'
);
`;

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

function parseCsvFile(filePath: string): Record<string, string>[] {
  const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const headers = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const rows: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i]);
    const row: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      row[headers[c]] = values[c] ?? '';
    }
    rows.push(row);
  }
  return rows;
}

function num(val: string | undefined, fallback = 0): number {
  if (!val) return fallback;
  const n = Number(val.replace(',', '.'));
  return Number.isFinite(n) ? n : fallback;
}

function nullableNum(val: string | undefined): number | null {
  if (!val || !val.trim()) return null;
  const n = Number(val.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

export function buildFoodDatabase(csvFiles: string[], outputDbPath: string): { inserted: number } {
  fs.mkdirSync(path.dirname(outputDbPath), { recursive: true });
  if (fs.existsSync(outputDbPath)) {
    fs.unlinkSync(outputDbPath);
  }

  const db = new Database(outputDbPath);
  db.pragma('journal_mode = DELETE');
  db.exec(SCHEMA_SQL);

  const insertFood = db.prepare(`
    INSERT OR REPLACE INTO foods (
      id, country_table, name_local, name_en, aliases, category,
      kcal, protein, fat, carbs, fiber, sugar, sodium,
      calcium, iron, zinc, vitamin_a, vitamin_c, potassium, water_pct,
      glycemic_index, source_ref
    ) VALUES (
      @id, @country_table, @name_local, @name_en, @aliases, @category,
      @kcal, @protein, @fat, @carbs, @fiber, @sugar, @sodium,
      @calcium, @iron, @zinc, @vitamin_a, @vitamin_c, @potassium, @water_pct,
      @glycemic_index, @source_ref
    )
  `);

  const insertFts = db.prepare(`
    INSERT INTO foods_fts (
      id, country_table, name_local_norm, name_en_norm, aliases_norm, category_norm
    ) VALUES (?, ?, ?, ?, ?, ?)
  `);

  let inserted = 0;

  const insertAll = db.transaction(() => {
    for (const csvPath of csvFiles) {
      if (!fs.existsSync(csvPath)) continue;
      const defaultTable = path.basename(csvPath).toLowerCase().includes('usda') ? 'USDA' : 'INCAP';
      const rows = parseCsvFile(csvPath);

      for (let idx = 0; idx < rows.length; idx++) {
        const r = rows[idx];
        const id = (r.id || r.codigo || `${defaultTable}-${idx + 1}`).trim();
        const nameLocal = (r.name_local || r.alimento || '').trim();
        if (!nameLocal) continue;

        const countryTable = (r.country_table || defaultTable).trim().toUpperCase();
        const nameEn = (r.name_en || '').trim();
        const aliases = (r.aliases || '').trim();
        const category = (r.category || r.categoria || '').trim();
        const sourceRef = (
          r.source_ref ||
          (countryTable === 'INCAP'
            ? 'Tabla de Composición de Alimentos del INCAP'
            : 'USDA FoodData Central')
        ).trim();

        insertFood.run({
          id,
          country_table: countryTable,
          name_local: nameLocal,
          name_en: nameEn,
          aliases,
          category,
          kcal: num(r.kcal ?? r.energia_kcal ?? r.energia),
          protein: num(r.protein ?? r.proteina_g ?? r.proteinas_g),
          fat: num(r.fat ?? r.grasa_g ?? r.grasa_total_g ?? r.lipidos_g),
          carbs: num(r.carbs ?? r.cho_g ?? r.carbohidratos_g),
          fiber: num(r.fiber ?? r.fibra_g ?? r.fibra_dietetica_g),
          sugar: nullableNum(r.sugar ?? r.azucar_g ?? r.azucares_g),
          sodium: nullableNum(r.sodium ?? r.sodio_mg),
          calcium: nullableNum(r.calcium ?? r.calcio_mg),
          iron: nullableNum(r.iron ?? r.hierro_mg),
          zinc: nullableNum(r.zinc ?? r.zinc_mg),
          vitamin_a: nullableNum(r.vitamin_a ?? r.vitamina_a_ug ?? r.vitamina_a_mcg ?? r.vitamina_a_rae),
          vitamin_c: nullableNum(r.vitamin_c ?? r.vitamina_c_mg),
          potassium: nullableNum(r.potassium ?? r.potasio_mg),
          water_pct: nullableNum(r.water_pct ?? r.agua_g ?? r.agua_pct),
          glycemic_index: nullableNum(r.glycemic_index ?? r.indice_glucemico),
          source_ref: sourceRef,
        });

        insertFts.run(
          id,
          countryTable,
          normalizeSearchText(nameLocal),
          normalizeSearchText(nameEn),
          normalizeSearchText(aliases.replace(/;/g, ' ')),
          normalizeSearchText(category)
        );
        inserted++;
      }
    }
  });

  insertAll();
  db.exec("INSERT INTO foods_fts(foods_fts) VALUES('optimize');");
  db.close();
  return { inserted };
}

const isMain = process.argv[1] === fileURLToPath(import.meta.url);
if (isMain) {
  const apiRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const dataDir = path.join(apiRoot, 'data');

  const incapCsv = fs.existsSync(path.join(dataDir, 'incap.csv'))
    ? path.join(dataDir, 'incap.csv')
    : path.join(dataDir, 'incap.sample.csv');

  const usdaCsv = fs.existsSync(path.join(dataDir, 'usda.csv'))
    ? path.join(dataDir, 'usda.csv')
    : path.join(dataDir, 'usda.sample.csv');

  const outPath = process.env.FOOD_DB_PATH || path.join(dataDir, 'foods.db');
  const { inserted } = buildFoodDatabase([incapCsv, usdaCsv], outPath);
  console.log(
    `Built SQLite FTS5 food DB at ${outPath} (${inserted} records from ${path.basename(incapCsv)}, ${path.basename(usdaCsv)})`
  );
}
