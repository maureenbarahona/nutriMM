import { genkit, z } from 'genkit';
import { googleAI, vertexAI } from '@genkit-ai/google-genai';
import type {
  AnalyzeImageRequest,
  AnalyzeTextRequest,
  BMIRequest,
  BMIResult,
  EstimatePortionsRequest,
  FoodAnalysis,
  PortionAnalysis,
} from '../../../shared/schemas.js';
import type { ApiConfig } from '../config.js';

export interface NutritionService {
  analyzeImage: (input: AnalyzeImageRequest) => Promise<FoodAnalysis>;
  analyzeText: (input: AnalyzeTextRequest) => Promise<FoodAnalysis>;
  estimatePortions: (input: EstimatePortionsRequest) => Promise<PortionAnalysis>;
  calculateBMI: (input: BMIRequest) => Promise<BMIResult>;
}

const NutrientItemSchema = z.object({
  name: z.string(),
  amount: z.number(),
  unit: z.string(),
});

const GlycemicIndexOutputSchema = z.object({
  value: z.number(),
  category: z.enum(['low', 'medium', 'high']),
  description: z.string(),
});

const FoodAnalysisOutputSchema = z.object({
  foodItem: z.string(),
  nutrients: z.array(NutrientItemSchema),
  glycemicIndex: GlycemicIndexOutputSchema.optional(),
  dataSource: z.string(),
});

const PortionAnalysisOutputSchema = z.object({
  foodItem: z.string(),
  estimatedWeightGrams: z.number(),
  totalCalories: z.number(),
  nutrients: z.array(NutrientItemSchema),
  reasoning: z.string(),
  handPortions: z
    .array(
      z.object({
        type: z.enum(['palma', 'puño', 'puñado', 'pulgar', 'punta']),
        description: z.string(),
        count: z.number(),
      })
    )
    .optional(),
  glycemicIndex: GlycemicIndexOutputSchema.optional(),
  dataSource: z.string(),
});

const BMIOutputSchema = z.object({
  status: z.string(),
  medicalIndications: z.string(),
  estimatedDailyCalories: z.string(),
});

/**
 * Phase 1 AI engine (Genkit) — configured for Vertex AI via Cloud Run ADC by default
 * (GOOGLE_GENAI_USE_VERTEXAI=true, roles/aiplatform.user), with GEMINI_API_KEY fallback
 * for local development without GCP. Replaced by @google/adk in Phase 2.
 */
export function createGenkitNutritionService(config: ApiConfig): NutritionService {
  const useVertex = config.useVertexAi;
  const ai = genkit({
    plugins: [
      useVertex
        ? vertexAI({ projectId: config.gcpProject, location: config.gcpLocation })
        : googleAI(),
    ],
    model: useVertex
      ? vertexAI.model(config.modelName)
      : googleAI.model(config.modelName),
  });

  return {
    async analyzeImage(input) {
      const regionNote = input.countryCode
        ? `User country: ${input.countryCode}.`
        : input.latitude !== undefined
          ? `User coordinates: ${input.latitude}, ${input.longitude}.`
          : 'Default region: Central America.';

      const { output } = await ai.generate({
        output: { schema: FoodAnalysisOutputSchema },
        prompt: [
          {
            text: `Nutritionist expert. For Central America & Panama use "Tabla de Composición de Alimentos del INCAP".
Identify the food per 100g (Energia kcal, Proteína g, Grasa Total g, Carbohidratos g, Fibra g, Agua %, Calcio mg, Hierro mg, Sodio mg, Potasio mg, Vitamina A/C) and Glycemic Index (low<=55, medium 56-69, high>=70).
${regionNote} Respond in locale "${input.locale}".`,
          },
          { media: { url: input.image } },
        ],
      });
      if (!output) throw new Error('Empty model response for image analysis.');
      return { ...output, source: 'AI_ESTIMATE' };
    },

    async analyzeText(input) {
      const regionNote = input.countryCode
        ? `User country: ${input.countryCode}.`
        : 'Default region: Central America.';

      const { output } = await ai.generate({
        output: { schema: FoodAnalysisOutputSchema },
        prompt: `Nutritionist expert. For Central America & Panama use "Tabla de Composición de Alimentos del INCAP".
Analyze "${input.foodName}" per 100g (macros, micros, Agua %) and Glycemic Index (GI, not GL; low<=55, medium 56-69, high>=70).
${regionNote} Respond in locale "${input.locale}".`,
      });
      if (!output) throw new Error('Empty model response for text analysis.');
      return { ...output, source: 'AI_ESTIMATE' };
    },

    async estimatePortions(input) {
      const override = input.overrideFoodItem
        ? `User identified food as: "${input.overrideFoodItem}".`
        : '';

      const { output } = await ai.generate({
        output: { schema: PortionAnalysisOutputSchema },
        prompt: [
          {
            text: `Nutritional vision agent. Use "Tabla de Composición de Alimentos del INCAP" for Central America & Panama.
Estimate total weight (g), total calories, absolute nutrients for the portion, Hand Model portions (palma/puño/puñado/pulgar/punta), and Glycemic Index (GI).
${override} Respond in locale "${input.locale}".`,
          },
          { media: { url: input.image } },
        ],
      });
      if (!output) throw new Error('Empty model response for portion estimation.');
      return { ...output, source: 'AI_ESTIMATE' };
    },

    async calculateBMI(input) {
      const { output } = await ai.generate({
        output: { schema: BMIOutputSchema },
        prompt: `Nutritional medical advisor. Profile: BMI=${input.bmi.toFixed(1)}, age=${input.age}, gender=${input.gender}, weight=${input.weight}kg, height=${input.height}cm, activity=${input.activityLevel}, pregnant=${input.isPregnant}, breastfeeding=${input.isBreastfeeding}.
Provide weight status, concise medical indications, and estimated daily calories (kcal/day). Respond strictly in locale "${input.locale}".`,
      });
      if (!output) throw new Error('Empty model response for BMI indications.');
      return output;
    },
  };
}
