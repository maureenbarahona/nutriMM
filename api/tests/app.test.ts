import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import {
  issueSignedSessionToken,
  verifySignedSessionToken,
  type SessionVerifier,
} from '../src/middleware/session.js';
import type { QuotaStore } from '../src/middleware/quota.js';
import type { NutritionService } from '../src/agents/nutrition-service.js';
import type { TextCacheStore } from '../src/cache/text-cache.js';

const TEST_SECRET = 'test-hmac-secret-at-least-32-chars-long';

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

const mockVerifier: SessionVerifier = {
  async verifyToken(token) {
    if (token === 'valid-token') return { uid: 'user-1' };
    throw new Error('Invalid token');
  },
  async verifyRecaptchaToken(token) {
    if (token !== 'valid-recaptcha-token') throw new Error('Invalid reCAPTCHA');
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
};

test('GET /health returns ok without auth', async () => {
  const app = createApp({
    config: loadConfig({}),
    sessionVerifier: mockVerifier,
    quotaStore: createMemoryQuotaStore(),
    textCache: noopTextCache,
    nutritionService: mockService,
  });

  const res = await app.request('/health');
  assert.equal(res.status, 200);
  const body = (await res.json()) as {
    status: string;
    recaptchaEnforced: boolean;
    staticFrontend: boolean;
  };
  assert.equal(body.status, 'ok');
  assert.equal(body.recaptchaEnforced, false);
  assert.equal(body.staticFrontend, false);
});

test('POST /v1/session issues verifiable HMAC-SHA256 token and protects /v1/* endpoints', async () => {
  const app = createApp({
    config: loadConfig({ SESSION_SECRET: TEST_SECRET }),
    quotaStore: createMemoryQuotaStore(),
    textCache: noopTextCache,
    nutritionService: mockService,
  });

  const sessionRes = await app.request('/v1/session', { method: 'POST' });
  assert.equal(sessionRes.status, 200);
  const sessionBody = (await sessionRes.json()) as {
    data: { token: string; uid: string; expiresAt: string };
  };
  assert.ok(sessionBody.data.token.startsWith('v1.'));
  assert.ok(sessionBody.data.uid.startsWith('anon_'));

  const verified = verifySignedSessionToken(sessionBody.data.token, TEST_SECRET);
  assert.equal(verified.uid, sessionBody.data.uid);

  // Tampered or wrong-secret tokens fail verification
  assert.throws(() => verifySignedSessionToken(sessionBody.data.token, 'wrong-secret'));
  const expired = issueSignedSessionToken(TEST_SECRET, -10, 'anon_old');
  assert.throws(() => verifySignedSessionToken(expired.token, TEST_SECRET));

  // Valid signed token unlocks /v1/analyze-text
  const okRes = await app.request('/v1/analyze-text', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${sessionBody.data.token}`,
    },
    body: JSON.stringify({ foodName: 'Manzana' }),
  });
  assert.equal(okRes.status, 200);
});

test('POST /v1/analyze-text rejects missing and invalid Bearer token with 401', async () => {
  const app = createApp({
    config: loadConfig({}),
    sessionVerifier: mockVerifier,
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

test('ENFORCE_RECAPTCHA=true rejects requests missing X-Recaptcha-Token', async () => {
  const app = createApp({
    config: loadConfig({ ENFORCE_RECAPTCHA: 'true' }),
    sessionVerifier: mockVerifier,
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
      'X-Recaptcha-Token': 'valid-recaptcha-token',
    },
    body: JSON.stringify({ foodName: 'Manzana' }),
  });
  assert.equal(validBoth.status, 200);
});

test('Daily quota enforces 429 when limit is exceeded', async () => {
  const app = createApp({
    config: loadConfig({ DAILY_QUOTA_LIMIT: '2' }),
    sessionVerifier: mockVerifier,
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
    sessionVerifier: mockVerifier,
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
    sessionVerifier: mockVerifier,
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
});

test('Unified static frontend serves Next.js out/ routes and blocks directory traversal', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nutrimm-static-'));
  try {
    fs.mkdirSync(path.join(tmpDir, 'today'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'index.html'), '<h1>Home</h1>');
    fs.writeFileSync(path.join(tmpDir, 'today', 'index.html'), '<h1>Today</h1>');

    const app = createApp({
      config: loadConfig({ STATIC_DIR: tmpDir }),
      sessionVerifier: mockVerifier,
      quotaStore: createMemoryQuotaStore(),
      textCache: noopTextCache,
      nutritionService: mockService,
    });

    const homeRes = await app.request('/');
    assert.equal(homeRes.status, 200);
    assert.match(await homeRes.text(), /Home/);

    const todayRes = await app.request('/today');
    assert.equal(todayRes.status, 200);
    assert.match(await todayRes.text(), /Today/);

    const traversalRes = await app.request('/..%2F..%2Fetc%2Fpasswd');
    assert.equal(traversalRes.status, 404);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
