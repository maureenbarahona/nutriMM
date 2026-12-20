'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  ArrowRight,
  Bot,
  Building2,
  Camera,
  CheckCircle2,
  Clock,
  Database,
  Hand,
  Lock,
  Pill,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { LandingPhonePreview } from '@/components/landing-phone-preview';
import { Mascot, type MascotState } from '@/components/mascot';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useLanguage } from '@/context/language-context';
import { isNativeMobile } from '@/lib/camera';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { loadUserProfile } from '@/lib/profile';
import { cn } from '@/lib/utils';

const GUARA_STATES: MascotState[] = ['reposo', 'comiendo', 'contenta', 'pensando'];

export default function LandingPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const [guaraState, setGuaraState] = useState<MascotState>('contenta');
  const maureenImage = PlaceHolderImages.find((img) => img.id === 'maureen-portrait');

  useEffect(() => {
    if (isNativeMobile()) {
      const profile = loadUserProfile();
      router.replace(profile?.onboardingCompleted ? '/today' : '/onboarding');
    }
  }, [router]);

  const eatingStyles = [
    t('LandingPage.style1'),
    t('LandingPage.style2'),
    t('LandingPage.style3'),
    t('LandingPage.style4'),
    t('LandingPage.style5'),
    t('LandingPage.style6'),
    t('LandingPage.style7'),
  ];

  return (
    <div className="flex flex-col">
      {/* 1. HERO: BitePal Emotional Warmth + Interactive Guara × Pulso Phone Preview */}
      <section className="relative overflow-hidden bg-gradient-to-b from-primary/8 via-background to-background pt-10 pb-16 sm:pt-14 sm:pb-24">
        <div className="container mx-auto max-w-6xl px-4">
          <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-12 lg:gap-10 items-center">
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-4 py-1.5 text-xs sm:text-sm font-extrabold text-primary">
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t('LandingPage.preTitle')}</span>
              </div>

              <h1 className="font-headline text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight text-foreground leading-[1.08]">
                {t('LandingPage.title')}
              </h1>

              <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-xl">
                {t('LandingPage.subtitle')}
              </p>

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <Button
                  asChild
                  size="lg"
                  className="min-h-14 px-7 text-base font-extrabold rounded-2xl shadow-md"
                >
                  <Link href="/onboarding">
                    <span>{t('LandingPage.cta')}</span>
                    <ArrowRight className="ml-2 h-5 w-5" aria-hidden="true" />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="min-h-14 px-6 text-base font-bold rounded-2xl bg-card"
                >
                  <Link href="/scan">
                    <Camera className="mr-2 h-5 w-5 text-primary" aria-hidden="true" />
                    <span>{t('LandingPage.ctaSecondary')}</span>
                  </Link>
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs sm:text-sm font-bold text-muted-foreground">
                {[
                  t('LandingPage.trustChip1'),
                  t('LandingPage.trustChip2'),
                  t('LandingPage.trustChip3'),
                ].map((chip, i) => (
                  <span key={i} className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                    {chip}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-2 lg:pt-0">
              <LandingPhonePreview />
            </div>
          </div>
        </div>
      </section>

      {/* 2. BITEPAL-STYLE INTERACTIVE GUARA COMPANION STRIP */}
      <section className="border-y border-border/70 bg-card/60 py-14 sm:py-20">
        <div className="container mx-auto max-w-6xl px-4">
          <div className="grid grid-cols-1 lg:grid-cols-[0.95fr_1.05fr] gap-8 items-center">
            <div className="space-y-4">
              <p className="text-xs font-extrabold uppercase tracking-wider text-primary">
                {t('LandingPage.guaraEyebrow')}
              </p>
              <h2 className="font-headline text-3xl sm:text-4xl font-extrabold text-foreground leading-tight">
                {t('LandingPage.guaraTitle')}
              </h2>
              <p className="text-base text-muted-foreground leading-relaxed">
                {t('LandingPage.guaraSubtitle')}
              </p>
            </div>

            <Card className="rounded-3xl border-border/80 bg-card shadow-sm">
              <CardContent className="p-5 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row items-center gap-4 rounded-2xl bg-primary/8 border border-primary/20 p-4">
                  <Mascot estado={guaraState} size="lg" className="h-24 w-24" />
                  <div className="text-center sm:text-left space-y-1">
                    <span className="inline-flex rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-extrabold text-primary">
                      Guara · {t(`LandingPage.guaraState_${guaraState}`)}
                    </span>
                    <p className="font-headline text-base sm:text-lg font-extrabold text-foreground leading-snug">
                      {t(`LandingPage.guaraState_${guaraState}_msg`)}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {GUARA_STATES.map((stateKey) => {
                    const active = guaraState === stateKey;
                    return (
                      <button
                        key={stateKey}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setGuaraState(stateKey)}
                        className={cn(
                          'min-h-12 rounded-2xl border-2 px-3 py-2 text-xs sm:text-sm font-extrabold transition-all',
                          active
                            ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                            : 'border-border bg-background text-foreground hover:border-primary/45'
                        )}
                      >
                        {t(`LandingPage.guaraState_${stateKey}`)}
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* 3. PULSO-INSPIRED MODULAR BENTO ECOSYSTEM */}
      <section className="py-16 sm:py-24">
        <div className="container mx-auto max-w-6xl px-4 space-y-10">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-wider text-primary">
              {t('LandingPage.bentoEyebrow')}
            </p>
            <h2 className="font-headline text-3xl sm:text-4xl font-extrabold text-foreground leading-tight">
              {t('LandingPage.bentoTitle')}
            </h2>
            <p className="text-base text-muted-foreground leading-relaxed">
              {t('LandingPage.bentoSubtitle')}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Bento 1: 15-factor Scanner + Hand Model */}
            <Card className="lg:col-span-7 rounded-3xl border-border/80 bg-card shadow-sm overflow-hidden">
              <CardContent className="p-6 sm:p-7 flex flex-col justify-between h-full gap-6">
                <div className="space-y-3">
                  <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/12 text-primary">
                    <Camera className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <h3 className="font-headline text-xl sm:text-2xl font-extrabold text-foreground">
                    {t('LandingPage.bentoScanTitle')}
                  </h3>
                  <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                    {t('LandingPage.bentoScanDesc')}
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {[
                      t('PortionTypes.palma'),
                      t('PortionTypes.puño'),
                      t('PortionTypes.puñado'),
                      t('PortionTypes.pulgar'),
                      'INCAP / SMAE / USDA',
                    ].map((tag, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/60 px-3 py-1.5 text-xs font-bold text-foreground"
                      >
                        {i < 4 ? (
                          <Hand className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        ) : (
                          <Database className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        )}
                        {tag}
                      </span>
                    ))}
                  </div>
                  <Link
                    href="/scan"
                    className="inline-flex items-center gap-1.5 text-sm font-extrabold text-primary hover:underline"
                  >
                    <span>{t('LandingPage.bentoScanCta')}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </CardContent>
            </Card>

            {/* Bento 2: Explainable Longevity Score */}
            <Card className="lg:col-span-5 rounded-3xl border-border/80 bg-card shadow-sm">
              <CardContent className="p-6 sm:p-7 flex flex-col justify-between h-full gap-6">
                <div className="space-y-3">
                  <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/12 text-primary">
                    <Activity className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <h3 className="font-headline text-xl sm:text-2xl font-extrabold text-foreground">
                    {t('LandingPage.bentoScoreTitle')}
                  </h3>
                  <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                    {t('LandingPage.bentoScoreDesc')}
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="rounded-2xl border border-border bg-muted/45 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <span className="text-muted-foreground">
                        {t('LandingPage.phoneLongevityLabel')}
                      </span>
                      <span className="text-primary tabular-nums">91 / 100</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                      <div className="h-full w-[91%] rounded-full bg-primary" />
                    </div>
                  </div>
                  <Link
                    href="/today"
                    className="inline-flex items-center gap-1.5 text-sm font-extrabold text-primary hover:underline"
                  >
                    <span>{t('LandingPage.bentoScoreCta')}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </CardContent>
            </Card>

            {/* Bento 3: AEMPS CIMA Timing Radar */}
            <Card className="lg:col-span-5 rounded-3xl border-border/80 bg-card shadow-sm">
              <CardContent className="p-6 sm:p-7 flex flex-col justify-between h-full gap-6">
                <div className="space-y-3">
                  <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-300">
                    <Pill className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <h3 className="font-headline text-xl sm:text-2xl font-extrabold text-foreground">
                    {t('LandingPage.bentoCimaTitle')}
                  </h3>
                  <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                    {t('LandingPage.bentoCimaDesc')}
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {[
                      t('LandingPage.bentoCimaChip1'),
                      t('LandingPage.bentoCimaChip2'),
                      t('LandingPage.bentoCimaChip3'),
                    ].map((chip, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1.5 text-xs font-extrabold text-amber-900 dark:text-amber-200"
                      >
                        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {chip}
                      </span>
                    ))}
                  </div>
                  <Link
                    href="/onboarding"
                    className="inline-flex items-center gap-1.5 text-sm font-extrabold text-primary hover:underline"
                  >
                    <span>{t('LandingPage.bentoCimaCta')}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </CardContent>
            </Card>

            {/* Bento 4: Coach Morfeo + Chrononutrition */}
            <Card className="lg:col-span-7 rounded-3xl border-border/80 bg-card shadow-sm">
              <CardContent className="p-6 sm:p-7 flex flex-col justify-between h-full gap-6">
                <div className="space-y-3">
                  <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/12 text-primary">
                    <Bot className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <h3 className="font-headline text-xl sm:text-2xl font-extrabold text-foreground">
                    {t('LandingPage.bentoMorfeoTitle')}
                  </h3>
                  <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                    {t('LandingPage.bentoMorfeoDesc')}
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="rounded-2xl border border-border bg-muted/45 p-4 space-y-2.5">
                    <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-3.5 py-2 text-xs sm:text-sm font-bold text-primary-foreground">
                      {t('LandingPage.bentoMorfeoBubbleUser')}
                    </div>
                    <div className="mr-auto max-w-[92%] rounded-2xl rounded-bl-sm border border-border bg-card px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-foreground leading-relaxed">
                      {t('LandingPage.bentoMorfeoBubbleAi')}
                    </div>
                  </div>
                  <Link
                    href="/coach"
                    className="inline-flex items-center gap-1.5 text-sm font-extrabold text-primary hover:underline"
                  >
                    <span>{t('LandingPage.bentoMorfeoCta')}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* 4. HOW IT WORKS IN 3 CALM STEPS + FLEXIBLE EATING STYLES */}
      <section className="border-y border-border/70 bg-card/55 py-16 sm:py-24">
        <div className="container mx-auto max-w-6xl px-4 space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <p className="text-xs font-extrabold uppercase tracking-wider text-primary">
              {t('LandingPage.stepsEyebrow')}
            </p>
            <h2 className="font-headline text-3xl sm:text-4xl font-extrabold text-foreground">
              {t('LandingPage.stepsTitle')}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                num: t('LandingPage.step1Num'),
                title: t('LandingPage.step1Title'),
                desc: t('LandingPage.step1Desc'),
              },
              {
                num: t('LandingPage.step2Num'),
                title: t('LandingPage.step2Title'),
                desc: t('LandingPage.step2Desc'),
              },
              {
                num: t('LandingPage.step3Num'),
                title: t('LandingPage.step3Title'),
                desc: t('LandingPage.step3Desc'),
              },
            ].map((item) => (
              <Card key={item.num} className="rounded-3xl border-border/80 bg-card shadow-sm">
                <CardContent className="p-6 space-y-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/15 font-headline text-sm font-extrabold text-primary tabular-nums">
                    {item.num}
                  </span>
                  <h3 className="font-headline text-lg font-extrabold text-foreground">
                    {item.title}
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Pulso-style Dietary Flexibility Strip */}
          <div className="rounded-3xl border border-border/80 bg-card p-6 text-center space-y-4">
            <p className="font-headline text-base font-extrabold text-foreground">
              {t('LandingPage.stylesTitle')}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {eatingStyles.map((style, idx) => (
                <span
                  key={idx}
                  className="rounded-full border border-border bg-muted/60 px-4 py-1.5 text-xs sm:text-sm font-bold text-foreground"
                >
                  {style}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. AUTHORITY (MAUREEN BARAHONA) + PULSO PRIVACY & TRANSPARENCY */}
      <section className="py-16 sm:py-24">
        <div className="container mx-auto max-w-6xl px-4 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Creator Portrait & Story */}
            <div className="lg:col-span-5">
              {maureenImage && (
                <div className="relative aspect-[4/5] max-w-sm mx-auto rounded-[2.25rem] overflow-hidden border-4 border-border shadow-xl bg-muted">
                  <Image
                    src={maureenImage.imageUrl}
                    alt={maureenImage.description}
                    fill
                    className="object-cover"
                    data-ai-hint={maureenImage.imageHint}
                    sizes="(max-width: 1024px) 100vw, 40vw"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                  <div className="absolute bottom-5 left-5 right-5 rounded-2xl bg-black/50 backdrop-blur-md border border-white/15 p-4 space-y-1">
                    <p className="font-headline text-sm font-extrabold text-white">
                      Maureen Barahona
                    </p>
                    <p className="text-xs font-medium text-white/85">
                      {t('LandingPage.creatorRole')}
                    </p>
                    <p className="text-xs italic text-white/95 pt-1">
                      {t('LandingPage.creatorQuote')}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Mission + Privacy Commitments */}
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-3">
                <p className="text-xs font-extrabold uppercase tracking-wider text-primary">
                  {t('LandingPage.creatorEyebrow')}
                </p>
                <h2 className="font-headline text-3xl sm:text-4xl font-extrabold text-foreground leading-tight">
                  {t('LandingPage.creatorTitle')}
                </h2>
                <p className="text-base text-foreground/90 leading-relaxed">
                  {t('LandingPage.creatorText1')}
                </p>
                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                  {t('LandingPage.creatorText2')}
                </p>
              </div>

              <div className="space-y-3 pt-2">
                <h3 className="font-headline text-base font-extrabold text-foreground">
                  {t('LandingPage.privacyTitle')}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    {
                      icon: Lock,
                      title: t('LandingPage.privacy1Title'),
                      desc: t('LandingPage.privacy1Desc'),
                    },
                    {
                      icon: Database,
                      title: t('LandingPage.privacy2Title'),
                      desc: t('LandingPage.privacy2Desc'),
                    },
                    {
                      icon: ShieldCheck,
                      title: t('LandingPage.privacy3Title'),
                      desc: t('LandingPage.privacy3Desc'),
                    },
                  ].map((pillar, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl border border-border bg-card p-4 space-y-2"
                    >
                      <pillar.icon className="h-5 w-5 text-primary" aria-hidden="true" />
                      <p className="font-headline text-sm font-extrabold text-foreground">
                        {pillar.title}
                      </p>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {pillar.desc}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. TRANSPARENT 3-TIER PREVIEW + FINAL GUARA CTA */}
      <section className="border-t border-border/70 bg-card/55 py-16 sm:py-24">
        <div className="container mx-auto max-w-6xl px-4 space-y-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-primary">
                {t('LandingPage.tiersEyebrow')}
              </p>
              <h2 className="font-headline text-2xl sm:text-3xl font-extrabold text-foreground">
                {t('LandingPage.tiersTitle')}
              </h2>
            </div>
            <Button asChild variant="outline" className="min-h-12 rounded-2xl font-bold shrink-0">
              <Link href="/onboarding">
                {t('LandingPage.tiersCta')}
                <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="rounded-3xl border-border bg-card shadow-sm">
              <CardContent className="p-6 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-headline text-base font-extrabold text-foreground">
                    {t('Onboarding.tierFreeName')}
                  </h3>
                  <span className="font-headline text-lg font-extrabold text-primary">
                    {t('Onboarding.tierFreePrice')}
                  </span>
                </div>
                <p className="text-xs font-bold text-muted-foreground">
                  {t('Onboarding.tierFreeAudience')}
                </p>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {t('Onboarding.tierFreeDesc')}
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-3xl border-2 border-primary bg-primary/5 shadow-sm">
              <CardContent className="p-6 space-y-2.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-extrabold text-primary-foreground">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  {t('Onboarding.tierRecommended')}
                </span>
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-headline text-base font-extrabold text-foreground">
                    {t('Onboarding.tierProName')}
                  </h3>
                  <span className="font-headline text-sm font-extrabold text-primary">
                    $4.99–$12.99
                  </span>
                </div>
                <p className="text-xs font-bold text-muted-foreground">
                  {t('Onboarding.tierProAudience')}
                </p>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  {t('Onboarding.tierProDesc')}
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-3xl border-border bg-card shadow-sm">
              <CardContent className="p-6 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 font-headline text-base font-extrabold text-foreground">
                    <Building2 className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                    {t('Onboarding.tierClinicName')}
                  </h3>
                  <span className="font-headline text-sm font-extrabold text-foreground">
                    {t('Onboarding.tierClinicPrice')}
                  </span>
                </div>
                <p className="text-xs font-bold text-muted-foreground">
                  {t('Onboarding.tierClinicAudience')}
                </p>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {t('Onboarding.tierClinicDesc')}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Closing Guara CTA Card */}
          <div className="rounded-[2.25rem] border border-primary/25 bg-gradient-to-br from-primary/12 via-card to-accent/10 p-7 sm:p-10 text-center space-y-5 shadow-sm">
            <div className="flex justify-center">
              <Mascot estado="contenta" size="lg" />
            </div>
            <div className="max-w-xl mx-auto space-y-2">
              <h2 className="font-headline text-2xl sm:text-3xl font-extrabold text-foreground">
                {t('LandingPage.finalTitle')}
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                {t('LandingPage.finalSubtitle')}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row justify-center gap-3 pt-1">
              <Button
                asChild
                size="lg"
                className="min-h-14 px-8 rounded-2xl text-base font-extrabold"
              >
                <Link href="/onboarding">
                  <span>{t('LandingPage.finalPrimaryCta')}</span>
                  <ArrowRight className="ml-2 h-5 w-5" aria-hidden="true" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="min-h-14 px-7 rounded-2xl text-base font-bold bg-card"
              >
                <Link href="/today">{t('LandingPage.finalSecondaryCta')}</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
