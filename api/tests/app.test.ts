import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import type { AuthVerifier } from '../src/middleware/auth.js';
import type { QuotaStore } from '../src/middleware/quota.js';
import type { NutritionService } from '../src/agents/nutrition-service.js';
import type { TextCacheStore } from '../src/cache/text-cache.js';

const noopTextCache: TextCacheStore = {
  async get() {
    return null;
  },
  async set() {},
};

const TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

function createMemoryQuotaStore(): QuotaStore {
  const counts = new Map<string, number>();
  return {
    async consume(uid, dateKey, limit) {
      const key = `${uid}:${dateKey}`;
      const current = counts.get(key) ?? 0;
      if (current >= limit) {
        return { allowed: false, count: current, limit, remaining: 0 };
      }
      const next = current + 1;
      counts.set(key, next);
      return { allowed: true, count: next, limit, remaining: Math.max(0, limit - next) };
    },
  };
}

const mockVerifier: AuthVerifier = {
  async verifyIdToken(token) {
    if (token === 'valid-token') return { uid: 'user-1', claims: {} };
    throw new Error('Invalid token');
  },
  async verifyAppCheckToken(token) {
    if (token !== 'valid-appcheck') throw new Error('Invalid AppCheck');
  },
};

const mockService: NutritionService = {
  async analyzeImage() {
    return {
      foodItem: 'Frijoles rojos cocidos',
      nutrients: [{ name: 'Energía', amount: 127, unit: 'kcal' }],
      dataSource: 'Tabla de Composición de Alimentos del INCAP',
      source: 'AI_ESTIMATE',
    };
  },
  async analyzeText(input) {
    return {
      foodItem: input.foodName,
      nutrients: [{ name: 'Energía', amount: 52, unit: 'kcal' }],
      dataSource: 'Tabla de Composición de Alimentos del INCAP',
      source: 'AI_ESTIMATE',
    };
  },
  async estimatePortions() {
    return {
      foodItem: 'Arroz con pollo',
      estimatedWeightGrams: 250,
      totalCalories: 410,
      nutrients: [{ name: 'Proteína', amount: 28, unit: 'g' }],
      reasoning: 'Estimación visual de prueba',
      source: 'AI_ESTIMATE',
    };
  },
  async calculateBMI() {
    return {
      status: 'Normal',
      medicalIndications: 'Mantener dieta equilibrada.',
      estimatedDailyCalories: '2100 kcal/día',
    };
  },
  async generateDietPlan(input) {
    const { calculateCuadroDietosintetico } = await import('../../shared/nutrition-math.js');
    return {
      cuadro: calculateCuadroDietosintetico({
        kcalMeta: input.kcalMeta,
        choPct: input.choPct,
        proPct: input.proPct,
        lipPct: input.lipPct,
        lecheTipo: input.lecheTipo,
        aoaTipo: input.aoaTipo,
        verdurasModo: input.verdurasModo,
        fase: input.fase,
        intoleranciaLactosa: input.intoleranciaLactosa,
        restriccionPotasio: input.restriccionPotasio,
        racionesBase: input.racionesBase,
      }),
    };
  },
};

test('GET /health returns ok without auth', async () => {
  const app = createApp({
    config: loadConfig({}),
    authVerifier: mockVerifier,
    quotaStore: createMemoryQuotaStore(),
    textCache: noopTextCache,
    nutritionService: mockService,
  });

  const res = await app.request('/health');
  assert.equal(res.status, 200);
  const body = (await res.json()) as { status: string; appCheckEnforced: boolean };
  assert.equal(body.status, 'ok');
  assert.equal(body.appCheckEnforced, false);
});

test('POST /v1/analyze-text rejects missing and invalid Bearer token with 401', async () => {
  const app = createApp({
    config: loadConfig({}),
    authVerifier: mockVerifier,
    quotaStore: createMemoryQuotaStore(),
    textCache: noopTextCache,
    nutritionService: mockService,
  });

  const noAuth = await app.request('/v1/analyze-text', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ foodName: 'Manzana' }),
  });
  assert.equal(noAuth.status, 401);

  const badAuth = await app.request('/v1/analyze-text', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer invalid-token',
    },
    body: JSON.stringify({ foodName: 'Manzana' }),
  });
  assert.equal(badAuth.status, 401);
});

test('ENFORCE_APPCHECK=true rejects requests missing X-Firebase-AppCheck', async () => {
  const app = createApp({
    config: loadConfig({ ENFORCE_APPCHECK: 'true' }),
    authVerifier: mockVerifier,
    quotaStore: createMemoryQuotaStore(),
    textCache: noopTextCache,
    nutritionService: mockService,
  });

  const missingHeader = await app.request('/v1/analyze-text', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer valid-token',
    },
    body: JSON.stringify({ foodName: 'Manzana' }),
  });
  assert.equal(missingHeader.status, 401);

  const validBoth = await app.request('/v1/analyze-text', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer valid-token',
      'X-Firebase-AppCheck': 'valid-appcheck',
    },
    body: JSON.stringify({ foodName: 'Manzana' }),
  });
  assert.equal(validBoth.status, 200);
});

test('Daily quota enforces 429 when limit is exceeded', async () => {
  const app = createApp({
    config: loadConfig({ DAILY_QUOTA_LIMIT: '2' }),
    authVerifier: mockVerifier,
    quotaStore: createMemoryQuotaStore(),
    textCache: noopTextCache,
    nutritionService: mockService,
  });

  const makeReq = () =>
    app.request('/v1/analyze-text', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid-token',
      },
      body: JSON.stringify({ foodName: 'Manzana' }),
    });

  const r1 = await makeReq();
  assert.equal(r1.status, 200);
  assert.equal(r1.headers.get('X-Quota-Remaining'), '1');

  const r2 = await makeReq();
  assert.equal(r2.status, 200);
  assert.equal(r2.headers.get('X-Quota-Remaining'), '0');

  const r3 = await makeReq();
  assert.equal(r3.status, 429);
});

test('CORS allows Capacitor and configured origins and blocks unknown origins', async () => {
  const app = createApp({
    config: loadConfig({}),
    authVerifier: mockVerifier,
    quotaStore: createMemoryQuotaStore(),
    textCache: noopTextCache,
    nutritionService: mockService,
  });

  for (const origin of ['https://localhost', 'capacitor://localhost']) {
    const res = await app.request('/health', { headers: { Origin: origin } });
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), origin);
  }

  const blocked = await app.request('/health', { headers: { Origin: 'https://evil.example' } });
  assert.equal(blocked.headers.get('Access-Control-Allow-Origin'), null);
});

test('All /v1 endpoints validate payloads and return structured data', async () => {
  const app = createApp({
    config: loadConfig({ DAILY_QUOTA_LIMIT: '10' }),
    authVerifier: mockVerifier,
    quotaStore: createMemoryQuotaStore(),
    textCache: noopTextCache,
    nutritionService: mockService,
  });

  const headers = {
    'Content-Type': 'application/json',
    Authorization: 'Bearer valid-token',
  };

  const invalidImage = await app.request('/v1/analyze-image', {
    method: 'POST',
    headers,
    body: JSON.stringify({ image: 'not-a-data-uri' }),
  });
  assert.equal(invalidImage.status, 400);

  const imgRes = await app.request('/v1/analyze-image', {
    method: 'POST',
    headers,
    body: JSON.stringify({ image: TINY_PNG, countryCode: 'HN', locale: 'es' }),
  });
  assert.equal(imgRes.status, 200);

  const portionsRes = await app.request('/v1/estimate-portions', {
    method: 'POST',
    headers,
    body: JSON.stringify({ image: TINY_PNG, locale: 'es' }),
  });
  assert.equal(portionsRes.status, 200);

  const bmiRes = await app.request('/v1/bmi', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      bmi: 22.5,
      age: 30,
      gender: 'female',
      weight: 60,
      height: 163,
      activityLevel: 'moderate',
      locale: 'es',
    }),
  });
  assert.equal(bmiRes.status, 200);

  const dietPlanRes = await app.request('/v1/diet-plan', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      kcalMeta: 2000,
      choPct: 55,
      proPct: 15,
      lipPct: 30,
      includeMenu: false,
      locale: 'es',
    }),
  });
  assert.equal(dietPlanRes.status, 200);
});
