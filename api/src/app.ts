import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { bodyLimit } from 'hono/body-limit';
import {
  AnalyzeImageRequestSchema,
  AnalyzeTextRequestSchema,
  BMIRequestSchema,
  DietPlanRequestSchema,
  EstimatePortionsRequestSchema,
} from '../../shared/schemas.js';
import type { ApiConfig } from './config.js';
import { createAuthMiddleware, type AuthUser, type AuthVerifier } from './middleware/auth.js';
import { createQuotaMiddleware, type QuotaCheckResult, type QuotaStore } from './middleware/quota.js';
import { createRequestLoggerMiddleware, writeStructuredLog } from './middleware/logger.js';
import { createAdkNutritionService, type NutritionService } from './agents/nutrition-service.js';
import type { FoodLookupFn } from './agents/food-lookup.js';
import {
  buildTextCacheKey,
  firestoreTextCacheStore,
  type TextCacheStore,
} from './cache/text-cache.js';

export interface AppDependencies {
  config: ApiConfig;
  authVerifier?: AuthVerifier;
  quotaStore?: QuotaStore;
  textCache?: TextCacheStore;
  nutritionService?: NutritionService;
  lookupFood?: FoodLookupFn;
}

function mapErrorStatus(error: unknown): { status: 400 | 429 | 500 | 503; code: string } {
  const msg = (error instanceof Error ? error.message : String(error ?? '')).toUpperCase();
  if (msg.includes('GEMINI_API_KEY') || msg.includes('GOOGLE_API_KEY') || msg.includes('FAILED_PRECONDITION')) {
    return { status: 503, code: 'Actions.missingApiKey' };
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('QUOTA')) {
    return { status: 429, code: 'Actions.rateLimitError' };
  }
  if (msg.includes('UNAVAILABLE') || msg.includes('DEADLINE_EXCEEDED')) {
    return { status: 503, code: 'Actions.serviceUnavailable' };
  }
  return { status: 500, code: 'Actions.unexpectedError' };
}

export function createApp(deps: AppDependencies) {
  const { config } = deps;
  const service =
    deps.nutritionService ??
    createAdkNutritionService({ config, lookupFood: deps.lookupFood });

  const app = new Hono<{ Variables: { user: AuthUser; quota: QuotaCheckResult } }>();

  app.use(
    '*',
    createRequestLoggerMiddleware({
      gcpProject: config.gcpProject,
      silent: process.env.NODE_ENV === 'test',
    })
  );

  app.use(
    '*',
    cors({
      origin: (origin) => {
        if (!origin) return undefined;
        return config.allowedOrigins.includes(origin) ? origin : undefined;
      },
      allowMethods: ['GET', 'POST', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization', 'X-Firebase-AppCheck'],
      exposeHeaders: ['X-Quota-Limit', 'X-Quota-Remaining'],
      maxAge: 600,
    })
  );

  app.get('/health', (c) =>
    c.json({
      status: 'ok',
      vertexAi: config.useVertexAi,
      appCheckEnforced: config.enforceAppCheck,
    })
  );

  app.use(
    '/v1/*',
    bodyLimit({
      maxSize: config.maxBodyBytes,
      onError: (c) => c.json({ error: 'Payload too large (max 10MB).' }, 413),
    }),
    createAuthMiddleware({
      enforceAppCheck: config.enforceAppCheck,
      verifier: deps.authVerifier,
    }),
    createQuotaMiddleware({
      dailyLimit: config.dailyQuotaLimit,
      store: deps.quotaStore,
    })
  );

  app.post('/v1/analyze-image', async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = AnalyzeImageRequestSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Actions.imageRequired', details: parsed.error.flatten() }, 400);
    }
    try {
      const data = await service.analyzeImage(parsed.data);
      return c.json({ data });
    } catch (error) {
      const mapped = mapErrorStatus(error);
      writeStructuredLog({
        severity: 'ERROR',
        message: 'POST /v1/analyze-image failed',
        route: '/v1/analyze-image',
        errorCode: mapped.code,
        errorMessage: error instanceof Error ? error.message : String(error),
      });
      return c.json({ error: mapped.code }, mapped.status);
    }
  });

  app.post('/v1/analyze-text', async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = AnalyzeTextRequestSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Actions.foodNameRequired', details: parsed.error.flatten() }, 400);
    }
    try {
      const cache = deps.textCache ?? firestoreTextCacheStore;
      const cacheKey = buildTextCacheKey(
        parsed.data.foodName,
        parsed.data.countryCode,
        parsed.data.locale
      );
      const cached = await cache.get(cacheKey);
      if (cached) {
        return c.json({ data: cached });
      }
      const data = await service.analyzeText(parsed.data);
      await cache.set(cacheKey, data);
      return c.json({ data });
    } catch (error) {
      const mapped = mapErrorStatus(error);
      writeStructuredLog({
        severity: 'ERROR',
        message: 'POST /v1/analyze-text failed',
        route: '/v1/analyze-text',
        errorCode: mapped.code,
        errorMessage: error instanceof Error ? error.message : String(error),
      });
      return c.json({ error: mapped.code }, mapped.status);
    }
  });

  app.post('/v1/estimate-portions', async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = EstimatePortionsRequestSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Actions.imageRequired', details: parsed.error.flatten() }, 400);
    }
    try {
      const data = await service.estimatePortions(parsed.data);
      return c.json({ data });
    } catch (error) {
      const mapped = mapErrorStatus(error);
      writeStructuredLog({
        severity: 'ERROR',
        message: 'POST /v1/estimate-portions failed',
        route: '/v1/estimate-portions',
        errorCode: mapped.code,
        errorMessage: error instanceof Error ? error.message : String(error),
      });
      return c.json({ error: mapped.code }, mapped.status);
    }
  });

  app.post('/v1/bmi', async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = BMIRequestSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid BMI request payload.', details: parsed.error.flatten() }, 400);
    }
    try {
      const data = await service.calculateBMI(parsed.data);
      return c.json({ data });
    } catch (error) {
      const mapped = mapErrorStatus(error);
      writeStructuredLog({
        severity: 'ERROR',
        message: 'POST /v1/bmi failed',
        route: '/v1/bmi',
        errorCode: mapped.code,
        errorMessage: error instanceof Error ? error.message : String(error),
      });
      return c.json({ error: mapped.code }, mapped.status);
    }
  });

  app.post('/v1/diet-plan', async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = DietPlanRequestSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: 'Invalid diet plan request payload.', details: parsed.error.flatten() },
        400
      );
    }
    try {
      const data = await service.generateDietPlan(parsed.data);
      return c.json({ data });
    } catch (error) {
      const mapped = mapErrorStatus(error);
      writeStructuredLog({
        severity: 'ERROR',
        message: 'POST /v1/diet-plan failed',
        route: '/v1/diet-plan',
        errorCode: mapped.code,
        errorMessage: error instanceof Error ? error.message : String(error),
      });
      return c.json({ error: mapped.code }, mapped.status);
    }
  });

  return app;
}
