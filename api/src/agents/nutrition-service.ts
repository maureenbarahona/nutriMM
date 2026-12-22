import {
  FunctionTool,
  InMemoryRunner,
  LlmAgent,
  isFinalResponse,
  stringifyContent,
  type LlmAgentSchema,
  type ToolInputParameters,
} from '@google/adk';
import type { Content } from '@google/genai';
import { z } from 'zod';
import {
  HONDURAS_STAPLE_FOODS,
  calculateBMIMetrics,
  calculateCuadroDietosintetico,
  scaleNutrients,
  type DietosyntheticResult,
} from '../../../shared/nutrition-math.js';
import type {
  AnalyzeImageRequest,
  AnalyzeTextRequest,
  BMIRequest,
  BMIResult,
  DietPlanRequest,
  EstimatePortionsRequest,
  FoodAnalysis,
  GlycemicIndexInfo,
  HonduranMenuPlan,
  PortionAnalysis,
} from '../../../shared/schemas.js';
import type { ApiConfig } from '../config.js';
import { resizeImageForVision } from '../utils/image.js';
import {
  BMI_INDICATIONS_INSTRUCTION,
  BMIIndicationsOutputSchema,
  DIET_MENU_INSTRUCTION,
  DietMenuOutputSchema,
  FOOD_ANALYSIS_INSTRUCTION,
  FoodAgentOutputSchema,
  createAdkModel,
  type FoodAgentOutput,
} from './config.js';
import { emptyFoodLookup, type FoodDbRecord, type FoodLookupFn } from './food-lookup.js';

export interface DietPlanResult {
  cuadro: DietosyntheticResult;
  menu?: HonduranMenuPlan;
}

export interface NutritionService {
  analyzeImage: (input: AnalyzeImageRequest) => Promise<FoodAnalysis>;
  analyzeText: (input: AnalyzeTextRequest) => Promise<FoodAnalysis>;
  estimatePortions: (input: EstimatePortionsRequest) => Promise<PortionAnalysis>;
  calculateBMI: (input: BMIRequest) => Promise<BMIResult>;
  generateDietPlan: (input: DietPlanRequest) => Promise<DietPlanResult>;
}

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return fenced ? fenced[1].trim() : trimmed;
}

async function runAgentJson<T>(
  agent: LlmAgent,
  newMessage: Content,
  schema: z.ZodType<T>
): Promise<T> {
  const runner = new InMemoryRunner({ agent, appName: 'nutrimm_api' });
  let finalText = '';

  for await (const event of runner.runEphemeral({ userId: 'api', newMessage })) {
    if (isFinalResponse(event)) {
      const text = stringifyContent(event).trim();
      if (text) finalText = text;
    }
  }

  if (!finalText) {
    throw new Error(`ADK agent "${agent.name}" returned an empty response.`);
  }

  const parsed = JSON.parse(extractJsonText(finalText));
  return schema.parse(parsed);
}

function resolveGlycemicIndex(
  dbRecord: FoodDbRecord | undefined,
  agentGi: GlycemicIndexInfo | undefined,
  locale: 'es' | 'en'
): GlycemicIndexInfo | undefined {
  if (dbRecord?.glycemicIndex != null) {
    const val = dbRecord.glycemicIndex;
    const category: GlycemicIndexInfo['category'] =
      val <= 55 ? 'low' : val <= 69 ? 'medium' : 'high';
    const description =
      agentGi?.description ||
      (locale === 'es'
        ? `Índice glucémico ${category === 'low' ? 'bajo' : category === 'medium' ? 'medio' : 'alto'} (${val}).`
        : `${category} glycemic index (${val}).`);
    return { value: val, category, description };
  }
  return agentGi;
}

/**
 * Pure assembly helper: uses exact DB nutrients when matched (never LLM memory),
 * and stamps `source` with "<TABLE>:<id>" or "AI_ESTIMATE".
 */
export function buildFoodAnalysisResult(
  agentOutput: FoodAgentOutput,
  matchedRecord: FoodDbRecord | undefined,
  locale: 'es' | 'en'
): FoodAnalysis {
  if (matchedRecord) {
    return {
      foodItem: locale === 'en' && matchedRecord.nameEn ? matchedRecord.nameEn : matchedRecord.nameLocal,
      nutrients: matchedRecord.nutrientsPer100g,
      glycemicIndex: resolveGlycemicIndex(matchedRecord, agentOutput.glycemicIndex, locale),
      dataSource: matchedRecord.sourceRef,
      source: `${matchedRecord.countryTable}:${matchedRecord.id}`,
    };
  }

  return {
    foodItem: agentOutput.foodItem,
    nutrients: agentOutput.fallbackNutrients ?? [],
    glycemicIndex: agentOutput.glycemicIndex,
    dataSource: locale === 'es' ? 'Estimación por IA (sin coincidencia en BD)' : 'AI Estimate (no DB match)',
    source: 'AI_ESTIMATE',
  };
}

export function buildPortionAnalysisResult(
  agentOutput: FoodAgentOutput,
  matchedRecord: FoodDbRecord | undefined,
  locale: 'es' | 'en'
): PortionAnalysis {
  const grams = agentOutput.estimatedWeightGrams ?? 100;
  const base = buildFoodAnalysisResult(agentOutput, matchedRecord, locale);
  const scaledNutrients = scaleNutrients(base.nutrients, grams);

  const kcalNutrient = scaledNutrients.find((n) => {
    const l = n.name.toLowerCase();
    return l.includes('energ') || l.includes('calor') || l.includes('kcal');
  });
  const totalCalories = matchedRecord
    ? Number(((matchedRecord.kcalPer100g * grams) / 100).toFixed(1))
    : Math.round(kcalNutrient?.amount ?? 0);

  return {
    foodItem: base.foodItem,
    estimatedWeightGrams: Math.round(grams),
    totalCalories,
    nutrients: scaledNutrients,
    reasoning: agentOutput.reasoning || '',
    handPortions: agentOutput.handPortions,
    glycemicIndex: base.glycemicIndex,
    dataSource: base.dataSource,
    source: base.source,
  };
}

export function createAdkNutritionService(options: {
  config: ApiConfig;
  lookupFood?: FoodLookupFn;
}): NutritionService {
  const { config } = options;
  const lookupFn = options.lookupFood ?? emptyFoodLookup;
  const model = createAdkModel(config);

  async function runFoodAgent(params: {
    mode: 'nutrition' | 'portions';
    locale: 'es' | 'en';
    countryCode?: string;
    foodName?: string;
    overrideFoodItem?: string;
    imageDataUri?: string;
  }): Promise<{ output: FoodAgentOutput; matched?: FoodDbRecord }> {
    const seenRecords = new Map<string, FoodDbRecord>();

    const lookupParamsSchema = z.object({
      query: z.string().min(1).describe('Food name to look up.'),
      countryCode: z.string().optional().describe('ISO-2 country code (e.g. HN, GT, US).'),
    });

    const lookupTool = new FunctionTool({
      name: 'lookup_food',
      description: 'Searches the regional food composition database (INCAP/USDA) by food name and countryCode.',
      parameters: lookupParamsSchema as unknown as ToolInputParameters,
      execute: async (rawInput) => {
        const { query, countryCode } = lookupParamsSchema.parse(rawInput);
        const records = await lookupFn(query, countryCode ?? params.countryCode, 5);
        for (const r of records) {
          seenRecords.set(r.id, r);
        }
        return {
          matches: records.map((r) => ({
            id: r.id,
            table: r.countryTable,
            nameLocal: r.nameLocal,
            nameEn: r.nameEn,
            category: r.category,
            kcalPer100g: r.kcalPer100g,
            glycemicIndex: r.glycemicIndex,
            score: r.score,
          })),
        };
      },
    });

    const agent = new LlmAgent({
      name: 'nutrimm_food_agent',
      model,
      instruction: FOOD_ANALYSIS_INSTRUCTION,
      tools: [lookupTool],
      outputSchema: FoodAgentOutputSchema as unknown as LlmAgentSchema,
      disallowTransferToParent: true,
      disallowTransferToPeers: true,
    });

    const parts: Content['parts'] = [
      {
        text: JSON.stringify({
          mode: params.mode,
          locale: params.locale,
          countryCode: params.countryCode || 'HN',
          ...(params.foodName ? { foodName: params.foodName } : {}),
          ...(params.overrideFoodItem ? { overrideFoodItem: params.overrideFoodItem } : {}),
        }),
      },
    ];

    if (params.imageDataUri) {
      const processed = await resizeImageForVision(params.imageDataUri);
      parts.push({
        inlineData: {
          mimeType: processed.mimeType,
          data: processed.base64,
        },
      });
    }

    const output = await runAgentJson(
      agent,
      { role: 'user', parts },
      FoodAgentOutputSchema
    );

    const matched = output.matchedFoodId ? seenRecords.get(output.matchedFoodId) : undefined;
    return { output, matched };
  }

  const bmiAgent = new LlmAgent({
    name: 'nutrimm_bmi_indications_agent',
    model,
    instruction: BMI_INDICATIONS_INSTRUCTION,
    outputSchema: BMIIndicationsOutputSchema as unknown as LlmAgentSchema,
    disallowTransferToParent: true,
    disallowTransferToPeers: true,
  });

  const dietMenuAgent = new LlmAgent({
    name: 'nutrimm_honduran_smae_menu_agent',
    model,
    instruction: DIET_MENU_INSTRUCTION,
    outputSchema: DietMenuOutputSchema as unknown as LlmAgentSchema,
    disallowTransferToParent: true,
    disallowTransferToPeers: true,
  });

  return {
    async analyzeImage(input) {
      const { output, matched } = await runFoodAgent({
        mode: 'nutrition',
        locale: input.locale,
        countryCode: input.countryCode,
        imageDataUri: input.image,
      });
      return buildFoodAnalysisResult(output, matched, input.locale);
    },

    async analyzeText(input) {
      const { output, matched } = await runFoodAgent({
        mode: 'nutrition',
        locale: input.locale,
        countryCode: input.countryCode,
        foodName: input.foodName,
      });
      return buildFoodAnalysisResult(output, matched, input.locale);
    },

    async estimatePortions(input) {
      const { output, matched } = await runFoodAgent({
        mode: 'portions',
        locale: input.locale,
        countryCode: input.countryCode,
        overrideFoodItem: input.overrideFoodItem,
        imageDataUri: input.image,
      });
      return buildPortionAnalysisResult(output, matched, input.locale);
    },

    async calculateBMI(input) {
      // Deterministic BMI, %PU, Mifflin-St Jeor GEB*FA, or Pediatric EER 9-18 (zero LLM arithmetic)
      const metrics = calculateBMIMetrics(input);

      const { medicalIndications } = await runAgentJson(
        bmiAgent,
        {
          role: 'user',
          parts: [
            {
              text: JSON.stringify({
                bmi: metrics.bmi,
                status: metrics.status,
                bmr: metrics.bmr,
                dailyCalories: metrics.dailyCalories,
                estimatedDailyCalories: metrics.estimatedDailyCalories,
                equationUsed: metrics.equationUsed,
                activityFactorUsed: metrics.activityFactorUsed,
                ...(metrics.percentUsualWeight !== undefined
                  ? { percentUsualWeight: metrics.percentUsualWeight }
                  : {}),
                age: input.age,
                gender: input.gender,
                activityLevel: input.activityLevel,
                isPregnant: input.isPregnant,
                isBreastfeeding: input.isBreastfeeding,
                locale: input.locale,
              }),
            },
          ],
        },
        BMIIndicationsOutputSchema
      );

      return {
        bmi: metrics.bmi,
        status: metrics.status,
        bmr: metrics.bmr,
        dailyCalories: metrics.dailyCalories,
        estimatedDailyCalories: metrics.estimatedDailyCalories,
        ...(metrics.percentUsualWeight !== undefined
          ? { percentUsualWeight: metrics.percentUsualWeight }
          : {}),
        equationUsed: metrics.equationUsed,
        medicalIndications,
      };
    },

    async generateDietPlan(input) {
      // 1. Deterministic SMAE Cuadro Dietosintético (zero LLM arithmetic)
      const cuadro = calculateCuadroDietosintetico({
        kcalMeta: input.kcalMeta,
        choPct: input.choPct,
        proPct: input.proPct,
        lipPct: input.lipPct,
        lecheTipo: input.lecheTipo,
        aoaTipo: input.aoaTipo,
        verdurasModo: input.verdurasModo,
        fase: input.fase,
        intoleranciaLactosa: input.intoleranciaLactosa,
        restriccionPotasio: input.restriccionPotasio,
        racionesBase: input.racionesBase,
      });

      if (input.includeMenu === false) {
        return { cuadro };
      }

      // 2. LLM drafts ONLY the 5-meal Honduran menu strictly distributing exact SMAE rations
      const menu = await runAgentJson(
        dietMenuAgent,
        {
          role: 'user',
          parts: [
            {
              text: JSON.stringify({
                locale: input.locale,
                fase: cuadro.fase,
                intoleranciaLactosa: cuadro.intoleranciaLactosa,
                restriccionPotasio: cuadro.restriccionPotasio,
                lecheTipo: cuadro.lecheTipo,
                aoaTipo: cuadro.aoaTipo,
                verdurasModo: cuadro.verdurasModo,
                racionesExactasSmae: cuadro.raciones,
                meta: cuadro.meta,
                totalCalculado: cuadro.total,
                adecuacion: cuadro.adecuacion,
                notasClinicas: cuadro.notasClinicas,
                alimentosBaseHonduras: HONDURAS_STAPLE_FOODS,
                ...(input.clinicalContext ? { clinicalContext: input.clinicalContext } : {}),
              }),
            },
          ],
        },
        DietMenuOutputSchema
      );

      return { cuadro, menu };
    },
  };
}
