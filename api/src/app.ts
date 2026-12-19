import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { bodyLimit } from 'hono/body-limit';
import {
  AnalyzeImageRequestSchema,
  AnalyzeTextRequestSchema,
  BMIRequestSchema,
  EstimatePortionsRequestSchema,
} from '../../shared/schemas.js';
import type { ApiConfig } from './config.js';
import {
  createSessionAuthMiddleware,
  issueSignedSessionToken,
  type SessionUser,
  type SessionVerifier,
} from './middleware/session.js';
import { createQuotaMiddleware, type QuotaCheckResult, type QuotaStore } from './middleware/quota.js';
import { createRequestLoggerMiddleware, writeStructuredLog } from './middleware/logger.js';
import { createAdkNutritionService, type NutritionService } from './agents/nutrition-service.js';
import type { FoodLookupFn } from './agents/food-lookup.js';
import {
  buildTextCacheKey,
  firestoreTextCacheStore,
  type TextCacheStore,
} from './cache/text-cache.js';
import { serveStaticFrontend } from './static-web.js';

export interface AppDependencies {
  config: ApiConfig;
  sessionVerifier?: SessionVerifier;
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

  const app = new Hono<{ Variables: { user: SessionUser; quota: QuotaCheckResult } }>();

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
      allowHeaders: ['Content-Type', 'Authorization', 'X-Recaptcha-Token'],
      exposeHeaders: ['X-Quota-Limit', 'X-Quota-Remaining'],
      maxAge: 600,
    })
  );

  app.get('/health', (c) =>
    c.json({
      status: 'ok',
      vertexAi: config.useVertexAi,
      recaptchaEnforced: config.enforceRecaptcha,
      staticFrontend: Boolean(config.staticDir),
    })
  );

  // Public stateless anonymous session endpoint (replaces Firebase Auth)
  app.post('/v1/session', (c) => {
    const issued = issueSignedSessionToken(config.sessionSecret, config.sessionTtlSeconds);
    return c.json({ data: issued });
  });

  const authMiddleware = createSessionAuthMiddleware({
    secret: config.sessionSecret,
    enforceRecaptcha: config.enforceRecaptcha,
    verifier: deps.sessionVerifier,
  });

  const quotaMiddleware = createQuotaMiddleware({
    dailyLimit: config.dailyQuotaLimit,
    store: deps.quotaStore,
  });

  const protectedPaths = [
    '/v1/analyze-image',
    '/v1/analyze-text',
    '/v1/estimate-portions',
    '/v1/bmi',
  ];

  for (const route of protectedPaths) {
    app.use(
      route,
      bodyLimit({
        maxSize: config.maxBodyBytes,
        onError: (c) => c.json({ error: 'Payload too large (max 10MB).' }, 413),
      }),
      authMiddleware,
      quotaMiddleware
    );
  }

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

  // Serve Next.js static export (`out/`) directly from the unified Cloud Run service
  if (config.staticDir) {
    const staticDir = config.staticDir;
    app.get('*', (c) => serveStaticFrontend(c, staticDir));
  }

  return app;
}
