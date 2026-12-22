'use client';

import type {
  AnalyzeImageRequest,
  AnalyzeTextRequest,
  BMIRequest,
  BMIResult,
  DietPlanRequest,
  EstimatePortionsRequest,
  FoodAnalysis,
  HonduranMenuPlan,
  PortionAnalysis,
} from '@shared/schemas';
import type { DietosyntheticResult } from '@shared/nutrition-math';
import { getFirebaseIdToken } from './firebase';
import { appStorage } from './storage';

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE || 'http://localhost:8080').replace(/\/+$/, '');
const COUNTRY_STORAGE_KEY = 'nutrimm-country-code';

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

export interface ApiResult<T> {
  data?: T;
  error?: string;
  status?: number;
  quotaRemaining?: number;
}

async function postAuthedJson<T>(path: string, body: unknown): Promise<ApiResult<T>> {
  let idToken: string;
  try {
    idToken = await getFirebaseIdToken();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Actions.authFailed';
    return { error: msg, status: 401 };
  }

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(body),
    });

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

export interface DietPlanApiResponse {
  cuadro: DietosyntheticResult;
  menu?: HonduranMenuPlan;
}

export function calculateBmiApi(input: BMIRequest): Promise<ApiResult<BMIResult>> {
  return postAuthedJson<BMIResult>('/v1/bmi', input);
}

export function generateDietPlanApi(
  input: DietPlanRequest
): Promise<ApiResult<DietPlanApiResponse>> {
  return postAuthedJson<DietPlanApiResponse>('/v1/diet-plan', input);
}
