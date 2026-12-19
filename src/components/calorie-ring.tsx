'use client';

import { cn } from '@/lib/utils';
import { useLanguage } from '@/context/language-context';

interface CalorieRingProps {
  consumed: number;
  goal: number;
  className?: string;
}

export function CalorieRing({ consumed, goal, className }: CalorieRingProps) {
  const { t } = useLanguage();
  const safeGoal = Math.max(1, goal);
  const ratio = consumed / safeGoal;
  const isOver = consumed > safeGoal;
  const remaining = Math.max(0, safeGoal - consumed);
  const excess = Math.max(0, consumed - safeGoal);

  const size = 216;
  const strokeWidth = 16;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(1, Math.max(0, ratio));
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl bg-card border border-border p-6 shadow-sm',
        className
      )}
    >
      <div className="relative flex items-center justify-center">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
          role="img"
          aria-label={
            isOver
              ? t('TodayPage.ringAriaOver', { excess, consumed, goal: safeGoal })
              : t('TodayPage.ringAriaRemaining', { remaining, consumed, goal: safeGoal })
          }
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="hsl(var(--primary-soft) / 0.45)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={isOver ? 'hsl(var(--accent))' : 'hsl(var(--primary))'}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-[stroke-dashoffset,stroke] duration-500 ease-out"
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
          <span className="text-[42px] leading-none font-extrabold text-foreground tabular-nums">
            {isOver ? `+${excess}` : remaining}
          </span>
          <span className="mt-1.5 text-sm font-bold text-muted-foreground">
            {isOver ? t('TodayPage.kcalOver') : t('TodayPage.kcalRemaining')}
          </span>
        </div>
      </div>

      <div className="mt-5 grid w-full max-w-xs grid-cols-2 gap-3 text-center">
        <div className="rounded-xl bg-secondary/70 px-3 py-2.5">
          <p className="text-xs font-semibold text-muted-foreground">
            {t('TodayPage.consumed')}
          </p>
          <p className="text-lg font-extrabold text-foreground tabular-nums">
            {consumed} <span className="text-xs font-semibold text-muted-foreground">kcal</span>
          </p>
        </div>
        <div className="rounded-xl bg-secondary/70 px-3 py-2.5">
          <p className="text-xs font-semibold text-muted-foreground">
            {t('TodayPage.goal')}
          </p>
          <p className="text-lg font-extrabold text-foreground tabular-nums">
            {safeGoal} <span className="text-xs font-semibold text-muted-foreground">kcal</span>
          </p>
        </div>
      </div>
    </div>
  );
}
