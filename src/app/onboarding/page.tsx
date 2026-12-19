'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useLanguage } from '@/context/language-context';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default function OnboardingPage() {
  const { t } = useLanguage();

  return (
    <div className="container mx-auto max-w-md px-4 py-12 flex flex-col justify-center min-h-[80vh]">
      <Card className="rounded-2xl border-border shadow-sm">
        <CardHeader className="text-center space-y-2">
          <CardTitle className="font-headline text-2xl font-extrabold">
            {t('OnboardingPage.title')}
          </CardTitle>
          <CardDescription className="text-base">
            {t('OnboardingPage.subtitle')}
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <Button asChild className="w-full min-h-12 rounded-2xl text-base font-bold">
            <Link href="/today">
              {t('OnboardingPage.ctaStart')}
              <ArrowRight className="ml-2 h-5 w-5" aria-hidden="true" />
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
