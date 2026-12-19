'use client';

import { Database, Sparkles, Info } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useLanguage } from '@/context/language-context';
import { cn } from '@/lib/utils';

export type SourceKind = 'INCAP' | 'USDA' | 'AI';

export function resolveSourceKind(source?: string, dataSource?: string): SourceKind {
  const normalized = `${source ?? ''} ${dataSource ?? ''}`.toUpperCase();
  if (normalized.includes('INCAP')) return 'INCAP';
  if (normalized.includes('USDA')) return 'USDA';
  return 'AI';
}

interface SourceBadgeProps {
  source?: string;
  dataSource?: string;
  isFromCache?: boolean;
  className?: string;
}

/**
 * Tappable badge indicating whether nutrition data comes from INCAP, USDA, or AI estimate.
 * Opens an accessible explanation dialog on tap (zero hover-only tooltips).
 */
export function SourceBadge({
  source,
  dataSource,
  isFromCache,
  className,
}: SourceBadgeProps) {
  const { t } = useLanguage();
  const kind = resolveSourceKind(source, dataSource);

  const label =
    kind === 'INCAP'
      ? t('SourceBadge.incapLabel')
      : kind === 'USDA'
        ? t('SourceBadge.usdaLabel')
        : t('SourceBadge.aiLabel');

  const explanation =
    kind === 'INCAP'
      ? t('SourceBadge.incapDescription')
      : kind === 'USDA'
        ? t('SourceBadge.usdaDescription')
        : t('SourceBadge.aiDescription');

  const isOfficial = kind === 'INCAP' || kind === 'USDA';

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className={cn(
            'inline-flex min-h-11 items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            isOfficial
              ? 'border-primary/25 bg-primary-soft/50 text-foreground hover:bg-primary-soft/75'
              : 'border-accent/40 bg-accent/20 text-foreground hover:bg-accent/30',
            className
          )}
          aria-label={t('SourceBadge.triggerAria', { label })}
        >
          {isOfficial ? (
            <Database className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
          ) : (
            <Sparkles className="h-4 w-4 text-foreground shrink-0" aria-hidden="true" />
          )}
          <span>{label}</span>
          <Info className="h-3.5 w-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
        </button>
      </DialogTrigger>

      <DialogContent className="rounded-3xl max-w-md">
        <DialogHeader>
          <DialogTitle className="font-headline text-xl font-extrabold">
            {t('SourceBadge.dialogTitle')}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {label}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 text-sm text-foreground leading-relaxed">
          <p>{explanation}</p>

          {(source || dataSource) && (
            <div className="rounded-2xl bg-muted/60 px-3.5 py-2.5 text-xs text-muted-foreground space-y-1">
              {dataSource && (
                <p>
                  <span className="font-bold text-foreground">{t('SourceBadge.tableField')}:</span>{' '}
                  {dataSource}
                </p>
              )}
              {source && (
                <p>
                  <span className="font-bold text-foreground">{t('SourceBadge.refField')}:</span>{' '}
                  <code className="font-mono">{source}</code>
                </p>
              )}
              {isFromCache && (
                <p className="text-primary font-semibold">{t('SourceBadge.cacheNote')}</p>
              )}
            </div>
          )}

          <p className="text-xs text-muted-foreground">{t('SourceBadge.disclaimer')}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
