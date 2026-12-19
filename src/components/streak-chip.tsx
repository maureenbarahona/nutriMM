'use client';

import { Flame } from 'lucide-react';
import { useLanguage } from '@/context/language-context';

interface StreakChipProps {
  days: number;
}

export function StreakChip({ days }: StreakChipProps) {
  const { t } = useLanguage();

  return (
    <div
      className="inline-flex items-center gap-1.5 rounded-full bg-accent/25 border border-accent/40 px-3.5 py-1.5 text-sm font-extrabold text-foreground tabular-nums"
      aria-label={t('TodayPage.streakAria', { days })}
    >
      <Flame className="h-4 w-4 text-guara shrink-0" aria-hidden="true" />
      <span>{t('TodayPage.streakDays', { days })}</span>
    </div>
  );
}
