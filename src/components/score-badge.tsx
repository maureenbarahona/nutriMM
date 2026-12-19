'use client';

import { Award, ChevronRight, Info } from 'lucide-react';
import { useLanguage } from '@/context/language-context';
import type { DailyScoreResult } from '@/lib/score';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface ScoreBadgeProps {
  result: DailyScoreResult;
}

export function ScoreBadge({ result }: ScoreBadgeProps) {
  const { t } = useLanguage();

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 min-h-[56px] text-left shadow-sm transition-colors hover:bg-secondary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-foreground">
              <Award className="h-5 w-5 text-primary" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-foreground">
                {t('Score.title')}
              </p>
              <p className="text-xs text-muted-foreground truncate">
                {t('Score.tapForDetails')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-2xl font-extrabold text-primary tabular-nums">
              {result.score}
            </span>
            <span className="text-xs font-bold text-muted-foreground">/100</span>
            <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </div>
        </button>
      </DialogTrigger>

      <DialogContent className="rounded-2xl max-w-md">
        <DialogHeader>
          <DialogTitle className="font-headline text-xl font-extrabold flex items-center gap-2">
            <Award className="h-5 w-5 text-primary" aria-hidden="true" />
            {t('Score.dialogTitle', { score: result.score })}
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed">
            {t('Score.dialogDescription')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2">
          {result.criteria.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between gap-3 rounded-xl bg-secondary/60 px-3.5 py-2.5 text-sm"
            >
              <div className="min-w-0">
                <p className="font-bold text-foreground">{t(`Score.criteria.${c.id}`)}</p>
                <p className="text-xs text-muted-foreground">
                  {c.included
                    ? t(`Score.hints.${c.id}`)
                    : t('Score.notEvaluated')}
                </p>
              </div>
              <span className="font-extrabold text-foreground tabular-nums shrink-0">
                {c.included ? `${c.earned.toFixed(0)}/${c.normalizedWeight.toFixed(0)}` : '—'}
              </span>
            </div>
          ))}

          {result.reweighted && (
            <div className="flex items-start gap-2 rounded-xl bg-muted p-3 text-xs text-muted-foreground">
              <Info className="h-4 w-4 shrink-0 mt-0.5 text-primary" aria-hidden="true" />
              <p>{t('Score.reweightedNote')}</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
