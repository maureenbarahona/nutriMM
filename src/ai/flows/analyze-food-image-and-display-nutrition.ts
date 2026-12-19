'use server';
/**
 * @fileOverview Analyzes a food image and displays its nutritional information using INCAP as reference.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const AnalyzeFoodImageAndDisplayNutritionInputSchema = z.object({
  photoDataUri: z
    .string()
    .describe(
      "A photo of a food item, as a data URI that must include a MIME type and use Base64 encoding."
    ),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  locale: z.string().optional().describe('The language to use for the output (e.g., "es", "en").'),
});

const AnalyzeFoodImageAndDisplayNutritionOutputSchema = z.object({
  foodItem: z.string().describe('The identified food item.'),
  nutrients: z.array(z.object({
    name: z.string().describe('Nutrient name in the requested locale.'),
    amount: z.number().describe('Numeric amount per 100g.'),
    unit: z.string().describe('Unit such as kcal, g, mg, μg, or %.'),
  })).describe('Comprehensive nutritional values per 100g.'),
  glycemicIndex: z.object({
    value: z.number().describe('Estimated Glycemic Index value.'),
    category: z.enum(['low', 'medium', 'high']).describe('The category: low (<=55), medium (56-69), high (>=70).'),
    description: z.string().describe('Short explanation of the impact on blood glucose.'),
  }).optional().describe('Estimation of the Glycemic Index based on glycemic-index.net standards.'),
  dataSource: z.string().describe('The source database used (e.g., "Tabla de Composición de Alimentos del INCAP").'),
});

export type AnalyzeFoodImageAndDisplayNutritionInput = z.infer<typeof AnalyzeFoodImageAndDisplayNutritionInputSchema>;
export type AnalyzeFoodImageAndDisplayNutritionOutput = z.infer<typeof AnalyzeFoodImageAndDisplayNutritionOutputSchema>;

export async function analyzeFoodImageAndDisplayNutrition(input: AnalyzeFoodImageAndDisplayNutritionInput): Promise<AnalyzeFoodImageAndDisplayNutritionOutput> {
  return analyzeFoodImageAndDisplayNutritionFlow(input);
}

const prompt = ai.definePrompt({
  name: 'analyzeFoodImageAndDisplayNutritionPrompt',
  input: {schema: AnalyzeFoodImageAndDisplayNutritionInputSchema},
  output: {schema: AnalyzeFoodImageAndDisplayNutritionOutputSchema},
  prompt: `You are an expert nutritionist specialized in regional food composition tables and Glycemic Index (GI) based on glycemic-index.net.

**CRITICAL DATA SOURCE RULE:**
For Central America (Honduras, Guatemala, El Salvador, Nicaragua, Costa Rica) and Panama, YOU MUST ALWAYS USE THE **Tabla de Composición de Alimentos del INCAP** (Instituto de Nutrición de Centroamérica y Panamá). DO NOT hallucinate or create national databases like "BDCAH" or similar. If the user is in this region, the dataSource MUST be "Tabla de Composición de Alimentos del INCAP".

**Task:**
1. Identify the food item accurately.
2. Provide a COMPREHENSIVE structured nutritional analysis per 100g in the nutrients array. Attempt to return all standard nutrients found in official composition tables:
   - Energia (kcal), Proteína (g), Grasa Total (g), Carbohidratos Totales (g), Fibra Dietética (g), Ceniza (g), Calcio (mg), Hierro (mg), Zinc (mg), Vitamina A (μg RAE), Vitamina C (mg), Tiamina (mg), Riboflavina (mg), Niacina (mg), Vitamina B6 (mg), Folato (μg DFE), Vitamina B12 (μg), Colesterol (mg), Ácidos Grasos Saturados (g), Sodio (mg), Potasio (mg), Fósforo (mg), and ALWAYS include Agua (%).
3. Estimate the Glycemic Index (GI, NOT Glycemic Load) using glycemic-index.net standards: low (<=55), medium (56-69), high (>=70).

**Context:**
{{#if latitude}}
The user is at latitude: {{{latitude}}}, longitude: {{{longitude}}}. This coordinate is in Central America, use INCAP data.
{{/if}}

**Language:**
Respond in the language specified by locale: "{{{locale}}}". Default to "es".

Photo: {{media url=photoDataUri}}`,
});

const analyzeFoodImageAndDisplayNutritionFlow = ai.defineFlow(
  {
    name: 'analyzeFoodImageAndDisplayNutritionFlow',
    inputSchema: AnalyzeFoodImageAndDisplayNutritionInputSchema,
    outputSchema: AnalyzeFoodImageAndDisplayNutritionOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    if (!output) {
      throw new Error('AI model returned an empty nutritional analysis output.');
    }
    return output;
  }
);
