'use client';

import { CheckCircle2, MinusCircle, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/context/language-context';
import type { GlycemicIndexInfo } from '@/lib/types';

interface GlycemicBadgeProps {
  glycemicIndex: GlycemicIndexInfo;
  showValue?: boolean;
  className?: string;
}

/**
 * Accessible GI indicator — never relies on color alone (distinct icon + text label).
 */
export function GlycemicBadge({
  glycemicIndex,
  showValue = false,
  className,
}: GlycemicBadgeProps) {
  const { t } = useLanguage();
  const { category, value } = glycemicIndex;

  const config = {
    low: {
      Icon: CheckCircle2,
      label: t('PortionResultCard.gi_low'),
      style: 'bg-ig-low/15 text-foreground border-ig-low/40',
      iconStyle: 'text-ig-low',
    },
    medium: {
      Icon: MinusCircle,
      label: t('PortionResultCard.gi_medium'),
      style: 'bg-ig-mid/20 text-foreground border-ig-mid/50',
      iconStyle: 'text-ig-mid',
    },
    high: {
      Icon: AlertTriangle,
      label: t('PortionResultCard.gi_high'),
      style: 'bg-ig-high/15 text-foreground border-ig-high/40',
      iconStyle: 'text-ig-high',
    },
  }[category];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold tabular-nums',
        config.style,
        className
      )}
    >
      <config.Icon className={cn('h-3.5 w-3.5 shrink-0', config.iconStyle)} aria-hidden="true" />
      <span>
        {t('TodayPage.giShort')} {config.label}
        {showValue ? ` (${Math.round(value)})` : ''}
      </span>
    </span>
  );
}
