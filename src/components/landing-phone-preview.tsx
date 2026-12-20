'use client';

import { useState } from 'react';
import {
  Clock,
  Database,
  Flame,
  Pill,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Mascot, type MascotState } from '@/components/mascot';
import { useLanguage } from '@/context/language-context';
import { cn } from '@/lib/utils';

type MealId = '1' | '2' | '3';

interface MealPreset {
  id: MealId;
  mascotState: MascotState;
  scoreNum: number;
  hasCimaCaution: boolean;
}

const MEAL_PRESETS: MealPreset[] = [
  { id: '1', mascotState: 'comiendo', scoreNum: 89, hasCimaCaution: true },
  { id: '2', mascotState: 'contenta', scoreNum: 92, hasCimaCaution: false },
  { id: '3', mascotState: 'contenta', scoreNum: 95, hasCimaCaution: false },
];

/**
 * Interactive BitePal × Pulso hero phone preview starring Guara.
 * Visitors can switch between 3 regional dishes (INCAP, SMAE, USDA) to see
 * Guara's live guilt-free feedback, Longevity Score ring, deterministic macros,
 * and AEMPS CIMA timing radar in action.
 */
export function LandingPhonePreview() {
  const { t } = useLanguage();
  const [selectedId, setSelectedId] = useState<MealId>('1');

  const active = MEAL_PRESETS.find((m) => m.id === selectedId) ?? MEAL_PRESETS[0];
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - active.scoreNum / 100);

  return (
    <div className="relative mx-auto w-full max-w-[390px]">
      {/* Soft warm ambient glow behind the phone */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 rounded-[3rem] bg-gradient-to-br from-primary/20 via-accent/15 to-transparent blur-2xl"
      />

      {/* Desktop floating badges (BitePal streak + Pulso CIMA radar) */}
      <div className="hidden sm:flex items-center gap-2.5 absolute -left-8 top-10 z-20 rounded-2xl border border-border bg-card/95 backdrop-blur-md px-3.5 py-2.5 shadow-lg">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/25 text-accent-foreground">
          <Flame className="h-4 w-4 text-primary" aria-hidden="true" />
        </span>
        <div className="leading-tight">
          <p className="text-[11px] font-bold text-muted-foreground">
            {t('LandingPage.floatStreakLabel')}
          </p>
          <p className="font-headline text-sm font-extrabold text-foreground">
            {t('LandingPage.floatStreakValue')}
          </p>
        </div>
      </div>

      <div className="hidden sm:flex items-center gap-2.5 absolute -right-7 bottom-12 z-20 rounded-2xl border border-border bg-card/95 backdrop-blur-md px-3.5 py-2.5 shadow-lg">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-primary">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="leading-tight">
          <p className="text-[11px] font-bold text-muted-foreground">
            {t('LandingPage.floatCimaLabel')}
          </p>
          <p className="font-headline text-sm font-extrabold text-primary">
            {t('LandingPage.floatCimaValue')}
          </p>
        </div>
      </div>

      {/* Phone Frame */}
      <div className="relative z-10 rounded-[2.4rem] border-[6px] border-foreground/12 bg-card p-4 sm:p-5 shadow-2xl space-y-4">
        {/* Top notch bar */}
        <div className="flex items-center justify-between gap-2 pb-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-2.5 w-2.5 rounded-full bg-primary" aria-hidden="true" />
            <span className="font-headline text-xs font-extrabold text-foreground">
              {t('LandingPage.phoneHeaderGreeting')}
            </span>
          </div>
          <span className="h-1.5 w-14 rounded-full bg-muted" aria-hidden="true" />
          <span className="inline-flex items-center gap-1 rounded-full bg-primary/12 px-2 py-0.5 text-[11px] font-extrabold text-primary tabular-nums">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            {t(`LandingPage.phoneMeal${active.id}Gi`)}
          </span>
        </div>

        {/* Interactive Meal Switcher Pills */}
        <div
          role="tablist"
          aria-label={t('LandingPage.phoneMealTabsAria')}
          className="grid grid-cols-3 gap-1.5 rounded-2xl bg-muted/70 p-1"
        >
          {MEAL_PRESETS.map((preset) => {
            const isSelected = preset.id === active.id;
            return (
              <button
                key={preset.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedId(preset.id)}
                className={cn(
                  'min-h-10 rounded-xl px-2 py-1.5 text-[11px] font-extrabold transition-all',
                  isSelected
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {t(`LandingPage.phoneMeal${preset.id}Tab`)}
              </button>
            );
          })}
        </div>

        {/* BitePal-style Guara Companion Bubble */}
        <div className="flex items-center gap-3 rounded-2xl border border-primary/20 bg-primary/8 p-3">
          <Mascot estado={active.mascotState} size="md" className="h-16 w-16" />
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-xs font-extrabold text-primary">Guara</p>
            <p className="text-xs sm:text-[13px] font-semibold text-foreground leading-snug">
              {t(`LandingPage.phoneMeal${active.id}Guara`)}
            </p>
          </div>
        </div>

        {/* Pulso-style Meal Telemetry + Longevity Ring */}
        <div className="rounded-2xl border border-border bg-background/70 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/12 px-2.5 py-0.5 text-[10px] font-extrabold text-primary">
                <Database className="h-3 w-3" aria-hidden="true" />
                {t(`LandingPage.phoneMeal${active.id}Source`)}
              </span>
              <p className="font-headline text-sm font-extrabold text-foreground leading-snug">
                {t(`LandingPage.phoneMeal${active.id}Name`)}
              </p>
              <p className="text-xs font-extrabold text-primary tabular-nums">
                {t(`LandingPage.phoneMeal${active.id}Kcal`)}
              </p>
            </div>

            {/* Circular Longevity Ring */}
            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
              <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90" aria-hidden="true">
                <circle
                  cx="32"
                  cy="32"
                  r={radius}
                  fill="none"
                  className="stroke-muted"
                  strokeWidth="6"
                />
                <circle
                  cx="32"
                  cy="32"
                  r={radius}
                  fill="none"
                  className="stroke-primary transition-[stroke-dashoffset] duration-500 motion-reduce:transition-none"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                <span className="font-headline text-sm font-extrabold tabular-nums text-foreground">
                  {t(`LandingPage.phoneMeal${active.id}Score`)}
                </span>
                <span className="text-[9px] font-bold text-muted-foreground">
                  {t('LandingPage.phoneLongevityLabel')}
                </span>
              </div>
            </div>
          </div>

          {/* 3 Macro Micro-Chips */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-card border border-border/70 px-2.5 py-2 text-center">
              <p className="text-xs font-extrabold tabular-nums text-foreground">
                {t(`LandingPage.phoneMeal${active.id}Protein`)}
              </p>
            </div>
            <div className="rounded-xl bg-card border border-border/70 px-2.5 py-2 text-center">
              <p className="text-xs font-extrabold tabular-nums text-foreground">
                {t(`LandingPage.phoneMeal${active.id}Carbs`)}
              </p>
            </div>
            <div className="rounded-xl bg-card border border-border/70 px-2.5 py-2 text-center">
              <p className="text-xs font-extrabold tabular-nums text-foreground">
                {t(`LandingPage.phoneMeal${active.id}Fiber`)}
              </p>
            </div>
          </div>

          {/* AEMPS CIMA Timing Banner */}
          <div
            className={cn(
              'flex items-start gap-2 rounded-xl px-3 py-2 text-[11px] font-semibold leading-snug',
              active.hasCimaCaution
                ? 'bg-amber-500/15 text-amber-900 dark:text-amber-200 border border-amber-500/30'
                : 'bg-primary/10 text-foreground border border-primary/20'
            )}
          >
            {active.hasCimaCaution ? (
              <Pill className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-700 dark:text-amber-300" aria-hidden="true" />
            ) : (
              <Clock className="h-3.5 w-3.5 shrink-0 mt-0.5 text-primary" aria-hidden="true" />
            )}
            <span>{t(`LandingPage.phoneMeal${active.id}Cima`)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
