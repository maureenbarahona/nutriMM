'use client';

import { useState, useEffect } from 'react';
import { Camera, Sparkles, Loader2, Globe } from 'lucide-react';
import {
  analyzeImageApi,
  detectDefaultCountryCode,
  saveCountryCode,
  SUPPORTED_COUNTRIES,
} from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FileUploader } from './file-uploader';
import { NutritionResultCard } from './nutrition-result-card';
import { Skeleton } from './ui/skeleton';
import { fileToDataUri } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { Alert, AlertDescription, AlertTitle } from './ui/alert';
import { useLanguage } from '@/context/language-context';
import { useAnalysisCache } from '@/hooks/use-analysis-cache';
import type { FoodAnalysis } from '@/lib/types';

export function ScanForm() {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisData, setAnalysisData] = useState<FoodAnalysis | null>(null);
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
    setAnalysisData(null);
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
    setAnalysisData(null);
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

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewUrl || isAnalyzing) return;

    setIsAnalyzing(true);
    setErrorMessage(null);
    setAnalysisData(null);

    try {
      const result = await analyzeImageApi({
        image: previewUrl,
        countryCode,
        locale: locale === 'en' ? 'en' : 'es',
      });

      if (result.error || !result.data) {
        const msgKey = result.error || 'Actions.analysisError';
        setErrorMessage(msgKey);
        toast({
          variant: 'destructive',
          title: t('ScanForm.analysisFailedTitle'),
          description: t(msgKey),
        });
      } else {
        setAnalysisData(result.data);
        if (result.data.foodItem) {
          saveToCache(result.data.foodItem, result.data);
        }
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <>
      <Card>
        <CardContent className="pt-6">
          <form onSubmit={handleAnalyze} className="space-y-6">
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
              disabled={isAnalyzing || isProcessing}
            />

            {isProcessing && (
              <Button disabled className="w-full min-h-12">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {locale === 'es' ? 'Procesando...' : 'Processing...'}
              </Button>
            )}

            {previewUrl && !isProcessing && (
              <Button type="submit" disabled={isAnalyzing} className="w-full min-h-12">
                {isAnalyzing ? (
                  <>
                    <Sparkles className="mr-2 h-4 w-4 animate-spin" />
                    {t('ScanForm.analyzingButton')}
                  </>
                ) : (
                  <>
                    <Camera className="mr-2 h-4 w-4" />
                    {t('ScanForm.analyzeButton')}
                  </>
                )}
              </Button>
            )}

            {isAnalyzing && (
              <div className="space-y-4 animate-pulse">
                <Skeleton className="h-8 w-1/2" />
                <Skeleton className="h-6 w-1/3" />
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 pt-2">
                  <Skeleton className="h-24 rounded-lg" />
                  <Skeleton className="h-24 rounded-lg" />
                  <Skeleton className="h-24 rounded-lg" />
                </div>
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      {errorMessage && (
        <Alert variant="destructive" className="mt-6">
          <AlertTitle>{t('ScanForm.errorTitle')}</AlertTitle>
          <AlertDescription>{t(errorMessage)}</AlertDescription>
        </Alert>
      )}

      {analysisData && (
        <div className="mt-6">
          <NutritionResultCard analysis={analysisData} />
        </div>
      )}
    </>
  );
}
