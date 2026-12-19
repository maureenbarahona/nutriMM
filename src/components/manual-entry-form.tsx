'use client';

import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useLanguage } from '@/context/language-context';
import { useToast } from '@/hooks/use-toast';
import { useState, useEffect } from 'react';
import {
  analyzeTextApi,
  detectDefaultCountryCode,
  saveCountryCode,
  SUPPORTED_COUNTRIES,
} from '@/lib/api';
import { Brain, Sparkles, Database, Globe } from 'lucide-react';
import type { FoodAnalysis } from '@/lib/types';
import { NutritionResultCard } from './nutrition-result-card';
import { useAnalysisCache } from '@/hooks/use-analysis-cache';

const manualEntrySchema = z.object({
  name: z.string().min(2, 'Food name must be at least 2 characters.'),
});

type ManualEntryValues = z.infer<typeof manualEntrySchema>;

export function ManualEntryForm() {
  const { t, locale } = useLanguage();
  const { toast } = useToast();
  const { getFromCache, saveToCache } = useAnalysisCache();
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<FoodAnalysis | null>(null);
  const [countryCode, setCountryCode] = useState('HN');

  useEffect(() => {
    setCountryCode(detectDefaultCountryCode());
  }, []);

  const handleCountryChange = (code: string) => {
    setCountryCode(code);
    saveCountryCode(code);
  };

  const form = useForm<ManualEntryValues>({
    resolver: zodResolver(manualEntrySchema),
    defaultValues: {
      name: '',
    },
  });

  async function onSubmit(values: ManualEntryValues) {
    const foodName = values.name.trim();

    const cached = getFromCache(foodName);
    if (cached) {
      setAnalysisResult(cached);
      toast({
        title: locale === 'es' ? 'Datos recuperados' : 'Data retrieved',
        description:
          locale === 'es'
            ? `Usando información guardada localmente para: ${foodName}`
            : `Using locally saved information for: ${foodName}`,
      });
      return;
    }

    setIsAnalyzing(true);
    setAnalysisResult(null);
    try {
      const result = await analyzeTextApi({
        foodName,
        countryCode,
        locale: locale === 'en' ? 'en' : 'es',
      });

      if (result.error || !result.data) {
        toast({
          variant: 'destructive',
          title: t('ScanForm.analysisFailedTitle'),
          description: t(result.error || 'Actions.textAnalysisError'),
        });
      } else {
        setAnalysisResult(result.data);
        saveToCache(foodName, result.data);
      }
    } catch (error) {
      console.error('Analyze Text Error:', error);
      toast({
        variant: 'destructive',
        title: t('ScanForm.analysisFailedTitle'),
        description: t('Actions.unexpectedError'),
      });
    } finally {
      setIsAnalyzing(false);
    }
  }

  return (
    <>
      <Card className="max-w-2xl mx-auto">
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <CardTitle>{t('ManualEntryForm.title')}</CardTitle>
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-muted-foreground" />
            <Select value={countryCode} onValueChange={handleCountryChange}>
              <SelectTrigger className="w-[180px] min-h-11" aria-label="Country table">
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
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('ManualEntryForm.foodNameLabel')}</FormLabel>
                    <FormControl>
                      <Input
                        className="min-h-12"
                        placeholder={t('ManualEntryForm.foodNamePlaceholder')}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" className="w-full min-h-12" disabled={isAnalyzing}>
                {isAnalyzing ? (
                  <Sparkles className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Brain className="mr-2 h-4 w-4" />
                )}
                {isAnalyzing ? t('ManualEntryForm.analyzingButton') : t('ManualEntryForm.analyzeButton')}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      {analysisResult && (
        <div className="max-w-2xl mx-auto mt-8">
          {analysisResult.isFromCache && (
            <div className="mb-4 flex justify-center">
              <div className="bg-primary/10 text-primary px-4 py-1.5 rounded-full text-xs font-bold flex items-center gap-2 border border-primary/20 animate-pulse">
                <Database className="h-3 w-3" />
                {locale === 'es'
                  ? 'RESULTADO CARGADO DESDE CACHÉ LOCAL'
                  : 'RESULT LOADED FROM LOCAL CACHE'}
              </div>
            </div>
          )}
          <NutritionResultCard analysis={analysisResult} />
        </div>
      )}
    </>
  );
}
