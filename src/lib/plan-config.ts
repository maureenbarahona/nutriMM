/**
 * Centralized safety rules and nutritional goal calculation constants.
 *
 * IMPORTANT: All thresholds, calorie floors, weekly pace caps, and macro splits
 * in this file are orientative defaults PENDING CLINICAL VALIDATION by a
 * registered nutritionist before public production release.
 */

export const PLAN_SAFETY_CONFIG = {
  /** Minimum age allowed for personalized caloric goals. */
  minAdultAge: 18,

  /** Weight-loss goals are blocked below this WHO BMI threshold. */
  minBmiForWeightLoss: 18.5,

  /**
   * Orientative daily calorie floors (kcal/day) to prevent overly restrictive targets.
   * Pending nutritionist validation.
   */
  calorieFloors: {
    female: 1200,
    male: 1500,
  },

  /** Maximum conservative weekly weight-change pace (kg/week). */
  maxSafeWeeklyPaceKg: 0.5,

  /** Default gentle weekly pace when weight change is selected (kg/week). */
  defaultWeeklyPaceKg: 0.35,

  /**
   * Conservative daily caloric adjustments (kcal/day) relative to TDEE.
   * Negative delta is never applied when weight loss is blocked by safety rules.
   */
  goalCalorieDeltas: {
    eat_better: 0,
    maintain: 0,
    lose_weight: -350,
    gain_weight: 300,
  },

  /** Orientative macronutrient energy distribution (must sum to 1.0). */
  macroSplit: {
    proteinRatio: 0.25, // 4 kcal/g
    carbsRatio: 0.45, // 4 kcal/g
    fatRatio: 0.30, // 9 kcal/g
  },

  /** Daily fiber target in grams by sex. */
  fiberTargetGrams: {
    female: 25,
    male: 32,
  },
} as const;
