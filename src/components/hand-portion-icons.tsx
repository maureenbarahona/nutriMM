'use client';

import type { PortionReference } from '@shared/schemas';
import { useLanguage } from '@/context/language-context';
import { cn } from '@/lib/utils';

export type HandPortionType = PortionReference['type'];

interface HandPortionIconProps {
  type: HandPortionType;
  className?: string;
}

/**
 * Original minimal rounded-stroke SVG icons for the Hand Portion Model:
 * palma (palm), puño (fist), puñado (cupped handful), pulgar (thumb), punta (thumb tip).
 */
export function HandPortionIcon({ type, className }: HandPortionIconProps) {
  const baseClass = cn('h-10 w-10 text-primary', className);

  switch (type) {
    case 'palma':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={baseClass} aria-hidden="true">
          {/* Open palm outline */}
          <path
            d="M15 24V13.5a2 2 0 1 1 4 0V21m0-9.5a2 2 0 1 1 4 0V21m0-8.5a2 2 0 1 1 4 0V22m0-6.5a2 2 0 1 1 4 0V27c0 6.5-4 11-10.5 11H20c-5 0-9-3.5-9-9v-5.5a2 2 0 1 1 4 0V24Z"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="22.5" cy="29.5" r="4.5" fill="hsl(var(--primary-soft))" stroke="currentColor" strokeWidth="2" />
        </svg>
      );
    case 'puño':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={baseClass} aria-hidden="true">
          {/* Closed fist */}
          <rect
            x="10"
            y="14"
            width="28"
            height="21"
            rx="8"
            fill="hsl(var(--primary-soft) / 0.55)"
            stroke="currentColor"
            strokeWidth="2.4"
          />
          <path
            d="M17 14v8m7-8v8m7-8v8M14 25h17a4 4 0 0 1 4 4"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'puñado':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={baseClass} aria-hidden="true">
          {/* Cupped hand holding a handful */}
          <path
            d="M9 26c2 7.5 8 12 15 12s13-4.5 15-12c-3.5 1.5-8 2.5-15 2.5S12.5 27.5 9 26Z"
            fill="hsl(var(--primary-soft) / 0.55)"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <circle cx="19" cy="21" r="3" fill="hsl(var(--accent) / 0.6)" stroke="currentColor" strokeWidth="2" />
          <circle cx="26" cy="18.5" r="3.2" fill="hsl(var(--accent) / 0.6)" stroke="currentColor" strokeWidth="2" />
          <circle cx="31.5" cy="22" r="2.6" fill="hsl(var(--accent) / 0.6)" stroke="currentColor" strokeWidth="2" />
        </svg>
      );
    case 'pulgar':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={baseClass} aria-hidden="true">
          {/* Upright thumb */}
          <path
            d="M18 22V14a4.5 4.5 0 0 1 9 0v8h5.5a3.5 3.5 0 0 1 3.4 4.2l-1.5 7A6 6 0 0 1 28.5 38H18a4 4 0 0 1-4-4v-8a4 4 0 0 1 4-4Z"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect
            x="19.5"
            y="10.5"
            width="6"
            height="10.5"
            rx="3"
            fill="hsl(var(--primary-soft))"
            stroke="currentColor"
            strokeWidth="2"
          />
        </svg>
      );
    case 'punta':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={baseClass} aria-hidden="true">
          {/* Index fingertip highlight */}
          <path
            d="M19 36V16a5 5 0 0 1 10 0v20"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M19 19a5 5 0 0 1 10 0v2H19v-2Z"
            fill="hsl(var(--accent) / 0.7)"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path d="M13 36h22" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
  }
}

interface HandPortionGridProps {
  portions: PortionReference[];
  className?: string;
}

export function HandPortionGrid({ portions, className }: HandPortionGridProps) {
  const { t } = useLanguage();

  if (!portions || portions.length === 0) return null;

  return (
    <div className={cn('space-y-3', className)}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {portions.map((portion, idx) => (
          <div
            key={`${portion.type}-${idx}`}
            className="flex items-center gap-3.5 rounded-2xl border border-border bg-background/80 p-3.5"
          >
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary-soft/45">
              <HandPortionIcon type={portion.type} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2">
                <span className="text-lg font-extrabold tabular-nums text-primary">
                  ×{portion.count}
                </span>
                <span className="text-sm font-bold text-foreground">
                  {t(`PortionTypes.${portion.type}`)}
                </span>
              </div>
              <p className="text-sm text-muted-foreground leading-snug mt-0.5">
                {portion.description}
              </p>
            </div>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground leading-relaxed">
        {t('NutritionResultCard.handMethodNote')}
      </p>
    </div>
  );
}
