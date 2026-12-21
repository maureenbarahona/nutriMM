'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity,
  Armchair,
  ArrowLeft,
  ArrowRight,
  Baby,
  CheckCircle2,
  Clock,
  Database,
  Flame,
  Footprints,
  Globe,
  Heart,
  Minus,
  Moon,
  Pill,
  Plus,
  RotateCcw,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  Sunset,
  Target,
  TrendingDown,
  TrendingUp,
  User,
  Watch,
} from 'lucide-react';
import { Mascot } from '@/components/mascot';
import { OptionCard } from '@/components/option-card';
import { OnboardingBridge } from '@/components/onboarding-bridge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useLanguage } from '@/context/language-context';
import { detectDefaultCountryCode, saveCountryCode } from '@/lib/api';
import {
  computeDeterministicScore,
  mapCountryCodeToDiagnosticRegion,
  mapDiagnosticGoalToUserGoal,
  mapDiagnosticRegionToCountryCode,
  mapUserGoalToDiagnosticGoal,
  TABLE_BY_REGION,
  type DiagnosticAnswers,
  type DiagnosticGoal,
  type DiagnosticRegion,
  type EatingWindow,
  type FrictionFactor,
  type MedRule,
  type WearableType,
} from '@/lib/onboarding-diagnostic';
import {
  canOfferWeightLossGoal,
  clearOnboardingDraft,
  cmToFeetInches,
  computeBmiValue,
  computePersonalizedPlan,
  feetInchesToCm,
  getWeightLossBlockReason,
  isMinorAge,
  kgToLbs,
  lbsToKg,
  loadOnboardingDraft,
  loadUserProfile,
  saveOnboardingDraft,
  saveUserProfile,
  type ActivityLevel,
  type OnboardingDraft,
  type OnboardingView,
  type UnitSystem,
  type UserSex,
} from '@/lib/profile';
import { cn } from '@/lib/utils';

const TOTAL_QUIZ_STEPS = 11;
const COMPANION_SUGGESTIONS = ['Guara', 'Mango', 'Coral', 'Lempira', 'Sol'] as const;

const REGIONS: DiagnosticRegion[] = ['HN', 'MX', 'ES', 'US_LATAM'];
const DIAGNOSTIC_GOALS: DiagnosticGoal[] = [
  'fat_loss',
  'metabolic_control',
  'longevity',
  'muscle_adherence',
];
const FRICTION_OPTIONS: FrictionFactor[] = [
  'portions',
  'cravings',
  'schedule',
  'supplements',
];
const WINDOW_OPTIONS: EatingWindow[] = ['early_end', 'standard', 'late_night'];
const WEARABLE_OPTIONS: WearableType[] = [
  'none',
  'health_connect',
  'apple_health',
  'garmin',
];
const MED_OPTIONS: MedRule[] = [
  'none',
  'iron_calcium',
  'thyroid_fasting',
  'grapefruit_dairy',
];

export default function OnboardingPage() {
  const router = useRouter();
  const { t, locale } = useLanguage();

  const [hydrated, setHydrated] = useState(false);
  const [view, setView] = useState<OnboardingView>('landing');
  const [step, setStep] = useState(0);

  // Diagnostic & Profile state
  const [companionName, setCompanionName] = useState('Guara');
  const [region, setRegion] = useState<DiagnosticRegion>('HN');
  const [diagnosticGoal, setDiagnosticGoal] = useState<DiagnosticGoal>('longevity');
  const [friction, setFriction] = useState<FrictionFactor[]>(['portions']);
  const [ageStr, setAgeStr] = useState('35');
  const [sex, setSex] = useState<UserSex>('female');
  const [isPregnant, setIsPregnant] = useState(false);
  const [isBreastfeeding, setIsBreastfeeding] = useState(false);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderate');
  const [unitSystem, setUnitSystem] = useState<UnitSystem>('metric');
  const [heightCmStr, setHeightCmStr] = useState('162');
  const [weightKgStr, setWeightKgStr] = useState('68');
  const [targetWeightKgStr, setTargetWeightKgStr] = useState('63');
  const [heightFtStr, setHeightFtStr] = useState('5');
  const [heightInStr, setHeightInStr] = useState('4');
  const [weightLbStr, setWeightLbStr] = useState('150');
  const [targetWeightLbStr, setTargetWeightLbStr] = useState('139');
  const [eatingWindow, setEatingWindow] = useState<EatingWindow>('early_end');
  const [wearable, setWearable] = useState<WearableType>('health_connect');
  const [meds, setMeds] = useState<MedRule[]>(['iron_calcium']);
  const [commitmentMin, setCommitmentMin] = useState(2);

  // Restore saved draft or existing profile on mount
  useEffect(() => {
    const draft = loadOnboardingDraft();
    const existing = loadUserProfile();
    const defaultRegion = mapCountryCodeToDiagnosticRegion(detectDefaultCountryCode());

    if (draft) {
      setView(draft.view ?? 'landing');
      setStep(Math.min(draft.step, TOTAL_QUIZ_STEPS - 1));
      if (draft.companionName) setCompanionName(draft.companionName);
      setRegion(
        draft.diagnosticRegion ??
          mapCountryCodeToDiagnosticRegion(draft.countryCode || defaultRegion)
      );
      if (draft.diagnosticGoal) {
        setDiagnosticGoal(draft.diagnosticGoal);
      } else if (draft.goal) {
        setDiagnosticGoal(mapUserGoalToDiagnosticGoal(draft.goal));
      }
      if (draft.friction) setFriction(draft.friction);
      if (draft.age !== undefined) setAgeStr(String(draft.age));
      if (draft.sex) setSex(draft.sex);
      setIsPregnant(draft.isPregnant ?? false);
      setIsBreastfeeding(draft.isBreastfeeding ?? false);
      if (draft.activityLevel) setActivityLevel(draft.activityLevel);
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
      if (draft.targetWeightKg) {
        setTargetWeightKgStr(String(draft.targetWeightKg));
        setTargetWeightLbStr(String(kgToLbs(draft.targetWeightKg)));
      }
      if (draft.eatingWindow) setEatingWindow(draft.eatingWindow);
      if (draft.wearable) setWearable(draft.wearable);
      if (draft.meds) setMeds(draft.meds);
      if (draft.commitmentMin) setCommitmentMin(draft.commitmentMin);
    } else if (existing) {
      if (existing.companionName) setCompanionName(existing.companionName);
      setRegion(
        existing.diagnosticRegion ??
          mapCountryCodeToDiagnosticRegion(existing.countryCode || defaultRegion)
      );
      setDiagnosticGoal(
        existing.diagnosticGoal ?? mapUserGoalToDiagnosticGoal(existing.goal)
      );
      if (existing.friction) setFriction(existing.friction);
      setAgeStr(String(existing.age));
      setSex(existing.sex);
      setIsPregnant(existing.isPregnant);
      setIsBreastfeeding(existing.isBreastfeeding);
      setActivityLevel(existing.activityLevel);
      setUnitSystem(existing.unitSystem);
      setHeightCmStr(String(Math.round(existing.heightCm)));
      const imp = cmToFeetInches(existing.heightCm);
      setHeightFtStr(String(imp.feet));
      setHeightInStr(String(imp.inches));
      setWeightKgStr(String(existing.weightKg));
      setWeightLbStr(String(kgToLbs(existing.weightKg)));
      const tgt = existing.targetWeightKg ?? Math.max(40, Math.round(existing.weightKg - 4));
      setTargetWeightKgStr(String(tgt));
      setTargetWeightLbStr(String(kgToLbs(tgt)));
      if (existing.eatingWindow) setEatingWindow(existing.eatingWindow);
      if (existing.wearable) setWearable(existing.wearable);
      if (existing.meds) setMeds(existing.meds);
      if (existing.commitmentMin) setCommitmentMin(existing.commitmentMin);
    } else {
      setRegion(defaultRegion);
    }
    setHydrated(true);
  }, []);

  const countryCode = useMemo(
    () => mapDiagnosticRegionToCountryCode(region),
    [region]
  );
  const tableRef = TABLE_BY_REGION[region];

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

  const targetWeightKg = useMemo(() => {
    if (unitSystem === 'metric') {
      const val = Number.parseFloat(targetWeightKgStr);
      return Number.isFinite(val) ? val : 0;
    }
    const lb = Number.parseFloat(targetWeightLbStr);
    return Number.isFinite(lb) ? lbsToKg(lb) : 0;
  }, [unitSystem, targetWeightKgStr, targetWeightLbStr]);

  const measurementsValid =
    heightCm >= 100 &&
    heightCm <= 250 &&
    weightKg >= 30 &&
    weightKg <= 300 &&
    targetWeightKg >= 30 &&
    targetWeightKg <= 300;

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

  const userGoal = mapDiagnosticGoalToUserGoal(diagnosticGoal);

  // Persist resumable onboarding draft
  useEffect(() => {
    if (!hydrated) return;
    const draft: OnboardingDraft = {
      view,
      step,
      companionName: companionName.trim() || 'Guara',
      countryCode,
      diagnosticRegion: region,
      diagnosticGoal,
      friction,
      age: ageValid ? parsedAge : undefined,
      sex,
      heightCm: measurementsValid ? heightCm : undefined,
      weightKg: measurementsValid ? weightKg : undefined,
      targetWeightKg: measurementsValid ? targetWeightKg : undefined,
      activityLevel,
      goal: userGoal,
      isPregnant: effectivePregnant,
      isBreastfeeding: effectiveBreastfeeding,
      unitSystem,
      preferences: [],
      eatingWindow,
      wearable,
      meds,
      commitmentMin,
    };
    saveOnboardingDraft(draft);
  }, [
    hydrated,
    view,
    step,
    companionName,
    countryCode,
    region,
    diagnosticGoal,
    friction,
    ageValid,
    parsedAge,
    sex,
    measurementsValid,
    heightCm,
    weightKg,
    targetWeightKg,
    activityLevel,
    userGoal,
    effectivePregnant,
    effectiveBreastfeeding,
    unitSystem,
    eatingWindow,
    wearable,
    meds,
    commitmentMin,
  ]);

  const trimmedCompanionName = companionName.trim();
  const displayCompanionName = trimmedCompanionName || 'Guara';

  const diagnosticAnswers: DiagnosticAnswers = useMemo(
    () => ({
      companion_name: displayCompanionName,
      country: region,
      goal: diagnosticGoal,
      friction,
      sex: sex === 'female' ? 'F' : 'M',
      age: ageValid && !ageIsMinor ? parsedAge : 35,
      height_cm: measurementsValid ? Math.round(heightCm) : 162,
      weight_kg: measurementsValid ? Number(weightKg.toFixed(1)) : 68,
      target_weight_kg: measurementsValid ? Number(targetWeightKg.toFixed(1)) : 63,
      window: eatingWindow,
      wearable,
      meds: meds.length > 0 ? meds : ['none'],
      commitment_min: commitmentMin,
    }),
    [
      displayCompanionName,
      region,
      diagnosticGoal,
      friction,
      sex,
      ageValid,
      ageIsMinor,
      parsedAge,
      measurementsValid,
      heightCm,
      weightKg,
      targetWeightKg,
      eatingWindow,
      wearable,
      meds,
      commitmentMin,
    ]
  );

  const deterministicScore = useMemo(
    () => computeDeterministicScore(diagnosticAnswers),
    [diagnosticAnswers]
  );

  const computedPlan = useMemo(
    () =>
      computePersonalizedPlan(
        {
          age: diagnosticAnswers.age,
          sex,
          heightCm: diagnosticAnswers.height_cm,
          weightKg: diagnosticAnswers.weight_kg,
          activityLevel,
          goal: userGoal,
          isPregnant: effectivePregnant,
          isBreastfeeding: effectiveBreastfeeding,
        },
        locale === 'en' ? 'en' : 'es'
      ),
    [
      diagnosticAnswers.age,
      diagnosticAnswers.height_cm,
      diagnosticAnswers.weight_kg,
      sex,
      activityLevel,
      userGoal,
      effectivePregnant,
      effectiveBreastfeeding,
      locale,
    ]
  );

  const handleRegionSelect = (next: DiagnosticRegion) => {
    setRegion(next);
    saveCountryCode(mapDiagnosticRegionToCountryCode(next));
  };

  const toggleFriction = (item: FrictionFactor) => {
    setFriction((prev) => {
      if (prev.includes(item)) return prev.filter((x) => x !== item);
      if (prev.length >= 2) return prev;
      return [...prev, item];
    });
  };

  const toggleMed = (item: MedRule) => {
    setMeds((prev) => {
      if (item === 'none') return ['none'];
      const cleaned = prev.filter((x) => x !== 'none');
      if (cleaned.includes(item)) {
        const next = cleaned.filter((x) => x !== item);
        return next.length > 0 ? next : ['none'];
      }
      return [...cleaned, item];
    });
  };

  const handleUnitToggle = (next: UnitSystem) => {
    if (next === unitSystem) return;
    if (next === 'imperial') {
      const imp = cmToFeetInches(heightCm || 162);
      setHeightFtStr(String(imp.feet));
      setHeightInStr(String(imp.inches));
      setWeightLbStr(String(kgToLbs(weightKg || 68)));
      setTargetWeightLbStr(String(kgToLbs(targetWeightKg || 63)));
    } else {
      setHeightCmStr(String(Math.round(heightCm || 162)));
      setWeightKgStr(String(weightKg || 68));
      setTargetWeightKgStr(String(targetWeightKg || 63));
    }
    setUnitSystem(next);
  };

  const adjustAge = (delta: number) => {
    const current = Number.isFinite(parsedAge) ? parsedAge : 35;
    const next = Math.min(110, Math.max(1, current + delta));
    setAgeStr(String(next));
  };

  const handleRestart = () => {
    clearOnboardingDraft();
    setView('landing');
    setStep(0);
    setCompanionName('Guara');
    setRegion('HN');
    setDiagnosticGoal('longevity');
    setFriction(['portions']);
    setSex('female');
    setAgeStr('35');
    setIsPregnant(false);
    setIsBreastfeeding(false);
    setActivityLevel('moderate');
    setUnitSystem('metric');
    setHeightCmStr('162');
    setWeightKgStr('68');
    setTargetWeightKgStr('63');
    setEatingWindow('early_end');
    setWearable('health_connect');
    setMeds(['iron_calcium']);
    setCommitmentMin(2);
  };

  const commitProfileAndFinish = () => {
    saveCountryCode(countryCode);
    saveUserProfile({
      companionName: displayCompanionName,
      countryCode,
      age: diagnosticAnswers.age,
      sex,
      heightCm: diagnosticAnswers.height_cm,
      weightKg: diagnosticAnswers.weight_kg,
      targetWeightKg: diagnosticAnswers.target_weight_kg,
      activityLevel,
      goal: computedPlan.effectiveGoal,
      isPregnant: effectivePregnant,
      isBreastfeeding: effectiveBreastfeeding,
      unitSystem,
      preferences: [],
      diagnosticRegion: region,
      diagnosticGoal,
      friction,
      eatingWindow,
      wearable,
      meds: diagnosticAnswers.meds,
      commitmentMin,
      onboardingCompleted: true,
      updatedAt: new Date().toISOString(),
    });
    clearOnboardingDraft();
    router.push('/today');
  };

  const canContinueStep =
    step === 0
      ? trimmedCompanionName.length > 0
      : step === 5
        ? ageValid && !ageIsMinor && measurementsValid
        : true;

  const pct = Math.round(((step + 1) / TOTAL_QUIZ_STEPS) * 100);
  const activeMedRules = meds.filter((m): m is Exclude<MedRule, 'none'> => m !== 'none');

  return (
    <div className="container mx-auto max-w-4xl px-4 py-6 space-y-6">
      {/* Contextual Diagnostic Top Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-card px-4 py-3 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground font-headline text-sm font-extrabold"
          >
            M&amp;M
          </span>
          <div className="min-w-0">
            <p className="font-headline text-sm font-extrabold text-foreground leading-tight">
              NutriM&amp;M
            </p>
            <p className="text-xs text-muted-foreground truncate">
              {t('Onboarding.brandTagline')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1.5 text-xs font-extrabold text-primary">
            <Database className="h-3.5 w-3.5" aria-hidden="true" />
            {t('Onboarding.tablePill', { table: tableRef })}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRestart}
            className="min-h-10 rounded-xl font-bold"
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            {t('Onboarding.restartButton')}
          </Button>
        </div>
      </div>

      {/* VISTA 1: Landing de Diagnóstico */}
      {view === 'landing' && (
        <section className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 shadow-sm">
          <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_0.9fr] gap-7 items-start">
            <div className="space-y-5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-primary">
                {t('Onboarding.landingEyebrow')}
              </p>
              <h1 className="font-headline text-3xl sm:text-4xl font-extrabold text-foreground leading-[1.12]">
                {t('Onboarding.landingTitle')}
              </h1>
              <p className="text-base text-muted-foreground leading-relaxed">
                {t('Onboarding.landingLead')}
              </p>

              <div className="flex flex-col sm:flex-row flex-wrap gap-3 pt-1">
                <Button
                  type="button"
                  onClick={() => {
                    setStep(0);
                    setView('quiz');
                  }}
                  className="min-h-12 px-6 rounded-2xl text-base font-extrabold"
                >
                  <Sparkles className="mr-2 h-4 w-4" aria-hidden="true" />
                  <span>{t('Onboarding.landingStartQuiz')}</span>
                  <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setView('bridge')}
                  className="min-h-12 px-5 rounded-2xl text-base font-bold"
                >
                  {t('Onboarding.landingSkipFree')}
                </Button>
              </div>

              <ul className="space-y-2 pt-2">
                {[
                  t('Onboarding.landingTrust1'),
                  t('Onboarding.landingTrust2'),
                  t('Onboarding.landingTrust3'),
                ].map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-sm text-muted-foreground"
                  >
                    <CheckCircle2
                      className="h-4 w-4 text-primary shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <aside className="space-y-4">
              <div className="rounded-2xl border border-border bg-muted/45 p-5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    {t('Onboarding.landingMetricEyebrow')}
                  </span>
                  <Mascot estado="reposo" size="sm" />
                </div>
                <strong className="block font-headline text-2xl font-extrabold text-primary">
                  {t('Onboarding.landingMetricTitle')}
                </strong>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {t('Onboarding.landingMetricBody')}
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-muted/45 p-5 space-y-1.5">
                <strong className="block font-headline text-base font-extrabold text-foreground">
                  {t('Onboarding.landingAuthorityName')}
                </strong>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {t('Onboarding.landingAuthorityRole')}
                </p>
              </div>
            </aside>
          </div>
        </section>
      )}

      {/* VISTA 2: Quiz Onboarding estilo BitePal (10 pasos) */}
      {view === 'quiz' && (
        <Card className="rounded-3xl border-border/80 bg-card shadow-sm">
          <CardContent className="p-5 sm:p-8 space-y-6" aria-live="polite">
            {/* Progress Header */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-extrabold text-muted-foreground">
                <span>
                  {t('Onboarding.stepCounter', {
                    current: step + 1,
                    total: TOTAL_QUIZ_STEPS,
                  })}
                </span>
                <span className="tabular-nums text-primary">{pct}%</span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={step + 1}
                aria-valuemin={1}
                aria-valuemax={TOTAL_QUIZ_STEPS}
                aria-label={t('Onboarding.progressAria', {
                  current: step + 1,
                  total: TOTAL_QUIZ_STEPS,
                })}
                className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
              >
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>

            {/* Step 0: Choose Companion Name (Guara Mascot) */}
            {step === 0 && (
              <div className="space-y-6">
                <header className="space-y-1.5 text-center sm:text-left">
                  <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-foreground leading-tight">
                    {t('Onboarding.stepCompanionTitle')}
                  </h1>
                  <p className="text-sm sm:text-base text-muted-foreground">
                    {t('Onboarding.stepCompanionSubtitle')}
                  </p>
                </header>

                <div className="flex flex-col sm:flex-row items-center gap-4 rounded-3xl border border-primary/25 bg-primary/8 p-5">
                  <Mascot estado="contenta" size="lg" className="h-24 w-24 sm:h-28 sm:w-28" />
                  <div className="relative flex-1 rounded-2xl border border-border bg-card px-4 py-3.5 text-center sm:text-left shadow-xs">
                    <p className="font-headline text-base sm:text-lg font-extrabold text-foreground leading-snug">
                      {t('Onboarding.stepCompanionBubble', {
                        name: displayCompanionName,
                      })}
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  <label
                    htmlFor="onboarding-companion-name"
                    className="block text-sm font-extrabold text-foreground"
                  >
                    {t('Onboarding.stepCompanionInputLabel')}
                  </label>
                  <Input
                    id="onboarding-companion-name"
                    type="text"
                    maxLength={24}
                    value={companionName}
                    onChange={(e) => setCompanionName(e.target.value)}
                    placeholder={t('Onboarding.stepCompanionPlaceholder')}
                    className="min-h-12 rounded-2xl text-base font-extrabold"
                    aria-invalid={trimmedCompanionName.length === 0}
                  />
                  {trimmedCompanionName.length === 0 && (
                    <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                      {t('Onboarding.stepCompanionNameRequired')}
                    </p>
                  )}

                  <div className="space-y-2 pt-1">
                    <p className="text-xs font-bold text-muted-foreground">
                      {t('Onboarding.stepCompanionSuggestionsLabel')}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {COMPANION_SUGGESTIONS.map((suggestion) => {
                        const selected =
                          trimmedCompanionName.toLowerCase() === suggestion.toLowerCase();
                        return (
                          <button
                            key={suggestion}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setCompanionName(suggestion)}
                            className={cn(
                              'min-h-11 rounded-full border-2 px-4 py-1.5 text-sm font-extrabold transition-colors',
                              selected
                                ? 'border-primary bg-primary text-primary-foreground'
                                : 'border-border bg-card text-foreground hover:border-primary/45'
                            )}
                          >
                            {suggestion}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Step 1: Country / Regional Table */}
            {step === 1 && (
              <div className="space-y-4">
                <header className="space-y-1.5">
                  <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-foreground leading-tight">
                    {t('Onboarding.stepCountryTitle')}
                  </h1>
                  <p className="text-sm sm:text-base text-muted-foreground">
                    {t('Onboarding.stepCountrySubtitle')}
                  </p>
                </header>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {REGIONS.map((code) => (
                    <OptionCard
                      key={code}
                      title={t(`Onboarding.region_${code}`)}
                      description={t(`Onboarding.region_${code}_desc`)}
                      icon={<Globe className="h-5 w-5" />}
                      selected={region === code}
                      onClick={() => handleRegionSelect(code)}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Step 2: Primary Goal */}
            {step === 2 && (
              <div className="space-y-4">
                <header className="space-y-1.5">
                  <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-foreground leading-tight">
                    {t('Onboarding.stepGoalTitle')}
                  </h1>
                  <p className="text-sm sm:text-base text-muted-foreground">
                    {t('Onboarding.stepGoalSubtitle')}
                  </p>
                </header>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {DIAGNOSTIC_GOALS.map((g) => {
                    const icon =
                      g === 'fat_loss' ? (
                        <TrendingDown className="h-5 w-5" />
                      ) : g === 'metabolic_control' ? (
                        <Activity className="h-5 w-5" />
                      ) : g === 'longevity' ? (
                        <Sparkles className="h-5 w-5" />
                      ) : (
                        <TrendingUp className="h-5 w-5" />
                      );
                    return (
                      <OptionCard
                        key={g}
                        title={t(`Onboarding.dgoal_${g}`)}
                        description={t(`Onboarding.dgoal_${g}_desc`)}
                        icon={icon}
                        selected={diagnosticGoal === g}
                        onClick={() => setDiagnosticGoal(g)}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {/* Step 3: Friction Points (multi, max 2) */}
            {step === 3 && (
              <div className="space-y-4">
                <header className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-foreground leading-tight">
                      {t('Onboarding.stepFrictionTitle')}
                    </h1>
                    <span className="rounded-full bg-primary/15 px-3 py-1 text-xs font-extrabold text-primary tabular-nums">
                      {t('Onboarding.frictionCounter', { count: friction.length })}
                    </span>
                  </div>
                  <p className="text-sm sm:text-base text-muted-foreground">
                    {t('Onboarding.stepFrictionSubtitle')}
                  </p>
                </header>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {FRICTION_OPTIONS.map((f) => {
                    const isSelected = friction.includes(f);
                    const reachedMax = !isSelected && friction.length >= 2;
                    return (
                      <OptionCard
                        key={f}
                        title={t(`Onboarding.friction_${f}`)}
                        icon={<Target className="h-5 w-5" />}
                        selected={isSelected}
                        disabled={reachedMax}
                        onClick={() => toggleFriction(f)}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {/* Step 4: Proof Card — Local Table Validation */}
            {step === 4 && (
              <div className="space-y-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary">
                    <Database className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-primary">
                      {t('Onboarding.proofTableEyebrow')}
                    </p>
                    <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-foreground leading-tight">
                      {t('Onboarding.proofTableTitle')}
                    </h1>
                  </div>
                </div>

                <p className="text-base text-muted-foreground leading-relaxed">
                  {t('Onboarding.proofTableBody')}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex items-center gap-3 rounded-2xl border border-primary/25 bg-primary/5 p-4">
                    <CheckCircle2 className="h-5 w-5 text-primary shrink-0" aria-hidden="true" />
                    <span className="text-sm font-bold text-foreground">
                      {t('Onboarding.proofTableHighlight1')}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 rounded-2xl border border-border bg-muted/40 p-4">
                    <Globe className="h-5 w-5 text-primary shrink-0" aria-hidden="true" />
                    <span className="text-sm font-bold text-foreground">
                      {t('Onboarding.proofTableHighlight2', { table: tableRef })}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Step 5: Biometrics (Age >=18 gate, Sex, Stage, Activity Level, Height, Weight, Target Weight) */}
            {step === 5 && (
              <div className="space-y-6">
                <header className="space-y-1.5">
                  <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-foreground leading-tight">
                    {t('Onboarding.stepBiometricsTitle')}
                  </h1>
                  <p className="text-sm sm:text-base text-muted-foreground">
                    {t('Onboarding.stepBiometricsSubtitle')}
                  </p>
                </header>

                {/* Age with tactile +/- steppers */}
                <div className="space-y-2.5">
                  <label
                    htmlFor="onboarding-age"
                    className="block text-sm font-extrabold text-foreground"
                  >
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
                    className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/15 p-4 text-sm text-foreground"
                  >
                    <ShieldAlert
                      className="h-5 w-5 shrink-0 mt-0.5 text-amber-700 dark:text-amber-300"
                      aria-hidden="true"
                    />
                    <div className="space-y-1">
                      <p className="font-extrabold">{t('Onboarding.minorBlockTitle')}</p>
                      <p className="text-muted-foreground leading-relaxed">
                        {t('Onboarding.minorBlockDescription')}
                      </p>
                    </div>
                  </div>
                )}

                {/* Biological Sex */}
                <div className="space-y-2.5 pt-2 border-t border-border/70">
                  <p className="text-sm font-extrabold text-foreground">
                    {t('Onboarding.sexLabel')}
                  </p>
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

                {/* Conditional Stage (female only) */}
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

                {/* Physical Activity Level */}
                <div className="space-y-2.5 pt-2 border-t border-border/70">
                  <p className="text-sm font-extrabold text-foreground">
                    {t('Onboarding.activitySectionLabel')}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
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

                {/* Height, Current Weight & Target Weight */}
                <div className="space-y-3 pt-2 border-t border-border/70">
                  <div
                    role="group"
                    aria-label={t('Onboarding.unitsAria')}
                    className="grid grid-cols-2 gap-2 rounded-2xl bg-muted/60 p-1.5"
                  >
                    <button
                      type="button"
                      aria-pressed={unitSystem === 'metric'}
                      onClick={() => handleUnitToggle('metric')}
                      className={cn(
                        'min-h-11 rounded-xl text-sm font-extrabold transition-colors',
                        unitSystem === 'metric'
                          ? 'bg-card text-foreground shadow-sm'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      {t('Onboarding.metricLabel')}
                    </button>
                    <button
                      type="button"
                      aria-pressed={unitSystem === 'imperial'}
                      onClick={() => handleUnitToggle('imperial')}
                      className={cn(
                        'min-h-11 rounded-xl text-sm font-extrabold transition-colors',
                        unitSystem === 'imperial'
                          ? 'bg-card text-foreground shadow-sm'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      {t('Onboarding.imperialLabel')}
                    </button>
                  </div>

                  {unitSystem === 'metric' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <label className="space-y-1.5 text-sm font-extrabold text-foreground">
                        <span>{t('Onboarding.heightCmLabel')}</span>
                        <Input
                          type="number"
                          inputMode="decimal"
                          min={100}
                          max={250}
                          value={heightCmStr}
                          onChange={(e) => setHeightCmStr(e.target.value)}
                          className="min-h-12 rounded-2xl text-base font-bold tabular-nums"
                        />
                      </label>
                      <label className="space-y-1.5 text-sm font-extrabold text-foreground">
                        <span>{t('Onboarding.weightKgLabel')}</span>
                        <Input
                          type="number"
                          inputMode="decimal"
                          min={30}
                          max={300}
                          step="0.5"
                          value={weightKgStr}
                          onChange={(e) => setWeightKgStr(e.target.value)}
                          className="min-h-12 rounded-2xl text-base font-bold tabular-nums"
                        />
                      </label>
                      <label className="space-y-1.5 text-sm font-extrabold text-foreground">
                        <span>{t('Onboarding.targetWeightKgLabel')}</span>
                        <Input
                          type="number"
                          inputMode="decimal"
                          min={30}
                          max={300}
                          step="0.5"
                          value={targetWeightKgStr}
                          onChange={(e) => setTargetWeightKgStr(e.target.value)}
                          className="min-h-12 rounded-2xl text-base font-bold tabular-nums"
                        />
                      </label>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <label className="space-y-1.5 text-sm font-extrabold text-foreground">
                        <span>{t('Onboarding.heightFtLabel')}</span>
                        <Input
                          type="number"
                          inputMode="numeric"
                          min={3}
                          max={8}
                          value={heightFtStr}
                          onChange={(e) => setHeightFtStr(e.target.value)}
                          className="min-h-12 rounded-2xl text-base font-bold tabular-nums"
                        />
                      </label>
                      <label className="space-y-1.5 text-sm font-extrabold text-foreground">
                        <span>{t('Onboarding.heightInLabel')}</span>
                        <Input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={11}
                          value={heightInStr}
                          onChange={(e) => setHeightInStr(e.target.value)}
                          className="min-h-12 rounded-2xl text-base font-bold tabular-nums"
                        />
                      </label>
                      <label className="space-y-1.5 text-sm font-extrabold text-foreground">
                        <span>{t('Onboarding.weightLbLabel')}</span>
                        <Input
                          type="number"
                          inputMode="decimal"
                          min={66}
                          max={660}
                          value={weightLbStr}
                          onChange={(e) => setWeightLbStr(e.target.value)}
                          className="min-h-12 rounded-2xl text-base font-bold tabular-nums"
                        />
                      </label>
                      <label className="space-y-1.5 text-sm font-extrabold text-foreground">
                        <span>{t('Onboarding.targetWeightLbLabel')}</span>
                        <Input
                          type="number"
                          inputMode="decimal"
                          min={66}
                          max={660}
                          value={targetWeightLbStr}
                          onChange={(e) => setTargetWeightLbStr(e.target.value)}
                          className="min-h-12 rounded-2xl text-base font-bold tabular-nums"
                        />
                      </label>
                    </div>
                  )}

                  {previewBmi > 0 && (
                    <div className="flex items-center gap-2 rounded-2xl border border-primary/25 bg-primary/5 px-4 py-3 text-sm font-semibold text-foreground">
                      <Scale className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                      <span>{t('Onboarding.bmiPreview', { bmi: previewBmi })}</span>
                    </div>
                  )}

                  {!weightLossAllowed &&
                    diagnosticGoal === 'fat_loss' &&
                    weightLossBlockReason && (
                      <div
                        role="status"
                        className="flex items-start gap-2.5 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs font-semibold text-foreground"
                      >
                        <ShieldCheck
                          className="h-4 w-4 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>
                          {t(`Onboarding.weightLossBlocked_${weightLossBlockReason}`)}
                        </span>
                      </div>
                    )}
                </div>
              </div>
            )}

            {/* Step 6: Eating Window */}
            {step === 6 && (
              <div className="space-y-4">
                <header className="space-y-1.5">
                  <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-foreground leading-tight">
                    {t('Onboarding.stepWindowTitle')}
                  </h1>
                  <p className="text-sm sm:text-base text-muted-foreground">
                    {t('Onboarding.stepWindowSubtitle')}
                  </p>
                </header>

                <div className="space-y-3">
                  {WINDOW_OPTIONS.map((w) => {
                    const icon =
                      w === 'early_end' ? (
                        <Sun className="h-5 w-5" />
                      ) : w === 'standard' ? (
                        <Sunset className="h-5 w-5" />
                      ) : (
                        <Moon className="h-5 w-5" />
                      );
                    return (
                      <OptionCard
                        key={w}
                        title={t(`Onboarding.window_${w}`)}
                        description={t(`Onboarding.window_${w}_desc`)}
                        icon={icon}
                        selected={eatingWindow === w}
                        onClick={() => setEatingWindow(w)}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {/* Step 7: Wearable */}
            {step === 7 && (
              <div className="space-y-4">
                <header className="space-y-1.5">
                  <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-foreground leading-tight">
                    {t('Onboarding.stepWearableTitle')}
                  </h1>
                  <p className="text-sm sm:text-base text-muted-foreground">
                    {t('Onboarding.stepWearableSubtitle')}
                  </p>
                </header>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {WEARABLE_OPTIONS.map((w) => (
                    <OptionCard
                      key={w}
                      title={t(`Onboarding.wearable_${w}`)}
                      icon={<Watch className="h-5 w-5" />}
                      selected={wearable === w}
                      onClick={() => setWearable(w)}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Step 8: Medications & Supplement Timing Rules */}
            {step === 8 && (
              <div className="space-y-4">
                <header className="space-y-1.5">
                  <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-foreground leading-tight">
                    {t('Onboarding.stepMedsTitle')}
                  </h1>
                  <p className="text-sm sm:text-base text-muted-foreground">
                    {t('Onboarding.stepMedsSubtitle')}
                  </p>
                </header>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {MED_OPTIONS.map((m) => (
                    <OptionCard
                      key={m}
                      title={t(`Onboarding.med_${m}`)}
                      icon={<Pill className="h-5 w-5" />}
                      selected={meds.includes(m)}
                      onClick={() => toggleMed(m)}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Step 9: Proof Card — AEMPS CIMA Radar */}
            {step === 9 && (
              <div className="space-y-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary">
                    <Pill className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-primary">
                      {t('Onboarding.proofCimaEyebrow')}
                    </p>
                    <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-foreground leading-tight">
                      {t('Onboarding.proofCimaTitle')}
                    </h1>
                  </div>
                </div>

                <p className="text-base text-muted-foreground leading-relaxed">
                  {t('Onboarding.proofCimaBody')}
                </p>

                <div className="rounded-2xl border border-border bg-muted/40 p-4 space-y-2">
                  {activeMedRules.length > 0 ? (
                    <>
                      <p className="text-xs font-extrabold uppercase tracking-wider text-primary">
                        {t('Onboarding.proofCimaActiveLabel')}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {activeMedRules.map((rule) => (
                          <span
                            key={rule}
                            className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-extrabold text-amber-800 dark:text-amber-300"
                          >
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            {t(`Onboarding.med_${rule}`)}
                          </span>
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      {t('Onboarding.proofCimaNoneNote')}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Step 10: Daily Commitment (1–5 min) */}
            {step === 10 && (
              <div className="space-y-5">
                <header className="space-y-1.5">
                  <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-foreground leading-tight">
                    {t('Onboarding.stepCommitmentTitle')}
                  </h1>
                  <p className="text-sm sm:text-base text-muted-foreground">
                    {t('Onboarding.stepCommitmentSubtitle')}
                  </p>
                </header>

                <div className="rounded-2xl border border-border bg-muted/35 p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="commitment-range"
                      className="text-sm font-extrabold text-foreground"
                    >
                      {t('Onboarding.commitmentDailyLabel')}
                    </label>
                    <span className="rounded-full bg-primary px-3.5 py-1 font-headline text-base font-extrabold text-primary-foreground tabular-nums">
                      {t('Onboarding.commitmentUnit', { min: commitmentMin })}
                    </span>
                  </div>

                  <input
                    id="commitment-range"
                    type="range"
                    min={1}
                    max={5}
                    step={1}
                    value={commitmentMin}
                    onChange={(e) => setCommitmentMin(Number(e.target.value))}
                    className="w-full accent-primary h-2 cursor-pointer"
                  />

                  <div className="grid grid-cols-5 gap-2">
                    {[1, 2, 3, 4, 5].map((m) => (
                      <button
                        key={m}
                        type="button"
                        aria-pressed={commitmentMin === m}
                        onClick={() => setCommitmentMin(m)}
                        className={cn(
                          'min-h-12 rounded-xl border-2 text-sm font-extrabold tabular-nums transition-colors',
                          commitmentMin === m
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-card text-foreground hover:border-primary/40'
                        )}
                      >
                        {m} min
                      </button>
                    ))}
                  </div>

                  <p className="text-sm font-semibold text-muted-foreground">
                    {t(`Onboarding.commitmentHint_${commitmentMin}`)}
                  </p>
                </div>
              </div>
            )}

            {/* Step Navigation */}
            <div className="flex items-center justify-between gap-3 pt-2 border-t border-border/70">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  if (step === 0) setView('landing');
                  else setStep((s) => Math.max(0, s - 1));
                }}
                className="min-h-12 px-5 rounded-2xl font-bold"
              >
                <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
                {t('Onboarding.backButton')}
              </Button>

              <Button
                type="button"
                disabled={!canContinueStep}
                onClick={() => {
                  if (step < TOTAL_QUIZ_STEPS - 1) {
                    setStep((s) => s + 1);
                  } else {
                    setView('bridge');
                  }
                }}
                className="min-h-12 px-6 rounded-2xl text-base font-extrabold"
              >
                <span>
                  {step === TOTAL_QUIZ_STEPS - 1
                    ? t('Onboarding.seeDiagnosisCta')
                    : t('Onboarding.continueCta')}
                </span>
                <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* VISTA 3 & 4: Pre-Paywall Diagnostic Bridge + Plans Modal */}
      {view === 'bridge' && (
        <div className="space-y-4">
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setStep(TOTAL_QUIZ_STEPS - 1);
              setView('quiz');
            }}
            className="min-h-11 rounded-xl font-bold text-muted-foreground"
          >
            <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
            {t('Onboarding.backButton')}
          </Button>

          <OnboardingBridge
            answers={diagnosticAnswers}
            score={deterministicScore}
            plan={computedPlan}
            onStartFree={commitProfileAndFinish}
          />
        </div>
      )}
    </div>
  );
}
