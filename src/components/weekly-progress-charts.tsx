'use client';

import { useMemo } from 'react';
import { format, isSameDay, parseISO, subDays } from 'date-fns';
import { es as esLocale, enUS } from 'date-fns/locale';
import { useFoodLog } from '@/hooks/use-food-log';
import { useLanguage } from '@/context/language-context';
import {
  DEFAULT_DAILY_GOALS,
  calculateDailyScore,
  calculateDayTotals,
  type DailyGoals,
} from '@/lib/score';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface WeeklyProgressChartsProps {
  goals?: DailyGoals;
}

interface DayPoint {
  dateKey: string;
  dayLabel: string;
  fullDateLabel: string;
  calories: number;
  score: number;
  mealsCount: number;
}

export function WeeklyProgressCharts({
  goals = DEFAULT_DAILY_GOALS,
}: WeeklyProgressChartsProps) {
  const { log, isLoaded } = useFoodLog();
  const { t, locale } = useLanguage();
  const dateLocale = locale === 'es' ? esLocale : enUS;

  const days = useMemo<DayPoint[]>(() => {
    const today = new Date();
    return Array.from({ length: 7 }, (_, idx) => {
      const date = subDays(today, 6 - idx);
      const dayItems = log.filter((item) => {
        try {
          return isSameDay(parseISO(item.createdAt), date);
        } catch {
          return false;
        }
      });
      const totals = calculateDayTotals(dayItems);
      const scoreResult = calculateDailyScore(dayItems, goals);
      return {
        dateKey: format(date, 'yyyy-MM-dd'),
        dayLabel: format(date, 'EEE', { locale: dateLocale }).slice(0, 3),
        fullDateLabel: format(date, 'PPP', { locale: dateLocale }),
        calories: Math.round(totals.calories),
        score: scoreResult.score,
        mealsCount: dayItems.length,
      };
    });
  }, [log, goals, dateLocale]);

  if (!isLoaded || log.length === 0) {
    return null;
  }

  const maxCal = Math.max(
    goals.calories * 1.15,
    ...days.map((d) => d.calories),
    500
  );
  const avgCalories = Math.round(
    days.reduce((sum, d) => sum + d.calories, 0) / Math.max(1, days.filter((d) => d.mealsCount > 0).length || 1)
  );
  const activeDays = days.filter((d) => d.mealsCount > 0);
  const avgScore =
    activeDays.length > 0
      ? Math.round(activeDays.reduce((sum, d) => sum + d.score, 0) / activeDays.length)
      : 0;

  // Bar chart geometry
  const barChartW = 336;
  const barChartH = 148;
  const padTop = 14;
  const padBottom = 26;
  const plotH = barChartH - padTop - padBottom;
  const goalY = padTop + plotH * (1 - goals.calories / maxCal);

  // Trend line geometry
  const lineChartW = 336;
  const lineChartH = 148;
  const linePadX = 24;
  const lineStepX = (lineChartW - linePadX * 2) / 6;
  const lineCoords = days.map((d, i) => {
    const x = linePadX + i * lineStepX;
    const y = padTop + plotH * (1 - Math.min(100, Math.max(0, d.score)) / 100);
    return { x, y, day: d };
  });
  const polylinePoints = lineCoords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPoints = `${linePadX},${padTop + plotH} ${polylinePoints} ${linePadX + 6 * lineStepX},${padTop + plotH}`;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* 1. Weekly Calories Bar Chart */}
      <Card className="rounded-3xl border-border/70 shadow-sm">
        <CardHeader className="pb-2">
          <div className="flex items-baseline justify-between gap-2">
            <CardTitle className="font-headline text-lg font-extrabold text-foreground">
              {t('ProgressCharts.caloriesTitle')}
            </CardTitle>
            <span className="text-sm font-bold tabular-nums text-muted-foreground">
              {t('ProgressCharts.avgShort', { value: avgCalories, unit: 'kcal' })}
            </span>
          </div>
        </CardHeader>
        <CardContent className="pt-1">
          <figure className="space-y-2">
            <svg
              viewBox={`0 0 ${barChartW} ${barChartH}`}
              role="img"
              aria-label={t('ProgressCharts.caloriesAria', { goal: goals.calories })}
              className="w-full h-auto overflow-visible"
            >
              {/* Goal dashed reference line */}
              <line
                x1="8"
                x2={barChartW - 8}
                y1={goalY}
                y2={goalY}
                stroke="hsl(var(--muted-foreground) / 0.4)"
                strokeWidth="1.25"
                strokeDasharray="4 4"
              />
              {days.map((d, idx) => {
                const slotW = (barChartW - 16) / 7;
                const barW = Math.min(28, slotW - 12);
                const x = 8 + idx * slotW + (slotW - barW) / 2;
                const barH = d.calories > 0 ? Math.max(6, (d.calories / maxCal) * plotH) : 4;
                const y = padTop + plotH - barH;
                const isOver = d.calories > goals.calories;
                const fill =
                  d.calories === 0
                    ? 'hsl(var(--muted))'
                    : isOver
                      ? 'hsl(var(--accent))'
                      : 'hsl(var(--primary))';
                return (
                  <g key={d.dateKey}>
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={barH}
                      rx="7"
                      fill={fill}
                    />
                    <text
                      x={x + barW / 2}
                      y={barChartH - 6}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="700"
                      fill="hsl(var(--muted-foreground))"
                    >
                      {d.dayLabel}
                    </text>
                  </g>
                );
              })}
            </svg>
            <figcaption className="text-xs text-muted-foreground">
              {t('ProgressCharts.caloriesCaption', { goal: goals.calories })}
            </figcaption>
            <ul className="sr-only">
              {days.map((d) => (
                <li key={d.dateKey}>
                  {d.fullDateLabel}: {d.calories} kcal
                </li>
              ))}
            </ul>
          </figure>
        </CardContent>
      </Card>

      {/* 2. Weekly Daily Score Trend Line */}
      <Card className="rounded-3xl border-border/70 shadow-sm">
        <CardHeader className="pb-2">
          <div className="flex items-baseline justify-between gap-2">
            <CardTitle className="font-headline text-lg font-extrabold text-foreground">
              {t('ProgressCharts.scoreTitle')}
            </CardTitle>
            <span className="text-sm font-bold tabular-nums text-primary">
              {t('ProgressCharts.avgShort', { value: avgScore, unit: '/ 100' })}
            </span>
          </div>
        </CardHeader>
        <CardContent className="pt-1">
          <figure className="space-y-2">
            <svg
              viewBox={`0 0 ${lineChartW} ${lineChartH}`}
              role="img"
              aria-label={t('ProgressCharts.scoreAria', { avg: avgScore })}
              className="w-full h-auto overflow-visible"
            >
              {/* Baseline gridlines at 50 and 100 */}
              <line
                x1={linePadX}
                x2={lineChartW - linePadX}
                y1={padTop}
                y2={padTop}
                stroke="hsl(var(--border))"
                strokeWidth="1"
              />
              <line
                x1={linePadX}
                x2={lineChartW - linePadX}
                y1={padTop + plotH / 2}
                y2={padTop + plotH / 2}
                stroke="hsl(var(--border))"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <line
                x1={linePadX}
                x2={lineChartW - linePadX}
                y1={padTop + plotH}
                y2={padTop + plotH}
                stroke="hsl(var(--border))"
                strokeWidth="1"
              />

              {/* Area fill */}
              <polygon
                points={areaPoints}
                fill="hsl(var(--primary-soft) / 0.35)"
              />

              {/* Trend polyline */}
              <polyline
                fill="none"
                stroke="hsl(var(--primary))"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={polylinePoints}
              />

              {/* Day nodes & labels */}
              {lineCoords.map(({ x, y, day }) => (
                <g key={day.dateKey}>
                  <circle
                    cx={x}
                    cy={y}
                    r={day.mealsCount > 0 ? 5 : 3.5}
                    fill={day.mealsCount > 0 ? 'hsl(var(--primary))' : 'hsl(var(--muted-foreground) / 0.4)'}
                    stroke="hsl(var(--card))"
                    strokeWidth="2"
                  />
                  <text
                    x={x}
                    y={lineChartH - 6}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="700"
                    fill="hsl(var(--muted-foreground))"
                  >
                    {day.dayLabel}
                  </text>
                </g>
              ))}
            </svg>
            <figcaption className="text-xs text-muted-foreground">
              {t('ProgressCharts.scoreCaption')}
            </figcaption>
            <ul className="sr-only">
              {days.map((d) => (
                <li key={d.dateKey}>
                  {d.fullDateLabel}: {d.score} / 100
                </li>
              ))}
            </ul>
          </figure>
        </CardContent>
      </Card>
    </div>
  );
}
