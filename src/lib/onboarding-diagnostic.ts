import { z } from 'zod';
import type { UserGoal } from './profile';

export const DiagnosticRegionSchema = z.enum(['HN', 'MX', 'ES', 'US_LATAM']);
export type DiagnosticRegion = z.infer<typeof DiagnosticRegionSchema>;

export const DiagnosticGoalSchema = z.enum([
  'fat_loss',
  'metabolic_control',
  'longevity',
  'muscle_adherence',
]);
export type DiagnosticGoal = z.infer<typeof DiagnosticGoalSchema>;

export const FrictionFactorSchema = z.enum([
  'portions',
  'cravings',
  'schedule',
  'supplements',
]);
export type FrictionFactor = z.infer<typeof FrictionFactorSchema>;

export const EatingWindowSchema = z.enum(['early_end', 'standard', 'late_night']);
export type EatingWindow = z.infer<typeof EatingWindowSchema>;

export const WearableTypeSchema = z.enum([
  'none',
  'health_connect',
  'apple_health',
  'garmin',
]);
export type WearableType = z.infer<typeof WearableTypeSchema>;

export const MedRuleSchema = z.enum([
  'none',
  'iron_calcium',
  'thyroid_fasting',
  'grapefruit_dairy',
]);
export type MedRule = z.infer<typeof MedRuleSchema>;

export const DiagnosticAnswersSchema = z.object({
  companion_name: z.string().trim().min(1).max(24).default('Guara'),
  country: DiagnosticRegionSchema.default('HN'),
  goal: DiagnosticGoalSchema.default('longevity'),
  friction: z.array(FrictionFactorSchema).max(2).default(['portions']),
  sex: z.enum(['F', 'M']).default('F'),
  age: z.number().int().min(1).max(120).default(35),
  height_cm: z.number().positive().default(162),
  weight_kg: z.number().positive().default(68),
  target_weight_kg: z.number().positive().default(63),
  window: EatingWindowSchema.default('early_end'),
  wearable: WearableTypeSchema.default('health_connect'),
  meds: z.array(MedRuleSchema).max(4).default(['none']),
  commitment_min: z.number().int().min(1).max(5).default(2),
});
export type DiagnosticAnswers = z.infer<typeof DiagnosticAnswersSchema>;

export type InterferenceRisk = 'high' | 'medium' | 'low';
export type PaywallVariant = 'pro_cima_annual' | 'pro_annual_trial';

export interface DeterministicDiagnosticScore {
  country_code: DiagnosticRegion;
  table_ref: string;
  readiness_score: number;
  interference_risk: 'Alto' | 'Medio' | 'Bajo';
  interference_risk_level: InterferenceRisk;
  estimated_window_weeks: string;
  weeks_min: number;
  weeks_max: number;
  paywall_variant: PaywallVariant;
  cima_rules_active: Exclude<MedRule, 'none'>[];
}

export const TABLE_BY_REGION: Record<DiagnosticRegion, string> = {
  HN: 'INCAP',
  MX: 'SMAE',
  ES: 'CIMA+EU',
  US_LATAM: 'INCAP/SMAE',
};

export interface RegionalProPrice {
  regionLabelEs: string;
  regionLabelEn: string;
  monthly: string;
  annualNoteEs?: string;
  annualNoteEn?: string;
}

export const PRO_PRICE_BY_REGION: Record<DiagnosticRegion, RegionalProPrice> = {
  HN: {
    regionLabelEs: 'Honduras / Centroamérica',
    regionLabelEn: 'Honduras / Central America',
    monthly: '$4.99–$6.99/mes',
    annualNoteEs: 'o $39/año',
    annualNoteEn: 'or $39/year',
  },
  MX: {
    regionLabelEs: 'México',
    regionLabelEn: 'Mexico',
    monthly: '$99–$149 MXN/mes',
  },
  ES: {
    regionLabelEs: 'España',
    regionLabelEn: 'Spain',
    monthly: '$9.99–$12.99/mes',
  },
  US_LATAM: {
    regionLabelEs: 'EE. UU. Hispano / LatAm',
    regionLabelEn: 'US Hispanic / LatAm',
    monthly: '$9.99–$12.99/mes',
  },
};

export function mapDiagnosticRegionToCountryCode(region: DiagnosticRegion): string {
  if (region === 'US_LATAM') return 'US';
  return region;
}

export function mapCountryCodeToDiagnosticRegion(countryCode: string): DiagnosticRegion {
  const code = countryCode.toUpperCase();
  if (code === 'MX') return 'MX';
  if (code === 'ES') return 'ES';
  if (code === 'US') return 'US_LATAM';
  return 'HN';
}

export function mapDiagnosticGoalToUserGoal(goal: DiagnosticGoal): UserGoal {
  switch (goal) {
    case 'fat_loss':
      return 'lose_weight';
    case 'metabolic_control':
      return 'eat_better';
    case 'longevity':
      return 'maintain';
    case 'muscle_adherence':
      return 'gain_weight';
  }
}

export function mapUserGoalToDiagnosticGoal(goal: UserGoal): DiagnosticGoal {
  switch (goal) {
    case 'lose_weight':
      return 'fat_loss';
    case 'eat_better':
      return 'metabolic_control';
    case 'maintain':
      return 'longevity';
    case 'gain_weight':
      return 'muscle_adherence';
  }
}

/**
 * Deterministic diagnostic readiness & interference risk engine (0 LLM tokens).
 */
export function computeDeterministicScore(
  answers: DiagnosticAnswers
): DeterministicDiagnosticScore {
  let readiness = 50;
  if (answers.wearable !== 'none') readiness += 15;
  if (answers.window === 'early_end') readiness += 10;

  const deltaRatio =
    Math.abs(answers.weight_kg - answers.target_weight_kg) /
    Math.max(answers.weight_kg, 1);
  if (deltaRatio > 0.2) readiness -= 10;

  const activeMeds = answers.meds.filter(
    (m): m is Exclude<MedRule, 'none'> => m !== 'none'
  );
  const hasMeds = activeMeds.length > 0;
  if (hasMeds) readiness -= 15;
  readiness = Math.max(0, Math.min(100, readiness));

  const highRisk = answers.friction.includes('portions') || hasMeds;
  const riskLevel: InterferenceRisk = highRisk
    ? 'high'
    : answers.wearable === 'none'
      ? 'medium'
      : 'low';
  const riskLabel: 'Alto' | 'Medio' | 'Bajo' =
    riskLevel === 'high' ? 'Alto' : riskLevel === 'medium' ? 'Medio' : 'Bajo';

  const weeksMin = Math.max(4, Math.round(deltaRatio * 40) || 6);
  const weeksMax = weeksMin + 4;
  const tableRef = TABLE_BY_REGION[answers.country] || 'INCAP';
  const paywallVariant: PaywallVariant =
    answers.country === 'ES' ? 'pro_cima_annual' : 'pro_annual_trial';

  return {
    country_code: answers.country,
    table_ref: tableRef,
    readiness_score: readiness,
    interference_risk: riskLabel,
    interference_risk_level: riskLevel,
    estimated_window_weeks: `${weeksMin}–${weeksMax} sem`,
    weeks_min: weeksMin,
    weeks_max: weeksMax,
    paywall_variant: paywallVariant,
    cima_rules_active: activeMeds,
  };
}

export interface AdherenceCurveData {
  baseline: number[];
  guided: number[];
}

/**
 * Computes orientative 8-week adherence trajectory (baseline vs guided with Morfeo).
 */
export function computeAdherenceCurve(readiness: number): AdherenceCurveData {
  const baseline = [45, 48, 44, 46, 42, 43, 40, 41];
  const lift = Math.max(12, Math.round(readiness * 0.45));
  const guided = baseline.map((v, i) =>
    Math.min(95, v + Math.round((lift * (i + 1)) / 8))
  );
  return { baseline, guided };
}
