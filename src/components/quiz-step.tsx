'use client';

import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface QuizStepProps {
  title: string;
  subtitle?: string;
  feedback?: ReactNode;
  children: ReactNode;
  primaryLabel?: string;
  primaryDisabled?: boolean;
  onPrimary?: () => void;
  skipLabel?: string;
  onSkip?: () => void;
  className?: string;
}

export function QuizStep({
  title,
  subtitle,
  feedback,
  children,
  primaryLabel,
  primaryDisabled = false,
  onPrimary,
  skipLabel,
  onSkip,
  className,
}: QuizStepProps) {
  return (
    <section className={cn('space-y-6', className)}>
      <header className="space-y-2">
        <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-foreground leading-tight">
          {title}
        </h1>
        {subtitle && (
          <p className="text-base text-muted-foreground leading-relaxed">{subtitle}</p>
        )}
      </header>

      <div className="space-y-4">{children}</div>

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-primary/25 bg-primary-soft/45 px-4 py-3 text-sm font-semibold text-foreground"
        >
          {feedback}
        </div>
      )}

      {(onPrimary || onSkip) && (
        <div className="flex flex-col gap-2.5 pt-2">
          {onPrimary && primaryLabel && (
            <Button
              type="button"
              disabled={primaryDisabled}
              onClick={onPrimary}
              className="w-full min-h-12 rounded-2xl text-base font-extrabold"
            >
              <span>{primaryLabel}</span>
              <ArrowRight className="ml-2 h-5 w-5" aria-hidden="true" />
            </Button>
          )}
          {onSkip && skipLabel && (
            <Button
              type="button"
              variant="ghost"
              onClick={onSkip}
              className="w-full min-h-12 rounded-2xl text-sm font-bold text-muted-foreground"
            >
              {skipLabel}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
