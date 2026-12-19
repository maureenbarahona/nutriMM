import { calculateDailySummary, normalizeNutrientKey } from '../../shared/nutrition-math';
import type { FoodLogItem } from '../../shared/schemas';

export interface DailyGoals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export const DEFAULT_DAILY_GOALS: DailyGoals = {
  calories: 2000,
  protein: 65,
  carbs: 250,
  fat: 65,
  fiber: 28,
};

/**
 * Configurable weights & thresholds (subject to nutritionist review).
 * Criteria without available data are excluded and remaining weights are renormalized to 100.
 */
export const DAILY_SCORE_CONFIG = {
  weights: {
    logging: 20,
    energy: 30,
    protein: 15,
    fiber: 15,
    variety: 10,
    glycemicIndex: 10,
  },
  thresholds: {
    minMealsForFullLogging: 2,
    energyMinRatio: 0.85,
    energyMaxRatio: 1.1,
    energySoftCeilingRatio: 1.4,
    proteinMinRatio: 0.9,
    minDistinctFoodGroups: 4,
  },
} as const;

export type ScoreCriterionId = keyof typeof DAILY_SCORE_CONFIG.weights;

export interface ScoreCriterionResult {
  id: ScoreCriterionId;
  weight: number;
  normalizedWeight: number;
  earned: number;
  included: boolean;
  ratio: number; // 0..1 achievement
}

export interface DailyScoreResult {
  score: number; // 0..100
  criteria: ScoreCriterionResult[];
  reweighted: boolean;
}

export interface DayTotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export function getItemCalories(item: FoodLogItem): number {
  const factor = item.quantity / 100;
  const kcal = item.nutrients.find((n) => normalizeNutrientKey(n.name) === 'Calories');
  return kcal ? Math.round(kcal.amount * factor) : 0;
}

export function calculateDayTotals(dayItems: FoodLogItem[]): DayTotals {
  const summary = calculateDailySummary(dayItems);
  const byKey = new Map(summary.map((s) => [s.nutrient, s.dailyIntake]));
  return {
    calories: Math.round(byKey.get('Calories') ?? 0),
    protein: Number((byKey.get('Protein') ?? 0).toFixed(1)),
    carbs: Number((byKey.get('Carbohydrates') ?? 0).toFixed(1)),
    fat: Number((byKey.get('Fat') ?? 0).toFixed(1)),
    fiber: Number((byKey.get('Fiber') ?? 0).toFixed(1)),
  };
}

/**
 * Pure daily habit score (0-100):
 * - Never rewards under-eating (<85% energy scales down, never adds bonus).
 * - Excludes criteria with missing data (foodGroup, glycemicIndex) and reweights remaining criteria.
 */
export function calculateDailyScore(
  dayItems: FoodLogItem[],
  goals: DailyGoals = DEFAULT_DAILY_GOALS
): DailyScoreResult {
  if (dayItems.length === 0) {
    return {
      score: 0,
      reweighted: false,
      criteria: (Object.keys(DAILY_SCORE_CONFIG.weights) as ScoreCriterionId[]).map((id) => ({
        id,
        weight: DAILY_SCORE_CONFIG.weights[id],
        normalizedWeight: DAILY_SCORE_CONFIG.weights[id],
        earned: 0,
        included: false,
        ratio: 0,
      })),
    };
  }

  const { weights, thresholds } = DAILY_SCORE_CONFIG;
  const totals = calculateDayTotals(dayItems);

  // 1. Logging: >= 2 meals -> 1.0, 1 meal -> 0.5
  const loggingRatio = Math.min(1, dayItems.length / thresholds.minMealsForFullLogging);

  // 2. Energy: 85%-110% -> 1.0; below 85% scales linearly down to 0; above 110% tapers gently
  const kcalRatio = goals.calories > 0 ? totals.calories / goals.calories : 0;
  let energyRatio = 0;
  if (kcalRatio >= thresholds.energyMinRatio && kcalRatio <= thresholds.energyMaxRatio) {
    energyRatio = 1;
  } else if (kcalRatio < thresholds.energyMinRatio) {
    energyRatio = Math.max(0, kcalRatio / thresholds.energyMinRatio);
  } else {
    const excessSpan = thresholds.energySoftCeilingRatio - thresholds.energyMaxRatio;
    const over = kcalRatio - thresholds.energyMaxRatio;
    energyRatio = Math.max(0.25, 1 - (over / excessSpan) * 0.75);
  }

  // 3. Protein: >= 90% of target -> 1.0
  const proteinTarget = goals.protein * thresholds.proteinMinRatio;
  const proteinRatio = proteinTarget > 0 ? Math.min(1, totals.protein / proteinTarget) : 0;

  // 4. Fiber: proportional up to goal
  const fiberRatio = goals.fiber > 0 ? Math.min(1, totals.fiber / goals.fiber) : 0;

  // 5. Variety: distinct food groups (excluded if no item carries foodGroup)
  const groups = new Set(
    dayItems.map((i) => i.foodGroup?.trim().toLowerCase()).filter((g): g is string => Boolean(g))
  );
  const hasVarietyData = groups.size > 0;
  const varietyRatio = hasVarietyData
    ? Math.min(1, groups.size / thresholds.minDistinctFoodGroups)
    : 0;

  // 6. Glycemic Index: majority low/medium (excluded if no item carries glycemicIndex)
  const itemsWithGi = dayItems.filter((i) => i.glycemicIndex != null);
  const hasGiData = itemsWithGi.length > 0;
  const lowOrMidCount = itemsWithGi.filter(
    (i) => i.glycemicIndex?.category === 'low' || i.glycemicIndex?.category === 'medium'
  ).length;
  const giRatio = hasGiData ? lowOrMidCount / itemsWithGi.length : 0;

  const rawCriteria: Array<{ id: ScoreCriterionId; weight: number; included: boolean; ratio: number }> = [
    { id: 'logging', weight: weights.logging, included: true, ratio: loggingRatio },
    { id: 'energy', weight: weights.energy, included: true, ratio: energyRatio },
    { id: 'protein', weight: weights.protein, included: true, ratio: proteinRatio },
    { id: 'fiber', weight: weights.fiber, included: true, ratio: fiberRatio },
    { id: 'variety', weight: weights.variety, included: hasVarietyData, ratio: varietyRatio },
    { id: 'glycemicIndex', weight: weights.glycemicIndex, included: hasGiData, ratio: giRatio },
  ];

  const activeWeightSum = rawCriteria
    .filter((c) => c.included)
    .reduce((acc, c) => acc + c.weight, 0);

  const reweighted = activeWeightSum < 100;
  const scale = activeWeightSum > 0 ? 100 / activeWeightSum : 0;

  const criteria: ScoreCriterionResult[] = rawCriteria.map((c) => {
    const normalizedWeight = c.included ? Number((c.weight * scale).toFixed(1)) : 0;
    const earned = c.included ? Number((normalizedWeight * c.ratio).toFixed(1)) : 0;
    return {
      id: c.id,
      weight: c.weight,
      normalizedWeight,
      earned,
      included: c.included,
      ratio: Number(c.ratio.toFixed(2)),
    };
  });

  const totalScore = Math.min(
    100,
    Math.round(criteria.reduce((sum, c) => sum + c.earned, 0))
  );

  return { score: totalScore, criteria, reweighted };
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Counts consecutive local days with at least one logged meal.
 * Starts from today if logged, otherwise yesterday (so morning doesn't break a streak).
 */
export function calculateStreakDays(allItems: FoodLogItem[], now: Date = new Date()): number {
  if (allItems.length === 0) return 0;

  const loggedDays = new Set<string>();
  for (const item of allItems) {
    const d = new Date(item.createdAt);
    if (!Number.isNaN(d.getTime())) {
      loggedDays.add(toLocalDateKey(d));
    }
  }

  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!loggedDays.has(toLocalDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!loggedDays.has(toLocalDateKey(cursor))) {
      return 0;
    }
  }

  let streak = 0;
  while (loggedDays.has(toLocalDateKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export type GuaraTipKey = 'start' | 'hydrate' | 'fiber' | 'variety' | 'consistent';

/** Selects a gentle, habit-focused tip key (never focused on caloric deficit). */
export function selectGuaraHabitTip(dayItems: FoodLogItem[], totals: DayTotals): GuaraTipKey {
  if (dayItems.length === 0) return 'start';
  if (dayItems.length === 1) return 'hydrate';
  if (totals.fiber < 15) return 'fiber';
  if (dayItems.length < 3) return 'variety';
  return 'consistent';
}
