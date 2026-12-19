'use client';
import { useState } from 'react';
import { calculateDailySummary, type DailyNutrientSummary } from '@shared/nutrition-math';
import type { FoodLogItem } from '@/lib/types';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { TrendingUp } from 'lucide-react';
import { Progress } from './ui/progress';
import { useLanguage } from '@/context/language-context';

interface DailySummaryProps {
  todayLog: FoodLogItem[];
}

export function DailySummary({ todayLog }: DailySummaryProps) {
  const [summary, setSummary] = useState<DailyNutrientSummary[] | null>(null);
  const { t } = useLanguage();

  const handleGenerateSummary = () => {
    if (todayLog.length === 0) return;
    setSummary(calculateDailySummary(todayLog));
  };

  const hasLog = todayLog.length > 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="h-6 w-6 text-primary" />
          {t('DailySummary.title')}
        </CardTitle>
        <CardDescription>{t('DailySummary.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        {summary ? (
          <div className="space-y-4">
            {summary.map((item) => (
              <div key={item.nutrient}>
                <div className="flex justify-between items-baseline mb-1">
                  <p className="text-sm font-medium">{item.nutrient}</p>
                  <p className="text-sm text-muted-foreground tabular-nums">
                    {item.dailyIntake.toFixed(1)} / {item.recommendedValue}{' '}
                    {item.nutrient === 'Calories' ? 'kcal' : 'g'}
                  </p>
                </div>
                <Progress value={Math.min(item.percentageOfDailyValue, 100)} className="h-2" />
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center text-muted-foreground py-8">
            <p>{hasLog ? t('DailySummary.hasLog') : t('DailySummary.noLog')}</p>
          </div>
        )}
      </CardContent>
      {hasLog && (
        <CardContent>
          <Button onClick={handleGenerateSummary} className="w-full min-h-12">
            {t('DailySummary.generateButton')}
          </Button>
        </CardContent>
      )}
    </Card>
  );
}
