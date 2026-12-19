'use server';

import { calculateDailySummary } from '@shared/nutrition-math';
import type { FoodLogItem, PortionAnalysis, FoodAnalysis, BMIResult } from '@/lib/types';

export type AnalysisState = {
  status: 'error' | 'success';
  message: string;
  messageValues?: Record<string, string | number>;
  data?: any;
};

const API_BASE =
  process.env.API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_BASE ||
  'http://localhost:8080';

async function postApi<T>(path: string, payload: unknown): Promise<{ data?: T; error?: string }> {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      cache: 'no-store',
    });
    const json = (await res.json().catch(() => ({}))) as { data?: T; error?: string };
    if (!res.ok) {
      return { error: json.error || 'Actions.unexpectedError' };
    }
    return { data: json.data };
  } catch (error) {
    console.error(`API request ${path} failed:`, error);
    return { error: 'Actions.serviceUnavailable' };
  }
}

export async function analyzeImageAction(
  prevState: any,
  formData: FormData
): Promise<AnalysisState> {
  void prevState;
  const rawImage = formData.get('image');
  if (!rawImage || typeof rawImage !== 'string' || !rawImage.startsWith('data:image/')) {
    return { status: 'error', message: 'Actions.imageRequired' };
  }
  const locale = formData.get('locale') === 'en' ? 'en' : 'es';
  const res = await postApi<FoodAnalysis>('/v1/analyze-image', { image: rawImage, locale });
  if (res.error || !res.data) {
    return { status: 'error', message: res.error || 'Actions.analysisError' };
  }
  return { status: 'success', message: 'ScanForm.analysisSuccessTitle', data: res.data };
}

export async function estimatePortionsAction(
  prevState: any,
  formData: FormData
): Promise<AnalysisState> {
  void prevState;
  const rawImage = formData.get('image');
  if (!rawImage || typeof rawImage !== 'string' || !rawImage.startsWith('data:image/')) {
    return { status: 'error', message: 'Actions.imageRequired' };
  }
  const locale = formData.get('locale') === 'en' ? 'en' : 'es';
  const override = formData.get('overrideFoodItem');
  const res = await postApi<PortionAnalysis>('/v1/estimate-portions', {
    image: rawImage,
    overrideFoodItem: typeof override === 'string' && override.trim() ? override.trim() : undefined,
    locale,
  });
  if (res.error || !res.data) {
    return { status: 'error', message: res.error || 'Actions.unexpectedError' };
  }
  return { status: 'success', message: 'PortionEstimator.success', data: res.data };
}

export async function analyzeTextAction(
  foodName: string,
  location: { latitude: number; longitude: number } | null,
  locale: string = 'es'
): Promise<AnalysisState> {
  void location;
  if (!foodName.trim()) {
    return { status: 'error', message: 'Actions.foodNameRequired' };
  }
  const res = await postApi<FoodAnalysis>('/v1/analyze-text', {
    foodName: foodName.trim(),
    locale: locale === 'en' ? 'en' : 'es',
  });
  if (res.error || !res.data) {
    return { status: 'error', message: res.error || 'Actions.textAnalysisError' };
  }
  return {
    status: 'success',
    message: 'Actions.textAnalysisSuccess',
    messageValues: { foodName },
    data: res.data,
  };
}

export async function calculateBMIAction(
  bmi: number,
  age: number,
  gender: 'male' | 'female',
  weight: number,
  height: number,
  activityLevel: 'sedentary' | 'moderate' | 'active',
  isPregnant: boolean = false,
  isBreastfeeding: boolean = false,
  locale: string = 'es'
) {
  const res = await postApi<BMIResult>('/v1/bmi', {
    bmi,
    age,
    gender,
    weight,
    height,
    activityLevel,
    isPregnant,
    isBreastfeeding,
    locale: locale === 'en' ? 'en' : 'es',
  });
  if (res.error || !res.data) {
    return { error: res.error || 'Actions.unexpectedError' };
  }
  return { data: res.data };
}

export async function getDailySummaryAction(foodItems: FoodLogItem[]) {
  if (!foodItems || foodItems.length === 0) {
    return { error: 'Actions.noFoodItems' };
  }
  return { data: calculateDailySummary(foodItems) };
}
