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
        'w-full min-h-[68px] overflow-hidden rounded-2xl border-2 px-4 py-3.5 text-left transition-all flex items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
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
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors',
            selected ? 'bg-primary text-primary-foreground' : 'bg-muted text-primary'
          )}
          aria-hidden="true"
        >
          {icon}
        </div>
      )}

      <div className="min-w-0 flex-1 space-y-0.5 pr-1">
        <p className="font-headline text-base font-extrabold leading-snug text-foreground break-words">
          {title}
        </p>
        {description && (
          <p className="text-sm text-muted-foreground leading-snug break-words">{description}</p>
        )}
        {disabled && disabledNote && (
          <p className="text-xs font-semibold text-foreground/80 pt-1 break-words">
            {disabledNote}
          </p>
        )}
      </div>

      <div
        className={cn(
          'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
          selected
            ? 'border-primary bg-primary text-primary-foreground'
            : 'border-muted-foreground/30 bg-transparent'
        )}
        aria-hidden="true"
      >
        {selected && <Check className="h-3.5 w-3.5" />}
      </div>
    </button>
  );
}
