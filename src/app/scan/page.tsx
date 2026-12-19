'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Camera, Search, Scale } from 'lucide-react';
import { ScanForm } from '@/components/scan-form';
import { ManualEntryForm } from '@/components/manual-entry-form';
import { PortionEstimatorForm } from '@/components/portion-estimator-form';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/context/language-context';
import { useEntitlements } from '@/hooks/use-entitlements';
import { cn } from '@/lib/utils';

type ScanMode = 'photo' | 'text' | 'portions';

function ScanContent() {
  const searchParams = useSearchParams();
  const { t } = useLanguage();
  const { advancedPortions } = useEntitlements();

  const initialParam = searchParams.get('mode');
  const [mode, setMode] = useState<ScanMode>(
    initialParam === 'text' ? 'text' : initialParam === 'portions' ? 'portions' : 'photo'
  );

  useEffect(() => {
    const m = searchParams.get('mode');
    if (m === 'text' || m === 'portions' || m === 'photo') {
      setMode(m);
    }
  }, [searchParams]);

  return (
    <div className="container mx-auto max-w-3xl px-4 py-6 space-y-6">
      <header className="space-y-1">
        <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-foreground">
          {t('HomePage.title')}
        </h1>
        <p className="text-base text-muted-foreground">{t('HomePage.subtitle')}</p>
      </header>

      <div
        role="tablist"
        aria-label={t('Navigation.scan')}
        className={cn(
          'grid gap-2 rounded-2xl bg-muted p-1.5',
          advancedPortions ? 'grid-cols-3' : 'grid-cols-2'
        )}
      >
        <Button
          type="button"
          role="tab"
          aria-selected={mode === 'photo'}
          variant={mode === 'photo' ? 'default' : 'ghost'}
          onClick={() => setMode('photo')}
          className="min-h-12 rounded-xl font-bold text-sm"
        >
          <Camera className="mr-1.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{t('ScanTabs.photo')}</span>
        </Button>

        <Button
          type="button"
          role="tab"
          aria-selected={mode === 'text'}
          variant={mode === 'text' ? 'default' : 'ghost'}
          onClick={() => setMode('text')}
          className="min-h-12 rounded-xl font-bold text-sm"
        >
          <Search className="mr-1.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{t('ScanTabs.text')}</span>
        </Button>

        {advancedPortions && (
          <Button
            type="button"
            role="tab"
            aria-selected={mode === 'portions'}
            variant={mode === 'portions' ? 'default' : 'ghost'}
            onClick={() => setMode('portions')}
            className="min-h-12 rounded-xl font-bold text-sm"
          >
            <Scale className="mr-1.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{t('ScanTabs.portions')}</span>
          </Button>
        )}
      </div>

      {mode === 'photo' && <ScanForm />}
      {mode === 'text' && <ManualEntryForm />}
      {mode === 'portions' && <PortionEstimatorForm />}
    </div>
  );
}

export default function ScanPage() {
  return (
    <Suspense fallback={<div className="container mx-auto max-w-3xl px-4 py-8" />}>
      <ScanContent />
    </Suspense>
  );
}
