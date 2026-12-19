'use client';

import { useEffect, useState } from 'react';
import { Camera, Globe, Loader2, Search, Sparkles } from 'lucide-react';
import {
  analyzeImageApi,
  analyzeTextApi,
  detectDefaultCountryCode,
  estimatePortionsApi,
  saveCountryCode,
  SUPPORTED_COUNTRIES,
} from '@/lib/api';
import { createThumbnailDataUrl } from '@/lib/thumbnail';
import { haptic } from '@/lib/haptics';
import { fileToDataUri } from '@/lib/utils';
import {
  claimFirstMealCelebration,
  FirstMealConfetti,
} from '@/components/first-meal-confetti';
import { useLanguage } from '@/context/language-context';
import { useEntitlements } from '@/hooks/use-entitlements';
import { useAnalysisCache } from '@/hooks/use-analysis-cache';
import { useFoodLog } from '@/hooks/use-food-log';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { FileUploader } from '@/components/file-uploader';
import {
  ResultSheet,
  type SaveMealPayload,
  type ScanAnalysisResult,
} from '@/components/result-sheet';

export type UnifiedScanMode = 'photo' | 'text';

interface UnifiedScannerProps {
  initialMode?: UnifiedScanMode;
  compact?: boolean;
  onMealSaved?: () => void;
}

export function UnifiedScanner({
  initialMode = 'photo',
  compact = false,
  onMealSaved,
}: UnifiedScannerProps) {
  const { t, locale } = useLanguage();
  const { advancedPortions } = useEntitlements();
  const { getFromCache, saveToCache } = useAnalysisCache();
  const { addFoodItem } = useFoodLog();
  const { toast } = useToast();

  const [mode, setMode] = useState<UnifiedScanMode>(initialMode);
  const [countryCode, setCountryCode] = useState('HN');

  // Photo state
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isProcessingFile, setIsProcessingFile] = useState(false);

  // Text state
  const [foodQuery, setFoodQuery] = useState('');
  const [textValidationError, setTextValidationError] = useState<string | null>(null);

  // Sheet & request state
  const [sheetOpen, setSheetOpen] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isRecalculating, setIsRecalculating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<ScanAnalysisResult | null>(null);
  const [lastAction, setLastAction] = useState<'photo' | 'text' | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    setCountryCode(detectDefaultCountryCode());
  }, []);

  const handleCountryChange = (code: string) => {
    setCountryCode(code);
    saveCountryCode(code);
  };

  const handleDataUrlReady = (dataUri: string) => {
    setPreviewUrl(dataUri);
    setErrorMessage(null);
    setResult(null);
  };

  const handleFileSelect = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast({
        variant: 'destructive',
        title: t('ScanForm.errorTitle'),
        description: t('Actions.imageRequired'),
      });
      return;
    }

    setIsProcessingFile(true);
    setPreviewUrl(null);
    setErrorMessage(null);
    setResult(null);
    try {
      const dataUri = await fileToDataUri(file, { maxSizeMB: 0.7 });
      setPreviewUrl(dataUri);
    } catch (error) {
      console.error('Error processing file:', error);
      toast({
        variant: 'destructive',
        title: t('ScanForm.errorTitle'),
        description: t('Actions.unexpectedError'),
      });
    } finally {
      setIsProcessingFile(false);
    }
  };

  const runPhotoAnalysis = async () => {
    if (!previewUrl || isAnalyzing) return;

    setLastAction('photo');
    setSheetOpen(true);
    setIsAnalyzing(true);
    setErrorMessage(null);
    setResult(null);

    try {
      if (advancedPortions) {
        const res = await estimatePortionsApi({
          image: previewUrl,
          countryCode,
          locale: locale === 'en' ? 'en' : 'es',
        });

        if (res.error || !res.data) {
          setErrorMessage(res.error || 'Actions.analysisError');
          return;
        }

        setResult({ kind: 'portion', data: res.data });
        if (res.data.foodItem) {
          const scale =
            res.data.estimatedWeightGrams > 0 ? 100 / res.data.estimatedWeightGrams : 1;
          saveToCache(res.data.foodItem, {
            foodItem: res.data.foodItem,
            nutrients: res.data.nutrients.map((n) => ({
              ...n,
              amount: Number((n.amount * scale).toFixed(2)),
            })),
            dataSource: res.data.dataSource,
            source: res.data.source,
            glycemicIndex: res.data.glycemicIndex,
          });
        }
      } else {
        const res = await analyzeImageApi({
          image: previewUrl,
          countryCode,
          locale: locale === 'en' ? 'en' : 'es',
        });

        if (res.error || !res.data) {
          setErrorMessage(res.error || 'Actions.analysisError');
          return;
        }

        setResult({ kind: 'basic', data: res.data });
        if (res.data.foodItem) {
          saveToCache(res.data.foodItem, res.data);
        }
      }
    } catch (error) {
      console.error('Photo analysis error:', error);
      setErrorMessage('Actions.unexpectedError');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const runTextAnalysis = async () => {
    const trimmed = foodQuery.trim();
    if (trimmed.length < 2) {
      setTextValidationError(t('UnifiedScan.textMinLength'));
      return;
    }
    setTextValidationError(null);
    setLastAction('text');
    setErrorMessage(null);

    const cached = getFromCache(trimmed);
    if (cached) {
      setResult({ kind: 'basic', data: cached });
      setIsAnalyzing(false);
      setSheetOpen(true);
      return;
    }

    setSheetOpen(true);
    setIsAnalyzing(true);
    setResult(null);

    try {
      const res = await analyzeTextApi({
        foodName: trimmed,
        countryCode,
        locale: locale === 'en' ? 'en' : 'es',
      });

      if (res.error || !res.data) {
        setErrorMessage(res.error || 'Actions.textAnalysisError');
        return;
      }

      setResult({ kind: 'basic', data: res.data });
      saveToCache(trimmed, res.data);
    } catch (error) {
      console.error('Text analysis error:', error);
      setErrorMessage('Actions.unexpectedError');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleRecalculate = async (overrideFoodItem: string) => {
    if (!previewUrl || !overrideFoodItem.trim()) return;
    setIsRecalculating(true);
    try {
      const res = await estimatePortionsApi({
        image: previewUrl,
        overrideFoodItem: overrideFoodItem.trim(),
        countryCode,
        locale: locale === 'en' ? 'en' : 'es',
      });

      if (res.data) {
        setResult({ kind: 'portion', data: res.data });
        toast({
          title: t('PortionEstimator.success'),
          description: t('ResultSheet.recalculatedToast', { name: res.data.foodItem }),
        });
      } else {
        toast({
          variant: 'destructive',
          title: t('ScanForm.analysisFailedTitle'),
          description: t(res.error || 'Actions.unexpectedError'),
        });
      }
    } catch (error) {
      console.error('Recalculate error:', error);
      toast({
        variant: 'destructive',
        title: t('ScanForm.analysisFailedTitle'),
        description: t('Actions.unexpectedError'),
      });
    } finally {
      setIsRecalculating(false);
    }
  };

  const handleSaveMeal = async (payload: SaveMealPayload) => {
    const thumbnail =
      lastAction === 'photo' && previewUrl
        ? await createThumbnailDataUrl(previewUrl)
        : undefined;

    addFoodItem({
      name: payload.name,
      quantity: payload.quantity,
      nutrients: payload.nutrientsPer100g,
      thumbnail,
      glycemicIndex: payload.glycemicIndex,
      source: payload.source,
      dataSource: payload.dataSource,
    });

    haptic('success');
    if (claimFirstMealCelebration()) {
      setShowConfetti(true);
    }

    toast({
      title: t('FoodLog.loggedToastTitle'),
      description: t('FoodLog.loggedToastDescription', {
        quantity: payload.quantity,
        name: payload.name,
      }),
    });

    setSheetOpen(false);
    onMealSaved?.();
  };

  const handleRetry = () => {
    if (lastAction === 'photo') {
      void runPhotoAnalysis();
    } else if (lastAction === 'text') {
      void runTextAnalysis();
    }
  };

  return (
    <div className="space-y-5">
      {/* Mode switcher + Country composition table */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label={t('Navigation.scan')}
          className="grid grid-cols-2 gap-1.5 rounded-2xl bg-muted p-1.5 w-full sm:w-auto sm:min-w-[260px]"
        >
          <Button
            type="button"
            role="tab"
            aria-selected={mode === 'photo'}
            variant={mode === 'photo' ? 'default' : 'ghost'}
            onClick={() => setMode('photo')}
            className="min-h-12 rounded-xl font-bold text-sm"
          >
            <Camera className="mr-1.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('ScanTabs.photo')}</span>
          </Button>
          <Button
            type="button"
            role="tab"
            aria-selected={mode === 'text'}
            variant={mode === 'text' ? 'default' : 'ghost'}
            onClick={() => setMode('text')}
            className="min-h-12 rounded-xl font-bold text-sm"
          >
            <Search className="mr-1.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('ScanTabs.text')}</span>
          </Button>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <Globe className="h-4 w-4 text-muted-foreground shrink-0" aria-hidden="true" />
          <Select value={countryCode} onValueChange={handleCountryChange}>
            <SelectTrigger
              className="w-[210px] min-h-12 rounded-2xl bg-card"
              aria-label={t('UnifiedScan.countryAria')}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SUPPORTED_COUNTRIES.map((c) => (
                <SelectItem key={c.code} value={c.code}>
                  {c.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Main Capture / Search Card */}
      <Card className="rounded-3xl border-border/70 shadow-sm">
        <CardContent className={compact ? 'p-4 space-y-4' : 'p-5 sm:p-6 space-y-5'}>
          {mode === 'photo' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runPhotoAnalysis();
              }}
              className="space-y-4"
            >
              <FileUploader
                onFileSelect={handleFileSelect}
                onDataUrlSelect={handleDataUrlReady}
                previewUrl={previewUrl}
                disabled={isAnalyzing || isProcessingFile}
              />

              {isProcessingFile && (
                <Button disabled className="w-full min-h-12 rounded-2xl font-bold">
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden="true" />
                  {t('UnifiedScan.processingImage')}
                </Button>
              )}

              {previewUrl && !isProcessingFile && (
                <Button
                  type="submit"
                  disabled={isAnalyzing}
                  className="w-full min-h-12 rounded-2xl text-base font-extrabold"
                >
                  {isAnalyzing ? (
                    <>
                      <Sparkles className="mr-2 h-5 w-5 motion-safe:animate-pulse" aria-hidden="true" />
                      {t('ScanForm.analyzingButton')}
                    </>
                  ) : (
                    <>
                      <Camera className="mr-2 h-5 w-5" aria-hidden="true" />
                      {t('UnifiedScan.analyzePhotoButton')}
                    </>
                  )}
                </Button>
              )}

              {!previewUrl && !isProcessingFile && (
                <p className="text-center text-sm text-muted-foreground">
                  {t('UnifiedScan.photoHelper')}
                </p>
              )}
            </form>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runTextAnalysis();
              }}
              className="space-y-4"
              noValidate
            >
              <div className="space-y-2">
                <label
                  htmlFor="unified-food-search"
                  className="block text-sm font-bold text-foreground"
                >
                  {t('ManualEntryForm.foodNameLabel')}
                </label>
                <p id="unified-food-search-hint" className="text-xs text-muted-foreground">
                  {t('UnifiedScan.textHelper')}
                </p>
                <Input
                  id="unified-food-search"
                  type="search"
                  value={foodQuery}
                  onChange={(e) => {
                    setFoodQuery(e.target.value);
                    if (textValidationError) setTextValidationError(null);
                  }}
                  aria-describedby={
                    textValidationError
                      ? 'unified-food-search-error'
                      : 'unified-food-search-hint'
                  }
                  aria-invalid={Boolean(textValidationError)}
                  placeholder={t('ManualEntryForm.foodNamePlaceholder')}
                  className="min-h-12 rounded-2xl text-base"
                  disabled={isAnalyzing}
                />
                {textValidationError && (
                  <p
                    id="unified-food-search-error"
                    role="alert"
                    className="text-sm font-semibold text-destructive"
                  >
                    {textValidationError}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                disabled={isAnalyzing}
                className="w-full min-h-12 rounded-2xl text-base font-extrabold"
              >
                {isAnalyzing ? (
                  <>
                    <Sparkles className="mr-2 h-5 w-5 motion-safe:animate-pulse" aria-hidden="true" />
                    {t('ManualEntryForm.analyzingButton')}
                  </>
                ) : (
                  <>
                    <Search className="mr-2 h-5 w-5" aria-hidden="true" />
                    {t('UnifiedScan.analyzeTextButton')}
                  </>
                )}
              </Button>
            </form>
          )}

          {/* Reopen last result pill if sheet was dismissed */}
          {result && !sheetOpen && !isAnalyzing && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setSheetOpen(true)}
              className="w-full min-h-12 rounded-2xl font-bold"
            >
              {t('UnifiedScan.reopenResultButton', { name: result.data.foodItem })}
            </Button>
          )}
        </CardContent>
      </Card>

      <FirstMealConfetti active={showConfetti} onDone={() => setShowConfetti(false)} />

      {/* Draggable bottom sheet for loading, error, and full nutritional result */}
      <ResultSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        isLoading={isAnalyzing}
        errorMessage={errorMessage}
        onRetry={handleRetry}
        imageUrl={lastAction === 'photo' ? previewUrl : null}
        result={result}
        hasAdvancedPortions={advancedPortions}
        isPhotoFlow={lastAction === 'photo'}
        isRecalculating={isRecalculating}
        onRecalculate={lastAction === 'photo' && advancedPortions ? handleRecalculate : undefined}
        onSave={handleSaveMeal}
        onDiscard={() => setSheetOpen(false)}
      />
    </div>
  );
}
