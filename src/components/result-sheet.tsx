'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Drawer } from 'vaul';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Lock,
  Pencil,
  RefreshCw,
  Scale,
  Sparkles,
  X,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import type { FoodAnalysis, Nutrient, PortionAnalysis } from '@shared/schemas';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { GlycemicBadge } from '@/components/glycemic-badge';
import { HandPortionGrid } from '@/components/hand-portion-icons';
import { SourceBadge } from '@/components/source-badge';
import { NutrientTable } from '@/components/nutrient-table';
import { useLanguage } from '@/context/language-context';
import { cn } from '@/lib/utils';

export type ScanAnalysisResult =
  | { kind: 'portion'; data: PortionAnalysis }
  | { kind: 'basic'; data: FoodAnalysis };

export interface SaveMealPayload {
  name: string;
  quantity: number;
  nutrientsPer100g: Nutrient[];
  glycemicIndex?: FoodAnalysis['glycemicIndex'];
  source?: string;
  dataSource?: string;
}

interface ResultSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isLoading: boolean;
  errorMessage: string | null;
  onRetry?: () => void;
  imageUrl?: string | null;
  result: ScanAnalysisResult | null;
  hasAdvancedPortions: boolean;
  isPhotoFlow: boolean;
  isRecalculating?: boolean;
  onRecalculate?: (overrideFoodItem: string) => Promise<void> | void;
  onSave: (payload: SaveMealPayload) => Promise<void> | void;
  onDiscard: () => void;
}

function normalizeNutrientName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function extractMacros(nutrients: Nutrient[], scale: number) {
  let kcal = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  let fiber = 0;

  for (const n of nutrients) {
    const key = normalizeNutrientName(n.name);
    const val = (Number.isFinite(n.amount) ? n.amount : 0) * scale;
    if (key.includes('calor') || key.includes('energ')) {
      kcal = Math.max(kcal, val);
    } else if (key.includes('protein')) {
      protein = Math.max(protein, val);
    } else if (key.includes('carb')) {
      carbs = Math.max(carbs, val);
    } else if (
      (key.includes('fat') || key.includes('grasa')) &&
      !key.includes('satur') &&
      !key.includes('trans')
    ) {
      fat = Math.max(fat, val);
    } else if (key.includes('fib')) {
      fiber = Math.max(fiber, val);
    }
  }

  return {
    kcal: Math.round(kcal),
    protein: Math.round(protein * 10) / 10,
    carbs: Math.round(carbs * 10) / 10,
    fat: Math.round(fat * 10) / 10,
    fiber: Math.round(fiber * 10) / 10,
  };
}

const GRAM_PRESETS = [100, 150, 200, 250];

export function ResultSheet({
  open,
  onOpenChange,
  isLoading,
  errorMessage,
  onRetry,
  imageUrl,
  result,
  hasAdvancedPortions,
  isPhotoFlow,
  isRecalculating = false,
  onRecalculate,
  onSave,
  onDiscard,
}: ResultSheetProps) {
  const { t } = useLanguage();

  const [dishName, setDishName] = useState('');
  const [isEditingName, setIsEditingName] = useState(false);
  const [isCorrecting, setIsCorrecting] = useState(false);
  const [correctionInput, setCorrectionInput] = useState('');
  const [grams, setGrams] = useState(100);
  const [showFullTable, setShowFullTable] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Sync local editable state whenever a new result arrives
  useEffect(() => {
    if (!result) return;
    setDishName(result.data.foodItem);
    setCorrectionInput(result.data.foodItem);
    setIsEditingName(false);
    setIsCorrecting(false);
    setShowFullTable(false);
    if (result.kind === 'portion') {
      setGrams(Math.max(1, Math.round(result.data.estimatedWeightGrams || 100)));
    } else {
      setGrams(100);
    }
  }, [result]);

  // Compute canonical nutrients per 100 g so we can rescale cleanly to any gram value
  const nutrientsPer100g = useMemo<Nutrient[]>(() => {
    if (!result) return [];
    if (result.kind === 'basic') {
      return result.data.nutrients;
    }
    const baseGrams = result.data.estimatedWeightGrams > 0 ? result.data.estimatedWeightGrams : 100;
    const factor = 100 / baseGrams;
    return result.data.nutrients.map((n) => ({
      ...n,
      amount: Number((n.amount * factor).toFixed(2)),
    }));
  }, [result]);

  const displayedNutrients = useMemo<Nutrient[]>(() => {
    const scale = grams / 100;
    return nutrientsPer100g.map((n) => ({
      ...n,
      amount: Number((n.amount * scale).toFixed(2)),
    }));
  }, [nutrientsPer100g, grams]);

  const macros = useMemo(() => {
    if (!result) return { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
    const fromTable = extractMacros(nutrientsPer100g, grams / 100);
    if (
      result.kind === 'portion' &&
      fromTable.kcal === 0 &&
      result.data.totalCalories > 0 &&
      result.data.estimatedWeightGrams > 0
    ) {
      fromTable.kcal = Math.round(
        (result.data.totalCalories * grams) / result.data.estimatedWeightGrams
      );
    }
    return fromTable;
  }, [result, nutrientsPer100g, grams]);

  const handleSaveClick = async () => {
    if (!result || isSaving) return;
    setIsSaving(true);
    try {
      await onSave({
        name: dishName.trim() || result.data.foodItem,
        quantity: Math.max(1, Math.round(grams)),
        nutrientsPer100g,
        glycemicIndex: result.data.glycemicIndex,
        source: result.data.source,
        dataSource: result.data.dataSource,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleRecalculateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onRecalculate || !correctionInput.trim() || isRecalculating) return;
    await onRecalculate(correctionInput.trim());
    setIsCorrecting(false);
  };

  const sheetTitle = isLoading
    ? t('ResultSheet.loadingTitle')
    : errorMessage
      ? t('ResultSheet.errorTitle')
      : dishName || t('ResultSheet.titleFallback');

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-foreground/45 backdrop-blur-[2px]" />
        <Drawer.Content
          className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] w-full max-w-2xl flex-col rounded-t-[28px] border-t border-border bg-card text-card-foreground shadow-2xl focus:outline-none overscroll-contain"
          aria-describedby="result-sheet-description"
        >
          {/* Drag handle */}
          <div className="flex items-center justify-center pt-3 pb-1">
            <div className="h-1.5 w-12 rounded-full bg-muted-foreground/30" aria-hidden="true" />
          </div>

          {/* Header row with accessible title and explicit close button */}
          <div className="flex items-center justify-between gap-2 px-5 pb-3 pt-1 border-b border-border/60">
            <div className="min-w-0 flex-1">
              <Drawer.Title className="font-headline text-lg font-extrabold text-foreground truncate">
                {sheetTitle}
              </Drawer.Title>
              <Drawer.Description id="result-sheet-description" className="text-xs text-muted-foreground">
                {isLoading
                  ? t('ResultSheet.loadingSubtitle')
                  : errorMessage
                    ? t('ResultSheet.errorSubtitle')
                    : t('ResultSheet.sheetSubtitle')}
              </Drawer.Description>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => onOpenChange(false)}
              aria-label={t('ResultSheet.closeAria')}
              className="min-h-12 min-w-12 rounded-full shrink-0"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </Button>
          </div>

          {/* Scrollable content body */}
          <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5 space-y-5">
            {isLoading && (
              <div className="space-y-5" role="status" aria-live="polite">
                <div className="flex flex-col items-center text-center gap-3 py-4">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-soft/60 text-primary">
                    <Sparkles className="h-8 w-8 motion-safe:animate-pulse" aria-hidden="true" />
                  </div>
                  <p className="font-headline text-lg font-bold text-foreground">
                    {t('ResultSheet.loadingTitle')}
                  </p>
                  <p className="text-sm text-muted-foreground max-w-sm">
                    {t('ResultSheet.loadingHint')}
                  </p>
                </div>
                <Skeleton className="h-36 w-full rounded-3xl" />
                <div className="grid grid-cols-3 gap-3">
                  <Skeleton className="h-16 rounded-2xl" />
                  <Skeleton className="h-16 rounded-2xl" />
                  <Skeleton className="h-16 rounded-2xl" />
                </div>
                <Skeleton className="h-24 w-full rounded-2xl" />
              </div>
            )}

            {!isLoading && errorMessage && (
              <div
                className="flex flex-col items-center text-center gap-4 rounded-3xl border border-border bg-background p-6"
                role="alert"
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-accent/25 text-foreground">
                  <AlertCircle className="h-7 w-7" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="font-headline text-lg font-extrabold text-foreground">
                    {t('ResultSheet.errorTitle')}
                  </h2>
                  <p className="text-sm text-muted-foreground max-w-md">
                    {t(errorMessage)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1 w-full sm:w-auto">
                  {onRetry && (
                    <Button
                      type="button"
                      onClick={onRetry}
                      className="min-h-12 rounded-2xl px-6 font-bold w-full sm:w-auto"
                    >
                      <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
                      {t('ResultSheet.retryButton')}
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={onDiscard}
                    className="min-h-12 rounded-2xl px-6 font-bold w-full sm:w-auto"
                  >
                    {t('ResultSheet.discardButton')}
                  </Button>
                </div>
              </div>
            )}

            {!isLoading && !errorMessage && result && (
              <>
                {/* 1. Photo + Editable Dish Name */}
                <div className="space-y-4">
                  {imageUrl && (
                    <div className="relative h-48 sm:h-56 w-full overflow-hidden rounded-3xl bg-muted border border-border/60">
                      <Image
                        src={imageUrl}
                        alt={dishName || result.data.foodItem}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    </div>
                  )}

                  <div className="flex items-start justify-between gap-3">
                    {isEditingName ? (
                      <div className="flex-1 flex items-center gap-2">
                        <label htmlFor="result-dish-name" className="sr-only">
                          {t('ResultSheet.editNameLabel')}
                        </label>
                        <Input
                          id="result-dish-name"
                          value={dishName}
                          onChange={(e) => setDishName(e.target.value)}
                          className="min-h-12 rounded-2xl text-base font-bold"
                          autoFocus
                        />
                        <Button
                          type="button"
                          size="icon"
                          onClick={() => setIsEditingName(false)}
                          aria-label={t('ResultSheet.confirmNameAria')}
                          className="min-h-12 min-w-12 rounded-2xl shrink-0"
                        >
                          <Check className="h-5 w-5" aria-hidden="true" />
                        </Button>
                      </div>
                    ) : (
                      <>
                        <h2 className="font-headline text-2xl font-extrabold text-foreground leading-tight flex-1">
                          {dishName}
                        </h2>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setIsEditingName(true)}
                          aria-label={t('ResultSheet.editNameAria')}
                          className="min-h-12 min-w-12 rounded-full shrink-0 text-primary"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                {/* 2. Big Calories + Macro Pills */}
                <section
                  className="rounded-3xl border border-border/70 bg-background p-5 space-y-4"
                  aria-label={t('ResultSheet.summaryAria')}
                >
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        {t('ResultSheet.energyLabel')}
                      </p>
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-headline text-4xl sm:text-5xl font-extrabold tabular-nums text-foreground leading-none">
                          {macros.kcal}
                        </span>
                        <span className="text-base font-bold text-muted-foreground">kcal</span>
                      </div>
                    </div>

                    <div className="text-right">
                      <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        {t('ResultSheet.portionLabel')}
                      </p>
                      <p className="text-xl font-extrabold tabular-nums text-primary">
                        {grams} g
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="rounded-2xl bg-card border border-border/60 px-3 py-2.5">
                      <p className="text-xs font-semibold text-muted-foreground">
                        {t('TodayPage.protein')}
                      </p>
                      <p className="text-base font-extrabold tabular-nums text-foreground">
                        {macros.protein} g
                      </p>
                    </div>
                    <div className="rounded-2xl bg-card border border-border/60 px-3 py-2.5">
                      <p className="text-xs font-semibold text-muted-foreground">
                        {t('TodayPage.carbs')}
                      </p>
                      <p className="text-base font-extrabold tabular-nums text-foreground">
                        {macros.carbs} g
                      </p>
                    </div>
                    <div className="rounded-2xl bg-card border border-border/60 px-3 py-2.5">
                      <p className="text-xs font-semibold text-muted-foreground">
                        {t('TodayPage.fat')}
                      </p>
                      <p className="text-base font-extrabold tabular-nums text-foreground">
                        {macros.fat} g
                      </p>
                    </div>
                    <div className="rounded-2xl bg-card border border-border/60 px-3 py-2.5">
                      <p className="text-xs font-semibold text-muted-foreground">
                        {t('TodayPage.fiber')}
                      </p>
                      <p className="text-base font-extrabold tabular-nums text-foreground">
                        {macros.fiber} g
                      </p>
                    </div>
                  </div>
                </section>

                {/* 3. Glycemic Index Traffic Light + Source Badge */}
                <div className="flex flex-wrap items-center gap-2.5">
                  {result.data.glycemicIndex && (
                    <GlycemicBadge glycemicIndex={result.data.glycemicIndex} />
                  )}
                  <SourceBadge
                    source={result.data.source}
                    dataSource={result.data.dataSource}
                    isFromCache={result.data.isFromCache}
                  />
                </div>

                {result.data.glycemicIndex?.description && (
                  <p className="text-sm text-muted-foreground leading-relaxed rounded-2xl bg-muted/45 px-4 py-3">
                    {result.data.glycemicIndex.description}
                  </p>
                )}

                {/* 4. Hand Portion Model & Portion Adjustment OR Locked Card */}
                {result.kind === 'portion' ? (
                  <section className="rounded-3xl border border-border bg-card p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Scale className="h-5 w-5 text-primary" aria-hidden="true" />
                        <h3 className="font-headline text-base font-extrabold text-foreground">
                          {t('NutritionResultCard.handEstimationTitle')}
                        </h3>
                      </div>

                      {onRecalculate && imageUrl && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setIsCorrecting((v) => !v)}
                          disabled={isRecalculating}
                          className="min-h-11 rounded-xl text-sm font-bold"
                        >
                          <Pencil className="mr-1.5 h-4 w-4" aria-hidden="true" />
                          {t('ResultSheet.correctIngredientsButton')}
                        </Button>
                      )}
                    </div>

                    {isCorrecting && onRecalculate && (
                      <form
                        onSubmit={handleRecalculateSubmit}
                        className="rounded-2xl border border-primary/25 bg-primary-soft/25 p-3.5 space-y-3"
                      >
                        <label
                          htmlFor="correct-ingredients-input"
                          className="block text-sm font-bold text-foreground"
                        >
                          {t('PortionEstimator.editDialogDescription')}
                        </label>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <Input
                            id="correct-ingredients-input"
                            value={correctionInput}
                            onChange={(e) => setCorrectionInput(e.target.value)}
                            placeholder={t('ManualEntryForm.foodNamePlaceholder')}
                            className="min-h-12 rounded-xl bg-card"
                          />
                          <Button
                            type="submit"
                            disabled={isRecalculating || !correctionInput.trim()}
                            className="min-h-12 rounded-xl font-bold shrink-0"
                          >
                            {isRecalculating && (
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                            )}
                            {t('PortionEstimator.recalculateButton')}
                          </Button>
                        </div>
                      </form>
                    )}

                    {result.data.handPortions && result.data.handPortions.length > 0 && (
                      <HandPortionGrid portions={result.data.handPortions} />
                    )}

                    {result.data.reasoning && (
                      <p className="text-sm text-muted-foreground leading-relaxed">
                        {result.data.reasoning}
                      </p>
                    )}

                    {/* Optional fine-tune grams */}
                    <div className="pt-2 border-t border-border/60 flex flex-wrap items-center justify-between gap-3">
                      <label htmlFor="portion-grams-input" className="text-sm font-bold text-foreground">
                        {t('ResultSheet.adjustGramsLabel')}
                      </label>
                      <div className="flex items-center gap-2">
                        <Input
                          id="portion-grams-input"
                          type="number"
                          min={1}
                          max={2500}
                          value={grams}
                          onChange={(e) => setGrams(Math.max(1, Number(e.target.value) || 1))}
                          className="w-28 min-h-11 rounded-xl text-right font-bold tabular-nums"
                        />
                        <span className="text-sm font-bold text-muted-foreground">g</span>
                      </div>
                    </div>
                  </section>
                ) : (
                  <div className="space-y-4">
                    {/* Gram selector for basic 100g mode or text search */}
                    <section className="rounded-3xl border border-border bg-card p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <label htmlFor="basic-grams-input" className="text-sm font-bold text-foreground">
                          {t('NutritionResultCard.quantityLabel')}
                        </label>
                        <div className="flex items-center gap-2">
                          <Input
                            id="basic-grams-input"
                            type="number"
                            min={1}
                            max={2500}
                            value={grams}
                            onChange={(e) => setGrams(Math.max(1, Number(e.target.value) || 1))}
                            className="w-28 min-h-11 rounded-xl text-right font-bold tabular-nums"
                          />
                          <span className="text-sm font-bold text-muted-foreground">g</span>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {GRAM_PRESETS.map((preset) => (
                          <Button
                            key={preset}
                            type="button"
                            variant={grams === preset ? 'default' : 'outline'}
                            onClick={() => setGrams(preset)}
                            className="min-h-11 rounded-xl px-4 text-sm font-bold tabular-nums"
                          >
                            {preset} g
                          </Button>
                        ))}
                      </div>
                    </section>

                    {/* Locked advanced portions card when photo flow and no entitlement */}
                    {isPhotoFlow && !hasAdvancedPortions && (
                      <section className="rounded-3xl border border-primary/25 bg-primary-soft/30 p-5 space-y-3">
                        <div className="flex items-start gap-3">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-card text-primary border border-border">
                            <Lock className="h-5 w-5" aria-hidden="true" />
                          </div>
                          <div className="space-y-1 flex-1">
                            <h3 className="font-headline text-base font-extrabold text-foreground">
                              {t('ResultSheet.lockedPortionTitle')}
                            </h3>
                            <p className="text-sm text-muted-foreground leading-relaxed">
                              {t('ResultSheet.lockedPortionDescription')}
                            </p>
                          </div>
                        </div>
                        <Button
                          asChild
                          variant="outline"
                          className="min-h-12 w-full rounded-2xl font-bold bg-card"
                        >
                          <Link href="/profile" onClick={() => onOpenChange(false)}>
                            {t('ResultSheet.lockedPortionCta')}
                          </Link>
                        </Button>
                      </section>
                    )}
                  </div>
                )}

                {/* 5. Collapsible Full Nutrient Table */}
                <div className="rounded-3xl border border-border bg-card overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowFullTable((v) => !v)}
                    aria-expanded={showFullTable}
                    className="flex min-h-12 w-full items-center justify-between px-4 py-3 text-left font-bold text-sm text-foreground hover:bg-muted/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span>{t('ResultSheet.toggleNutrientsButton')}</span>
                    {showFullTable ? (
                      <ChevronUp className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                    )}
                  </button>
                  {showFullTable && (
                    <div className="border-t border-border/60 p-3">
                      <NutrientTable
                        nutrients={displayedNutrients}
                        amountHeader={`${grams} g`}
                      />
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Sticky Footer Actions (only when result is ready) */}
          {!isLoading && !errorMessage && result && (
            <div className="border-t border-border/70 bg-card/95 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] flex flex-col sm:flex-row gap-2.5">
              <Button
                type="button"
                onClick={handleSaveClick}
                disabled={isSaving || isRecalculating}
                className="min-h-12 flex-1 rounded-2xl text-base font-extrabold"
              >
                {isSaving ? (
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="mr-2 h-5 w-5" aria-hidden="true" />
                )}
                {t('ResultSheet.saveToTodayButton')}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={onDiscard}
                disabled={isSaving}
                className={cn('min-h-12 rounded-2xl font-bold sm:w-auto')}
              >
                {t('ResultSheet.discardButton')}
              </Button>
            </div>
          )}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
