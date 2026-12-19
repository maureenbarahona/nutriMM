'use client';

import { HistoryClientPage } from '@/components/history-client-page';
import { WeeklyProgressCharts } from '@/components/weekly-progress-charts';
import { useLanguage } from '@/context/language-context';
import { useUserProfile } from '@/hooks/use-user-profile';

export default function ProgressPage() {
  const { t } = useLanguage();
  const { dailyGoals } = useUserProfile();

  return (
    <div className="container mx-auto max-w-5xl px-4 py-6 space-y-6">
      <header className="space-y-1">
        <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-foreground">
          {t('ProgressPage.title')}
        </h1>
        <p className="text-base text-muted-foreground">{t('ProgressPage.subtitle')}</p>
      </header>
      <WeeklyProgressCharts goals={dailyGoals} />
      <HistoryClientPage />
    </div>
  );
}
