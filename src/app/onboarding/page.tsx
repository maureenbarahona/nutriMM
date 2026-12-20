'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Armchair,
  Baby,
  Camera,
  Flame,
  Footprints,
  Globe,
  Heart,
  Info,
  Minus,
  Plus,
  Scale,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  User,
} from 'lucide-react';
import { Mascot } from '@/components/mascot';
import {
  detectDefaultCountryCode,
  saveCountryCode,
  SUPPORTED_COUNTRIES,
} from '@/lib/api';
import {
  canOfferWeightLossGoal,
  clearOnboardingDraft,
  cmToFeetInches,
  computeBmiValue,
  computePersonalizedPlan,
  feetInchesToCm,
  getCountryTableSource,
  getWeightLossBlockReason,
  isMinorAge,
  kgToLbs,
  lbsToKg,
  loadOnboardingDraft,
  loadUserProfile,
  saveOnboardingDraft,
  saveUserProfile,
  type ActivityLevel,
  type DietaryPreference,
  type OnboardingDraft,
  type UnitSystem,
  type UserGoal,
  type UserSex,
} from '@/lib/profile';
import { useLanguage } from '@/context/language-context';
import { StepProgress } from '@/components/step-progress';
import { QuizStep } from '@/components/quiz-step';
import { OptionCard } from '@/components/option-card';
import { PaywallScreen } from '@/components/paywall-screen';
import { UnifiedScanner } from '@/components/unified-scanner';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const PAYWALL_ENABLED = process.env.NEXT_PUBLIC_PAYWALL_ENABLED === 'true';

const DIETARY_OPTIONS: DietaryPreference[] = [
  'none',
  'vegetarian',
  'lactose_free',
  'low_sugar',
  'budget_friendly',
  'gluten_free',
];

export default function OnboardingPage() {
  const router = useRouter();
  const { t, locale } = useLanguage();

  const totalSteps = PAYWALL_ENABLED ? 9 : 8;

  const [hydrated, setHydrated] = useState(false);
  const [step, setStep] = useState(0);
  const [countryCode, setCountryCode] = useState('HN');
  const [ageStr, setAgeStr] = useState('28');
  const [sex, setSex] = useState<UserSex>('female');
  const [isPregnant, setIsPregnant] = useState(false);
  const [isBreastfeeding, setIsBreastfeeding] = useState(false);
  const [unitSystem, setUnitSystem] = useState<UnitSystem>('metric');
  const [heightCmStr, setHeightCmStr] = useState('165');
  const [weightKgStr, setWeightKgStr] = useState('65');
  const [heightFtStr, setHeightFtStr] = useState('5');
  const [heightInStr, setHeightInStr] = useState('5');
  const [weightLbStr, setWeightLbStr] = useState('143');
  const [goal, setGoal] = useState<UserGoal>('eat_better');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderate');
  const [preferences, setPreferences] = useState<DietaryPreference[]>([]);

  // Restore saved draft or existing profile on mount
  useEffect(() => {
    const draft = loadOnboardingDraft();
    const existing = loadUserProfile();
    const defaultCountry = detectDefaultCountryCode();

    if (draft) {
      setStep(Math.min(draft.step, totalSteps - 1));
      setCountryCode(draft.countryCode || defaultCountry);
      if (draft.age !== undefined) setAgeStr(String(draft.age));
      if (draft.sex) setSex(draft.sex);
      setIsPregnant(draft.isPregnant ?? false);
      setIsBreastfeeding(draft.isBreastfeeding ?? false);
      setUnitSystem(draft.unitSystem ?? 'metric');
      if (draft.heightCm) {
        setHeightCmStr(String(Math.round(draft.heightCm)));
        const imp = cmToFeetInches(draft.heightCm);
        setHeightFtStr(String(imp.feet));
        setHeightInStr(String(imp.inches));
      }
      if (draft.weightKg) {
        setWeightKgStr(String(draft.weightKg));
        setWeightLbStr(String(kgToLbs(draft.weightKg)));
      }
      if (draft.goal) setGoal(draft.goal);
      if (draft.activityLevel) setActivityLevel(draft.activityLevel);
      if (draft.preferences) setPreferences(draft.preferences);
    } else if (existing) {
      setCountryCode(existing.countryCode || defaultCountry);
      setAgeStr(String(existing.age));
      setSex(existing.sex);
      setIsPregnant(existing.isPregnant);
      setIsBreastfeeding(existing.isBreastfeeding);
      setUnitSystem(existing.unitSystem);
      setHeightCmStr(String(Math.round(existing.heightCm)));
      const imp = cmToFeetInches(existing.heightCm);
      setHeightFtStr(String(imp.feet));
      setHeightInStr(String(imp.inches));
      setWeightKgStr(String(existing.weightKg));
      setWeightLbStr(String(kgToLbs(existing.weightKg)));
      setGoal(existing.goal);
      setActivityLevel(existing.activityLevel);
      setPreferences(existing.preferences);
    } else {
      setCountryCode(defaultCountry);
    }
    setHydrated(true);
  }, [totalSteps]);

  const parsedAge = Number.parseInt(ageStr, 10);
  const ageValid = Number.isFinite(parsedAge) && parsedAge >= 1 && parsedAge <= 110;
  const ageIsMinor = ageValid && isMinorAge(parsedAge);

  const heightCm = useMemo(() => {
    if (unitSystem === 'metric') {
      const val = Number.parseFloat(heightCmStr);
      return Number.isFinite(val) ? val : 0;
    }
    const ft = Number.parseInt(heightFtStr, 10) || 0;
    const inches = Number.parseInt(heightInStr, 10) || 0;
    return feetInchesToCm(ft, inches);
  }, [unitSystem, heightCmStr, heightFtStr, heightInStr]);

  const weightKg = useMemo(() => {
    if (unitSystem === 'metric') {
      const val = Number.parseFloat(weightKgStr);
      return Number.isFinite(val) ? val : 0;
    }
    const lb = Number.parseFloat(weightLbStr);
    return Number.isFinite(lb) ? lbsToKg(lb) : 0;
  }, [unitSystem, weightKgStr, weightLbStr]);

  const measurementsValid =
    heightCm >= 100 && heightCm <= 250 && weightKg >= 30 && weightKg <= 300;

  const previewBmi = useMemo(
    () => (measurementsValid ? computeBmiValue(weightKg, heightCm) : 0),
    [measurementsValid, weightKg, heightCm]
  );

  const effectivePregnant = sex === 'female' ? isPregnant : false;
  const effectiveBreastfeeding = sex === 'female' ? isBreastfeeding : false;

  const weightLossAllowed = canOfferWeightLossGoal({
    bmi: previewBmi || undefined,
    isPregnant: effectivePregnant,
    isBreastfeeding: effectiveBreastfeeding,
  });
  const weightLossBlockReason = getWeightLossBlockReason({
    bmi: previewBmi || undefined,
    isPregnant: effectivePregnant,
    isBreastfeeding: effectiveBreastfeeding,
  });

  // Auto-downgrade goal if safety rules disallow weight loss
  useEffect(() => {
    if (!weightLossAllowed && goal === 'lose_weight') {
      setGoal('eat_better');
    }
  }, [weightLossAllowed, goal]);

  // Persist resumable onboarding draft
  useEffect(() => {
    if (!hydrated) return;
    const draft: OnboardingDraft = {
      step,
      countryCode,
      age: ageValid ? parsedAge : undefined,
      sex,
      heightCm: measurementsValid ? heightCm : undefined,
      weightKg: measurementsValid ? weightKg : undefined,
      activityLevel,
      goal,
      isPregnant: effectivePregnant,
      isBreastfeeding: effectiveBreastfeeding,
      unitSystem,
      preferences,
    };
    saveOnboardingDraft(draft);
  }, [
    hydrated,
    step,
    countryCode,
    ageValid,
    parsedAge,
    sex,
    measurementsValid,
    heightCm,
    weightKg,
    activityLevel,
    goal,
    effectivePregnant,
    effectiveBreastfeeding,
    unitSystem,
    preferences,
  ]);

  const computedPlan = useMemo(() => {
    const safeAge = ageValid && !ageIsMinor ? parsedAge : 28;
    const safeHeight = measurementsValid ? heightCm : 165;
    const safeWeight = measurementsValid ? weightKg : 65;
    return computePersonalizedPlan(
      {
        age: safeAge,
        sex,
        heightCm: safeHeight,
        weightKg: safeWeight,
        activityLevel,
        goal,
        isPregnant: effectivePregnant,
        isBreastfeeding: effectiveBreastfeeding,
      },
      locale === 'en' ? 'en' : 'es'
    );
  }, [
    ageValid,
    ageIsMinor,
    parsedAge,
    measurementsValid,
    heightCm,
    weightKg,
    sex,
    activityLevel,
    goal,
    effectivePregnant,
    effectiveBreastfeeding,
    locale,
  ]);

  const handleUnitToggle = (next: UnitSystem) => {
    if (next === unitSystem) return;
    if (next === 'imperial') {
      const imp = cmToFeetInches(heightCm || 165);
      setHeightFtStr(String(imp.feet));
      setHeightInStr(String(imp.inches));
      setWeightLbStr(String(kgToLbs(weightKg || 65)));
    } else {
      setHeightCmStr(String(Math.round(heightCm || 165)));
      setWeightKgStr(String(weightKg || 65));
    }
    setUnitSystem(next);
  };

  const togglePreference = (pref: DietaryPreference) => {
    if (pref === 'none') {
      setPreferences(['none']);
      return;
    }
    setPreferences((prev) => {
      const withoutNone = prev.filter((p) => p !== 'none');
      return withoutNone.includes(pref)
        ? withoutNone.filter((p) => p !== pref)
        : [...withoutNone, pref];
    });
  };

  const handleCountrySelect = (code: string) => {
    setCountryCode(code);
    saveCountryCode(code);
  };

  const commitProfileAndFinish = () => {
    const safeAge = ageValid && !ageIsMinor ? parsedAge : 28;
    const safeHeight = measurementsValid ? heightCm : 165;
    const safeWeight = measurementsValid ? weightKg : 65;

    saveCountryCode(countryCode);
    saveUserProfile({
      countryCode,
      age: safeAge,
      sex,
      heightCm: safeHeight,
      weightKg: safeWeight,
      activityLevel,
      goal: computedPlan.effectiveGoal,
      isPregnant: effectivePregnant,
      isBreastfeeding: effectiveBreastfeeding,
      unitSystem,
      preferences,
      onboardingCompleted: true,
      updatedAt: new Date().toISOString(),
    });
    clearOnboardingDraft();

    if (PAYWALL_ENABLED) {
      setStep(8);
    } else {
      router.push('/today');
    }
  };

  const adjustAge = (delta: number) => {
    const current = Number.isFinite(parsedAge) ? parsedAge : 28;
    const next = Math.min(110, Math.max(1, current + delta));
    setAgeStr(String(next));
  };

  const countryInfo = getCountryTableSource(countryCode);

  return (
    <div className="container mx-auto max-w-xl px-4 py-6 space-y-6">
      <StepProgress
        currentStep={step + 1}
        totalSteps={totalSteps}
        showBack={step > 0 && step < 8}
        onBack={() => setStep((s) => Math.max(0, s - 1))}
      />

      {/* Step 0: Welcome */}
      {step === 0 && (
        <QuizStep
          title={t('Onboarding.welcomeTitle')}
          subtitle={t('Onboarding.welcomeSubtitle')}
          primaryLabel={t('Onboarding.startCta')}
          onPrimary={() => setStep(1)}
        >
          <Card className="rounded-3xl border-border/70 bg-card shadow-sm">
            <CardContent className="p-6 flex flex-col items-center text-center gap-4">
              <Mascot estado="reposo" size="lg" />
              <p className="font-headline text-lg font-extrabold text-foreground">
                {t('Onboarding.welcomeGuaraLine')}
              </p>
              <div className="flex items-start gap-2.5 rounded-2xl bg-muted/65 p-3.5 text-left text-xs text-muted-foreground">
                <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                <p>{t('ProfilePage.disclaimer')}</p>
              </div>
            </CardContent>
          </Card>
        </QuizStep>
      )}

      {/* Step 1: Country & Composition Table */}
      {step === 1 && (
        <QuizStep
          title={t('Onboarding.countryTitle')}
          subtitle={t('Onboarding.countrySubtitle')}
          feedback={
            <span className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
              <span>
                {countryInfo.isLocalTable
                  ? t('Onboarding.countryFeedbackIncap', { table: countryInfo.table })
                  : t('Onboarding.countryFeedbackFallback', { table: countryInfo.table })}
              </span>
            </span>
          }
          primaryLabel={t('Onboarding.continueCta')}
          onPrimary={() => setStep(2)}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {SUPPORTED_COUNTRIES.map((c) => (
              <OptionCard
                key={c.code}
                title={c.label}
                selected={countryCode === c.code}
                onClick={() => handleCountrySelect(c.code)}
              />
            ))}
          </div>
        </QuizStep>
      )}

      {/* Step 2: Age (>=18 gate), Sex, Stage, and Physical Activity Level */}
      {step === 2 && (
        <QuizStep
          title={t('Onboarding.ageSexTitle')}
          subtitle={t('Onboarding.ageSexSubtitle')}
          primaryLabel={t('Onboarding.continueCta')}
          primaryDisabled={!ageValid || ageIsMinor}
          onPrimary={() => setStep(3)}
        >
          <Card className="rounded-3xl border-border/70 shadow-sm">
            <CardContent className="p-5 sm:p-6 space-y-6">
              {/* Age with tactile +/- steppers */}
              <div className="space-y-2.5">
                <label htmlFor="onboarding-age" className="block text-sm font-extrabold text-foreground">
                  {t('Onboarding.ageLabel')}
                </label>
                <div className="flex items-center gap-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => adjustAge(-1)}
                    aria-label={t('Onboarding.ageDecreaseAria')}
                    className="min-h-12 min-w-12 rounded-2xl shrink-0"
                  >
                    <Minus className="h-5 w-5" aria-hidden="true" />
                  </Button>
                  <div className="relative flex-1">
                    <Input
                      id="onboarding-age"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={110}
                      value={ageStr}
                      onChange={(e) => setAgeStr(e.target.value)}
                      className="min-h-12 rounded-2xl text-center text-xl font-extrabold tabular-nums pr-14"
                      aria-invalid={ageIsMinor}
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-muted-foreground"
                    >
                      {t('Onboarding.ageUnit')}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => adjustAge(1)}
                    aria-label={t('Onboarding.ageIncreaseAria')}
                    className="min-h-12 min-w-12 rounded-2xl shrink-0"
                  >
                    <Plus className="h-5 w-5" aria-hidden="true" />
                  </Button>
                </div>
              </div>

              {ageIsMinor && (
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-2xl border border-accent/50 bg-accent/20 p-4 text-sm text-foreground"
                >
                  <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5 text-foreground" aria-hidden="true" />
                  <div className="space-y-1">
                    <p className="font-extrabold">{t('Onboarding.minorBlockTitle')}</p>
                    <p className="text-muted-foreground leading-relaxed">
                      {t('Onboarding.minorBlockDescription')}
                    </p>
                  </div>
                </div>
              )}

              {/* Biological sex */}
              <div className="space-y-2.5 pt-2 border-t border-border/70">
                <p className="text-sm font-extrabold text-foreground">{t('Onboarding.sexLabel')}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <OptionCard
                    title={t('Onboarding.sexFemale')}
                    icon={<User className="h-5 w-5" />}
                    selected={sex === 'female'}
                    onClick={() => setSex('female')}
                  />
                  <OptionCard
                    title={t('Onboarding.sexMale')}
                    icon={<User className="h-5 w-5" />}
                    selected={sex === 'male'}
                    onClick={() => {
                      setSex('male');
                      setIsPregnant(false);
                      setIsBreastfeeding(false);
                    }}
                  />
                </div>
              </div>

              {/* Conditional stage (female only) */}
              {sex === 'female' && (
                <div className="space-y-2.5 pt-2 border-t border-border/70">
                  <p className="text-sm font-extrabold text-foreground">
                    {t('Onboarding.stageOptionalLabel')}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <OptionCard
                      title={t('Onboarding.stagePregnant')}
                      description={t('Onboarding.stagePregnantHint')}
                      icon={<Heart className="h-5 w-5" />}
                      selected={isPregnant}
                      onClick={() => setIsPregnant((v) => !v)}
                    />
                    <OptionCard
                      title={t('Onboarding.stageBreastfeeding')}
                      description={t('Onboarding.stageBreastfeedingHint')}
                      icon={<Baby className="h-5 w-5" />}
                      selected={isBreastfeeding}
                      onClick={() => setIsBreastfeeding((v) => !v)}
                    />
                  </div>
                </div>
              )}

              {/* Physical activity level */}
              <div className="space-y-2.5 pt-2 border-t border-border/70">
                <p className="text-sm font-extrabold text-foreground">
                  {t('Onboarding.activitySectionLabel')}
                </p>
                <div className="space-y-2.5">
                  <OptionCard
                    title={t('Onboarding.activitySedentary')}
                    description={t('Onboarding.activitySedentaryDesc')}
                    icon={<Armchair className="h-5 w-5" />}
                    selected={activityLevel === 'sedentary'}
                    onClick={() => setActivityLevel('sedentary')}
                  />
                  <OptionCard
                    title={t('Onboarding.activityModerate')}
                    description={t('Onboarding.activityModerateDesc')}
                    icon={<Footprints className="h-5 w-5" />}
                    selected={activityLevel === 'moderate'}
                    onClick={() => setActivityLevel('moderate')}
                  />
                  <OptionCard
                    title={t('Onboarding.activityActive')}
                    description={t('Onboarding.activityActiveDesc')}
                    icon={<Flame className="h-5 w-5" />}
                    selected={activityLevel === 'active'}
                    onClick={() => setActivityLevel('active')}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </QuizStep>
      )}

      {/* Step 3: Height & Weight with Metric / Imperial selector */}
      {step === 3 && (
        <QuizStep
          title={t('Onboarding.measurementsTitle')}
          subtitle={t('Onboarding.measurementsSubtitle')}
          feedback={
            measurementsValid ? (
              <span>
                {t('Onboarding.bmiPreview', {
                  bmi: previewBmi,
                })}
              </span>
            ) : undefined
          }
          primaryLabel={t('Onboarding.continueCta')}
          primaryDisabled={!measurementsValid}
          onPrimary={() => setStep(4)}
        >
          <Card className="rounded-3xl border-border/70">
            <CardContent className="p-5 space-y-5">
              <div
                role="group"
                aria-label={t('Onboarding.unitsAria')}
                className="grid grid-cols-2 gap-2 rounded-2xl bg-muted p-1.5"
              >
                <Button
                  type="button"
                  variant={unitSystem === 'metric' ? 'default' : 'ghost'}
                  onClick={() => handleUnitToggle('metric')}
                  className="min-h-11 rounded-xl font-bold text-sm"
                >
                  {t('Onboarding.metricLabel')}
                </Button>
                <Button
                  type="button"
                  variant={unitSystem === 'imperial' ? 'default' : 'ghost'}
                  onClick={() => handleUnitToggle('imperial')}
                  className="min-h-11 rounded-xl font-bold text-sm"
                >
                  {t('Onboarding.imperialLabel')}
                </Button>
              </div>

              {unitSystem === 'metric' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label htmlFor="onboarding-height-cm" className="block text-sm font-bold text-foreground">
                      {t('Onboarding.heightCmLabel')}
                    </label>
                    <Input
                      id="onboarding-height-cm"
                      type="number"
                      inputMode="decimal"
                      min={100}
                      max={250}
                      value={heightCmStr}
                      onChange={(e) => setHeightCmStr(e.target.value)}
                      className="min-h-12 rounded-2xl text-lg font-bold tabular-nums"
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="onboarding-weight-kg" className="block text-sm font-bold text-foreground">
                      {t('Onboarding.weightKgLabel')}
                    </label>
                    <Input
                      id="onboarding-weight-kg"
                      type="number"
                      inputMode="decimal"
                      min={30}
                      max={300}
                      value={weightKgStr}
                      onChange={(e) => setWeightKgStr(e.target.value)}
                      className="min-h-12 rounded-2xl text-lg font-bold tabular-nums"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <label htmlFor="onboarding-height-ft" className="block text-sm font-bold text-foreground">
                        {t('Onboarding.heightFtLabel')}
                      </label>
                      <Input
                        id="onboarding-height-ft"
                        type="number"
                        inputMode="numeric"
                        min={3}
                        max={8}
                        value={heightFtStr}
                        onChange={(e) => setHeightFtStr(e.target.value)}
                        className="min-h-12 rounded-2xl text-lg font-bold tabular-nums"
                      />
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="onboarding-height-in" className="block text-sm font-bold text-foreground">
                        {t('Onboarding.heightInLabel')}
                      </label>
                      <Input
                        id="onboarding-height-in"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={11}
                        value={heightInStr}
                        onChange={(e) => setHeightInStr(e.target.value)}
                        className="min-h-12 rounded-2xl text-lg font-bold tabular-nums"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="onboarding-weight-lb" className="block text-sm font-bold text-foreground">
                      {t('Onboarding.weightLbLabel')}
                    </label>
                    <Input
                      id="onboarding-weight-lb"
                      type="number"
                      inputMode="decimal"
                      min={66}
                      max={660}
                      value={weightLbStr}
                      onChange={(e) => setWeightLbStr(e.target.value)}
                      className="min-h-12 rounded-2xl text-lg font-bold tabular-nums"
                    />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </QuizStep>
      )}

      {/* Step 4: Goal (filtered by safety rules) */}
      {step === 4 && (
        <QuizStep
          title={t('Onboarding.goalTitle')}
          subtitle={t('Onboarding.goalSubtitle')}
          feedback={
            weightLossBlockReason ? (
              <span>{t(`Onboarding.weightLossBlocked_${weightLossBlockReason}`)}</span>
            ) : undefined
          }
          primaryLabel={t('Onboarding.continueCta')}
          onPrimary={() => setStep(5)}
        >
          <div className="space-y-3">
            <OptionCard
              title={t('Onboarding.goalEatBetter')}
              description={t('Onboarding.goalEatBetterDesc')}
              icon={<Heart className="h-5 w-5" />}
              selected={goal === 'eat_better'}
              onClick={() => setGoal('eat_better')}
            />
            <OptionCard
              title={t('Onboarding.goalMaintain')}
              description={t('Onboarding.goalMaintainDesc')}
              icon={<Scale className="h-5 w-5" />}
              selected={goal === 'maintain'}
              onClick={() => setGoal('maintain')}
            />
            <OptionCard
              title={t('Onboarding.goalLose')}
              description={t('Onboarding.goalLoseDesc')}
              icon={<TrendingDown className="h-5 w-5" />}
              selected={goal === 'lose_weight'}
              disabled={!weightLossAllowed}
              disabledNote={
                weightLossBlockReason
                  ? t(`Onboarding.weightLossBlocked_${weightLossBlockReason}`)
                  : undefined
              }
              onClick={() => {
                if (weightLossAllowed) setGoal('lose_weight');
              }}
            />
            <OptionCard
              title={t('Onboarding.goalGain')}
              description={t('Onboarding.goalGainDesc')}
              icon={<TrendingUp className="h-5 w-5" />}
              selected={goal === 'gain_weight'}
              onClick={() => setGoal('gain_weight')}
            />
          </div>
        </QuizStep>
      )}

      {/* Step 5: Dietary preferences (optional & skippable) */}
      {step === 5 && (
        <QuizStep
          title={t('Onboarding.preferencesTitle')}
          subtitle={t('Onboarding.preferencesSubtitle')}
          primaryLabel={t('Onboarding.continueCta')}
          onPrimary={() => setStep(6)}
          skipLabel={t('Onboarding.skipStep')}
          onSkip={() => setStep(6)}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {DIETARY_OPTIONS.map((pref) => (
              <OptionCard
                key={pref}
                title={t(`Onboarding.pref_${pref}`)}
                selected={preferences.includes(pref)}
                onClick={() => togglePreference(pref)}
              />
            ))}
          </div>
        </QuizStep>
      )}

      {/* Step 6: Try your first photo (real scan flow BEFORE any paywall) */}
      {step === 6 && (
        <QuizStep
          title={t('Onboarding.firstPhotoTitle')}
          subtitle={t('Onboarding.firstPhotoSubtitle')}
          skipLabel={t('Onboarding.skipFirstPhoto')}
          onSkip={() => setStep(7)}
        >
          <div className="flex items-center gap-2 rounded-2xl bg-primary-soft/45 px-4 py-3 text-sm font-semibold text-foreground">
            <Camera className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
            <span>{t('Onboarding.firstPhotoHint')}</span>
          </div>
          <UnifiedScanner compact onMealSaved={() => setStep(7)} />
        </QuizStep>
      )}

      {/* Step 7: Plan reveal */}
      {step === 7 && (
        <QuizStep
          title={t('Onboarding.planRevealTitle')}
          subtitle={t('Onboarding.planRevealSubtitle')}
          primaryLabel={t('Onboarding.finishPlanCta')}
          onPrimary={commitProfileAndFinish}
        >
          <Card className="rounded-3xl border-2 border-primary/25 bg-card shadow-sm">
            <CardContent className="p-6 space-y-5">
              <div className="flex flex-col items-center text-center space-y-1">
                <Mascot estado="contenta" size="md" className="mb-1" />
                <p className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
                  {t('Onboarding.dailyTargetLabel')}
                </p>
                <div className="flex items-baseline justify-center gap-1.5">
                  <span className="font-headline text-5xl font-extrabold tabular-nums text-primary">
                    {computedPlan.dailyGoals.calories}
                  </span>
                  <span className="text-lg font-bold text-muted-foreground">kcal</span>
                </div>
                {computedPlan.safeWeeklyPaceKg && (
                  <p className="text-sm font-semibold text-foreground">
                    {t('Onboarding.safePaceNote', {
                      pace: computedPlan.safeWeeklyPaceKg,
                    })}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { label: t('TodayPage.protein'), val: `${computedPlan.dailyGoals.protein} g` },
                  { label: t('TodayPage.carbs'), val: `${computedPlan.dailyGoals.carbs} g` },
                  { label: t('TodayPage.fat'), val: `${computedPlan.dailyGoals.fat} g` },
                  { label: t('TodayPage.fiber'), val: `${computedPlan.dailyGoals.fiber} g` },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="rounded-2xl border border-border bg-background p-3 text-center"
                  >
                    <p className="text-xs font-semibold text-muted-foreground">{m.label}</p>
                    <p className="font-headline text-lg font-extrabold tabular-nums text-foreground">
                      {m.val}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-muted/60 px-4 py-3 text-sm">
                <span className="font-semibold text-muted-foreground">
                  {t('Onboarding.bmiSummaryLabel')}
                </span>
                <span className="font-extrabold tabular-nums text-foreground">
                  {computedPlan.bmi} · {computedPlan.bmiStatus}
                </span>
              </div>

              {computedPlan.floorApplied && (
                <p className={cn('rounded-2xl bg-primary-soft/45 px-4 py-3 text-xs font-semibold text-foreground')}>
                  {t('Onboarding.calorieFloorApplied')}
                </p>
              )}

              <div className="flex items-start gap-2.5 text-xs text-muted-foreground pt-1">
                <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                <p>{t('ProfilePage.disclaimer')}</p>
              </div>
            </CardContent>
          </Card>
        </QuizStep>
      )}

      {/* Step 8: Soft Paywall Mockup (only when NEXT_PUBLIC_PAYWALL_ENABLED=true) */}
      {step === 8 && PAYWALL_ENABLED && (
        <PaywallScreen onContinueFree={() => router.push('/today')} />
      )}
    </div>
  );
}
