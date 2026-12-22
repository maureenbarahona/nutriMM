import type { BMIRequest, EnergyEquation, FoodLogItem, Nutrient } from './schemas.js';

export * from './smae-engine.js';

/** Exact weight conversion constant per dietetica.md: peso_kg = peso_lbs / 2.2046 */
export const LBS_PER_KG = 2.2046;

export const RECOMMENDED_DAILY_VALUES: Record<string, number> = {
  Calories: 2000,
  Protein: 50,
  Carbohydrates: 275,
  Fat: 78,
  Fiber: 28,
};

const NUTRIENT_ALIASES: Record<string, string[]> = {
  Calories: ['calories', 'calor', 'energia', 'energía', 'energy', 'kcal'],
  Protein: ['protein', 'proteína', 'proteina'],
  Carbohydrates: ['carbohydrates', 'carbohydrate', 'carbohidratos', 'carbohidrato'],
  Fat: ['fat', 'grasa total', 'grasas', 'grasa', 'lípidos', 'lipidos'],
  Fiber: ['fiber', 'fibra'],
};

export interface DailyNutrientSummary {
  nutrient: string;
  dailyIntake: number;
  recommendedValue: number;
  percentageOfDailyValue: number;
}

/** Converts pounds to kilograms strictly using peso_kg = peso_lbs / 2.2046 */
export function convertLbsToKg(pesoLbs: number): number {
  return pesoLbs / LBS_PER_KG;
}

/** Converts kilograms to pounds strictly using peso_lbs = peso_kg * 2.2046 */
export function convertKgToLbs(pesoKg: number): number {
  return pesoKg * LBS_PER_KG;
}

/** Computes BMI strictly using IMC = peso_kg / (talla_m ^ 2) */
export function calculateBMI(pesoKg: number, tallaCm: number): number {
  if (pesoKg <= 0 || tallaCm <= 0) return 0;
  const tallaM = tallaCm / 100;
  return Number((pesoKg / tallaM ** 2).toFixed(1));
}

/** Computes Percent Usual Body Weight strictly using %PU = (peso_actual / peso_usual) * 100 */
export function calculatePercentUsualWeight(pesoActual: number, pesoUsual: number): number {
  if (pesoActual <= 0 || pesoUsual <= 0) return 0;
  return Number(((pesoActual / pesoUsual) * 100).toFixed(1));
}

/**
 * Computes GEB (Basal Energy Expenditure) using Mifflin-St Jeor:
 * - Hombres: (10 * peso_kg) + (6.25 * talla_cm) - (5 * edad) + 5
 * - Mujeres: (10 * peso_kg) + (6.25 * talla_cm) - (5 * edad) - 161
 */
export function calculateGEB(params: {
  weightKg: number;
  heightCm: number;
  age: number;
  gender: 'male' | 'female';
}): number {
  const genderOffset = params.gender === 'male' ? 5 : -161;
  return 10 * params.weightKg + 6.25 * params.heightCm - 5 * params.age + genderOffset;
}

/** Computes GET (Total Energy Expenditure) = GEB * FA */
export function calculateGET(geb: number, activityFactor: number): number {
  return geb * activityFactor;
}

/**
 * Pediatric / Adolescent EER for boys 9-18 years (dietetica.md):
 * 88.5 - (61.9 * edad) + PA * ((26.7 * peso_kg) + (903 * talla_m)) + 25
 */
export function calculatePediatricEERBoys9To18(params: {
  age: number;
  weightKg: number;
  heightCm: number;
  pa: number;
}): number {
  const tallaM = params.heightCm / 100;
  return 88.5 - 61.9 * params.age + params.pa * (26.7 * params.weightKg + 903 * tallaM) + 25;
}

export function normalizeNutrientKey(name: string): string {
  const lower = name.toLowerCase();
  const isSaturated = lower.includes('saturad') || lower.includes('saturated');
  for (const [canonical, aliases] of Object.entries(NUTRIENT_ALIASES)) {
    if (canonical === 'Fat' && isSaturated) continue;
    if (aliases.some((alias) => lower.includes(alias))) return canonical;
  }
  return name;
}

export function calculateDailySummary(
  foodItems: FoodLogItem[],
  recommended: Record<string, number> = RECOMMENDED_DAILY_VALUES
): DailyNutrientSummary[] {
  const totals: Record<string, number> = {};

  for (const item of foodItems) {
    const factor = item.quantity / 100;
    for (const nutrient of item.nutrients) {
      const key = normalizeNutrientKey(nutrient.name);
      totals[key] = (totals[key] || 0) + nutrient.amount * factor;
    }
  }

  return Object.entries(totals).map(([nutrient, dailyIntake]) => {
    const recommendedValue = recommended[nutrient] || 0;
    const percentageOfDailyValue =
      recommendedValue === 0 ? 0 : (dailyIntake / recommendedValue) * 100;
    return {
      nutrient,
      dailyIntake: Number(dailyIntake.toFixed(2)),
      recommendedValue,
      percentageOfDailyValue: Number(percentageOfDailyValue.toFixed(1)),
    };
  });
}

export function scaleNutrients(nutrientsPer100g: Nutrient[], grams: number): Nutrient[] {
  const factor = Math.max(0, grams) / 100;
  return nutrientsPer100g.map((n) => ({
    name: n.name,
    amount: Number((n.amount * factor).toFixed(2)),
    unit: n.unit,
  }));
}

export const ACTIVITY_FACTORS: Record<BMIRequest['activityLevel'], number> = {
  sedentary: 1.2,
  moderate: 1.55,
  active: 1.725,
};

/** Standard IOM Physical Activity (PA) coefficients for boys 9-18 years */
export const PEDIATRIC_BOYS_PA_FACTORS: Record<BMIRequest['activityLevel'], number> = {
  sedentary: 1.0,
  moderate: 1.26,
  active: 1.42,
};

export interface BMIMetrics {
  bmi: number;
  status: string;
  bmr: number;
  dailyCalories: number;
  estimatedDailyCalories: string;
  weightKg: number;
  percentUsualWeight?: number;
  activityFactorUsed: number;
  equationUsed: EnergyEquation;
}

/**
 * Deterministic anthropometric evaluation & energy expenditure per dietetica.md:
 * - Weight conversion: peso_kg = peso_lbs / 2.2046
 * - BMI: peso_kg / (talla_m ^ 2) + WHO classification
 * - %PU: (peso_actual / peso_usual) * 100 (when usualWeight is provided)
 * - Adults / females: Mifflin-St Jeor GEB * FA (+300 pregnancy / +500 breastfeeding)
 * - Boys 9-18 years: Pediatric EER = 88.5 - (61.9 * edad) + PA * ((26.7 * peso_kg) + (903 * talla_m)) + 25
 */
export function calculateBMIMetrics(input: BMIRequest): BMIMetrics {
  const weightKg =
    input.weightUnit === 'lbs' ? convertLbsToKg(input.weight) : input.weight;
  const usualWeightKg =
    input.usualWeight !== undefined
      ? input.weightUnit === 'lbs'
        ? convertLbsToKg(input.usualWeight)
        : input.usualWeight
      : undefined;

  const bmi = calculateBMI(weightKg, input.height);
  const percentUsualWeight =
    usualWeightKg !== undefined
      ? calculatePercentUsualWeight(weightKg, usualWeightKg)
      : undefined;

  const isEs = input.locale === 'es';

  let status: string;
  if (bmi < 18.5) status = isEs ? 'Bajo peso' : 'Underweight';
  else if (bmi < 25) status = 'Normal';
  else if (bmi < 30) status = isEs ? 'Sobrepeso' : 'Overweight';
  else status = isEs ? 'Obesidad' : 'Obesity';

  const isPediatricBoy = input.gender === 'male' && input.age >= 9 && input.age <= 18;
  const geb = calculateGEB({
    weightKg,
    heightCm: input.height,
    age: input.age,
    gender: input.gender,
  });

  let activityFactorUsed: number;
  let dailyCalories: number;
  let equationUsed: EnergyEquation;

  if (isPediatricBoy) {
    equationUsed = 'eer_pediatric_boys_9_18';
    activityFactorUsed =
      input.activityFactor ?? PEDIATRIC_BOYS_PA_FACTORS[input.activityLevel];
    dailyCalories = calculatePediatricEERBoys9To18({
      age: input.age,
      weightKg,
      heightCm: input.height,
      pa: activityFactorUsed,
    });
  } else {
    equationUsed = 'mifflin_st_jeor';
    activityFactorUsed = input.activityFactor ?? ACTIVITY_FACTORS[input.activityLevel];
    dailyCalories = calculateGET(geb, activityFactorUsed);

    if (input.gender === 'female') {
      if (input.isPregnant) dailyCalories += 300;
      if (input.isBreastfeeding) dailyCalories += 500;
    }
  }

  const rounded = Math.max(800, Math.round(dailyCalories));
  const unit = isEs ? 'kcal/día' : 'kcal/day';

  return {
    bmi,
    status,
    bmr: Math.round(geb),
    dailyCalories: rounded,
    estimatedDailyCalories: `${rounded} ${unit}`,
    weightKg: Number(weightKg.toFixed(2)),
    ...(percentUsualWeight !== undefined ? { percentUsualWeight } : {}),
    activityFactorUsed,
    equationUsed,
  };
}
