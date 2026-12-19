'use client';

import { useEffect } from 'react';
import { appStorage } from '@/lib/storage';

export const FIRST_LOG_CELEBRATED_KEY = 'nutrimm-first-log-celebrated';

/**
 * Checks whether the one-time first-meal celebration has not yet fired,
 * and atomically marks it as celebrated when triggered.
 */
export function claimFirstMealCelebration(): boolean {
  if (appStorage.get(FIRST_LOG_CELEBRATED_KEY) === '1') {
    return false;
  }
  appStorage.set(FIRST_LOG_CELEBRATED_KEY, '1');
  return true;
}

interface FirstMealConfettiProps {
  active: boolean;
  onDone?: () => void;
}

const PARTICLES = [
  { left: '12%', delay: '0ms', color: 'hsl(var(--primary))' },
  { left: '20%', delay: '80ms', color: 'hsl(var(--accent))' },
  { left: '28%', delay: '40ms', color: 'hsl(var(--guara))' },
  { left: '36%', delay: '120ms', color: 'hsl(var(--primary-soft))' },
  { left: '44%', delay: '20ms', color: 'hsl(var(--primary))' },
  { left: '52%', delay: '90ms', color: 'hsl(var(--accent))' },
  { left: '60%', delay: '50ms', color: 'hsl(var(--guara))' },
  { left: '68%', delay: '110ms', color: 'hsl(var(--primary))' },
  { left: '76%', delay: '30ms', color: 'hsl(var(--accent))' },
  { left: '84%', delay: '70ms', color: 'hsl(var(--guara))' },
  { left: '24%', delay: '140ms', color: 'hsl(var(--primary-soft))' },
  { left: '48%', delay: '160ms', color: 'hsl(var(--primary))' },
  { left: '64%', delay: '130ms', color: 'hsl(var(--accent))' },
  { left: '78%', delay: '150ms', color: 'hsl(var(--primary-soft))' },
];

/**
 * Zero-dependency pure-CSS confetti burst shown ONLY once on the user's very first logged meal.
 * Automatically disabled when prefers-reduced-motion is enabled.
 */
export function FirstMealConfetti({ active, onDone }: FirstMealConfettiProps) {
  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => {
      onDone?.();
    }, 1700);
    return () => window.clearTimeout(timer);
  }, [active, onDone]);

  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-72 overflow-hidden motion-reduce:hidden"
    >
      {PARTICLES.map((p, idx) => (
        <span
          key={idx}
          className="guara-confetti-piece absolute top-0 h-2.5 w-2.5 rounded-sm"
          style={{
            left: p.left,
            animationDelay: p.delay,
            backgroundColor: p.color,
          }}
        />
      ))}
    </div>
  );
}
