'use client';

import Link from 'next/link';
import { isSameDay, parseISO } from 'date-fns';
import { Camera, TrendingUp, Sun } from 'lucide-react';
import { useFoodLog } from '@/hooks/use-food-log';
import { useLanguage } from '@/context/language-context';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { DailySummary } from '@/components/daily-summary';

export default function TodayPage() {
  const { log, isLoaded } = useFoodLog();
  const { t } = useLanguage();

  const today = new Date();
  const todayLog = isLoaded
    ? log.filter((item) => isSameDay(parseISO(item.createdAt), today))
    : [];

  return (
    <div className="container mx-auto max-w-3xl px-4 py-6 space-y-6">
      <header className="space-y-1">
        <div className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3.5 py-1 text-sm font-bold text-foreground">
          <Sun className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>{t('TodayPage.mealsLogged', { count: todayLog.length })}</span>
        </div>
        <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-foreground pt-1">
          {t('TodayPage.greeting')}
        </h1>
        <p className="text-base text-muted-foreground">{t('TodayPage.subtitle')}</p>
      </header>

      {todayLog.length === 0 ? (
        <Card className="rounded-2xl border-border shadow-sm">
          <CardHeader className="text-center space-y-2 pb-2">
            <CardTitle className="text-xl font-extrabold text-foreground">
              {t('TodayPage.emptyTitle')}
            </CardTitle>
            <CardDescription className="text-base">
              {t('TodayPage.emptyDescription')}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col sm:flex-row gap-3 pt-4">
            <Button asChild className="w-full min-h-12 rounded-2xl text-base font-bold">
              <Link href="/scan">
                <Camera className="mr-2 h-5 w-5" aria-hidden="true" />
                {t('TodayPage.ctaScan')}
              </Link>
            </Button>
            <Button asChild variant="secondary" className="w-full min-h-12 rounded-2xl text-base font-bold">
              <Link href="/progress">
                <TrendingUp className="mr-2 h-5 w-5" aria-hidden="true" />
                {t('TodayPage.ctaProgress')}
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          <DailySummary todayLog={todayLog} />
          <div className="flex gap-3">
            <Button asChild className="flex-1 min-h-12 rounded-2xl text-base font-bold">
              <Link href="/scan">
                <Camera className="mr-2 h-5 w-5" aria-hidden="true" />
                {t('Navigation.scan')}
              </Link>
            </Button>
            <Button asChild variant="secondary" className="flex-1 min-h-12 rounded-2xl text-base font-bold">
              <Link href="/progress">
                <TrendingUp className="mr-2 h-5 w-5" aria-hidden="true" />
                {t('TodayPage.ctaProgress')}
              </Link>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
