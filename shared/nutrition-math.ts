import type { BMIRequest, FoodLogItem, Nutrient } from './schemas.js';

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

const ACTIVITY_FACTORS: Record<BMIRequest['activityLevel'], number> = {
  sedentary: 1.2,
  moderate: 1.55,
  active: 1.725,
};

export interface BMIMetrics {
  bmi: number;
  status: string;
  bmr: number;
  dailyCalories: number;
  estimatedDailyCalories: string;
}

/**
 * Deterministic WHO BMI classification + Mifflin-St Jeor daily caloric requirement
 * with activity multiplier and pregnancy (+300 kcal) / breastfeeding (+500 kcal) additions.
 */
export function calculateBMIMetrics(input: BMIRequest): BMIMetrics {
  const bmi = Number((input.weight / (input.height / 100) ** 2).toFixed(1));
  const isEs = input.locale === 'es';

  let status: string;
  if (bmi < 18.5) status = isEs ? 'Bajo peso' : 'Underweight';
  else if (bmi < 25) status = 'Normal';
  else if (bmi < 30) status = isEs ? 'Sobrepeso' : 'Overweight';
  else status = isEs ? 'Obesidad' : 'Obesity';

  // Mifflin-St Jeor equation
  const genderOffset = input.gender === 'male' ? 5 : -161;
  const bmr = 10 * input.weight + 6.25 * input.height - 5 * input.age + genderOffset;
  let dailyCalories = bmr * ACTIVITY_FACTORS[input.activityLevel];

  if (input.gender === 'female') {
    if (input.isPregnant) dailyCalories += 300;
    if (input.isBreastfeeding) dailyCalories += 500;
  }

  const rounded = Math.max(800, Math.round(dailyCalories));
  const unit = isEs ? 'kcal/día' : 'kcal/day';

  return {
    bmi,
    status,
    bmr: Math.round(bmr),
    dailyCalories: rounded,
    estimatedDailyCalories: `${rounded} ${unit}`,
  };
}
