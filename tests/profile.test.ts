import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canOfferWeightLossGoal,
  cmToFeetInches,
  computePersonalizedPlan,
  feetInchesToCm,
  getCountryTableSource,
  getWeightLossBlockReason,
  isMinorAge,
  kgToLbs,
  lbsToKg,
} from '../src/lib/profile';
import { PLAN_SAFETY_CONFIG } from '../src/lib/plan-config';

test('isMinorAge blocks anyone under 18', () => {
  assert.equal(isMinorAge(17), true);
  assert.equal(isMinorAge(18), false);
  assert.equal(isMinorAge(32), false);
});

test('safety rules block weight-loss goal for BMI < 18.5, pregnancy, or breastfeeding', () => {
  assert.equal(canOfferWeightLossGoal({ bmi: 17.9 }), false);
  assert.equal(getWeightLossBlockReason({ bmi: 17.9 }), 'low_bmi');

  assert.equal(canOfferWeightLossGoal({ bmi: 24, isPregnant: true }), false);
  assert.equal(getWeightLossBlockReason({ bmi: 24, isPregnant: true }), 'pregnant');

  assert.equal(canOfferWeightLossGoal({ bmi: 25, isBreastfeeding: true }), false);
  assert.equal(getWeightLossBlockReason({ bmi: 25, isBreastfeeding: true }), 'breastfeeding');

  assert.equal(canOfferWeightLossGoal({ bmi: 24, isPregnant: false, isBreastfeeding: false }), true);
});

test('computePersonalizedPlan downgrades lose_weight to eat_better when safety blocks it', () => {
  const plan = computePersonalizedPlan(
    {
      age: 28,
      sex: 'female',
      heightCm: 165,
      weightKg: 48, // BMI = 17.6 (< 18.5)
      activityLevel: 'moderate',
      goal: 'lose_weight',
      isPregnant: false,
      isBreastfeeding: false,
    },
    'es'
  );

  assert.equal(plan.effectiveGoal, 'eat_better');
  assert.equal(plan.weightLossBlockedReason, 'low_bmi');
  assert.equal(plan.safeWeeklyPaceKg, null);
  assert.equal(plan.dailyGoals.calories, plan.maintenanceCalories);
});

test('computePersonalizedPlan enforces female and male calorie floors', () => {
  const smallFemale = computePersonalizedPlan(
    {
      age: 65,
      sex: 'female',
      heightCm: 148,
      weightKg: 45, // BMI 20.5
      activityLevel: 'sedentary',
      goal: 'lose_weight',
      isPregnant: false,
      isBreastfeeding: false,
    },
    'es'
  );
  assert.equal(smallFemale.floorApplied, true);
  assert.equal(smallFemale.dailyGoals.calories, PLAN_SAFETY_CONFIG.calorieFloors.female);

  const smallMale = computePersonalizedPlan(
    {
      age: 70,
      sex: 'male',
      heightCm: 160,
      weightKg: 52, // BMI 20.3
      activityLevel: 'sedentary',
      goal: 'lose_weight',
      isPregnant: false,
      isBreastfeeding: false,
    },
    'es'
  );
  assert.equal(smallMale.floorApplied, true);
  assert.equal(smallMale.dailyGoals.calories, PLAN_SAFETY_CONFIG.calorieFloors.male);
});

test('computePersonalizedPlan adds breastfeeding allowance and computes balanced macros', () => {
  const plan = computePersonalizedPlan(
    {
      age: 30,
      sex: 'female',
      heightCm: 162,
      weightKg: 62,
      activityLevel: 'moderate',
      goal: 'lose_weight',
      isPregnant: false,
      isBreastfeeding: true,
    },
    'es'
  );

  assert.equal(plan.effectiveGoal, 'eat_better');
  assert.equal(plan.weightLossBlockedReason, 'breastfeeding');
  assert.ok(plan.dailyGoals.calories >= 2300);
  assert.ok(plan.dailyGoals.protein > 100);
  assert.equal(plan.dailyGoals.fiber, PLAN_SAFETY_CONFIG.fiberTargetGrams.female);
});

test('unit conversions and country table resolution work accurately', () => {
  assert.equal(lbsToKg(kgToLbs(70)), 70);
  const { feet, inches } = cmToFeetInches(170);
  assert.equal(feet, 5);
  assert.equal(inches, 7);
  assert.ok(Math.abs(feetInchesToCm(feet, inches) - 170) <= 1);

  assert.deepEqual(getCountryTableSource('HN'), { table: 'INCAP', isLocalTable: true });
  assert.deepEqual(getCountryTableSource('US'), { table: 'USDA', isLocalTable: false });
});
