'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Sun, Moon, KeyRound, TrendingUp, Camera, Sparkles, User } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Logo } from './icons';
import { useLanguage } from '@/context/language-context';
import { useTheme } from '@/context/theme-context';
import { LanguageSwitcher } from './language-switcher';
import { SiteFooter } from './site-footer';
import { TokenDialog } from './token-dialog';
import { BottomNav } from './bottom-nav';
import { Button } from './ui/button';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { t } = useLanguage();
  const { resolvedTheme, toggleTheme } = useTheme();

  const isOnboarding = pathname === '/onboarding' || pathname === '/onboarding/';
  const isLanding = pathname === '/';

  const desktopItems = [
    { href: '/today', label: t('Navigation.today'), icon: Sun },
    { href: '/progress', label: t('Navigation.progress'), icon: TrendingUp },
    { href: '/scan', label: t('Navigation.scan'), icon: Camera },
    { href: '/coach', label: t('Navigation.coach'), icon: Sparkles },
    { href: '/profile', label: t('Navigation.profile'), icon: User },
  ];

  const isRouteActive = (href: string) =>
    pathname === href || pathname === `${href}/`;

  if (isOnboarding) {
    return (
      <main className="flex-1 min-h-screen safe-area-top safe-area-bottom">
        {children}
      </main>
    );
  }

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-border bg-card/85 backdrop-blur-md safe-area-top">
        <div className="container mx-auto flex h-16 items-center justify-between gap-2 px-4">
          <Link
            href={isLanding ? '/' : '/today'}
            className="flex items-center gap-2 min-h-12 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Logo className="h-8 w-8 text-primary shrink-0" />
            <span className="font-headline text-xl font-extrabold tracking-tight text-foreground">
              {t('NutriMM.title')}
            </span>
          </Link>

          <nav
            aria-label={t('Navigation.mainNavAria')}
            className="hidden md:flex md:items-center md:gap-1"
          >
            {desktopItems.map((item) => {
              const active = isRouteActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'inline-flex items-center gap-2 rounded-xl px-3.5 py-2 min-h-11 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    active
                      ? 'bg-primary-soft text-foreground'
                      : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                  )}
                >
                  <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={t('Theme.toggleAria')}
              className="h-12 w-12 rounded-xl text-foreground"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Moon className="h-5 w-5" aria-hidden="true" />
              )}
            </Button>

            <TokenDialog>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t('Navigation.token')}
                className="h-12 w-12 rounded-xl text-muted-foreground hover:text-foreground md:w-auto md:px-3 md:gap-1.5"
              >
                <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden md:inline text-sm font-semibold">
                  {t('Navigation.token')}
                </span>
              </Button>
            </TokenDialog>

            <div className="hidden sm:block">
              <LanguageSwitcher />
            </div>
          </div>
        </div>
      </header>

      <main className={cn('flex-1', !isLanding && 'pb-24 md:pb-10')}>
        {children}
      </main>

      {isLanding && <SiteFooter />}
      <BottomNav />
    </>
  );
}
