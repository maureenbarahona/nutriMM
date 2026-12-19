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
});
export type FoodLogItem = z.infer<typeof FoodLogItemSchema>;

const dataUriImageSchema = z
  .string()
  .min(1, 'Image is required')
  .refine((v) => v.startsWith('data:image/'), 'Image must be a data:image/* URI');

export const AnalyzeImageRequestSchema = z.object({
  image: dataUriImageSchema,
  countryCode: z.string().min(2).max(3).optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  locale: z.enum(['es', 'en']).default('es'),
});
export type AnalyzeImageRequest = z.infer<typeof AnalyzeImageRequestSchema>;

export const AnalyzeTextRequestSchema = z.object({
  foodName: z.string().trim().min(2).max(150),
  countryCode: z.string().min(2).max(3).optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  locale: z.enum(['es', 'en']).default('es'),
});
export type AnalyzeTextRequest = z.infer<typeof AnalyzeTextRequestSchema>;

export const EstimatePortionsRequestSchema = z.object({
  image: dataUriImageSchema,
  overrideFoodItem: z.string().trim().max(150).optional(),
  countryCode: z.string().min(2).max(3).optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  locale: z.enum(['es', 'en']).default('es'),
});
export type EstimatePortionsRequest = z.infer<typeof EstimatePortionsRequestSchema>;

export const BMIRequestSchema = z.object({
  bmi: z.number().positive(),
  age: z.number().int().min(0).max(120),
  gender: z.enum(['male', 'female']),
  weight: z.number().positive(),
  height: z.number().positive(),
  activityLevel: z.enum(['sedentary', 'moderate', 'active']),
  isPregnant: z.boolean().optional().default(false),
  isBreastfeeding: z.boolean().optional().default(false),
  locale: z.enum(['es', 'en']).default('es'),
});
export type BMIRequest = z.infer<typeof BMIRequestSchema>;

export const BMIResultSchema = z.object({
  status: z.string(),
  medicalIndications: z.string(),
  estimatedDailyCalories: z.string(),
});
export type BMIResult = z.infer<typeof BMIResultSchema>;
