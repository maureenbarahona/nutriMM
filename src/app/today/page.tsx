'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { isSameDay, parseISO, subDays } from 'date-fns';
import { ArrowRight, Camera, Sparkles } from 'lucide-react';
import { useFoodLog } from '@/hooks/use-food-log';
import { useUserProfile } from '@/hooks/use-user-profile';
import { useLanguage } from '@/context/language-context';
import { useToast } from '@/hooks/use-toast';
import {
  calculateDailyScore,
  calculateDayTotals,
  calculateStreakDays,
  selectGuaraHabitTip,
} from '@/lib/score';
import { CalorieRing } from '@/components/calorie-ring';
import { MacroBar } from '@/components/macro-bar';
import { StreakChip } from '@/components/streak-chip';
import { ScoreBadge } from '@/components/score-badge';
import { MealCard } from '@/components/meal-card';
import { EmptyState } from '@/components/empty-state';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { FoodLogItem } from '@/lib/types';

export default function TodayPage() {
  const { log, repeatFoodItem, removeFoodItem, isLoaded } = useFoodLog();
  const { profile, dailyGoals, isLoaded: profileLoaded } = useUserProfile();
  const { t } = useLanguage();
  const { toast } = useToast();
  const [dayOffset, setDayOffset] = useState<0 | 1>(0); // 0 = today, 1 = yesterday

  const selectedDate = useMemo(
    () => (dayOffset === 0 ? new Date() : subDays(new Date(), 1)),
    [dayOffset]
  );

  const dayItems = useMemo(
    () => (isLoaded ? log.filter((item) => isSameDay(parseISO(item.createdAt), selectedDate)) : []),
    [log, isLoaded, selectedDate]
  );

  const totals = useMemo(() => calculateDayTotals(dayItems), [dayItems]);
  const scoreResult = useMemo(
    () => calculateDailyScore(dayItems, dailyGoals),
    [dayItems, dailyGoals]
  );
  const streakDays = useMemo(() => (isLoaded ? calculateStreakDays(log) : 0), [log, isLoaded]);
  const tipKey = useMemo(() => selectGuaraHabitTip(dayItems, totals), [dayItems, totals]);

  const handleRepeat = (item: FoodLogItem) => {
    repeatFoodItem(item);
    setDayOffset(0);
    toast({
      title: t('TodayPage.repeatedToastTitle'),
      description: t('TodayPage.repeatedToastDescription', { name: item.name }),
    });
  };

  const handleRemove = (id: string) => {
    removeFoodItem(id);
    toast({
      title: t('FoodLog.removedToastTitle'),
      description: t('FoodLog.removedToastDescription'),
    });
  };

  if (!isLoaded) {
    return (
      <div className="container mx-auto max-w-2xl px-4 py-6 space-y-5">
        <Skeleton className="h-10 w-48 rounded-xl" />
        <Skeleton className="h-72 w-full rounded-2xl" />
        <Skeleton className="h-36 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-2xl px-4 py-6 space-y-5">
      {/* 1. Greeting + Streak + Minimal Yesterday/Today selector */}
      <header className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-foreground">
            {dayOffset === 0 ? t('TodayPage.greeting') : t('TodayPage.yesterdayTitle')}
          </h1>
          <StreakChip days={streakDays} />
        </div>

        <div
          role="group"
          aria-label={t('TodayPage.dateSelectorAria')}
          className="inline-grid w-full max-w-[240px] grid-cols-2 gap-1.5 rounded-2xl bg-muted p-1"
        >
          <Button
            type="button"
            variant={dayOffset === 1 ? 'default' : 'ghost'}
            onClick={() => setDayOffset(1)}
            className="min-h-11 rounded-xl font-bold text-sm"
          >
            {t('TodayPage.yesterday')}
          </Button>
          <Button
            type="button"
            variant={dayOffset === 0 ? 'default' : 'ghost'}
            onClick={() => setDayOffset(0)}
            className="min-h-11 rounded-xl font-bold text-sm"
          >
            {t('HistoryPage.today')}
          </Button>
        </div>
      </header>

      {/* Optional gentle prompt to personalize plan if onboarding not completed */}
      {profileLoaded && !profile && (
        <Link
          href="/onboarding"
          className="flex min-h-12 items-center justify-between gap-3 rounded-2xl border border-primary/25 bg-primary-soft/40 px-4 py-3 text-sm font-bold text-foreground transition-colors hover:bg-primary-soft/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span>{t('TodayPage.personalizePlanPrompt')}</span>
          <ArrowRight className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
        </Link>
      )}

      {/* 2. Calorie Ring */}
      <CalorieRing consumed={totals.calories} goal={dailyGoals.calories} />

      {/* 3. Macros (Protein, Carbs, Fat) + Fiber */}
      <Card className="rounded-2xl border-border shadow-sm">
        <CardContent className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <MacroBar
              label={t('TodayPage.protein')}
              value={totals.protein}
              goal={dailyGoals.protein}
              barClassName="bg-primary"
            />
            <MacroBar
              label={t('TodayPage.carbs')}
              value={totals.carbs}
              goal={dailyGoals.carbs}
              barClassName="bg-accent"
            />
            <MacroBar
              label={t('TodayPage.fat')}
              value={totals.fat}
              goal={dailyGoals.fat}
              barClassName="bg-guara"
            />
          </div>
          <div className="pt-2 border-t border-border">
            <MacroBar
              label={t('TodayPage.fiber')}
              value={totals.fiber}
              goal={dailyGoals.fiber}
              barClassName="bg-ig-low"
            />
          </div>
        </CardContent>
      </Card>

      {/* 4. Daily Score Badge */}
      <ScoreBadge result={scoreResult} />

      {/* 5. Meals of the day OR Warm Empty State */}
      <section aria-label={t('TodayPage.mealsSectionTitle')} className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-lg font-extrabold text-foreground">
            {t('TodayPage.mealsSectionTitle')}
          </h2>
          <span className="text-xs font-bold text-muted-foreground tabular-nums">
            {t('TodayPage.mealsLogged', { count: dayItems.length })}
          </span>
        </div>

        {dayItems.length === 0 ? (
          <EmptyState
            icon={<Camera className="h-8 w-8 text-primary" aria-hidden="true" />}
            title={t('TodayPage.emptyTitle')}
            description={t('TodayPage.emptyDescription')}
            ctaLabel={t('TodayPage.ctaScan')}
            ctaHref="/scan"
          />
        ) : (
          <div className="space-y-2.5">
            {dayItems.map((item) => (
              <MealCard
                key={item.id}
                item={item}
                onRepeat={handleRepeat}
                onRemove={handleRemove}
              />
            ))}
          </div>
        )}
      </section>

      {/* 6. Guara one-line habit message (never guilt or deficit) */}
      <div className="flex items-center gap-3 rounded-2xl bg-primary-soft/60 px-4 py-3.5 text-sm font-semibold text-foreground">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-guara/15 text-guara">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
        </div>
        <p className="leading-snug">{t(`GuaraTips.${tipKey}`)}</p>
      </div>
    </div>
  );
}
