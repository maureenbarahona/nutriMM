'use client';

import type { DietosyntheticResult, NutrientAdequacy } from '@shared/nutrition-math';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';

interface DietosyntheticTableProps {
  result: DietosyntheticResult;
}

function formatCellValue(value: number | null, isAdequacy: boolean): string {
  if (value === null) return isAdequacy ? 'N/A' : '—';
  if (isAdequacy) return `${value.toFixed(1)}%`;
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function adequacyCellClass(metric: NutrientAdequacy): string {
  return metric.enRango
    ? 'text-emerald-700 dark:text-emerald-400 font-extrabold'
    : 'text-amber-700 dark:text-amber-400 font-extrabold';
}

/**
 * Renders the SMAE Cuadro Dietosintético strictly in the mandatory Section 5 order:
 * Columns: Grupo | raciones | kcal | Carb | Proteina | Lipidos
 * Partial cuts:
 *   1. Leche -> Frutas -> Cereales con -> Cereales sin -> Legumbres -> Verduras -> Sumar
 *   2. AOA (MBAG/BAG/MAG) -> Grasa con Proteina -> Suma
 *   3. Grasas sin proteina -> Total -> Meta calculada -> % de adecuación
 */
export function DietosyntheticTable({ result }: DietosyntheticTableProps) {
  const { tabla, adecuacion, notasClinicas } = result;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="font-headline text-lg font-extrabold text-foreground">
            Cuadro Dietosintético (SMAE)
          </h3>
          {adecuacion.valido ? (
            <Badge className="bg-emerald-600 text-white hover:bg-emerald-600 gap-1">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Adecuación 95%–105% válida
            </Badge>
          ) : (
            <Badge variant="destructive" className="gap-1">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              Revisar rango 95%–105%
            </Badge>
          )}
        </div>
        <span className="text-xs font-semibold text-muted-foreground">
          Rango clínico obligatorio: {adecuacion.rangoMinPct}% a {adecuacion.rangoMaxPct}%
        </span>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/60">
              <TableHead className="font-extrabold text-foreground">Grupo</TableHead>
              <TableHead className="text-right font-extrabold text-foreground">raciones</TableHead>
              <TableHead className="text-right font-extrabold text-foreground">kcal</TableHead>
              <TableHead className="text-right font-extrabold text-foreground">Carb</TableHead>
              <TableHead className="text-right font-extrabold text-foreground">Proteina</TableHead>
              <TableHead className="text-right font-extrabold text-foreground">Lipidos</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tabla.map((row) => {
              const isSubtotal =
                row.kind === 'subtotal_block_1' || row.kind === 'subtotal_block_1_2';
              const isTotal = row.kind === 'total';
              const isMeta = row.kind === 'meta';
              const isAdequacy = row.kind === 'adequacy';

              return (
                <TableRow
                  key={row.id}
                  className={cn(
                    isSubtotal && 'bg-secondary/50 font-bold border-t-2 border-border',
                    isTotal && 'bg-primary/10 font-extrabold border-t-2 border-primary/40',
                    isMeta && 'bg-muted/30 font-semibold',
                    isAdequacy && 'bg-muted/50 font-extrabold border-t border-border'
                  )}
                >
                  <TableCell className={cn('whitespace-nowrap', (isSubtotal || isTotal || isAdequacy) && 'font-extrabold')}>
                    {row.grupo}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {row.raciones === null ? '' : row.raciones}
                  </TableCell>
                  <TableCell
                    className={cn(
                      'text-right tabular-nums',
                      isAdequacy && adequacyCellClass(adecuacion.kcal)
                    )}
                  >
                    {formatCellValue(row.kcal, isAdequacy)}
                  </TableCell>
                  <TableCell
                    className={cn(
                      'text-right tabular-nums',
                      isAdequacy && adequacyCellClass(adecuacion.cho)
                    )}
                  >
                    {formatCellValue(row.carb, isAdequacy)}
                  </TableCell>
                  <TableCell
                    className={cn(
                      'text-right tabular-nums',
                      isAdequacy && adequacyCellClass(adecuacion.pro)
                    )}
                  >
                    {formatCellValue(row.proteina, isAdequacy)}
                  </TableCell>
                  <TableCell
                    className={cn(
                      'text-right tabular-nums',
                      isAdequacy && adequacyCellClass(adecuacion.lip)
                    )}
                  >
                    {formatCellValue(row.lipidos, isAdequacy)}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {adecuacion.advertencias.length > 0 && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 space-y-1.5 text-sm">
          <p className="font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            Ajuste sugerido para cumplir 95%–105%
          </p>
          <ul className="list-disc pl-5 space-y-0.5 text-xs text-amber-900 dark:text-amber-200">
            {adecuacion.advertencias.map((warn) => (
              <li key={warn}>{warn}</li>
            ))}
          </ul>
        </div>
      )}

      {notasClinicas.length > 0 && (
        <div className="rounded-2xl border border-border bg-muted/40 p-3.5 space-y-1.5 text-xs text-muted-foreground">
          <p className="font-bold text-foreground flex items-center gap-1.5">
            <Info className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
            Notas clínicas aplicadas
          </p>
          <ul className="list-disc pl-5 space-y-0.5">
            {notasClinicas.map((nota) => (
              <li key={nota}>{nota}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
