'use client';

import Image from 'next/image';
import { format, parseISO } from 'date-fns';
import { RotateCcw, Trash2, Utensils } from 'lucide-react';
import type { FoodLogItem } from '@/lib/types';
import { getItemCalories } from '@/lib/score';
import { useLanguage } from '@/context/language-context';
import { Button } from '@/components/ui/button';
import { GlycemicBadge } from '@/components/glycemic-badge';
import { NutrientTable } from '@/components/nutrient-table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface MealCardProps {
  item: FoodLogItem;
  onRepeat: (item: FoodLogItem) => void;
  onRemove: (id: string) => void;
}

export function MealCard({ item, onRepeat, onRemove }: MealCardProps) {
  const { t } = useLanguage();
  const kcal = getItemCalories(item);
  const timeLabel = format(parseISO(item.createdAt), 'p');

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm">
      <Dialog>
        <DialogTrigger asChild>
          <button
            type="button"
            className="flex flex-1 items-center gap-3 min-w-0 min-h-12 rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-primary-soft/50 text-foreground">
              {item.thumbnail ? (
                <Image
                  src={item.thumbnail}
                  alt={item.name}
                  fill
                  unoptimized
                  sizes="56px"
                  className="object-cover"
                />
              ) : (
                <Utensils className="h-6 w-6 text-primary" aria-hidden="true" />
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <p className="truncate text-base font-extrabold text-foreground">
                {item.name}
              </p>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground tabular-nums">
                <span className="font-bold text-foreground">{kcal} kcal</span>
                <span>·</span>
                <span>{item.quantity} g</span>
                <span>·</span>
                <span>{timeLabel}</span>
              </div>
              {item.glycemicIndex && <GlycemicBadge glycemicIndex={item.glycemicIndex} />}
            </div>
          </button>
        </DialogTrigger>

        <DialogContent className="rounded-2xl max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-headline text-xl font-extrabold text-foreground">
              {item.name}
            </DialogTitle>
            <DialogDescription className="tabular-nums">
              {item.quantity} g · {kcal} kcal · {timeLabel}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            {item.glycemicIndex && (
              <GlycemicBadge glycemicIndex={item.glycemicIndex} showValue />
            )}
            <NutrientTable nutrients={item.nutrients} />
            <Button
              type="button"
              variant="ghost"
              onClick={() => onRemove(item.id)}
              className="w-full min-h-12 rounded-xl text-destructive hover:text-destructive"
            >
              <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
              {t('HistoryList.deleteButton')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => onRepeat(item)}
        aria-label={t('TodayPage.repeatMealAria', { name: item.name })}
        className="min-h-12 min-w-12 rounded-xl px-3 font-bold shrink-0"
      >
        <RotateCcw className="h-4 w-4 sm:mr-1.5" aria-hidden="true" />
        <span className="hidden sm:inline">{t('TodayPage.repeat')}</span>
      </Button>
    </div>
  );
}
