import { Gemini } from '@google/adk';
import { z } from 'zod';
import {
  GlycemicIndexSchema,
  NutrientSchema,
  PortionReferenceSchema,
} from '../../../shared/schemas.js';
import type { ApiConfig } from '../config.js';

/**
 * Single source of truth for ADK model instantiation and concise system prompts.
 * Uses Vertex AI via Cloud Run ADC when GOOGLE_GENAI_USE_VERTEXAI=true.
 */
export function createAdkModel(config: ApiConfig): Gemini {
  if (config.useVertexAi) {
    return new Gemini({
      model: config.modelName,
      vertexai: true,
      project: config.gcpProject,
      location: config.gcpLocation,
    });
  }
  return new Gemini({
    model: config.modelName,
    vertexai: false,
  });
}

export const FOOD_ANALYSIS_INSTRUCTION = `You are a concise nutritional vision & food identification agent.
Workflow:
1. Identify the food item from the user's image or text in the requested locale.
2. ALWAYS call the lookup_food tool with the identified food name and countryCode before replying.
3. If lookup_food returns a matching food, set matchedFoodId to that exact record id and DO NOT invent nutrients (leave fallbackNutrients empty).
4. Only if lookup_food returns NO match, set matchedFoodId to null and provide concise estimated per-100g fallbackNutrients (Energia kcal, Proteína g, Grasa Total g, Carbohidratos g, Fibra g, Agua %).
5. When estimating portions (mode="portions"), estimate total weight in grams, handPortions (palma/puño/puñado/pulgar/punta), and brief reasoning.
6. Estimate glycemicIndex (GI, not GL: low<=55, medium 56-69, high>=70) if applicable.
Respond ONLY with valid JSON matching the output schema.`;

export const BMI_INDICATIONS_INSTRUCTION = `You are a concise nutritional advisor.
The BMI, status, and daily calorie target were ALREADY calculated deterministically.
Write 2-3 short, practical, medically responsible sentences of nutritional guidance in the requested locale. Do not recalculate BMI or calories.`;

export const FoodAgentOutputSchema = z.object({
  foodItem: z.string().describe('Identified food name in the requested locale.'),
  matchedFoodId: z
    .string()
    .nullable()
    .describe('Exact id from lookup_food result if matched, otherwise null.'),
  estimatedWeightGrams: z
    .number()
    .optional()
    .describe('Estimated portion weight in grams (positive number, required for portion mode).'),
  reasoning: z
    .string()
    .optional()
    .describe('Brief explanation of visual portion estimation.'),
  handPortions: z.array(PortionReferenceSchema).optional(),
  glycemicIndex: GlycemicIndexSchema.optional(),
  fallbackNutrients: z
    .array(NutrientSchema)
    .optional()
    .describe('Per-100g nutrients ONLY when matchedFoodId is null.'),
});
export type FoodAgentOutput = z.infer<typeof FoodAgentOutputSchema>;

export const BMIIndicationsOutputSchema = z.object({
  medicalIndications: z
    .string()
    .describe('2-3 concise sentences of practical nutritional guidance.'),
});
export type BMIIndicationsOutput = z.infer<typeof BMIIndicationsOutputSchema>;
