/**
 * Deterministic SMAE Dietosynthetic Calculation Engine (Cuadro Dietosintético)
 * Strictly follows dietetica.md (nutrim.cloud.run):
 * - Exact SMAE per-serving constants (synced with shared/smae_constants.json)
 * - Strict sequential algebraic solver: Base -> Cereales s/g (÷15) -> AOA (÷7) -> Grasas s/p (÷5)
 * - Strict clinical adequacy validation: 95% to 105% for Kcal, CHO, PRO, LIP
 * - Mandatory UI output table order with exact partial cuts
 * - Therapeutic diet rules & Honduras regional food context
 */

export const ADEQUACY_MIN_PCT = 95;
export const ADEQUACY_MAX_PCT = 105;

export const SMAE_DIVISORS = {
  cereales_sin_grasa_cho: 15,
  aoa_pro: 7,
  grasas_sin_proteina_lip: 5,
  azucares_sin_grasa_cho: 10,
} as const;

export interface SmaeGroupConstant {
  label: string;
  code?: 'MBAG' | 'BAG' | 'MAG';
  kcal: number;
  cho: number;
  pro: number;
  lip: number;
  role: 'base' | 'despeje' | 'opcional' | 'fase';
  divisorMacro?: 'cho' | 'pro' | 'lip';
  divisor?: number;
  smaeEquivalentRations?: number;
}

export const SMAE_GROUPS = {
  leche_descremada: {
    label: 'Leche descremada',
    kcal: 95,
    cho: 12,
    pro: 9,
    lip: 2,
    role: 'base',
  },
  leche_semidescremada: {
    label: 'Leche semidescremada',
    kcal: 110,
    cho: 12,
    pro: 9,
    lip: 4,
    role: 'base',
  },
  frutas: {
    label: 'Frutas',
    kcal: 60,
    cho: 15,
    pro: 0,
    lip: 0,
    role: 'base',
  },
  verduras: {
    label: 'Verduras',
    kcal: 25,
    cho: 4,
    pro: 2,
    lip: 0,
    role: 'base',
  },
  verduras_formula_pizarra: {
    label: 'Verduras (fórmula pizarra: 4 raciones SMAE)',
    kcal: 100,
    cho: 16,
    pro: 8,
    lip: 0,
    smaeEquivalentRations: 4,
    role: 'base',
  },
  leguminosas: {
    label: 'Leguminosas',
    kcal: 120,
    cho: 20,
    pro: 8,
    lip: 1,
    role: 'base',
  },
  grasas_con_proteina: {
    label: 'Grasas con proteína',
    kcal: 70,
    cho: 3,
    pro: 3,
    lip: 5,
    role: 'base',
  },
  cereales_sin_grasa: {
    label: 'Cereales sin grasa',
    kcal: 70,
    cho: 15,
    pro: 2,
    lip: 0,
    role: 'despeje',
    divisorMacro: 'cho',
    divisor: 15,
  },
  cereales_con_grasa: {
    label: 'Cereales con grasa',
    kcal: 115,
    cho: 15,
    pro: 2,
    lip: 5,
    role: 'opcional',
  },
  aoa_muy_bajo: {
    label: 'AOA Muy bajo aporte',
    code: 'MBAG',
    kcal: 40,
    cho: 0,
    pro: 7,
    lip: 1,
    role: 'despeje',
    divisorMacro: 'pro',
    divisor: 7,
  },
  aoa_bajo: {
    label: 'AOA Bajo aporte',
    code: 'BAG',
    kcal: 55,
    cho: 0,
    pro: 7,
    lip: 3,
    role: 'despeje',
    divisorMacro: 'pro',
    divisor: 7,
  },
  aoa_moderado: {
    label: 'AOA Moderado aporte',
    code: 'MAG',
    kcal: 75,
    cho: 0,
    pro: 7,
    lip: 5,
    role: 'despeje',
    divisorMacro: 'pro',
    divisor: 7,
  },
  grasas_sin_proteina: {
    label: 'Grasas sin proteína',
    kcal: 45,
    cho: 0,
    pro: 0,
    lip: 5,
    role: 'despeje',
    divisorMacro: 'lip',
    divisor: 5,
  },
  azucares_sin_grasa: {
    label: 'Azúcares sin grasa',
    kcal: 40,
    cho: 10,
    pro: 0,
    lip: 0,
    role: 'fase',
    divisorMacro: 'cho',
    divisor: 10,
  },
} as const satisfies Record<string, SmaeGroupConstant>;

export type SmaeGroupKey = keyof typeof SMAE_GROUPS;
export type SmaeMilkType = 'leche_descremada' | 'leche_semidescremada';
export type SmaeAoaType = 'aoa_muy_bajo' | 'aoa_bajo' | 'aoa_moderado';
export type VerdurasMode = 'smae_estandar' | 'formula_pizarra_4x';
export type TherapeuticPhase =
  | 'liquidos_claros'
  | 'liquidos_completos'
  | 'pure'
  | 'suave'
  | 'blanda'
  | 'corriente';

export const HONDURAS_STAPLE_FOODS = [
  'pataste (chayote)',
  'ayote',
  'tortilla de maíz',
  'frijoles parados sin manteca',
  'quesillo bajo en grasa',
  'papaya',
  'banano',
  'arroz blanco/integral',
] as const;

export const THERAPEUTIC_DEFAULTS = {
  liquidos_claros: {
    kcal: 500,
    choPct: 100,
    proPct: 0,
    lipPct: 0,
  },
  potassiumRestriction: {
    maxDailyMg: 1500,
    excludedGroups: ['leche', 'leguminosas'] as const,
    leachingReductionMinPct: 30,
    leachingReductionMaxPct: 50,
  },
  lactoseIntolerance: {
    excludedGroups: ['leche'] as const,
    excludedFoods: ['leche', 'quesillo', 'queso fresco', 'cuajada', 'requesón'] as const,
  },
} as const;

export interface MacroTotals {
  kcal: number;
  cho: number;
  pro: number;
  lip: number;
}

export interface BaseRationsInput {
  leche?: number;
  frutas?: number;
  cerealesConGrasa?: number;
  leguminosas?: number;
  verduras?: number;
  grasasConProteina?: number;
  azucaresSinGrasa?: number;
}

export interface DietosyntheticInput {
  /** Target daily energy in kcal (e.g. GET or therapeutic kcal; defaults to 500 for liquidos_claros) */
  kcalMeta: number;
  /** Carbohydrate percentage of total energy (0-100, e.g. 55) */
  choPct: number;
  /** Protein percentage of total energy (0-100, e.g. 15) */
  proPct: number;
  /** Lipid percentage of total energy (0-100, e.g. 30) */
  lipPct: number;
  lecheTipo?: SmaeMilkType;
  aoaTipo?: SmaeAoaType;
  verdurasModo?: VerdurasMode;
  fase?: TherapeuticPhase;
  intoleranciaLactosa?: boolean;
  restriccionPotasio?: boolean;
  racionesBase?: BaseRationsInput;
}

export interface ResolvedRations {
  leche: number;
  frutas: number;
  cerealesConGrasa: number;
  cerealesSinGrasa: number;
  leguminosas: number;
  verduras: number;
  azucaresSinGrasa: number;
  aoa: number;
  grasasConProteina: number;
  grasasSinProteina: number;
}

export interface NutrientAdequacy {
  total: number;
  meta: number;
  pct: number | null;
  enRango: boolean;
}

export interface AdequacyReport {
  kcal: NutrientAdequacy;
  cho: NutrientAdequacy;
  pro: NutrientAdequacy;
  lip: NutrientAdequacy;
  valido: boolean;
  rangoMinPct: number;
  rangoMaxPct: number;
  advertencias: string[];
}

export type DietosyntheticRowKind =
  | 'group'
  | 'subtotal_block_1'
  | 'subtotal_block_1_2'
  | 'total'
  | 'meta'
  | 'adequacy';

export interface DietosyntheticTableRow {
  id: string;
  kind: DietosyntheticRowKind;
  grupo: string;
  raciones: number | null;
  kcal: number | null;
  carb: number | null;
  proteina: number | null;
  lipidos: number | null;
}

export interface DietosyntheticResult {
  fase: TherapeuticPhase;
  lecheTipo: SmaeMilkType;
  aoaTipo: SmaeAoaType;
  verdurasModo: VerdurasMode;
  intoleranciaLactosa: boolean;
  restriccionPotasio: boolean;
  meta: MacroTotals;
  raciones: ResolvedRations;
  subtotalBloque1: MacroTotals;
  acumuladoBloque1y2: MacroTotals;
  total: MacroTotals;
  adecuacion: AdequacyReport;
  /** Ordered rows strictly matching Section 5 of dietetica.md */
  tabla: DietosyntheticTableRow[];
  notasClinicas: string[];
}

function round1(value: number): number {
  return Number(value.toFixed(1));
}

function scaleGroup(group: SmaeGroupConstant, rations: number): MacroTotals {
  return {
    kcal: round1(group.kcal * rations),
    cho: round1(group.cho * rations),
    pro: round1(group.pro * rations),
    lip: round1(group.lip * rations),
  };
}

function sumMacros(items: MacroTotals[]): MacroTotals {
  return items.reduce<MacroTotals>(
    (acc, cur) => ({
      kcal: round1(acc.kcal + cur.kcal),
      cho: round1(acc.cho + cur.cho),
      pro: round1(acc.pro + cur.pro),
      lip: round1(acc.lip + cur.lip),
    }),
    { kcal: 0, cho: 0, pro: 0, lip: 0 }
  );
}

/**
 * Evaluates a single nutrient's adequacy percentage: (Total / Meta) * 100.
 * Valid clinical range: 95% to 105% inclusive.
 */
export function evaluateNutrientAdequacy(
  total: number,
  meta: number,
  minPct: number = ADEQUACY_MIN_PCT,
  maxPct: number = ADEQUACY_MAX_PCT
): NutrientAdequacy {
  if (meta === 0) {
    if (total === 0) {
      return { total: 0, meta: 0, pct: 100, enRango: true };
    }
    return { total: round1(total), meta: 0, pct: null, enRango: false };
  }

  const pct = round1((total / meta) * 100);
  return {
    total: round1(total),
    meta: round1(meta),
    pct,
    enRango: pct >= minPct && pct <= maxPct,
  };
}

/**
 * Validates all 4 targets (Kcal, CHO, PRO, LIP) against the mandatory 95%-105% clinical range.
 */
export function validateAdequacy(total: MacroTotals, meta: MacroTotals): AdequacyReport {
  const kcal = evaluateNutrientAdequacy(total.kcal, meta.kcal);
  const cho = evaluateNutrientAdequacy(total.cho, meta.cho);
  const pro = evaluateNutrientAdequacy(total.pro, meta.pro);
  const lip = evaluateNutrientAdequacy(total.lip, meta.lip);

  const advertencias: string[] = [];
  const checks: Array<{ label: string; metric: NutrientAdequacy }> = [
    { label: 'Kcal', metric: kcal },
    { label: 'CHO', metric: cho },
    { label: 'PRO', metric: pro },
    { label: 'LIP', metric: lip },
  ];

  for (const { label, metric } of checks) {
    if (!metric.enRango) {
      const pctText = metric.pct === null ? 'exceso sobre meta 0' : `${metric.pct}%`;
      advertencias.push(
        `${label} fuera de rango clínico (${ADEQUACY_MIN_PCT}%-${ADEQUACY_MAX_PCT}%): ${pctText} (calculado ${metric.total}, meta ${metric.meta}).`
      );
    }
  }

  return {
    kcal,
    cho,
    pro,
    lip,
    valido: kcal.enRango && cho.enRango && pro.enRango && lip.enRango,
    rangoMinPct: ADEQUACY_MIN_PCT,
    rangoMaxPct: ADEQUACY_MAX_PCT,
    advertencias,
  };
}

/**
 * Computes macro targets in grams from total kcal and macro distribution percentages.
 * CHO = 4 kcal/g, PRO = 4 kcal/g, LIP = 9 kcal/g.
 */
export function calculateMacroTargets(
  kcalMeta: number,
  choPct: number,
  proPct: number,
  lipPct: number
): MacroTotals {
  const pctSum = choPct + proPct + lipPct;
  if (Math.abs(pctSum - 100) > 0.5) {
    throw new Error(
      `La distribución de macronutrientes debe sumar 100% (actual: ${round1(pctSum)}%).`
    );
  }
  if (kcalMeta <= 0) {
    throw new Error('kcalMeta debe ser mayor que 0.');
  }

  return {
    kcal: round1(kcalMeta),
    cho: round1((kcalMeta * (choPct / 100)) / 4),
    pro: round1((kcalMeta * (proPct / 100)) / 4),
    lip: round1((kcalMeta * (lipPct / 100)) / 9),
  };
}

/**
 * Deterministic sequential algebraic Cuadro Dietosintético engine:
 * 1. Fix base groups (Leche, Frutas, Cereales c/g, Leguminosas, Verduras, Grasas c/p, Azúcares s/g)
 *    applying therapeutic exclusions (lactose intolerance, potassium restriction, clear liquids).
 * 2. Solve Cereales sin grasa with remaining CHO: Math.round((CHO_meta - CHO_acum) / 15)
 * 3. Solve AOA with remaining PRO: Math.round((PRO_meta - PRO_acum) / 7)
 * 4. Solve Grasas sin proteína with remaining LIP: Math.round((LIP_meta - LIP_acum) / 5)
 * 5. Validate % adequacy in mandatory 95%-105% clinical range.
 * 6. Build the exact UI table order with partial cuts.
 */
export function calculateCuadroDietosintetico(
  input: DietosyntheticInput
): DietosyntheticResult {
  const fase: TherapeuticPhase = input.fase ?? 'corriente';
  const lecheTipo: SmaeMilkType = input.lecheTipo ?? 'leche_descremada';
  const aoaTipo: SmaeAoaType = input.aoaTipo ?? 'aoa_bajo';
  const verdurasModo: VerdurasMode = input.verdurasModo ?? 'smae_estandar';
  const intoleranciaLactosa = Boolean(input.intoleranciaLactosa);
  const restriccionPotasio = Boolean(input.restriccionPotasio);

  const meta = calculateMacroTargets(input.kcalMeta, input.choPct, input.proPct, input.lipPct);
  const notasClinicas: string[] = [];

  const lecheConst = SMAE_GROUPS[lecheTipo];
  const frutasConst = SMAE_GROUPS.frutas;
  const cerealesConConst = SMAE_GROUPS.cereales_con_grasa;
  const cerealesSinConst = SMAE_GROUPS.cereales_sin_grasa;
  const leguminosasConst = SMAE_GROUPS.leguminosas;
  const verdurasConst =
    verdurasModo === 'formula_pizarra_4x'
      ? SMAE_GROUPS.verduras_formula_pizarra
      : SMAE_GROUPS.verduras;
  const azucaresSinConst = SMAE_GROUPS.azucares_sin_grasa;
  const aoaConst = SMAE_GROUPS[aoaTipo];
  const grasasConProConst = SMAE_GROUPS.grasas_con_proteina;
  const grasasSinProConst = SMAE_GROUPS.grasas_sin_proteina;

  const base = input.racionesBase ?? {};

  // Step 1: Fix base groups with clinical / therapeutic rules
  let leche = fase === 'liquidos_claros' ? 0 : Math.max(0, base.leche ?? 1);
  let frutas = fase === 'liquidos_claros' ? Math.max(0, base.frutas ?? 0) : Math.max(0, base.frutas ?? 3);
  let cerealesConGrasa = fase === 'liquidos_claros' ? 0 : Math.max(0, base.cerealesConGrasa ?? 0);
  let leguminosas = fase === 'liquidos_claros' ? 0 : Math.max(0, base.leguminosas ?? 1);
  let verduras = fase === 'liquidos_claros' ? 0 : Math.max(0, base.verduras ?? 3);
  let grasasConProteina = fase === 'liquidos_claros' ? 0 : Math.max(0, base.grasasConProteina ?? 1);
  let azucaresSinGrasa = Math.max(0, base.azucaresSinGrasa ?? 0);

  if (intoleranciaLactosa) {
    if (leche > 0) {
      notasClinicas.push(
        'Intolerancia a la lactosa: se eliminó el grupo Leche (0 raciones) y deben excluirse quesos frescos (quesillo, cuajada, requesón).'
      );
    } else {
      notasClinicas.push(
        'Intolerancia a la lactosa: grupo Leche en 0 raciones; excluir quesos frescos y derivados lácteos con lactosa.'
      );
    }
    leche = 0;
  }

  if (restriccionPotasio) {
    leche = 0;
    leguminosas = 0;
    notasClinicas.push(
      'Restricción de potasio (~1,500 mg K/día): se eliminaron Leche y Leguminosas; aplicar doble cocción / lixiviación en vegetales (reducción del 30%-50% de potasio).'
    );
  }

  if (verdurasModo === 'formula_pizarra_4x') {
    notasClinicas.push(
      'Regla de pizarra activa: 1 porción de fórmula de verduras equivale a 4 raciones SMAE (100 kcal, 16g CHO, 8g PRO).'
    );
  }

  let cerealesSinGrasa = 0;
  let aoa = 0;
  let grasasSinProteina = 0;

  if (fase === 'liquidos_claros') {
    notasClinicas.push(
      'Fase líquidos claros (~500 kcal, 100% CHO): solo líquidos translúcidos/azúcares sin grasa (caldos desgrasados colados, té, gelatina, agua de arroz/azúcares).'
    );
    // In líquidos claros, if azucaresSinGrasa wasn't explicitly fixed, solve remaining CHO ÷ 10
    if (base.azucaresSinGrasa === undefined) {
      const choFromFrutas = frutas * frutasConst.cho;
      azucaresSinGrasa = Math.max(
        0,
        Math.round((meta.cho - choFromFrutas) / SMAE_DIVISORS.azucares_sin_grasa_cho)
      );
    }
  } else {
    // Step 2: Solve Cereales sin grasa with remaining CHO (÷ 15, round to integer)
    const choAcumStep1 =
      leche * lecheConst.cho +
      frutas * frutasConst.cho +
      cerealesConGrasa * cerealesConConst.cho +
      leguminosas * leguminosasConst.cho +
      verduras * verdurasConst.cho +
      grasasConProteina * grasasConProConst.cho +
      azucaresSinGrasa * azucaresSinConst.cho;

    cerealesSinGrasa = Math.max(
      0,
      Math.round((meta.cho - choAcumStep1) / SMAE_DIVISORS.cereales_sin_grasa_cho)
    );

    // Step 3: Solve AOA with remaining PRO (÷ 7, round to integer)
    const proAcumStep2 =
      leche * lecheConst.pro +
      frutas * frutasConst.pro +
      cerealesConGrasa * cerealesConConst.pro +
      cerealesSinGrasa * cerealesSinConst.pro +
      leguminosas * leguminosasConst.pro +
      verduras * verdurasConst.pro +
      grasasConProteina * grasasConProConst.pro +
      azucaresSinGrasa * azucaresSinConst.pro;

    aoa = Math.max(0, Math.round((meta.pro - proAcumStep2) / SMAE_DIVISORS.aoa_pro));

    // Step 4: Solve Grasas sin proteína with remaining LIP (÷ 5, round to integer)
    const lipAcumStep3 =
      leche * lecheConst.lip +
      frutas * frutasConst.lip +
      cerealesConGrasa * cerealesConConst.lip +
      cerealesSinGrasa * cerealesSinConst.lip +
      leguminosas * leguminosasConst.lip +
      verduras * verdurasConst.lip +
      grasasConProteina * grasasConProConst.lip +
      azucaresSinGrasa * azucaresSinConst.lip +
      aoa * aoaConst.lip;

    grasasSinProteina = Math.max(
      0,
      Math.round((meta.lip - lipAcumStep3) / SMAE_DIVISORS.grasas_sin_proteina_lip)
    );
  }

  // Compute exact macro contributions per row
  const mLeche = scaleGroup(lecheConst, leche);
  const mFrutas = scaleGroup(frutasConst, frutas);
  const mCerealesCon = scaleGroup(cerealesConConst, cerealesConGrasa);
  const mCerealesSin = scaleGroup(cerealesSinConst, cerealesSinGrasa);
  const mLeguminosas = scaleGroup(leguminosasConst, leguminosas);
  const mVerduras = scaleGroup(verdurasConst, verduras);
  const mAzucaresSin = scaleGroup(azucaresSinConst, azucaresSinGrasa);

  // Block 1 subtotal: Leche -> Frutas -> Cereales con -> Cereales sin -> Legumbres -> Verduras (+ Azúcares s/g if used)
  const subtotalBloque1 = sumMacros([
    mLeche,
    mFrutas,
    mCerealesCon,
    mCerealesSin,
    mLeguminosas,
    mVerduras,
    mAzucaresSin,
  ]);

  // Block 2: AOA (MBAG/BAG/MAG) -> Grasa con Proteina
  const mAoa = scaleGroup(aoaConst, aoa);
  const mGrasasConPro = scaleGroup(grasasConProConst, grasasConProteina);
  const acumuladoBloque1y2 = sumMacros([subtotalBloque1, mAoa, mGrasasConPro]);

  // Block 3: Grasas sin proteina -> Total
  const mGrasasSinPro = scaleGroup(grasasSinProConst, grasasSinProteina);
  const total = sumMacros([acumuladoBloque1y2, mGrasasSinPro]);

  // Quality Validation: 95% - 105%
  const adecuacion = validateAdequacy(total, meta);

  // Mandatory UI Table Order (Section 5 of dietetica.md)
  const tabla: DietosyntheticTableRow[] = [
    {
      id: 'leche',
      kind: 'group',
      grupo: lecheConst.label,
      raciones: leche,
      kcal: mLeche.kcal,
      carb: mLeche.cho,
      proteina: mLeche.pro,
      lipidos: mLeche.lip,
    },
    {
      id: 'frutas',
      kind: 'group',
      grupo: 'Frutas',
      raciones: frutas,
      kcal: mFrutas.kcal,
      carb: mFrutas.cho,
      proteina: mFrutas.pro,
      lipidos: mFrutas.lip,
    },
    {
      id: 'cereales_con_grasa',
      kind: 'group',
      grupo: 'Cereales con',
      raciones: cerealesConGrasa,
      kcal: mCerealesCon.kcal,
      carb: mCerealesCon.cho,
      proteina: mCerealesCon.pro,
      lipidos: mCerealesCon.lip,
    },
    {
      id: 'cereales_sin_grasa',
      kind: 'group',
      grupo: 'Cereales sin',
      raciones: cerealesSinGrasa,
      kcal: mCerealesSin.kcal,
      carb: mCerealesSin.cho,
      proteina: mCerealesSin.pro,
      lipidos: mCerealesSin.lip,
    },
    {
      id: 'leguminosas',
      kind: 'group',
      grupo: 'Legumbres',
      raciones: leguminosas,
      kcal: mLeguminosas.kcal,
      carb: mLeguminosas.cho,
      proteina: mLeguminosas.pro,
      lipidos: mLeguminosas.lip,
    },
    {
      id: 'verduras',
      kind: 'group',
      grupo: verdurasModo === 'formula_pizarra_4x' ? 'Verduras (4x SMAE)' : 'Verduras',
      raciones: verduras,
      kcal: mVerduras.kcal,
      carb: mVerduras.cho,
      proteina: mVerduras.pro,
      lipidos: mVerduras.lip,
    },
  ];

  if (azucaresSinGrasa > 0) {
    tabla.push({
      id: 'azucares_sin_grasa',
      kind: 'group',
      grupo: 'Azúcares sin grasa',
      raciones: azucaresSinGrasa,
      kcal: mAzucaresSin.kcal,
      carb: mAzucaresSin.cho,
      proteina: mAzucaresSin.pro,
      lipidos: mAzucaresSin.lip,
    });
  }

  tabla.push(
    {
      id: 'subtotal_bloque_1',
      kind: 'subtotal_block_1',
      grupo: 'Sumar',
      raciones: null,
      kcal: subtotalBloque1.kcal,
      carb: subtotalBloque1.cho,
      proteina: subtotalBloque1.pro,
      lipidos: subtotalBloque1.lip,
    },
    {
      id: 'aoa',
      kind: 'group',
      grupo: `AOA (${aoaConst.code})`,
      raciones: aoa,
      kcal: mAoa.kcal,
      carb: mAoa.cho,
      proteina: mAoa.pro,
      lipidos: mAoa.lip,
    },
    {
      id: 'grasas_con_proteina',
      kind: 'group',
      grupo: 'Grasa con Proteina',
      raciones: grasasConProteina,
      kcal: mGrasasConPro.kcal,
      carb: mGrasasConPro.cho,
      proteina: mGrasasConPro.pro,
      lipidos: mGrasasConPro.lip,
    },
    {
      id: 'acumulado_bloque_1_2',
      kind: 'subtotal_block_1_2',
      grupo: 'Suma',
      raciones: null,
      kcal: acumuladoBloque1y2.kcal,
      carb: acumuladoBloque1y2.cho,
      proteina: acumuladoBloque1y2.pro,
      lipidos: acumuladoBloque1y2.lip,
    },
    {
      id: 'grasas_sin_proteina',
      kind: 'group',
      grupo: 'Grasas sin proteina',
      raciones: grasasSinProteina,
      kcal: mGrasasSinPro.kcal,
      carb: mGrasasSinPro.cho,
      proteina: mGrasasSinPro.pro,
      lipidos: mGrasasSinPro.lip,
    },
    {
      id: 'total',
      kind: 'total',
      grupo: 'Total',
      raciones: null,
      kcal: total.kcal,
      carb: total.cho,
      proteina: total.pro,
      lipidos: total.lip,
    },
    {
      id: 'meta_calculada',
      kind: 'meta',
      grupo: 'Meta calculada',
      raciones: null,
      kcal: meta.kcal,
      carb: meta.cho,
      proteina: meta.pro,
      lipidos: meta.lip,
    },
    {
      id: 'porcentaje_adecuacion',
      kind: 'adequacy',
      grupo: '% de adecuación',
      raciones: null,
      kcal: adecuacion.kcal.pct,
      carb: adecuacion.cho.pct,
      proteina: adecuacion.pro.pct,
      lipidos: adecuacion.lip.pct,
    }
  );

  return {
    fase,
    lecheTipo,
    aoaTipo,
    verdurasModo,
    intoleranciaLactosa,
    restriccionPotasio,
    meta,
    raciones: {
      leche,
      frutas,
      cerealesConGrasa,
      cerealesSinGrasa,
      leguminosas,
      verduras,
      azucaresSinGrasa,
      aoa,
      grasasConProteina,
      grasasSinProteina,
    },
    subtotalBloque1,
    acumuladoBloque1y2,
    total,
    adecuacion,
    tabla,
    notasClinicas,
  };
}
