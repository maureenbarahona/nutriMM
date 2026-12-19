'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { UnifiedScanner } from '@/components/unified-scanner';
import { useLanguage } from '@/context/language-context';

function ScanContent() {
  const searchParams = useSearchParams();
  const { t } = useLanguage();
  const initialMode = searchParams.get('mode') === 'text' ? 'text' : 'photo';

  return (
    <div className="container mx-auto max-w-3xl px-4 py-6 space-y-6">
      <header className="space-y-1">
        <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-foreground">
          {t('HomePage.title')}
        </h1>
        <p className="text-base text-muted-foreground">{t('HomePage.subtitle')}</p>
      </header>

      <UnifiedScanner initialMode={initialMode} />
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
