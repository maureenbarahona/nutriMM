'use client';

import { Check, Sparkles, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useLanguage } from '@/context/language-context';

interface PaywallScreenProps {
  onContinueFree: () => void;
}

/**
 * Soft paywall MOCKUP screen (zero real payment integration).
 * Only displayed when NEXT_PUBLIC_PAYWALL_ENABLED=true.
 */
export function PaywallScreen({ onContinueFree }: PaywallScreenProps) {
  const { t } = useLanguage();

  const features = [
    t('Paywall.feature1'),
    t('Paywall.feature2'),
    t('Paywall.feature3'),
    t('Paywall.feature4'),
  ];

  return (
    <section className="space-y-6">
      <header className="space-y-2 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/25 text-foreground">
          <Sparkles className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-foreground">
          {t('Paywall.title')}
        </h1>
        <p className="text-base text-muted-foreground">{t('Paywall.subtitle')}</p>
      </header>

      <Card className="rounded-3xl border-2 border-primary/30 bg-card shadow-sm">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-headline text-lg font-extrabold text-foreground">
              {t('Paywall.proBadge')}
            </span>
            <span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-extrabold text-foreground">
              {t('Paywall.mockupBadge')}
            </span>
          </div>

          <ul className="space-y-2.5">
            {features.map((feat, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-sm font-semibold text-foreground">
                <Check className="h-5 w-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                <span>{feat}</span>
              </li>
            ))}
          </ul>

          <p className="flex items-center gap-2 text-xs text-muted-foreground pt-2 border-t border-border">
            <ShieldCheck className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
            <span>{t('Paywall.mockupNote')}</span>
          </p>
        </CardContent>
      </Card>

      <div className="space-y-2.5">
        <Button
          type="button"
          onClick={onContinueFree}
          className="w-full min-h-12 rounded-2xl text-base font-extrabold"
        >
          {t('Paywall.continueFreeCta')}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          {t('Paywall.freeNote')}
        </p>
      </div>
    </section>
  );
}
