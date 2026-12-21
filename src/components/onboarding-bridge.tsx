'use client';

import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bot,
  Building2,
  CheckCircle2,
  Clock,
  Code2,
  Database,
  Pill,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '@/context/language-context';
import {
  computeAdherenceCurve,
  PRO_PRICE_BY_REGION,
  type DeterministicDiagnosticScore,
  type DiagnosticAnswers,
} from '@/lib/onboarding-diagnostic';
import type { PersonalizedPlan } from '@/lib/profile';
import { Mascot } from '@/components/mascot';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

interface OnboardingBridgeProps {
  answers: DiagnosticAnswers;
  score: DeterministicDiagnosticScore;
  plan: PersonalizedPlan;
  onStartFree: () => void;
}

export function OnboardingBridge({
  answers,
  score,
  plan,
  onStartFree,
}: OnboardingBridgeProps) {
  const { t, locale } = useLanguage();
  const [plansOpen, setPlansOpen] = useState(false);

  const curve = computeAdherenceCurve(score.readiness_score);
  const toPoints = (arr: number[]) =>
    arr.map((v, i) => `${56 + i * 72},${154 - v * 1.25}`).join(' ');

  const riskLocalized = t(`Onboarding.risk_${score.interference_risk_level}`);
  const isHighRisk = score.interference_risk_level === 'high';
  const regionalPrice = PRO_PRICE_BY_REGION[answers.country];
  const regionalLabel =
    locale === 'en' ? regionalPrice.regionLabelEn : regionalPrice.regionLabelEs;
  const regionalAnnual =
    locale === 'en' ? regionalPrice.annualNoteEn : regionalPrice.annualNoteEs;

  const activeRuleLabels = score.cima_rules_active.map((rule) =>
    t(`Onboarding.med_${rule}`)
  );

  const payloadPreview = JSON.stringify(
    {
      answers,
      score: {
        country_code: score.country_code,
        table_ref: score.table_ref,
        readiness_score: score.readiness_score,
        interference_risk: score.interference_risk,
        estimated_window_weeks: score.estimated_window_weeks,
        paywall_variant: score.paywall_variant,
        cima_rules_active: score.cima_rules_active,
      },
      daily_plan: {
        bmi: plan.bmi,
        calories: plan.dailyGoals.calories,
        protein_g: plan.dailyGoals.protein,
        carbs_g: plan.dailyGoals.carbs,
        fat_g: plan.dailyGoals.fat,
        fiber_g: plan.dailyGoals.fiber,
      },
    },
    null,
    2
  );

  return (
    <section className="space-y-6">
      <Card className="rounded-3xl border-border/80 bg-card shadow-sm overflow-hidden">
        <CardContent className="p-5 sm:p-7 space-y-6">
          {/* Header & Badges */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-extrabold uppercase tracking-wider text-primary">
                {t('Onboarding.bridgeEyebrow')}
              </p>
              <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-foreground leading-tight">
                {t('Onboarding.bridgeTitle')}
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 text-xs font-extrabold text-primary">
                <Database className="h-3.5 w-3.5" aria-hidden="true" />
                {score.table_ref}
              </span>
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold',
                  isHighRisk
                    ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                    : 'bg-primary/15 text-primary'
                )}
              >
                {isHighRisk && <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />}
                {t('Onboarding.bridgeRiskBadge', { risk: riskLocalized })}
              </span>
            </div>
          </div>

          {/* Companion Greeting Banner */}
          <div className="flex items-center gap-3 rounded-2xl border border-primary/20 bg-primary/8 px-4 py-3">
            <Mascot estado="contenta" size="sm" />
            <p className="font-headline text-sm sm:text-base font-extrabold text-foreground leading-snug">
              {t('Onboarding.bridgeCompanionLine', {
                name: answers.companion_name,
              })}
            </p>
          </div>

          {/* 3 Primary KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <article className="rounded-2xl border border-border bg-muted/40 p-4 space-y-1">
              <span className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                <Activity className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                {t('Onboarding.kpiReadiness')}
              </span>
              <strong className="block font-headline text-2xl font-extrabold tabular-nums text-foreground">
                {score.readiness_score}/100
              </strong>
            </article>

            <article className="rounded-2xl border border-border bg-muted/40 p-4 space-y-1">
              <span className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                {t('Onboarding.kpiRisk')}
              </span>
              <strong
                className={cn(
                  'block font-headline text-2xl font-extrabold',
                  isHighRisk
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-foreground'
                )}
              >
                {riskLocalized}
              </strong>
            </article>

            <article className="rounded-2xl border border-border bg-muted/40 p-4 space-y-1">
              <span className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                <Clock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                {t('Onboarding.kpiWindow')}
              </span>
              <strong className="block font-headline text-2xl font-extrabold tabular-nums text-foreground">
                {t('Onboarding.windowWeeksValue', {
                  min: score.weeks_min,
                  max: score.weeks_max,
                })}
              </strong>
            </article>
          </div>

          {/* Deterministic Daily Plan Summary (Mifflin-St Jeor + Safety Floors) */}
          <div className="rounded-2xl border border-primary/25 bg-primary/5 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-primary">
                {t('Onboarding.dailyTargetLabel')} · {score.table_ref}
              </span>
              <span className="text-xs font-bold text-muted-foreground tabular-nums">
                {t('Onboarding.bmiSummaryLabel')}: {plan.bmi}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-xl bg-card/80 border border-border/60 p-3">
                <p className="text-[11px] font-bold text-muted-foreground">kcal / día</p>
                <p className="font-headline text-xl font-extrabold tabular-nums text-foreground">
                  {plan.dailyGoals.calories}
                </p>
              </div>
              <div className="rounded-xl bg-card/80 border border-border/60 p-3">
                <p className="text-[11px] font-bold text-muted-foreground">
                  {t('TodayPage.protein')}
                </p>
                <p className="font-headline text-xl font-extrabold tabular-nums text-foreground">
                  {plan.dailyGoals.protein} g
                </p>
              </div>
              <div className="rounded-xl bg-card/80 border border-border/60 p-3">
                <p className="text-[11px] font-bold text-muted-foreground">
                  {t('TodayPage.carbs')}
                </p>
                <p className="font-headline text-xl font-extrabold tabular-nums text-foreground">
                  {plan.dailyGoals.carbs} g
                </p>
              </div>
              <div className="rounded-xl bg-card/80 border border-border/60 p-3">
                <p className="text-[11px] font-bold text-muted-foreground">
                  {t('TodayPage.fat')}
                </p>
                <p className="font-headline text-xl font-extrabold tabular-nums text-foreground">
                  {plan.dailyGoals.fat} g
                </p>
              </div>
            </div>
            {plan.floorApplied && (
              <p className="text-xs font-semibold text-foreground/85">
                {t('Onboarding.calorieFloorApplied')}
              </p>
            )}
          </div>

          {/* 3 Impact Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <article className="rounded-2xl border border-border bg-card p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-primary">
                <Database className="h-4 w-4 shrink-0" aria-hidden="true" />
                <h2 className="font-headline text-sm font-extrabold text-foreground">
                  {t('Onboarding.impactTableTitle')}
                </h2>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {t('Onboarding.impactTableBody', { table: score.table_ref })}
              </p>
            </article>

            <article className="rounded-2xl border border-border bg-card p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-primary">
                <Pill className="h-4 w-4 shrink-0" aria-hidden="true" />
                <h2 className="font-headline text-sm font-extrabold text-foreground">
                  {t('Onboarding.impactCimaTitle')}
                </h2>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {activeRuleLabels.length > 0
                  ? t('Onboarding.impactCimaActive', {
                      rules: activeRuleLabels.join(', '),
                    })
                  : t('Onboarding.impactCimaEmpty')}
              </p>
            </article>

            <article className="rounded-2xl border border-border bg-card p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-primary">
                <Bot className="h-4 w-4 shrink-0" aria-hidden="true" />
                <h2 className="font-headline text-sm font-extrabold text-foreground">
                  {t('Onboarding.impactMorfeoTitle')}
                </h2>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {t('Onboarding.impactMorfeoBody', { min: answers.commitment_min })}
              </p>
            </article>
          </div>

          {/* Projected 8-Week Adherence Chart */}
          <div className="rounded-2xl border border-border bg-muted/30 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="font-headline text-sm font-extrabold text-foreground">
                  {t('Onboarding.chartTitle')}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t('Onboarding.chartSubtitle')}
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-bold text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-0.5 w-4 border-t-2 border-dashed border-muted-foreground" />
                  {t('Onboarding.chartLegendBase')}
                </span>
                <span className="inline-flex items-center gap-1.5 text-foreground">
                  <span className="h-1 w-4 rounded-full bg-primary" />
                  {t('Onboarding.chartLegendGuided')}
                </span>
              </div>
            </div>

            <svg
              viewBox="0 0 600 185"
              className="w-full h-auto"
              role="img"
              aria-label={t('Onboarding.chartAria')}
            >
              {/* Horizontal subtle reference lines */}
              {[25, 50, 75, 100].map((val) => {
                const y = 154 - val * 1.25;
                return (
                  <g key={val}>
                    <line
                      x1="44"
                      x2="576"
                      y1={y}
                      y2={y}
                      className="stroke-border"
                      strokeWidth="1"
                    />
                    <text
                      x="36"
                      y={y + 4}
                      textAnchor="end"
                      className="fill-muted-foreground text-[10px] font-semibold"
                    >
                      {val}%
                    </text>
                  </g>
                );
              })}

              {/* Baseline dashed curve */}
              <polyline
                fill="none"
                className="stroke-muted-foreground/70"
                strokeWidth="3"
                strokeDasharray="6 6"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={toPoints(curve.baseline)}
              />

              {/* Guided solid curve */}
              <polyline
                fill="none"
                className="stroke-primary"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={toPoints(curve.guided)}
              />

              {/* Data points & week labels */}
              {curve.guided.map((v, i) => {
                const x = 56 + i * 72;
                const y = 154 - v * 1.25;
                return (
                  <g key={i}>
                    <circle
                      cx={x}
                      cy={y}
                      r="4"
                      className="fill-primary stroke-card"
                      strokeWidth="2"
                    />
                    <text
                      x={x}
                      y="176"
                      textAnchor="middle"
                      className="fill-muted-foreground text-[11px] font-bold"
                    >
                      S{i + 1}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Disclaimer */}
          <p className="rounded-2xl border border-border/70 bg-muted/50 px-4 py-3 text-xs text-muted-foreground leading-relaxed">
            {t('Onboarding.bridgeDisclaimer')}
          </p>

          {/* Primary & Free CTAs */}
          <div className="flex flex-col sm:flex-row gap-3">
            <Button
              type="button"
              onClick={() => setPlansOpen(true)}
              className="flex-1 min-h-12 rounded-2xl text-base font-extrabold"
            >
              <Sparkles className="mr-2 h-4 w-4" aria-hidden="true" />
              <span>{t('Onboarding.bridgePrimaryCta')}</span>
              <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={onStartFree}
              className="flex-1 min-h-12 rounded-2xl text-base font-bold"
            >
              {t('Onboarding.bridgeFreeCta')}
            </Button>
          </div>

          {/* Deterministic JSON Payload (collapsible) */}
          <details className="rounded-2xl border border-border bg-muted/30 p-3.5 group">
            <summary className="flex cursor-pointer items-center gap-2 text-xs font-extrabold text-muted-foreground hover:text-foreground list-none">
              <Code2 className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
              <span>{t('Onboarding.bridgePayloadSummary')}</span>
            </summary>
            <pre className="mt-3 max-h-64 overflow-auto rounded-xl bg-zinc-950 p-3.5 text-xs text-emerald-200 leading-relaxed">
              {payloadPreview}
            </pre>
          </details>
        </CardContent>
      </Card>

      {/* Vista 4: 3-Tier Regional Plans Modal */}
      <Dialog open={plansOpen} onOpenChange={setPlansOpen}>
        <DialogContent className="max-w-2xl max-h-[90dvh] overflow-y-auto rounded-3xl">
          <DialogHeader className="text-left space-y-1.5">
            <DialogTitle className="font-headline text-xl sm:text-2xl font-extrabold text-foreground">
              {t('Onboarding.plansModalTitle')}
            </DialogTitle>
            <DialogDescription className="text-xs sm:text-sm font-semibold text-muted-foreground">
              {t('Onboarding.plansModalMeta', {
                variant: score.paywall_variant,
                table: score.table_ref,
                score: score.readiness_score,
              })}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-1">
            {/* Tier 1: Free */}
            <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-headline text-base font-extrabold text-foreground">
                    {t('Onboarding.tierFreeName')}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {t('Onboarding.tierFreeAudience')}
                  </p>
                </div>
                <span className="font-headline text-lg font-extrabold text-primary">
                  {t('Onboarding.tierFreePrice')}
                </span>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {t('Onboarding.tierFreeDesc')}
              </p>
            </div>

            {/* Tier 2: Pro / Longevity (Highlighted + Regionalized Price) */}
            <div className="rounded-2xl border-2 border-primary bg-primary/5 p-4 space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-extrabold text-primary-foreground">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    {t('Onboarding.tierRecommended')}
                  </span>
                  <h3 className="font-headline text-base font-extrabold text-foreground pt-1">
                    {t('Onboarding.tierProName')}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {t('Onboarding.tierProAudience')}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-bold text-primary">
                    {t('Onboarding.tierProRegionalLabel', { region: regionalLabel })}
                  </p>
                  <p className="font-headline text-lg font-extrabold text-foreground">
                    {regionalPrice.monthly}
                  </p>
                  {regionalAnnual && (
                    <p className="text-xs font-bold text-muted-foreground">
                      {regionalAnnual}
                    </p>
                  )}
                </div>
              </div>
              <p className="text-sm text-foreground/90 leading-relaxed">
                {t('Onboarding.tierProDesc')}
              </p>
            </div>

            {/* Tier 3: Clinical B2B2C */}
            <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-1.5 font-headline text-base font-extrabold text-foreground">
                    <Building2 className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                    {t('Onboarding.tierClinicName')}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {t('Onboarding.tierClinicAudience')}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-headline text-base font-extrabold text-foreground">
                    {t('Onboarding.tierClinicPrice')}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {t('Onboarding.tierClinicPriceSub')}
                  </p>
                </div>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {t('Onboarding.tierClinicDesc')}
              </p>
            </div>

            <p className="flex items-start gap-2 rounded-xl bg-muted/60 px-3.5 py-2.5 text-xs text-muted-foreground">
              <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
              <span>{t('Onboarding.plansPreviewNote')}</span>
            </p>
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPlansOpen(false)}
              className="min-h-12 rounded-2xl font-bold"
            >
              {t('Onboarding.plansCloseCta')}
            </Button>
            <Button
              type="button"
              onClick={() => {
                setPlansOpen(false);
                onStartFree();
              }}
              className="min-h-12 rounded-2xl font-extrabold"
            >
              {t('Onboarding.plansStartFreeCta')}
              <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
