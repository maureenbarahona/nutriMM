'use client';

import { cn } from '@/lib/utils';

interface MacroBarProps {
  label: string;
  value: number;
  goal: number;
  unit?: string;
  barClassName?: string;
}

export function MacroBar({
  label,
  value,
  goal,
  unit = 'g',
  barClassName = 'bg-primary',
}: MacroBarProps) {
  const safeGoal = Math.max(1, goal);
  const pct = Math.min(100, Math.round((value / safeGoal) * 100));

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-bold text-foreground">{label}</span>
        <span className="text-muted-foreground font-semibold tabular-nums">
          <strong className="text-foreground">{value.toFixed(0)}</strong> / {goal} {unit}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={Math.round(value)}
        aria-valuemin={0}
        aria-valuemax={goal}
        className="h-2.5 w-full overflow-hidden rounded-full bg-secondary"
      >
        <div
          className={cn('h-full rounded-full transition-[width] duration-500 ease-out', barClassName)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
