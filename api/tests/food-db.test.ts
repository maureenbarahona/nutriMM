import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFoodDatabase } from '../scripts/build-food-db.js';
import { createSqliteFoodLookup } from '../src/db/food-db.js';
import { resolveFoodTables } from '../src/db/country-map.js';
import { createAdkNutritionService, findDirectFoodMatch } from '../src/agents/nutrition-service.js';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import type { TextCacheStore } from '../src/cache/text-cache.js';
import type { FoodAnalysis } from '../../shared/schemas.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, '..', 'data');

function withTempFoodDb(fn: (lookup: ReturnType<typeof createSqliteFoodLookup>['lookupFood']) => void) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nutrimm-db-'));
  const dbPath = path.join(tmpDir, 'foods.db');
  try {
    const { inserted } = buildFoodDatabase(
      [path.join(dataDir, 'incap.sample.csv'), path.join(dataDir, 'usda.sample.csv')],
      dbPath
    );
    assert.equal(inserted, 7);
    const handle = createSqliteFoodLookup(dbPath);
    try {
      fn(handle.lookupFood);
    } finally {
      handle.close();
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

test('lookupFood: exact match in INCAP for Central America countryCode (HN)', () => {
  withTempFoodDb((lookup) => {
    const results = lookup('Frijol rojo cocido', 'HN', 5) as ReturnType<typeof lookup>;
    assert.ok(Array.isArray(results) && results.length >= 1);
    assert.equal(results[0].id, 'INCAP-DUMMY-001');
    assert.equal(results[0].countryTable, 'INCAP');
    assert.equal(results[0].kcalPer100g, 127);
    assert.ok(results[0].score > 0);
  });
});

test('lookupFood: alias and accent/case-insensitive search (palta, PLATANO, maiz)', () => {
  withTempFoodDb((lookup) => {
    const byAlias = lookup('palta', 'GT', 5);
    assert.ok(Array.isArray(byAlias) && byAlias.length >= 1);
    assert.equal(byAlias[0].id, 'INCAP-DUMMY-004');

    const noAccentUpper = lookup('PLATANO MADURO', 'CR', 5);
    assert.ok(Array.isArray(noAccentUpper) && noAccentUpper.length >= 1);
    assert.equal(noAccentUpper[0].id, 'INCAP-DUMMY-003');

    const maiz = lookup('tortilla de maiz', 'SV', 5);
    assert.ok(Array.isArray(maiz) && maiz.length >= 1);
    assert.equal(maiz[0].id, 'INCAP-DUMMY-002');
  });
});

test('lookupFood: returns empty array when no match exists (triggers AI_ESTIMATE)', () => {
  withTempFoodDb((lookup) => {
    const none = lookup('dragonfruit souffle xyz', 'HN', 5);
    assert.ok(Array.isArray(none));
    assert.equal(none.length, 0);
  });
});

test('lookupFood: country without dedicated table falls back to USDA; INCAP falls back to USDA when missing', () => {
  assert.deepEqual(resolveFoodTables('FR'), {
    countryCode: 'FR',
    primaryTable: 'USDA',
    fallbackTable: null,
  });

  withTempFoodDb((lookup) => {
    // FR has no INCAP table -> uses USDA directly
    const frApple = lookup('apple', 'FR', 5);
    assert.ok(Array.isArray(frApple) && frApple.length >= 1);
    assert.equal(frApple[0].countryTable, 'USDA');
    assert.equal(frApple[0].id, 'USDA-DUMMY-001');

    // HN uses INCAP first, then falls back to USDA when item is only in USDA
    const hnChicken = lookup('pechuga de pollo', 'HN', 5);
    assert.ok(Array.isArray(hnChicken) && hnChicken.length >= 1);
    assert.equal(hnChicken[0].countryTable, 'USDA');
    assert.equal(hnChicken[0].id, 'USDA-DUMMY-002');
  });
});

test('POST /v1/analyze-text uses shared textCache on second normalized call without invoking ADK again', async () => {
  const storeMap = new Map<string, FoodAnalysis>();
  const textCache: TextCacheStore = {
    async get(key) {
      const hit = storeMap.get(key);
      return hit ? { ...hit, isFromCache: true } : null;
    },
    async set(key, value) {
      storeMap.set(key, value);
    },
  };

  let aiCalls = 0;
  const app = createApp({
    config: loadConfig({ DAILY_QUOTA_LIMIT: '10' }),
    sessionVerifier: {
      async verifyToken() {
        return { uid: 'u1' };
      },
    },
    quotaStore: {
      async consume(_uid, _date, limit) {
        return { allowed: true, count: 1, limit, remaining: limit - 1 };
      },
    },
    textCache,
    nutritionService: {
      async analyzeText(input) {
        aiCalls++;
        return {
          foodItem: input.foodName,
          nutrients: [{ name: 'Energía', amount: 127, unit: 'kcal' }],
          source: 'INCAP:INCAP-DUMMY-001',
        };
      },
      async analyzeImage() {
        throw new Error('unused');
      },
      async estimatePortions() {
        throw new Error('unused');
      },
      async calculateBMI() {
        throw new Error('unused');
      },
    },
  });

  const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ok' };

  const r1 = await app.request('/v1/analyze-text', {
    method: 'POST',
    headers,
    body: JSON.stringify({ foodName: 'Plátano Maduro', countryCode: 'HN', locale: 'es' }),
  });
  assert.equal(r1.status, 200);
  assert.equal(aiCalls, 1);

  // Same food with different case/accents -> cache hit!
  const r2 = await app.request('/v1/analyze-text', {
    method: 'POST',
    headers,
    body: JSON.stringify({ foodName: 'platano   maduro', countryCode: 'HN', locale: 'es' }),
  });
  assert.equal(r2.status, 200);
  const body2 = (await r2.json()) as { data: FoodAnalysis };
  assert.equal(body2.data.isFromCache, true);
  assert.equal(aiCalls, 1);
});

async function withTempFoodDbAsync(
  fn: (lookup: ReturnType<typeof createSqliteFoodLookup>['lookupFood']) => Promise<void>
) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nutrimm-db-'));
  const dbPath = path.join(tmpDir, 'foods.db');
  try {
    const { inserted } = buildFoodDatabase(
      [path.join(dataDir, 'incap.sample.csv'), path.join(dataDir, 'usda.sample.csv')],
      dbPath
    );
    assert.equal(inserted, 7);
    const handle = createSqliteFoodLookup(dbPath);
    try {
      await fn(handle.lookupFood);
    } finally {
      handle.close();
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

test('analyzeText resolves exact/high-confidence INCAP matches directly from SQLite FTS5 with 0 LLM tokens', async () => {
  await withTempFoodDbAsync(async (lookup) => {
    const candidates = lookup('Frijol rojo cocido', 'HN', 5) as Awaited<ReturnType<typeof lookup>>;
    const matched = findDirectFoodMatch('frijol rojo cocido', candidates);
    assert.ok(matched);
    assert.equal(matched.id, 'INCAP-DUMMY-001');

    // Verify createAdkNutritionService.analyzeText resolves INCAP directly without hitting Vertex AI
    const svc = createAdkNutritionService({
      config: loadConfig({
        GOOGLE_GENAI_USE_VERTEXAI: 'true',
        GOOGLE_CLOUD_PROJECT: 'no-network-project',
      }),
      lookupFood: lookup,
    });

    const res = await svc.analyzeText({
      foodName: 'Tortilla de maíz',
      countryCode: 'HN',
      locale: 'es',
    });
    assert.equal(res.source, 'INCAP:INCAP-DUMMY-002');
    assert.match(res.foodItem, /Tortilla de maíz/i);
    assert.ok(res.nutrients.some((n) => n.name === 'Energía' && n.amount === 218));
  });
});
