import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface ApiConfig {
  port: number;
  allowedOrigins: string[];
  dailyQuotaLimit: number;
  enforceRecaptcha: boolean;
  recaptchaSiteKey: string | undefined;
  sessionSecret: string;
  sessionTtlSeconds: number;
  useVertexAi: boolean;
  gcpProject: string | undefined;
  gcpLocation: string;
  modelName: string;
  foodDbPath: string;
  staticDir: string | undefined;
  maxBodyBytes: number;
}

const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:9002',
  'http://localhost:3000',
  'https://localhost',
  'capacitor://localhost',
];

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ApiConfig {
  const rawOrigins = env.ALLOWED_ORIGINS?.trim();
  const allowedOrigins = rawOrigins
    ? rawOrigins.split(',').map((o) => o.trim()).filter(Boolean)
    : DEFAULT_ALLOWED_ORIGINS;

  const dailyQuotaLimit = Number.parseInt(env.DAILY_QUOTA_LIMIT || '20', 10);
  const sessionTtlSeconds = Number.parseInt(env.SESSION_TTL_SECONDS || '604800', 10);
  const rawStaticDir = env.STATIC_DIR?.trim();
  const staticDir =
    rawStaticDir && fs.existsSync(rawStaticDir) ? path.resolve(rawStaticDir) : undefined;

  return {
    port: Number.parseInt(env.PORT || '8080', 10) || 8080,
    allowedOrigins,
    dailyQuotaLimit: Number.isFinite(dailyQuotaLimit) && dailyQuotaLimit > 0 ? dailyQuotaLimit : 20,
    enforceRecaptcha: env.ENFORCE_RECAPTCHA === 'true',
    recaptchaSiteKey: env.RECAPTCHA_SITE_KEY?.trim() || undefined,
    sessionSecret: env.SESSION_SECRET?.trim() || EPHEMERAL_FALLBACK_SECRET,
    sessionTtlSeconds:
      Number.isFinite(sessionTtlSeconds) && sessionTtlSeconds >= 300 ? sessionTtlSeconds : 604800,
    useVertexAi: env.GOOGLE_GENAI_USE_VERTEXAI !== 'false',
    gcpProject: env.GOOGLE_CLOUD_PROJECT || env.GCLOUD_PROJECT,
    gcpLocation: env.GOOGLE_CLOUD_LOCATION || 'us-central1',
    modelName: env.MODEL_NAME || 'gemini-3.5-flash-lite',
    foodDbPath:
      env.FOOD_DB_PATH ||
      path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'data', 'foods.db'),
    staticDir,
    maxBodyBytes: 10 * 1024 * 1024, // 10 MB for base64 food photos
  };
}
