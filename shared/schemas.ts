import { z } from 'zod';

export const NutrientSchema = z.object({
  name: z.string(),
  amount: z.number(),
  unit: z.string(),
});
export type Nutrient = z.infer<typeof NutrientSchema>;

export const PortionReferenceSchema = z.object({
  type: z.enum(['palma', 'puño', 'puñado', 'pulgar', 'punta']),
  description: z.string(),
  count: z.number(),
});
export type PortionReference = z.infer<typeof PortionReferenceSchema>;

export const GlycemicIndexSchema = z.object({
  value: z.number(),
  category: z.enum(['low', 'medium', 'high']),
  description: z.string(),
});
export type GlycemicIndexInfo = z.infer<typeof GlycemicIndexSchema>;

export const FoodAnalysisSchema = z.object({
  foodItem: z.string(),
  nutrients: z.array(NutrientSchema),
  dataSource: z.string().optional(),
  source: z.string().optional(),
  glycemicIndex: GlycemicIndexSchema.optional(),
  isFromCache: z.boolean().optional(),
});
export type FoodAnalysis = z.infer<typeof FoodAnalysisSchema>;

export const PortionAnalysisSchema = z.object({
  foodItem: z.string(),
  estimatedWeightGrams: z.number(),
  totalCalories: z.number(),
  nutrients: z.array(NutrientSchema),
  reasoning: z.string(),
  handPortions: z.array(PortionReferenceSchema).optional(),
  dataSource: z.string().optional(),
  source: z.string().optional(),
  glycemicIndex: GlycemicIndexSchema.optional(),
  isFromCache: z.boolean().optional(),
});
export type PortionAnalysis = z.infer<typeof PortionAnalysisSchema>;

export const FoodLogItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  quantity: z.number(),
  nutrients: z.array(NutrientSchema),
  createdAt: z.string(),
  thumbnail: z.string().optional(),
  glycemicIndex: GlycemicIndexSchema.optional(),
  source: z.string().optional(),
  dataSource: z.string().optional(),
  foodGroup: z.string().optional(),
});
export type FoodLogItem = z.infer<typeof FoodLogItemSchema>;

const dataUriImageSchema = z
  .string()
  .min(1, 'Image is required')
  .refine((v) => v.startsWith('data:image/'), 'Image must be a data:image/* URI');

export const AnalyzeImageRequestSchema = z.object({
  image: dataUriImageSchema,
  countryCode: z.string().min(2).max(3).optional(),
  locale: z.enum(['es', 'en']).default('es'),
});
export type AnalyzeImageRequest = z.infer<typeof AnalyzeImageRequestSchema>;

export const AnalyzeTextRequestSchema = z.object({
  foodName: z.string().trim().min(2).max(150),
  countryCode: z.string().min(2).max(3).optional(),
  locale: z.enum(['es', 'en']).default('es'),
});
export type AnalyzeTextRequest = z.infer<typeof AnalyzeTextRequestSchema>;

export const EstimatePortionsRequestSchema = z.object({
  image: dataUriImageSchema,
  overrideFoodItem: z.string().trim().max(150).optional(),
  countryCode: z.string().min(2).max(3).optional(),
  locale: z.enum(['es', 'en']).default('es'),
});
export type EstimatePortionsRequest = z.infer<typeof EstimatePortionsRequestSchema>;

export const EnergyEquationSchema = z.enum(['mifflin_st_jeor', 'eer_pediatric_boys_9_18']);
export type EnergyEquation = z.infer<typeof EnergyEquationSchema>;

export const BMIRequestSchema = z.object({
  bmi: z.number().positive().optional(),
  age: z.number().int().min(0).max(120),
  gender: z.enum(['male', 'female']),
  weight: z.number().positive(),
  weightUnit: z.enum(['kg', 'lbs']).optional(),
  usualWeight: z.number().positive().optional(),
  height: z.number().positive(),
  activityLevel: z.enum(['sedentary', 'moderate', 'active']),
  activityFactor: z.number().positive().optional(),
  isPregnant: z.boolean().optional().default(false),
  isBreastfeeding: z.boolean().optional().default(false),
  locale: z.enum(['es', 'en']).default('es'),
});
export type BMIRequest = z.infer<typeof BMIRequestSchema>;

export const BMIResultSchema = z.object({
  bmi: z.number().optional(),
  status: z.string(),
  medicalIndications: z.string(),
  estimatedDailyCalories: z.string(),
  bmr: z.number().optional(),
  dailyCalories: z.number().optional(),
  percentUsualWeight: z.number().optional(),
  equationUsed: EnergyEquationSchema.optional(),
});
export type BMIResult = z.infer<typeof BMIResultSchema>;

// ============================================================================
// SMAE Dietosynthetic Plan & Honduran 5-Meal Menu Schemas (dietetica.md)
// ============================================================================

export const SmaeMilkTypeSchema = z.enum(['leche_descremada', 'leche_semidescremada']);
export const SmaeAoaTypeSchema = z.enum(['aoa_muy_bajo', 'aoa_bajo', 'aoa_moderado']);
export const VerdurasModeSchema = z.enum(['smae_estandar', 'formula_pizarra_4x']);
export const TherapeuticPhaseSchema = z.enum([
  'liquidos_claros',
  'liquidos_completos',
  'pure',
  'suave',
  'blanda',
  'corriente',
]);

export const BaseRationsInputSchema = z.object({
  leche: z.number().min(0).max(20).optional(),
  frutas: z.number().min(0).max(20).optional(),
  cerealesConGrasa: z.number().min(0).max(20).optional(),
  leguminosas: z.number().min(0).max(20).optional(),
  verduras: z.number().min(0).max(20).optional(),
  grasasConProteina: z.number().min(0).max(20).optional(),
  azucaresSinGrasa: z.number().min(0).max(30).optional(),
});

export const DietPlanRequestSchema = z
  .object({
    kcalMeta: z.number().positive().max(10000),
    choPct: z.number().min(0).max(100),
    proPct: z.number().min(0).max(100),
    lipPct: z.number().min(0).max(100),
    lecheTipo: SmaeMilkTypeSchema.optional(),
    aoaTipo: SmaeAoaTypeSchema.optional(),
    verdurasModo: VerdurasModeSchema.optional(),
    fase: TherapeuticPhaseSchema.optional(),
    intoleranciaLactosa: z.boolean().optional(),
    restriccionPotasio: z.boolean().optional(),
    racionesBase: BaseRationsInputSchema.optional(),
    clinicalContext: z.string().trim().max(500).optional(),
    includeMenu: z.boolean().optional(),
    locale: z.enum(['es', 'en']).default('es'),
  })
  .refine((d) => Math.abs(d.choPct + d.proPct + d.lipPct - 100) <= 0.5, {
    message: 'choPct + proPct + lipPct must sum to 100%',
  });
export type DietPlanRequest = z.infer<typeof DietPlanRequestSchema>;

export const MealSlotSchema = z.object({
  tiempo: z.enum(['Desayuno', 'Merienda AM', 'Almuerzo', 'Merienda PM', 'Cena']),
  platillo: z.string(),
  alimentosHondurenos: z.array(z.string()),
  equivalentesSmae: z.string(),
  preparacion: z.string(),
});
export type MealSlot = z.infer<typeof MealSlotSchema>;

export const HonduranMenuPlanSchema = z.object({
  tiempos: z.array(MealSlotSchema).length(5),
  recomendacionesPreparacion: z.array(z.string()),
});
export type HonduranMenuPlan = z.infer<typeof HonduranMenuPlanSchema>;
