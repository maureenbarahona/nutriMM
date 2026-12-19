import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface ApiConfig {
  port: number;
  allowedOrigins: string[];
  dailyQuotaLimit: number;
  enforceAppCheck: boolean;
  useVertexAi: boolean;
  gcpProject: string | undefined;
  gcpLocation: string;
  modelName: string;
  foodDbPath: string;
  maxBodyBytes: number;
}

const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:9002',
  'http://localhost:3000',
  'https://localhost',
  'capacitor://localhost',
];

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ApiConfig {
  const rawOrigins = env.ALLOWED_ORIGINS?.trim();
  const allowedOrigins = rawOrigins
    ? rawOrigins.split(',').map((o) => o.trim()).filter(Boolean)
    : DEFAULT_ALLOWED_ORIGINS;

  const dailyQuotaLimit = Number.parseInt(env.DAILY_QUOTA_LIMIT || '20', 10);

  return {
    port: Number.parseInt(env.PORT || '8080', 10) || 8080,
    allowedOrigins,
    dailyQuotaLimit: Number.isFinite(dailyQuotaLimit) && dailyQuotaLimit > 0 ? dailyQuotaLimit : 20,
    enforceAppCheck: env.ENFORCE_APPCHECK === 'true',
    useVertexAi: env.GOOGLE_GENAI_USE_VERTEXAI !== 'false',
    gcpProject: env.GOOGLE_CLOUD_PROJECT || env.FIREBASE_PROJECT_ID || env.GCLOUD_PROJECT,
    gcpLocation: env.GOOGLE_CLOUD_LOCATION || 'us-central1',
    modelName: env.MODEL_NAME || 'gemini-2.5-flash-lite',
    foodDbPath:
      env.FOOD_DB_PATH ||
      path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'data', 'foods.db'),
    maxBodyBytes: 10 * 1024 * 1024, // 10 MB for base64 food photos
  };
}
