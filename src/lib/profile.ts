import { z } from 'zod';
import { calculateBMIMetrics } from '../../shared/nutrition-math';
import { appStorage } from './storage';
import { PLAN_SAFETY_CONFIG } from './plan-config';
import { DEFAULT_DAILY_GOALS, type DailyGoals } from './score';
import {
  DiagnosticGoalSchema,
  DiagnosticRegionSchema,
  EatingWindowSchema,
  FrictionFactorSchema,
  MedRuleSchema,
  WearableTypeSchema,
} from './onboarding-diagnostic';

export const PROFILE_STORAGE_KEY = 'nutrimm-profile';
export const ONBOARDING_DRAFT_STORAGE_KEY = 'nutrimm-onboarding-draft';

export const UserGoalSchema = z.enum([
  'eat_better',
  'maintain',
  'lose_weight',
  'gain_weight',
]);
export type UserGoal = z.infer<typeof UserGoalSchema>;

export const UnitSystemSchema = z.enum(['metric', 'imperial']);
export type UnitSystem = z.infer<typeof UnitSystemSchema>;

export const ActivityLevelSchema = z.enum(['sedentary', 'moderate', 'active']);
export type ActivityLevel = z.infer<typeof ActivityLevelSchema>;

export const SexSchema = z.enum(['female', 'male']);
export type UserSex = z.infer<typeof SexSchema>;

export const DietaryPreferenceSchema = z.enum([
  'none',
  'vegetarian',
  'lactose_free',
  'low_sugar',
  'budget_friendly',
  'gluten_free',
]);
export type DietaryPreference = z.infer<typeof DietaryPreferenceSchema>;

export const UserProfileSchema = z.object({
  companionName: z.string().trim().min(1).max(24).default('Guara'),
  countryCode: z.string().min(2).max(3).default('HN'),
  age: z.number().int().min(18).max(110),
  sex: SexSchema,
  heightCm: z.number().min(100).max(250),
  weightKg: z.number().min(30).max(300),
  targetWeightKg: z.number().min(30).max(300).optional(),
  activityLevel: ActivityLevelSchema,
  goal: UserGoalSchema,
  isPregnant: z.boolean().default(false),
  isBreastfeeding: z.boolean().default(false),
  unitSystem: UnitSystemSchema.default('metric'),
  preferences: z.array(DietaryPreferenceSchema).default([]),
  diagnosticRegion: DiagnosticRegionSchema.optional(),
  diagnosticGoal: DiagnosticGoalSchema.optional(),
  friction: z.array(FrictionFactorSchema).max(2).optional(),
  eatingWindow: EatingWindowSchema.optional(),
  wearable: WearableTypeSchema.optional(),
  meds: z.array(MedRuleSchema).max(4).optional(),
  commitmentMin: z.number().int().min(1).max(5).optional(),
  onboardingCompleted: z.boolean().default(true),
  updatedAt: z.string(),
});
export type UserProfile = z.infer<typeof UserProfileSchema>;

export const OnboardingViewSchema = z.enum(['landing', 'quiz', 'bridge']);
export type OnboardingView = z.infer<typeof OnboardingViewSchema>;

export const OnboardingDraftSchema = z.object({
  view: OnboardingViewSchema.default('landing'),
  step: z.number().int().min(0).max(11).default(0),
  companionName: z.string().trim().max(24).default('Guara'),
  countryCode: z.string().min(2).max(3).default('HN'),
  diagnosticRegion: DiagnosticRegionSchema.default('HN'),
  diagnosticGoal: DiagnosticGoalSchema.default('longevity'),
  friction: z.array(FrictionFactorSchema).max(2).default(['portions']),
  age: z.number().int().min(1).max(120).optional(),
  sex: SexSchema.optional(),
  heightCm: z.number().positive().optional(),
  weightKg: z.number().positive().optional(),
  targetWeightKg: z.number().positive().optional(),
  activityLevel: ActivityLevelSchema.optional(),
  goal: UserGoalSchema.optional(),
  isPregnant: z.boolean().default(false),
  isBreastfeeding: z.boolean().default(false),
  unitSystem: UnitSystemSchema.default('metric'),
  preferences: z.array(DietaryPreferenceSchema).default([]),
  eatingWindow: EatingWindowSchema.default('early_end'),
  wearable: WearableTypeSchema.default('health_connect'),
  meds: z.array(MedRuleSchema).max(4).default(['none']),
  commitmentMin: z.number().int().min(1).max(5).default(2),
});
export type OnboardingDraft = z.infer<typeof OnboardingDraftSchema>;

export type WeightLossBlockReason = 'low_bmi' | 'pregnant' | 'breastfeeding' | null;

export interface PersonalizedPlan {
  bmi: number;
  bmiStatus: string;
  bmr: number;
  maintenanceCalories: number;
  effectiveGoal: UserGoal;
  weightLossBlockedReason: WeightLossBlockReason;
  floorApplied: boolean;
  safeWeeklyPaceKg: number | null;
  dailyGoals: DailyGoals;
}

const INCAP_COUNTRY_CODES = new Set(['HN', 'GT', 'SV', 'NI', 'CR', 'PA', 'BZ']);

export function getCountryTableSource(countryCode: string): {
  table: 'INCAP' | 'USDA';
  isLocalTable: boolean;
} {
  const code = countryCode.toUpperCase();
  if (INCAP_COUNTRY_CODES.has(code)) {
    return { table: 'INCAP', isLocalTable: true };
  }
  return { table: 'USDA', isLocalTable: false };
}

export function isMinorAge(age: number): boolean {
  return age < PLAN_SAFETY_CONFIG.minAdultAge;
}

export function computeBmiValue(weightKg: number, heightCm: number): number {
  if (weightKg <= 0 || heightCm <= 0) return 0;
  return Number((weightKg / (heightCm / 100) ** 2).toFixed(1));
}

export function getWeightLossBlockReason(params: {
  bmi?: number;
  isPregnant?: boolean;
  isBreastfeeding?: boolean;
}): WeightLossBlockReason {
  if (params.isPregnant) return 'pregnant';
  if (params.isBreastfeeding) return 'breastfeeding';
  if (
    typeof params.bmi === 'number' &&
    params.bmi > 0 &&
    params.bmi < PLAN_SAFETY_CONFIG.minBmiForWeightLoss
  ) {
    return 'low_bmi';
  }
  return null;
}

export function canOfferWeightLossGoal(params: {
  bmi?: number;
  isPregnant?: boolean;
  isBreastfeeding?: boolean;
}): boolean {
  return getWeightLossBlockReason(params) === null;
}

/**
 * Computes personalized orientative daily calories & macros deterministically
 * using shared Mifflin-St Jeor math + PLAN_SAFETY_CONFIG safety floors.
 */
export function computePersonalizedPlan(
  profile: Pick<
    UserProfile,
    'age' | 'sex' | 'heightCm' | 'weightKg' | 'activityLevel' | 'goal' | 'isPregnant' | 'isBreastfeeding'
  >,
  locale: 'es' | 'en' = 'es'
): PersonalizedPlan {
  const isPregnant = profile.sex === 'female' ? Boolean(profile.isPregnant) : false;
  const isBreastfeeding = profile.sex === 'female' ? Boolean(profile.isBreastfeeding) : false;

  const rawBmi = computeBmiValue(profile.weightKg, profile.heightCm);
  const metrics = calculateBMIMetrics({
    bmi: rawBmi || 22,
    age: profile.age,
    gender: profile.sex,
    weight: profile.weightKg,
    height: profile.heightCm,
    activityLevel: profile.activityLevel,
    isPregnant,
    isBreastfeeding,
    locale,
  });

  const weightLossBlockedReason = getWeightLossBlockReason({
    bmi: metrics.bmi,
    isPregnant,
    isBreastfeeding,
  });

  const effectiveGoal: UserGoal =
    profile.goal === 'lose_weight' && weightLossBlockedReason !== null
      ? 'eat_better'
      : profile.goal;

  const delta = PLAN_SAFETY_CONFIG.goalCalorieDeltas[effectiveGoal];
  const rawTarget = metrics.dailyCalories + delta;
  const floor = PLAN_SAFETY_CONFIG.calorieFloors[profile.sex];
  const floorApplied = rawTarget < floor;
  const targetCalories = Math.round(Math.max(floor, rawTarget));

  const { proteinRatio, carbsRatio, fatRatio } = PLAN_SAFETY_CONFIG.macroSplit;
  const dailyGoals: DailyGoals = {
    calories: targetCalories,
    protein: Math.round((targetCalories * proteinRatio) / 4),
    carbs: Math.round((targetCalories * carbsRatio) / 4),
    fat: Math.round((targetCalories * fatRatio) / 9),
    fiber: PLAN_SAFETY_CONFIG.fiberTargetGrams[profile.sex],
  };

  const safeWeeklyPaceKg =
    effectiveGoal === 'lose_weight' || effectiveGoal === 'gain_weight'
      ? Math.min(PLAN_SAFETY_CONFIG.defaultWeeklyPaceKg, PLAN_SAFETY_CONFIG.maxSafeWeeklyPaceKg)
      : null;

  return {
    bmi: metrics.bmi,
    bmiStatus: metrics.status,
    bmr: metrics.bmr,
    maintenanceCalories: metrics.dailyCalories,
    effectiveGoal,
    weightLossBlockedReason,
    floorApplied,
    safeWeeklyPaceKg,
    dailyGoals,
  };
}

// Unit conversion helpers
export function kgToLbs(kg: number): number {
  return Number((kg * 2.20462).toFixed(1));
}

export function lbsToKg(lbs: number): number {
  return Number((lbs / 2.20462).toFixed(1));
}

export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const totalInches = Math.round(cm / 2.54);
  return {
    feet: Math.floor(totalInches / 12),
    inches: totalInches % 12,
  };
}

export function feetInchesToCm(feet: number, inches: number): number {
  return Math.round((feet * 12 + inches) * 2.54);
}

// Typed persistence helpers over appStorage
export function loadUserProfile(): UserProfile | null {
  try {
    const raw = appStorage.get(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = UserProfileSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function saveUserProfile(profile: UserProfile): void {
  const validated = UserProfileSchema.parse(profile);
  appStorage.set(PROFILE_STORAGE_KEY, JSON.stringify(validated));
}

export function clearUserProfile(): void {
  appStorage.remove(PROFILE_STORAGE_KEY);
}

export function loadOnboardingDraft(): OnboardingDraft | null {
  try {
    const raw = appStorage.get(ONBOARDING_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = OnboardingDraftSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function saveOnboardingDraft(draft: OnboardingDraft): void {
  const validated = OnboardingDraftSchema.safeParse(draft);
  if (validated.success) {
    appStorage.set(ONBOARDING_DRAFT_STORAGE_KEY, JSON.stringify(validated.data));
  }
}

export function clearOnboardingDraft(): void {
  appStorage.remove(ONBOARDING_DRAFT_STORAGE_KEY);
}

export function getActiveDailyGoals(locale: 'es' | 'en' = 'es'): DailyGoals {
  const profile = loadUserProfile();
  if (!profile) return DEFAULT_DAILY_GOALS;
  return computePersonalizedPlan(profile, locale).dailyGoals;
}
