'use client';

import type {
  AnalyzeImageRequest,
  AnalyzeTextRequest,
  BMIRequest,
  BMIResult,
  EstimatePortionsRequest,
  FoodAnalysis,
  PortionAnalysis,
} from '@shared/schemas';
import { appStorage } from './storage';

const COUNTRY_STORAGE_KEY = 'nutrimm-country-code';
const SESSION_STORAGE_KEY = 'nutrimm-session-token';
const SESSION_REFRESH_BUFFER_MS = 5 * 60 * 1000;

export const SUPPORTED_COUNTRIES = [
  { code: 'HN', label: 'Honduras (INCAP)' },
  { code: 'GT', label: 'Guatemala (INCAP)' },
  { code: 'SV', label: 'El Salvador (INCAP)' },
  { code: 'NI', label: 'Nicaragua (INCAP)' },
  { code: 'CR', label: 'Costa Rica (INCAP)' },
  { code: 'PA', label: 'Panamá (INCAP)' },
  { code: 'BZ', label: 'Belice (INCAP)' },
  { code: 'US', label: 'Estados Unidos (USDA)' },
  { code: 'MX', label: 'México (USDA)' },
  { code: 'ES', label: 'España (USDA)' },
] as const;

/**
 * Resolves the API base URL cleanly:
 * - Explicit NEXT_PUBLIC_API_BASE (required for Capacitor Android or split-origin).
 * - Local Next.js dev server (:9002) defaults to http://localhost:8080.
 * - Unified Cloud Run production origin defaults to '' (same-origin, zero CORS).
 */
export function resolveApiBase(): string {
  const configured = process.env.NEXT_PUBLIC_API_BASE?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location.port === '9002') {
    return 'http://localhost:8080';
  }
  return '';
}

export function detectDefaultCountryCode(): string {
  const stored = appStorage.get(COUNTRY_STORAGE_KEY);
  if (stored && SUPPORTED_COUNTRIES.some((c) => c.code === stored)) {
    return stored;
  }
  if (typeof navigator !== 'undefined' && navigator.language) {
    const region = navigator.language.split('-')[1]?.toUpperCase();
    if (region && SUPPORTED_COUNTRIES.some((c) => c.code === region)) {
      return region;
    }
  }
  return 'HN';
}

export function saveCountryCode(code: string): void {
  appStorage.set(COUNTRY_STORAGE_KEY, code.toUpperCase());
}

interface StoredSession {
  token: string;
  expiresAt: string;
}

function readCachedSession(): StoredSession | null {
  try {
    const raw = appStorage.get(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (typeof parsed.token !== 'string' || typeof parsed.expiresAt !== 'string') {
      return null;
    }
    const expMs = Date.parse(parsed.expiresAt);
    if (!Number.isFinite(expMs) || expMs - Date.now() <= SESSION_REFRESH_BUFFER_MS) {
      return null;
    }
    return { token: parsed.token, expiresAt: parsed.expiresAt };
  } catch {
    return null;
  }
}

function clearCachedSession(): void {
  appStorage.remove(SESSION_STORAGE_KEY);
}

let pendingSessionPromise: Promise<string> | null = null;

async function fetchFreshSessionToken(apiBase: string): Promise<string> {
  const res = await fetch(`${apiBase}/v1/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.ok) {
    throw new Error('Actions.authFailed');
  }
  const json = (await res.json()) as { data?: StoredSession };
  if (!json.data?.token || !json.data?.expiresAt) {
    throw new Error('Actions.authFailed');
  }
  appStorage.set(SESSION_STORAGE_KEY, JSON.stringify(json.data));
  return json.data.token;
}

async function getAnonymousSessionToken(apiBase: string, forceRefresh = false): Promise<string> {
  if (!forceRefresh) {
    const cached = readCachedSession();
    if (cached) return cached.token;
  } else {
    clearCachedSession();
  }

  if (!pendingSessionPromise) {
    pendingSessionPromise = fetchFreshSessionToken(apiBase).finally(() => {
      pendingSessionPromise = null;
    });
  }
  return pendingSessionPromise;
}

export interface ApiResult<T> {
  data?: T;
  error?: string;
  status?: number;
  quotaRemaining?: number;
}

async function postAuthedJson<T>(
  path: string,
  body: unknown,
  allowRetryOn401 = true
): Promise<ApiResult<T>> {
  const apiBase = resolveApiBase();

  let sessionToken: string;
  try {
    sessionToken = await getAnonymousSessionToken(apiBase);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Actions.authFailed';
    return { error: msg, status: 401 };
  }

  try {
    const res = await fetch(`${apiBase}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sessionToken}`,
      },
      body: JSON.stringify(body),
    });

    if (res.status === 401 && allowRetryOn401) {
      clearCachedSession();
      return postAuthedJson<T>(path, body, false);
    }

    const quotaHeader = res.headers.get('X-Quota-Remaining');
    const quotaRemaining = quotaHeader !== null ? Number(quotaHeader) : undefined;
    const json = (await res.json().catch(() => ({}))) as { data?: T; error?: string };

    if (!res.ok) {
      if (res.status === 429) {
        return { error: 'Actions.rateLimitError', status: 429, quotaRemaining: 0 };
      }
      if (res.status === 401) {
        return { error: 'Actions.authFailed', status: 401 };
      }
      return { error: json.error || 'Actions.unexpectedError', status: res.status };
    }

    return { data: json.data, status: res.status, quotaRemaining };
  } catch (error) {
    console.error(`API POST ${path} failed:`, error);
    return { error: 'Actions.serviceUnavailable' };
  }
}

export function analyzeImageApi(input: AnalyzeImageRequest): Promise<ApiResult<FoodAnalysis>> {
  return postAuthedJson<FoodAnalysis>('/v1/analyze-image', input);
}

export function analyzeTextApi(input: AnalyzeTextRequest): Promise<ApiResult<FoodAnalysis>> {
  return postAuthedJson<FoodAnalysis>('/v1/analyze-text', input);
}

export function estimatePortionsApi(
  input: EstimatePortionsRequest
): Promise<ApiResult<PortionAnalysis>> {
  return postAuthedJson<PortionAnalysis>('/v1/estimate-portions', input);
}

export function calculateBmiApi(input: BMIRequest): Promise<ApiResult<BMIResult>> {
  return postAuthedJson<BMIResult>('/v1/bmi', input);
}
