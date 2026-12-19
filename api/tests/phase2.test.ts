import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {
  calculateBMIMetrics,
  calculateDailySummary,
  scaleNutrients,
} from '../../shared/nutrition-math.js';
import { resizeImageForVision } from '../src/utils/image.js';
import {
  buildFoodAnalysisResult,
  buildPortionAnalysisResult,
  createAdkNutritionService,
} from '../src/agents/nutrition-service.js';
import type { FoodDbRecord } from '../src/agents/food-lookup.js';
import { loadConfig } from '../src/config.js';

test('calculateBMIMetrics computes WHO status and Mifflin-St Jeor calories deterministically', () => {
  const male = calculateBMIMetrics({
    bmi: 24.2,
    age: 30,
    gender: 'male',
    weight: 70,
    height: 170,
    activityLevel: 'moderate',
    isPregnant: false,
    isBreastfeeding: false,
    locale: 'es',
  });
  // BMR = 10*70 + 6.25*170 - 5*30 + 5 = 1617.5 -> * 1.55 = 2507
  assert.equal(male.status, 'Normal');
  assert.equal(male.dailyCalories, 2507);
  assert.equal(male.estimatedDailyCalories, '2507 kcal/día');

  const pregnant = calculateBMIMetrics({
    bmi: 22.6,
    age: 28,
    gender: 'female',
    weight: 60,
    height: 163,
    activityLevel: 'sedentary',
    isPregnant: true,
    isBreastfeeding: false,
    locale: 'en',
  });
  // BMR = 600 + 1018.75 - 140 - 161 = 1317.75 -> * 1.2 + 300 = 1881
  assert.equal(pregnant.status, 'Normal');
  assert.equal(pregnant.dailyCalories, 1881);
  assert.equal(pregnant.estimatedDailyCalories, '1881 kcal/day');

  const obese = calculateBMIMetrics({
    bmi: 31.1,
    age: 40,
    gender: 'female',
    weight: 90,
    height: 170,
    activityLevel: 'active',
    isPregnant: false,
    isBreastfeeding: true,
    locale: 'es',
  });
  assert.equal(obese.status, 'Obesidad');
  assert.ok(obese.dailyCalories > 3000);
});

test('calculateDailySummary maps Spanish & English nutrients and excludes saturated fat from total fat', () => {
  const summary = calculateDailySummary([
    {
      id: '1',
      name: 'Frijoles',
      quantity: 200, // 2x 100g
      createdAt: new Date().toISOString(),
      nutrients: [
        { name: 'Energía', amount: 120, unit: 'kcal' },
        { name: 'Proteína', amount: 8, unit: 'g' },
        { name: 'Grasa Total', amount: 1.5, unit: 'g' },
        { name: 'Ácidos Grasos Saturados', amount: 0.4, unit: 'g' },
      ],
    },
  ]);

  const map = new Map(summary.map((s) => [s.nutrient, s]));
  assert.equal(map.get('Calories')?.dailyIntake, 240);
  assert.equal(map.get('Calories')?.recommendedValue, 2000);
  assert.equal(map.get('Protein')?.dailyIntake, 16);
  assert.equal(map.get('Fat')?.dailyIntake, 3);
  assert.equal(map.get('Ácidos Grasos Saturados')?.dailyIntake, 0.8);
});

test('resizeImageForVision downscales oversized images to <=1024px JPEG and rejects invalid URIs', async () => {
  const bigPng = await sharp({
    create: { width: 2400, height: 1200, channels: 3, background: { r: 120, g: 180, b: 90 } },
  })
    .png()
    .toBuffer();

  const result = await resizeImageForVision(`data:image/png;base64,${bigPng.toString('base64')}`);
  assert.equal(result.mimeType, 'image/jpeg');
  assert.equal(result.width, 1024);
  assert.equal(result.height, 512);

  await assert.rejects(() => resizeImageForVision('not-an-image'));
});

test('buildFoodAnalysisResult & buildPortionAnalysisResult prefer DB nutrients and set source traceability', () => {
  const dbRecord: FoodDbRecord = {
    id: 'INCAP-001',
    countryTable: 'INCAP',
    nameLocal: 'Frijol rojo cocido',
    nameEn: 'Cooked red beans',
    category: 'Leguminosas',
    kcalPer100g: 127,
    glycemicIndex: 29,
    sourceRef: 'Tabla de Composición de Alimentos del INCAP',
    score: 1,
    nutrientsPer100g: [
      { name: 'Energía', amount: 127, unit: 'kcal' },
      { name: 'Proteína', amount: 8.7, unit: 'g' },
    ],
  };

  const fromDb = buildFoodAnalysisResult(
    {
      foodItem: 'Frijoles',
      matchedFoodId: 'INCAP-001',
      fallbackNutrients: [{ name: 'Energía', amount: 999, unit: 'kcal' }], // must be ignored!
    },
    dbRecord,
    'es'
  );
  assert.equal(fromDb.source, 'INCAP:INCAP-001');
  assert.equal(fromDb.nutrients[0].amount, 127);
  assert.equal(fromDb.glycemicIndex?.category, 'low');

  const portionFromDb = buildPortionAnalysisResult(
    {
      foodItem: 'Frijoles',
      matchedFoodId: 'INCAP-001',
      estimatedWeightGrams: 150,
      reasoning: '1 taza aproximada',
    },
    dbRecord,
    'es'
  );
  assert.equal(portionFromDb.source, 'INCAP:INCAP-001');
  assert.equal(portionFromDb.totalCalories, 190.5);
  assert.deepEqual(
    portionFromDb.nutrients,
    scaleNutrients(dbRecord.nutrientsPer100g, 150)
  );

  const fallback = buildFoodAnalysisResult(
    {
      foodItem: 'Plato exótico',
      matchedFoodId: null,
      fallbackNutrients: [{ name: 'Energía', amount: 210, unit: 'kcal' }],
    },
    undefined,
    'es'
  );
  assert.equal(fallback.source, 'AI_ESTIMATE');
  assert.equal(fallback.nutrients[0].amount, 210);
});

test('createAdkNutritionService constructs ADK service cleanly', () => {
  const service = createAdkNutritionService({
    config: loadConfig({ GOOGLE_GENAI_USE_VERTEXAI: 'true', GOOGLE_CLOUD_PROJECT: 'test-proj' }),
  });
  assert.equal(typeof service.analyzeImage, 'function');
  assert.equal(typeof service.analyzeText, 'function');
  assert.equal(typeof service.estimatePortions, 'function');
  assert.equal(typeof service.calculateBMI, 'function');
});
