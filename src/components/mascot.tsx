'use client';

import { cn } from '@/lib/utils';

export type MascotState = 'reposo' | 'comiendo' | 'contenta' | 'pensando';

interface MascotProps {
  estado?: MascotState;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  label?: string;
}

const SIZE_CLASSES: Record<NonNullable<MascotProps['size']>, string> = {
  sm: 'h-12 w-12',
  md: 'h-20 w-20',
  lg: 'h-28 w-28',
};

/**
 * Original SVG mascot: Guara (Honduras scarlet macaw — Ara macao).
 * Rounded, warm, guilt-free character. Never renders sad or angry expressions.
 * Animations use CSS only and respect prefers-reduced-motion.
 */
export function Mascot({
  estado = 'reposo',
  size = 'md',
  className,
  label,
}: MascotProps) {
  const isDecorative = !label;

  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      role={isDecorative ? undefined : 'img'}
      aria-label={isDecorative ? undefined : label}
      aria-hidden={isDecorative ? true : undefined}
      className={cn(
        SIZE_CLASSES[size],
        'shrink-0 select-none',
        estado === 'reposo' && 'guara-float',
        estado === 'contenta' && 'guara-bounce',
        estado === 'pensando' && 'guara-tilt',
        className
      )}
    >
      {/* Soft warm halo */}
      <circle cx="48" cy="52" r="38" fill="hsl(var(--primary-soft) / 0.35)" />

      {/* Tail feathers (blue + red) */}
      <path
        d="M52 72 L64 89 C60 91 54 90 50 85 L44 74 Z"
        fill="#4EA1D3"
      />
      <path
        d="M46 73 L54 90 C49 91 45 89 42 84 L38 74 Z"
        fill="hsl(var(--guara))"
      />

      {/* Crest feathers */}
      <path
        d="M39 20 C37 12 45 10 49 17 C51 11 58 13 56 21 Z"
        fill="hsl(var(--guara))"
      />

      {/* Rounded scarlet body & head */}
      <path
        d="M27 46 C27 29 36 18 49 18 C61 18 70 29 70 46 C70 64 60 76 47 76 C35 76 27 64 27 46 Z"
        fill="hsl(var(--guara))"
      />

      {/* Tricolor macaw wing (scarlet -> warm yellow -> soft sky blue) */}
      <g
        className={cn(
          estado === 'contenta' && 'origin-[56px_48px] -rotate-12 transition-transform'
        )}
      >
        <path
          d="M50 42 C63 40 73 48 71 61 C69 69 61 73 53 71 C49 62 48 51 50 42 Z"
          fill="#F5C451"
        />
        <path
          d="M54 54 C64 53 71 57 70 64 C68 70 61 73 54 71 Z"
          fill="#4EA1D3"
        />
      </g>

      {/* Warm cream cheek patch */}
      <ellipse cx="40" cy="39" rx="11" ry="9.5" fill="#FFF7EA" />

      {/* Friendly eye (happy arc when contenta, gentle round eye otherwise) */}
      {estado === 'contenta' ? (
        <path
          d="M35.5 38.5 C37 35.5 41 35.5 42.5 38.5"
          stroke="#14301F"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      ) : (
        <>
          <circle cx="39" cy="37.5" r="3.2" fill="#14301F" />
          <circle cx="40.1" cy="36.4" r="1.1" fill="#FFFFFF" />
        </>
      )}

      {/* Curved macaw beak */}
      <path
        d="M29 37 C22 37 19 42 22 48 C25 46 28 45 31 44 Z"
        fill="#F5D393"
        stroke="#14301F"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M24 45 C25 48 29 48 31 45 Z"
        fill="#3A4740"
      />

      {/* Little feet */}
      <path
        d="M41 75 L39 81 M44 75 L44 81 M52 75 L52 81 M55 75 L57 81"
        stroke="#3A4740"
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* State accent: eating a fresh green fruit/leaf */}
      {estado === 'comiendo' && (
        <g>
          <circle cx="20" cy="51" r="4.5" fill="hsl(var(--primary))" />
          <path
            d="M20 46.5 C21 43 24 43 24.5 45.5"
            stroke="hsl(var(--primary))"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      )}

      {/* State accent: cheerful sparkles when contenta */}
      {estado === 'contenta' && (
        <g fill="hsl(var(--accent))">
          <circle cx="20" cy="24" r="3" />
          <circle cx="77" cy="28" r="2.5" />
          <circle cx="74" cy="18" r="1.8" fill="hsl(var(--primary))" />
        </g>
      )}

      {/* State accent: gentle thinking dots when pensando */}
      {estado === 'pensando' && (
        <g fill="hsl(var(--primary))">
          <circle cx="67" cy="23" r="2.2" opacity="0.6" />
          <circle cx="74" cy="18" r="2.8" opacity="0.8" />
          <circle cx="82" cy="13" r="3.4" />
        </g>
      )}
    </svg>
  );
}
