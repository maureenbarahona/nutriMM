'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  ctaLabel: string;
  ctaHref: string;
}

export function EmptyState({
  icon,
  title,
  description,
  ctaLabel,
  ctaHref,
}: EmptyStateProps) {
  return (
    <Card className="rounded-2xl border-border shadow-sm">
      <CardContent className="flex flex-col items-center text-center px-6 py-8 space-y-4">
        <div className="flex min-h-20 min-w-20 items-center justify-center rounded-3xl bg-primary-soft/45 p-2 text-foreground">
          {icon}
        </div>
        <div className="space-y-1.5 max-w-sm">
          <h2 className="font-headline text-xl font-extrabold text-foreground">{title}</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
        </div>
        <Button asChild className="w-full sm:w-auto min-h-12 px-6 rounded-2xl text-base font-bold">
          <Link href={ctaHref}>{ctaLabel}</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
