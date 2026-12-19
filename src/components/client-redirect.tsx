'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useLanguage } from '@/context/language-context';

export function ClientRedirect({ to }: { to: string }) {
  const router = useRouter();
  const { t } = useLanguage();

  useEffect(() => {
    router.replace(to);
  }, [router, to]);

  return (
    <div className="container mx-auto px-4 py-16 text-center text-muted-foreground">
      <p className="text-base">{t('Redirect.loading')}</p>
    </div>
  );
}
