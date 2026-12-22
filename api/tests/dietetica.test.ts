import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ADEQUACY_MAX_PCT,
  ADEQUACY_MIN_PCT,
  HONDURAS_STAPLE_FOODS,
  LBS_PER_KG,
  SMAE_DIVISORS,
  SMAE_GROUPS,
  calculateBMI,
  calculateBMIMetrics,
  calculateCuadroDietosintetico,
  calculateGEB,
  calculateGET,
  calculatePediatricEERBoys9To18,
  calculatePercentUsualWeight,
  convertKgToLbs,
  convertLbsToKg,
  validateAdequacy,
} from '../../shared/nutrition-math.js';
import {
  BMI_INDICATIONS_INSTRUCTION,
  DIET_MENU_INSTRUCTION,
  FOOD_ANALYSIS_INSTRUCTION,
} from '../src/agents/config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('shared/smae_constants.json matches SMAE_GROUPS and clinical bounds exactly', () => {
  const jsonPath = path.resolve(__dirname, '..', '..', 'shared', 'smae_constants.json');
  const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));

  assert.equal(raw.adequacyRange.minPct, ADEQUACY_MIN_PCT);
  assert.equal(raw.adequacyRange.maxPct, ADEQUACY_MAX_PCT);
  assert.deepEqual(raw.divisors, SMAE_DIVISORS);
  assert.deepEqual(raw.hondurasStapleFoods, [...HONDURAS_STAPLE_FOODS]);

  for (const [key, group] of Object.entries(SMAE_GROUPS)) {
    assert.deepEqual(raw.groups[key], group, `Mismatch in SMAE group: ${key}`);
  }
});

test('Section 1: exact weight conversion (2.2046), IMC, %PU, Mifflin-St Jeor GEB/GET, and Pediatric EER 9-18 boys', () => {
  assert.equal(LBS_PER_KG, 2.2046);
  assert.equal(Number(convertLbsToKg(154.322).toFixed(2)), 70);
  assert.equal(Number(convertKgToLbs(70).toFixed(4)), 154.322);

  assert.equal(calculateBMI(70, 175), 22.9);
  assert.equal(calculatePercentUsualWeight(63, 70), 90);
  assert.equal(calculatePercentUsualWeight(72, 70), 102.9);

  const gebMale = calculateGEB({ weightKg: 70, heightCm: 170, age: 30, gender: 'male' });
  assert.equal(gebMale, 1617.5);
  assert.equal(Math.round(calculateGET(gebMale, 1.55)), 2507);

  const gebFemale = calculateGEB({ weightKg: 60, heightCm: 163, age: 28, gender: 'female' });
  assert.equal(gebFemale, 1317.75);
  assert.equal(Math.round(calculateGET(gebFemale, 1.2)), 1581);

  const eerBoy = calculatePediatricEERBoys9To18({
    age: 14,
    weightKg: 52,
    heightCm: 162,
    pa: 1.26,
  });
  const expectedEer = 88.5 - 61.9 * 14 + 1.26 * (26.7 * 52 + 903 * 1.62) + 25;
  assert.equal(Number(eerBoy.toFixed(4)), Number(expectedEer.toFixed(4)));

  const boyMetrics = calculateBMIMetrics({
    age: 14,
    gender: 'male',
    weight: 114.6392,
    weightUnit: 'lbs',
    usualWeight: 120,
    height: 162,
    activityLevel: 'moderate',
    isPregnant: false,
    isBreastfeeding: false,
    locale: 'es',
  });
  assert.equal(boyMetrics.equationUsed, 'eer_pediatric_boys_9_18');
  assert.equal(boyMetrics.dailyCalories, Math.round(expectedEer));
  assert.equal(boyMetrics.percentUsualWeight, 95.5);
});

test('Section 2, 3, 4 & 5: sequential algebraic Cuadro Dietosintético, 95%-105% adequacy, and exact UI table order', () => {
  const result = calculateCuadroDietosintetico({
    kcalMeta: 2000,
    choPct: 55,
    proPct: 15,
    lipPct: 30,
    lecheTipo: 'leche_descremada',
    aoaTipo: 'aoa_bajo',
    racionesBase: {
      leche: 1,
      frutas: 3,
      cerealesConGrasa: 0,
      leguminosas: 1,
      verduras: 3,
      grasasConProteina: 1,
    },
  });

  assert.equal(result.raciones.cerealesSinGrasa, 12);
  assert.equal(result.raciones.aoa, 4);
  assert.equal(result.raciones.grasasSinProteina, 9);

  assert.deepEqual(result.subtotalBloque1, { kcal: 1310, cho: 269, pro: 47, lip: 3 });
  assert.deepEqual(result.acumuladoBloque1y2, { kcal: 1600, cho: 272, pro: 78, lip: 20 });
  assert.deepEqual(result.total, { kcal: 2005, cho: 272, pro: 78, lip: 65 });

  assert.equal(result.adecuacion.valido, true);
  assert.equal(result.adecuacion.kcal.pct, 100.3);
  assert.equal(result.adecuacion.cho.pct, 98.9);
  assert.equal(result.adecuacion.pro.pct, 104.0);
  assert.equal(result.adecuacion.lip.pct, 97.5);

  assert.deepEqual(
    result.tabla.map((r) => r.id),
    [
      'leche',
      'frutas',
      'cereales_con_grasa',
      'cereales_sin_grasa',
      'leguminosas',
      'verduras',
      'subtotal_bloque_1',
      'aoa',
      'grasas_con_proteina',
      'acumulado_bloque_1_2',
      'grasas_sin_proteina',
      'total',
      'meta_calculada',
      'porcentaje_adecuacion',
    ]
  );
});

test('Section 2 classroom rule (4x verduras), Section 6 therapeutic rules, and strict AI prompts', () => {
  const pizarra = calculateCuadroDietosintetico({
    kcalMeta: 1800,
    choPct: 55,
    proPct: 20,
    lipPct: 25,
    verdurasModo: 'formula_pizarra_4x',
    racionesBase: { leche: 1, frutas: 2, leguminosas: 1, verduras: 1, grasasConProteina: 1 },
  });
  const verdurasRow = pizarra.tabla.find((r) => r.id === 'verduras');
  assert.equal(verdurasRow?.kcal, 100);
  assert.equal(verdurasRow?.carb, 16);
  assert.equal(verdurasRow?.proteina, 8);

  const lactoseFree = calculateCuadroDietosintetico({
    kcalMeta: 1800,
    choPct: 55,
    proPct: 15,
    lipPct: 30,
    intoleranciaLactosa: true,
    racionesBase: { leche: 2, frutas: 3, leguminosas: 1, verduras: 3, grasasConProteina: 1 },
  });
  assert.equal(lactoseFree.raciones.leche, 0);

  const lowPotassium = calculateCuadroDietosintetico({
    kcalMeta: 1800,
    choPct: 55,
    proPct: 15,
    lipPct: 30,
    restriccionPotasio: true,
    racionesBase: { leche: 2, frutas: 2, leguminosas: 2, verduras: 2, grasasConProteina: 1 },
  });
  assert.equal(lowPotassium.raciones.leche, 0);
  assert.equal(lowPotassium.raciones.leguminosas, 0);
  assert.ok(lowPotassium.notasClinicas.some((n) => n.includes('30%-50%')));

  const clearLiquids = calculateCuadroDietosintetico({
    kcalMeta: 500,
    choPct: 100,
    proPct: 0,
    lipPct: 0,
    fase: 'liquidos_claros',
  });
  assert.equal(clearLiquids.raciones.azucaresSinGrasa, 13);
  assert.equal(clearLiquids.adecuacion.valido, true);

  const outOfRange = validateAdequacy(
    { kcal: 1880, cho: 275, pro: 80, lip: 66.7 },
    { kcal: 2000, cho: 275, pro: 75, lip: 66.7 }
  );
  assert.equal(outOfRange.valido, false);

  // Verify AI prompts enforce dietetica.md constraints
  assert.ok(FOOD_ANALYSIS_INSTRUCTION.includes('pataste'));
  assert.ok(BMI_INDICATIONS_INSTRUCTION.includes('2.2046'));
  assert.ok(BMI_INDICATIONS_INSTRUCTION.includes('88.5'));
  assert.ok(DIET_MENU_INSTRUCTION.includes('95%-105%'));
  assert.ok(DIET_MENU_INSTRUCTION.includes('doble cocción / lixiviación'));
  assert.ok(DIET_MENU_INSTRUCTION.includes('liquidos_claros'));
  assert.ok(DIET_MENU_INSTRUCTION.includes('intoleranciaLactosa'));
  assert.ok(DIET_MENU_INSTRUCTION.includes('restriccionPotasio'));
});
