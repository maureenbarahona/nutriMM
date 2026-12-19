'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { useLanguage } from '@/context/language-context';
import { Mascot } from '@/components/mascot';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export default function CoachPage() {
  const { t } = useLanguage();

  return (
    <div className="container mx-auto max-w-xl px-4 py-10">
      <Card className="rounded-3xl border-border text-center shadow-sm">
        <CardHeader className="space-y-3 items-center">
          <Mascot estado="reposo" size="md" />
          <Badge className="bg-accent text-accent-foreground font-bold px-3 py-1 rounded-full">
            {t('CoachPage.badge')}
          </Badge>
          <CardTitle className="font-headline text-2xl font-extrabold">
            {t('CoachPage.title')}
          </CardTitle>
          <CardDescription className="text-base leading-relaxed">
            {t('CoachPage.description')}
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-2 pb-6">
          <Button asChild className="min-h-12 rounded-2xl px-6 font-bold">
            <Link href="/today">
              <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
              {t('CoachPage.cta')}
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
