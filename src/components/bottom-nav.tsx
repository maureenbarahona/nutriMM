'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Sun, TrendingUp, Camera, Sparkles, User } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/context/language-context';

export function BottomNav() {
  const pathname = usePathname();
  const { t } = useLanguage();

  const isRouteActive = (href: string) =>
    pathname === href || pathname === `${href}/`;

  const leftItems = [
    { href: '/today', label: t('Navigation.today'), icon: Sun },
    { href: '/progress', label: t('Navigation.progress'), icon: TrendingUp },
  ];

  const rightItems = [
    { href: '/coach', label: t('Navigation.coach'), icon: Sparkles },
    { href: '/profile', label: t('Navigation.profile'), icon: User },
  ];

  const scanActive = isRouteActive('/scan');

  return (
    <nav
      aria-label={t('Navigation.mainNavAria')}
      className="fixed bottom-0 inset-x-0 z-40 border-t border-border bg-card/95 backdrop-blur-md md:hidden safe-area-bottom shadow-[0_-4px_20px_rgba(20,48,31,0.06)]"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5 items-end px-2 pt-1.5 pb-2">
        {leftItems.map((item) => {
          const active = isRouteActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex flex-col items-center justify-center gap-1 rounded-xl min-h-12 px-1 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                active ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-full leading-none">{item.label}</span>
            </Link>
          );
        })}

        <div className="flex flex-col items-center justify-center -mt-5">
          <Link
            href="/scan"
            aria-label={t('Navigation.scan')}
            aria-current={scanActive ? 'page' : undefined}
            className={cn(
              'flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
              scanActive && 'ring-4 ring-primary-soft'
            )}
          >
            <Camera className="h-6 w-6" aria-hidden="true" />
          </Link>
          <span
            className={cn(
              'mt-1 text-xs font-bold leading-none',
              scanActive ? 'text-primary' : 'text-muted-foreground'
            )}
          >
            {t('Navigation.scan')}
          </span>
        </div>

        {rightItems.map((item) => {
          const active = isRouteActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex flex-col items-center justify-center gap-1 rounded-xl min-h-12 px-1 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                active ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-full leading-none">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
