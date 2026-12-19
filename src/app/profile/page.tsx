'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Globe, KeyRound, Palette, ShieldCheck, Info } from 'lucide-react';
import { useLanguage } from '@/context/language-context';
import { useTheme, type ThemeMode } from '@/context/theme-context';
import { useEntitlements } from '@/hooks/use-entitlements';
import {
  detectDefaultCountryCode,
  saveCountryCode,
  SUPPORTED_COUNTRIES,
} from '@/lib/api';
import { BMICalculator } from '@/components/bmi-calculator';
import { LanguageSwitcher } from '@/components/language-switcher';
import { TokenDialog } from '@/components/token-dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export default function ProfilePage() {
  const { t } = useLanguage();
  const { theme, setTheme } = useTheme();
  const { advancedPortions } = useEntitlements();
  const [countryCode, setCountryCode] = useState('HN');

  useEffect(() => {
    setCountryCode(detectDefaultCountryCode());
  }, []);

  const handleCountryChange = (code: string) => {
    setCountryCode(code);
    saveCountryCode(code);
  };

  return (
    <div className="container mx-auto max-w-4xl px-4 py-6 space-y-6">
      <header className="space-y-1">
        <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-foreground">
          {t('ProfilePage.title')}
        </h1>
        <p className="text-base text-muted-foreground">{t('ProfilePage.subtitle')}</p>
      </header>

      <Card className="rounded-2xl border-border shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-extrabold">{t('ProfilePage.preferencesTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-1">
            <div className="flex items-center gap-2 font-semibold text-sm">
              <Globe className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>{t('ProfilePage.countryLabel')}</span>
            </div>
            <Select value={countryCode} onValueChange={handleCountryChange}>
              <SelectTrigger className="w-full sm:w-[230px] min-h-12 rounded-xl">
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
              <Badge
                variant="secondary"
                className="bg-primary-soft text-foreground font-bold"
              >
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

      <BMICalculator />

      <Card className="rounded-2xl border-border shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-extrabold">{t('ProfilePage.legalTitle')}</CardTitle>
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
          <div className="flex items-start gap-2 rounded-xl bg-muted p-3 text-sm text-muted-foreground">
            <Info className="h-4 w-4 shrink-0 mt-0.5 text-primary" aria-hidden="true" />
            <p>{t('ProfilePage.disclaimer')}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
