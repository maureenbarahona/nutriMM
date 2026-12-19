import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDailyScore,
  calculateDayTotals,
  calculateStreakDays,
  DEFAULT_DAILY_GOALS,
  getItemCalories,
} from '../src/lib/score';
import type { FoodLogItem } from '../shared/schemas';

function makeMeal(overrides: Partial<FoodLogItem> = {}): FoodLogItem {
  return {
    id: 'm1',
    name: 'Comida',
    quantity: 100,
    createdAt: '2026-12-19T12:00:00.000Z',
    nutrients: [
      { name: 'Energía', amount: 1000, unit: 'kcal' },
      { name: 'Proteína', amount: 35, unit: 'g' },
      { name: 'Carbohidratos Totales', amount: 120, unit: 'g' },
      { name: 'Grasa Total', amount: 30, unit: 'g' },
      { name: 'Fibra Dietética', amount: 14, unit: 'g' },
    ],
    ...overrides,
  };
}

test('calculateDailyScore returns 0 for empty day', () => {
  const res = calculateDailyScore([]);
  assert.equal(res.score, 0);
});

test('calculateDailyScore reaches 100 when goals are met and reweights missing optional criteria', () => {
  // Two meals totaling 2000 kcal, 70g protein, 28g fiber — no foodGroup or glycemicIndex
  const meals = [makeMeal({ id: '1' }), makeMeal({ id: '2' })];
  const res = calculateDailyScore(meals, DEFAULT_DAILY_GOALS);

  assert.equal(res.reweighted, true);
  assert.equal(res.score, 100);
  const variety = res.criteria.find((c) => c.id === 'variety');
  const gi = res.criteria.find((c) => c.id === 'glycemicIndex');
  assert.equal(variety?.included, false);
  assert.equal(gi?.included, false);
});

test('calculateDailyScore never rewards under-eating (<85% calories gets lower energy score)', () => {
  const lowCal = [
    makeMeal({
      id: '1',
      nutrients: [
        { name: 'Energía', amount: 400, unit: 'kcal' },
        { name: 'Proteína', amount: 35, unit: 'g' },
        { name: 'Fibra Dietética', amount: 14, unit: 'g' },
      ],
    }),
    makeMeal({
      id: '2',
      nutrients: [
        { name: 'Energía', amount: 400, unit: 'kcal' },
        { name: 'Proteína', amount: 35, unit: 'g' },
        { name: 'Fibra Dietética', amount: 14, unit: 'g' },
      ],
    }),
  ];
  const adequateCal = [makeMeal({ id: '1' }), makeMeal({ id: '2' })];

  const lowRes = calculateDailyScore(lowCal, DEFAULT_DAILY_GOALS);
  const adequateRes = calculateDailyScore(adequateCal, DEFAULT_DAILY_GOALS);
  assert.ok(lowRes.score < adequateRes.score);
});

test('calculateDailyScore includes variety and GI when data is present', () => {
  const meals = [
    makeMeal({
      id: '1',
      foodGroup: 'legumes',
      glycemicIndex: { value: 30, category: 'low', description: 'Bajo' },
    }),
    makeMeal({
      id: '2',
      foodGroup: 'grains',
      glycemicIndex: { value: 80, category: 'high', description: 'Alto' },
    }),
  ];
  const res = calculateDailyScore(meals, DEFAULT_DAILY_GOALS);
  assert.equal(res.reweighted, false);
  assert.equal(res.criteria.find((c) => c.id === 'variety')?.included, true);
  assert.equal(res.criteria.find((c) => c.id === 'glycemicIndex')?.ratio, 0.5);
});

test('calculateStreakDays counts consecutive local days including yesterday grace window', () => {
  const now = new Date(2026, 11, 19, 10, 0, 0); // Dec 19, 2026 10:00 local
  const items: FoodLogItem[] = [
    makeMeal({ id: '1', createdAt: new Date(2026, 11, 18, 12, 0).toISOString() }),
    makeMeal({ id: '2', createdAt: new Date(2026, 11, 17, 19, 0).toISOString() }),
    makeMeal({ id: '3', createdAt: new Date(2026, 11, 16, 8, 0).toISOString() }),
    // gap on Dec 15
    makeMeal({ id: '4', createdAt: new Date(2026, 11, 14, 12, 0).toISOString() }),
  ];

  assert.equal(calculateStreakDays(items, now), 3);
  assert.equal(getItemCalories(items[0]), 1000);
  assert.equal(calculateDayTotals([items[0]]).protein, 35);
});
