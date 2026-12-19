'use client';

import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

interface OptionCardProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  selected: boolean;
  disabled?: boolean;
  disabledNote?: string;
  onClick: () => void;
  className?: string;
}

export function OptionCard({
  title,
  description,
  icon,
  selected,
  disabled = false,
  disabledNote,
  onClick,
  className,
}: OptionCardProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        'w-full min-h-[68px] rounded-2xl border-2 p-4 text-left transition-colors flex items-center gap-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        selected
          ? 'border-primary bg-primary-soft/35 text-foreground shadow-sm'
          : 'border-border bg-card text-foreground hover:border-primary/45',
        disabled && 'opacity-60 cursor-not-allowed hover:border-border bg-muted/40',
        className
      )}
    >
      {icon && (
        <div
          className={cn(
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
            selected ? 'bg-primary text-primary-foreground' : 'bg-muted text-primary'
          )}
          aria-hidden="true"
        >
          {icon}
        </div>
      )}

      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="font-headline text-base font-extrabold leading-snug text-foreground">
          {title}
        </p>
        {description && (
          <p className="text-sm text-muted-foreground leading-snug">{description}</p>
        )}
        {disabled && disabledNote && (
          <p className="text-xs font-semibold text-foreground/80 pt-1">{disabledNote}</p>
        )}
      </div>

      <div
        className={cn(
          'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
          selected
            ? 'border-primary bg-primary text-primary-foreground'
            : 'border-muted-foreground/30 bg-transparent'
        )}
        aria-hidden="true"
      >
        {selected && <Check className="h-4 w-4" />}
      </div>
    </button>
  );
}
