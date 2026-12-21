import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAdherenceCurve,
  computeDeterministicScore,
  mapDiagnosticGoalToUserGoal,
  mapDiagnosticRegionToCountryCode,
  PRO_PRICE_BY_REGION,
  TABLE_BY_REGION,
} from '../src/lib/onboarding-diagnostic';

test('computeDeterministicScore matches default prototype profile accurately', () => {
  const score = computeDeterministicScore({
    companion_name: 'Guara',
    country: 'HN',
    goal: 'longevity',
    friction: ['portions'],
    sex: 'F',
    age: 35,
    height_cm: 162,
    weight_kg: 68,
    target_weight_kg: 63,
    window: 'early_end',
    wearable: 'health_connect',
    meds: ['iron_calcium'],
    commitment_min: 2,
  });

  // 50 + 15 (wearable) + 10 (early_end) - 15 (meds) = 60
  assert.equal(score.readiness_score, 60);
  assert.equal(score.table_ref, 'INCAP');
  assert.equal(score.interference_risk, 'Alto');
  assert.equal(score.interference_risk_level, 'high');
  assert.equal(score.paywall_variant, 'pro_annual_trial');
  assert.deepEqual(score.cima_rules_active, ['iron_calcium']);
  assert.equal(score.weeks_min, 4);
  assert.equal(score.weeks_max, 8);
});

test('computeDeterministicScore assigns pro_cima_annual for ES and low risk when no meds/portions with wearable', () => {
  const score = computeDeterministicScore({
    companion_name: 'Coral',
    country: 'ES',
    goal: 'metabolic_control',
    friction: ['schedule'],
    sex: 'M',
    age: 40,
    height_cm: 178,
    weight_kg: 80,
    target_weight_kg: 80,
    window: 'standard',
    wearable: 'apple_health',
    meds: ['none'],
    commitment_min: 3,
  });

  // 50 + 15 (wearable) = 65
  assert.equal(score.readiness_score, 65);
  assert.equal(score.table_ref, 'CIMA+EU');
  assert.equal(score.interference_risk, 'Bajo');
  assert.equal(score.paywall_variant, 'pro_cima_annual');
  assert.deepEqual(score.cima_rules_active, []);
  assert.equal(score.weeks_min, 6);
  assert.equal(score.weeks_max, 10);
});

test('computeDeterministicScore penalizes large weight delta (>20%) and sets medium risk without wearable', () => {
  const score = computeDeterministicScore({
    companion_name: 'Mango',
    country: 'MX',
    goal: 'fat_loss',
    friction: ['cravings'],
    sex: 'F',
    age: 32,
    height_cm: 165,
    weight_kg: 100,
    target_weight_kg: 70, // 30% delta > 20%
    window: 'late_night',
    wearable: 'none',
    meds: ['none'],
    commitment_min: 1,
  });

  // 50 - 10 (deltaRatio > 0.2) = 40
  assert.equal(score.readiness_score, 40);
  assert.equal(score.table_ref, 'SMAE');
  assert.equal(score.interference_risk, 'Medio');
  assert.equal(score.weeks_min, 12);
  assert.equal(score.weeks_max, 16);
});

test('computeAdherenceCurve produces 8 monotonic guided points capped at 95', () => {
  const curve = computeAdherenceCurve(80);
  assert.equal(curve.baseline.length, 8);
  assert.equal(curve.guided.length, 8);
  assert.ok(curve.guided[7] > curve.baseline[7]);
  assert.ok(curve.guided.every((v) => v <= 95));
});

test('region tables, regional pricing, and goal mapping stay aligned', () => {
  assert.equal(TABLE_BY_REGION.HN, 'INCAP');
  assert.equal(TABLE_BY_REGION.MX, 'SMAE');
  assert.equal(TABLE_BY_REGION.ES, 'CIMA+EU');
  assert.equal(TABLE_BY_REGION.US_LATAM, 'INCAP/SMAE');
  assert.equal(mapDiagnosticRegionToCountryCode('US_LATAM'), 'US');
  assert.equal(mapDiagnosticGoalToUserGoal('fat_loss'), 'lose_weight');
  assert.equal(mapDiagnosticGoalToUserGoal('longevity'), 'maintain');
  assert.ok(PRO_PRICE_BY_REGION.HN.monthly.includes('$4.99'));
  assert.ok(PRO_PRICE_BY_REGION.MX.monthly.includes('MXN'));
});
