'use client';

import { useState, useEffect } from 'react';
import { Sparkles, Scale, Loader2, Globe } from 'lucide-react';
import {
  detectDefaultCountryCode,
  estimatePortionsApi,
  saveCountryCode,
  SUPPORTED_COUNTRIES,
} from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FileUploader } from './file-uploader';
import { PortionResultCard } from './portion-result-card';
import { Skeleton } from './ui/skeleton';
import { fileToDataUri } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/context/language-context';
import { Alert, AlertDescription, AlertTitle } from './ui/alert';
import { useAnalysisCache } from '@/hooks/use-analysis-cache';
import type { PortionAnalysis } from '@/lib/types';

export function PortionEstimatorForm() {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [resultData, setResultData] = useState<PortionAnalysis | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [countryCode, setCountryCode] = useState('HN');
  const { saveToCache } = useAnalysisCache();
  const { toast } = useToast();
  const { t, locale } = useLanguage();

  useEffect(() => {
    setCountryCode(detectDefaultCountryCode());
  }, []);

  const handleCountryChange = (code: string) => {
    setCountryCode(code);
    saveCountryCode(code);
  };

  const handleDataUrlReady = (dataUri: string) => {
    setPreviewUrl(dataUri);
    setResultData(null);
    setErrorMessage(null);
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

    setIsProcessing(true);
    setPreviewUrl(null);
    setResultData(null);
    setErrorMessage(null);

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
      setIsProcessing(false);
    }
  };

  const handleEstimate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewUrl || isPending) return;

    setIsPending(true);
    setErrorMessage(null);
    setResultData(null);

    try {
      const res = await estimatePortionsApi({
        image: previewUrl,
        countryCode,
        locale: locale === 'en' ? 'en' : 'es',
      });

      if (res.error || !res.data) {
        const msgKey = res.error || 'Actions.unexpectedError';
        setErrorMessage(msgKey);
        toast({
          variant: 'destructive',
          title: t('ScanForm.analysisFailedTitle'),
          description: t(msgKey),
        });
      } else {
        setResultData(res.data);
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
      }
    } finally {
      setIsPending(false);
    }
  };

  const showSubmit = previewUrl && !isPending && !isProcessing;

  return (
    <div className="space-y-8">
      <Card className="border-border/50">
        <CardContent className="pt-6">
          <form onSubmit={handleEstimate} className="space-y-6">
            <div className="flex items-center justify-end gap-2">
              <Globe className="h-4 w-4 text-muted-foreground" />
              <Select value={countryCode} onValueChange={handleCountryChange}>
                <SelectTrigger className="w-[210px] min-h-11" aria-label="Country table">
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

            <FileUploader
              onFileSelect={handleFileSelect}
              onDataUrlSelect={handleDataUrlReady}
              previewUrl={previewUrl}
              disabled={isPending || isProcessing}
            />

            {errorMessage && (
              <Alert variant="destructive">
                <AlertTitle>{t('ScanForm.errorTitle')}</AlertTitle>
                <AlertDescription>{t(errorMessage)}</AlertDescription>
              </Alert>
            )}

            {isProcessing && (
              <Button disabled className="w-full min-h-12 bg-muted text-muted-foreground">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                {locale === 'es' ? 'Procesando imagen...' : 'Processing image...'}
              </Button>
            )}

            {showSubmit && (
              <Button
                type="submit"
                className="w-full bg-primary hover:bg-primary/90 font-bold tracking-wider uppercase min-h-12"
              >
                <Scale className="mr-2 h-5 w-5" />
                {t('PortionEstimator.analyzeButton')}
              </Button>
            )}

            {isPending && (
              <div className="space-y-4">
                <Button disabled className="w-full min-h-12">
                  <Sparkles className="mr-2 h-5 w-5 animate-spin" />
                  {t('PortionEstimator.analyzingButton')}
                </Button>
                <div className="space-y-2 animate-pulse">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-3/4" />
                </div>
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      {resultData && (
        <PortionResultCard
          result={resultData}
          originalImage={previewUrl}
          countryCode={countryCode}
        />
      )}
    </div>
  );
}
