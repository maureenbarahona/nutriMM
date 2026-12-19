'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Globe,
  Info,
  KeyRound,
  Palette,
  Ruler,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '@/context/language-context';
import { useTheme, type ThemeMode } from '@/context/theme-context';
import { useEntitlements } from '@/hooks/use-entitlements';
import { useUserProfile } from '@/hooks/use-user-profile';
import {
  detectDefaultCountryCode,
  saveCountryCode,
  SUPPORTED_COUNTRIES,
} from '@/lib/api';
import { cmToFeetInches, kgToLbs, type UnitSystem } from '@/lib/profile';
import { BMICalculator } from '@/components/bmi-calculator';
import { LanguageSwitcher } from '@/components/language-switcher';
import { TokenDialog } from '@/components/token-dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export default function ProfilePage() {
  const { t } = useLanguage();
  const { theme, setTheme } = useTheme();
  const { advancedPortions } = useEntitlements();
  const { profile, plan, dailyGoals, updateProfile } = useUserProfile();
  const [countryCode, setCountryCode] = useState('HN');
  const [showDetailedBmi, setShowDetailedBmi] = useState(false);

  useEffect(() => {
    setCountryCode(profile?.countryCode || detectDefaultCountryCode());
  }, [profile?.countryCode]);

  const handleCountryChange = (code: string) => {
    setCountryCode(code);
    saveCountryCode(code);
    if (profile) {
      updateProfile({
        ...profile,
        countryCode: code,
        updatedAt: new Date().toISOString(),
      });
    }
  };

  const handleUnitChange = (nextUnit: UnitSystem) => {
    if (!profile || profile.unitSystem === nextUnit) return;
    updateProfile({
      ...profile,
      unitSystem: nextUnit,
      updatedAt: new Date().toISOString(),
    });
  };

  const formattedHeight = profile
    ? profile.unitSystem === 'imperial'
      ? (() => {
          const { feet, inches } = cmToFeetInches(profile.heightCm);
          return `${feet}' ${inches}"`;
        })()
      : `${Math.round(profile.heightCm)} cm`
    : null;

  const formattedWeight = profile
    ? profile.unitSystem === 'imperial'
      ? `${kgToLbs(profile.weightKg)} lb`
      : `${profile.weightKg} kg`
    : null;

  return (
    <div className="container mx-auto max-w-4xl px-4 py-6 space-y-6">
      <header className="space-y-1">
        <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-foreground">
          {t('ProfilePage.title')}
        </h1>
        <p className="text-base text-muted-foreground">{t('ProfilePage.subtitle')}</p>
      </header>

      {/* Personalized Plan & BMI Summary Card */}
      <Card className="rounded-3xl border-border shadow-sm">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="font-headline text-xl font-extrabold text-foreground">
              {t('ProfilePage.planTitle')}
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              {profile && plan
                ? t(`ProfilePage.goalLabel_${plan.effectiveGoal}`)
                : t('ProfilePage.planEmptySubtitle')}
            </p>
          </div>
          <Button asChild className="min-h-12 rounded-2xl font-bold shrink-0">
            <Link href="/onboarding">
              <Sparkles className="mr-2 h-4 w-4" aria-hidden="true" />
              <span>
                {profile ? t('ProfilePage.editPlanCta') : t('ProfilePage.createPlanCta')}
              </span>
              <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="col-span-2 sm:col-span-1 rounded-2xl bg-primary-soft/50 px-3.5 py-3 text-center">
              <p className="text-xs font-bold text-foreground/80">{t('Onboarding.dailyTargetLabel')}</p>
              <p className="font-headline text-2xl font-extrabold tabular-nums text-foreground">
                {dailyGoals.calories}
              </p>
              <p className="text-xs font-semibold text-foreground/75">kcal</p>
            </div>
            {[
              { label: t('TodayPage.protein'), val: `${dailyGoals.protein} g` },
              { label: t('TodayPage.carbs'), val: `${dailyGoals.carbs} g` },
              { label: t('TodayPage.fat'), val: `${dailyGoals.fat} g` },
              { label: t('TodayPage.fiber'), val: `${dailyGoals.fiber} g` },
            ].map((m) => (
              <div
                key={m.label}
                className="rounded-2xl border border-border bg-background px-3 py-3 text-center"
              >
                <p className="text-xs font-semibold text-muted-foreground">{m.label}</p>
                <p className="font-headline text-lg font-extrabold tabular-nums text-foreground">
                  {m.val}
                </p>
              </div>
            ))}
          </div>

          {profile && plan && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-sm">
              <div className="rounded-2xl bg-muted/55 px-4 py-3 flex items-center justify-between">
                <span className="text-muted-foreground font-semibold">
                  {t('Onboarding.bmiSummaryLabel')}
                </span>
                <span className="font-extrabold tabular-nums text-foreground">
                  {plan.bmi} · {plan.bmiStatus}
                </span>
              </div>
              <div className="rounded-2xl bg-muted/55 px-4 py-3 flex items-center justify-between">
                <span className="text-muted-foreground font-semibold">
                  {t('ProfilePage.measurementsLabel')}
                </span>
                <span className="font-extrabold tabular-nums text-foreground">
                  {formattedHeight} · {formattedWeight}
                </span>
              </div>
              <div className="rounded-2xl bg-muted/55 px-4 py-3 flex items-center justify-between">
                <span className="text-muted-foreground font-semibold">
                  {t('ProfilePage.ageLabel')}
                </span>
                <span className="font-extrabold tabular-nums text-foreground">
                  {t('ProfilePage.ageYears', { age: profile.age })}
                </span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Preferences Card */}
      <Card className="rounded-3xl border-border shadow-sm">
        <CardHeader>
          <CardTitle className="font-headline text-lg font-extrabold">
            {t('ProfilePage.preferencesTitle')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-1">
            <div className="flex items-center gap-2 font-semibold text-sm">
              <Globe className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>{t('ProfilePage.countryLabel')}</span>
            </div>
            <Select value={countryCode} onValueChange={handleCountryChange}>
              <SelectTrigger
                className="w-full sm:w-[230px] min-h-12 rounded-xl"
                aria-label={t('ProfilePage.countryLabel')}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SUPPORTED_COUNTRIES.map((c) => (
                  <SelectItem key={c.code} value={c.code}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {profile && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-1">
              <div className="flex items-center gap-2 font-semibold text-sm">
                <Ruler className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>{t('ProfilePage.unitsLabel')}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(['metric', 'imperial'] as UnitSystem[]).map((unit) => (
                  <Button
                    key={unit}
                    type="button"
                    variant={profile.unitSystem === unit ? 'default' : 'secondary'}
                    onClick={() => handleUnitChange(unit)}
                    className="min-h-11 rounded-xl font-bold text-sm"
                  >
                    {unit === 'metric'
                      ? t('Onboarding.metricLabel')
                      : t('Onboarding.imperialLabel')}
                  </Button>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-1">
            <div className="flex items-center gap-2 font-semibold text-sm">
              <Palette className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>{t('Theme.label')}</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['light', 'dark', 'system'] as ThemeMode[]).map((mode) => (
                <Button
                  key={mode}
                  type="button"
                  variant={theme === mode ? 'default' : 'secondary'}
                  onClick={() => setTheme(mode)}
                  className="min-h-11 rounded-xl font-bold text-sm"
                >
                  {t(`Theme.${mode}`)}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-1">
            <span className="font-semibold text-sm">{t('LanguageSwitcher.label')}</span>
            <LanguageSwitcher />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-border">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
              <span className="font-semibold text-sm">{t('ProfilePage.accessTitle')}</span>
              <Badge variant="secondary" className="bg-primary-soft text-foreground font-bold">
                {advancedPortions ? t('ProfilePage.accessActive') : t('ProfilePage.accessBasic')}
              </Badge>
            </div>
            <TokenDialog>
              <Button type="button" variant="outline" className="min-h-12 rounded-xl font-bold">
                <KeyRound className="mr-2 h-4 w-4" aria-hidden="true" />
                {t('ProfilePage.manageToken')}
              </Button>
            </TokenDialog>
          </div>
        </CardContent>
      </Card>

      {/* Collapsible Detailed BMI & AI Indications Calculator */}
      <Card className="rounded-3xl border-border shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => setShowDetailedBmi((v) => !v)}
          aria-expanded={showDetailedBmi}
          className="flex min-h-14 w-full items-center justify-between px-6 py-4 text-left hover:bg-muted/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div>
            <p className="font-headline text-base font-extrabold text-foreground">
              {t('ProfilePage.detailedBmiTitle')}
            </p>
            <p className="text-xs text-muted-foreground">
              {t('ProfilePage.detailedBmiSubtitle')}
            </p>
          </div>
          {showDetailedBmi ? (
            <ChevronUp className="h-5 w-5 text-muted-foreground shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-5 w-5 text-muted-foreground shrink-0" aria-hidden="true" />
          )}
        </button>
        {showDetailedBmi && (
          <div className="border-t border-border p-4 sm:p-6">
            <BMICalculator />
          </div>
        )}
      </Card>

      {/* Legal & Nutritional Disclaimer */}
      <Card className="rounded-3xl border-border shadow-sm">
        <CardHeader>
          <CardTitle className="font-headline text-lg font-extrabold">
            {t('ProfilePage.legalTitle')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {[
              { href: '/about', label: t('ProfilePage.about') },
              { href: '/privacy', label: t('ProfilePage.privacy') },
              { href: '/terms', label: t('ProfilePage.terms') },
              { href: '/contact', label: t('ProfilePage.contact') },
            ].map((item) => (
              <Button
                key={item.href}
                asChild
                variant="secondary"
                className="min-h-11 rounded-xl font-semibold"
              >
                <Link href={item.href}>{item.label}</Link>
              </Button>
            ))}
          </div>
          <div className="flex items-start gap-2 rounded-2xl bg-muted p-3.5 text-sm text-muted-foreground">
            <Info className="h-4 w-4 shrink-0 mt-0.5 text-primary" aria-hidden="true" />
            <p>{t('ProfilePage.disclaimer')}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
