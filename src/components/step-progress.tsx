'use client';

import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/context/language-context';

interface StepProgressProps {
  currentStep: number;
  totalSteps: number;
  onBack?: () => void;
  showBack?: boolean;
}

export function StepProgress({
  currentStep,
  totalSteps,
  onBack,
  showBack = true,
}: StepProgressProps) {
  const { t } = useLanguage();
  const clamped = Math.min(totalSteps, Math.max(1, currentStep));
  const pct = Math.round((clamped / totalSteps) * 100);

  return (
    <div className="flex items-center gap-3 w-full">
      {showBack && onBack ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onBack}
          aria-label={t('Onboarding.backAria')}
          className="min-h-12 min-w-12 rounded-2xl shrink-0"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </Button>
      ) : (
        <div className="w-12 shrink-0" aria-hidden="true" />
      )}

      <div className="flex-1 space-y-1.5">
        <div
          role="progressbar"
          aria-valuenow={clamped}
          aria-valuemin={1}
          aria-valuemax={totalSteps}
          aria-label={t('Onboarding.progressAria', { current: clamped, total: totalSteps })}
          className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <span className="min-w-12 text-right text-xs font-extrabold tabular-nums text-muted-foreground">
        {clamped}/{totalSteps}
      </span>
    </div>
  );
}
