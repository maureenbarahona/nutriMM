'use client';

import { useMemo, useState } from 'react';
import {
  calculateCuadroDietosintetico,
  type SmaeAoaType,
  type SmaeMilkType,
  type TherapeuticPhase,
  type VerdurasMode,
} from '@shared/nutrition-math';
import type { HonduranMenuPlan } from '@shared/schemas';
import { generateDietPlanApi } from '@/lib/api';
import { useUserProfile } from '@/hooks/use-user-profile';
import { useLanguage } from '@/context/language-context';
import { useToast } from '@/hooks/use-toast';
import { DietosyntheticTable } from '@/components/dietosynthetic-table';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Loader2, Sparkles, UtensilsCrossed } from 'lucide-react';

const PHASE_LABELS: Record<TherapeuticPhase, string> = {
  corriente: 'Corriente',
  blanda: 'Blanda',
  suave: 'Suave',
  pure: 'Puré',
  liquidos_completos: 'Líquidos completos',
  liquidos_claros: 'Líquidos claros (~500 kcal, 100% CHO)',
};

export default function CoachPage() {
  const { locale, t } = useLanguage();
  const { dailyGoals } = useUserProfile();
  const { toast } = useToast();

  const [kcalMeta, setKcalMeta] = useState<number>(dailyGoals.calories || 2000);
  const [choPct, setChoPct] = useState<number>(55);
  const [proPct, setProPct] = useState<number>(15);
  const [lipPct, setLipPct] = useState<number>(30);

  const [fase, setFase] = useState<TherapeuticPhase>('corriente');
  const [lecheTipo, setLecheTipo] = useState<SmaeMilkType>('leche_descremada');
  const [aoaTipo, setAoaTipo] = useState<SmaeAoaType>('aoa_bajo');
  const [verdurasModo, setVerdurasModo] = useState<VerdurasMode>('smae_estandar');
  const [intoleranciaLactosa, setIntoleranciaLactosa] = useState(false);
  const [restriccionPotasio, setRestriccionPotasio] = useState(false);

  const [lecheBase, setLecheBase] = useState<number>(1);
  const [frutasBase, setFrutasBase] = useState<number>(3);
  const [cerealesConBase, setCerealesConBase] = useState<number>(0);
  const [leguminosasBase, setLeguminosasBase] = useState<number>(1);
  const [verdurasBase, setVerdurasBase] = useState<number>(3);
  const [grasasConProBase, setGrasasConProBase] = useState<number>(1);

  const [isGenerating, setIsGenerating] = useState(false);
  const [menu, setMenu] = useState<HonduranMenuPlan | null>(null);

  const macroSum = choPct + proPct + lipPct;
  const macroSumValid = Math.abs(macroSum - 100) <= 0.5;

  const handlePhaseChange = (nextPhase: TherapeuticPhase) => {
    setFase(nextPhase);
    setMenu(null);
    if (nextPhase === 'liquidos_claros') {
      setKcalMeta(500);
      setChoPct(100);
      setProPct(0);
      setLipPct(0);
      setLecheBase(0);
      setFrutasBase(0);
      setCerealesConBase(0);
      setLeguminosasBase(0);
      setVerdurasBase(0);
      setGrasasConProBase(0);
    } else if (fase === 'liquidos_claros') {
      setKcalMeta(dailyGoals.calories || 2000);
      setChoPct(55);
      setProPct(15);
      setLipPct(30);
      setLecheBase(1);
      setFrutasBase(3);
      setLeguminosasBase(1);
      setVerdurasBase(3);
      setGrasasConProBase(1);
    }
  };

  const cuadro = useMemo(() => {
    if (!macroSumValid || kcalMeta <= 0) return null;
    try {
      return calculateCuadroDietosintetico({
        kcalMeta,
        choPct,
        proPct,
        lipPct,
        lecheTipo,
        aoaTipo,
        verdurasModo,
        fase,
        intoleranciaLactosa,
        restriccionPotasio,
        racionesBase: {
          leche: lecheBase,
          frutas: frutasBase,
          cerealesConGrasa: cerealesConBase,
          leguminosas: leguminosasBase,
          verduras: verdurasBase,
          grasasConProteina: grasasConProBase,
        },
      });
    } catch {
      return null;
    }
  }, [
    kcalMeta,
    choPct,
    proPct,
    lipPct,
    macroSumValid,
    lecheTipo,
    aoaTipo,
    verdurasModo,
    fase,
    intoleranciaLactosa,
    restriccionPotasio,
    lecheBase,
    frutasBase,
    cerealesConBase,
    leguminosasBase,
    verdurasBase,
    grasasConProBase,
  ]);

  const handleGenerateMenu = async () => {
    if (!cuadro) return;
    setIsGenerating(true);
    try {
      const res = await generateDietPlanApi({
        kcalMeta,
        choPct,
        proPct,
        lipPct,
        lecheTipo,
        aoaTipo,
        verdurasModo,
        fase,
        intoleranciaLactosa,
        restriccionPotasio,
        racionesBase: {
          leche: lecheBase,
          frutas: frutasBase,
          cerealesConGrasa: cerealesConBase,
          leguminosas: leguminosasBase,
          verduras: verdurasBase,
          grasasConProteina: grasasConProBase,
        },
        includeMenu: true,
        locale: locale === 'en' ? 'en' : 'es',
      });

      if (res.data?.menu) {
        setMenu(res.data.menu);
      } else if (res.error) {
        toast({
          variant: 'destructive',
          title: t('ScanForm.analysisFailedTitle'),
          description: t(res.error),
        });
      }
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="container mx-auto max-w-5xl px-4 py-6 space-y-6">
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <Badge className="bg-primary-soft text-foreground font-bold rounded-full">
            Motor SMAE · Dietética Clínica
          </Badge>
        </div>
        <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-foreground">
          Cuadro Dietosintético y Menú Hondureño
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground">
          Cálculo algebraico determinístico por equivalentes SMAE (adecuación obligatoria 95%–105%) y menú adaptado a alimentos de Honduras.
        </p>
      </header>

      <Card className="rounded-3xl border-border shadow-sm">
        <CardHeader>
          <CardTitle className="font-headline text-lg font-extrabold">
            1. Prescripción energética, fase y grupos base
          </CardTitle>
          <CardDescription>
            El motor despeja automáticamente Cereales sin grasa (÷15 CHO), AOA (÷7 PRO) y Grasas sin proteína (÷5 LIP).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="smae-kcal">Meta Kcal</Label>
              <Input
                id="smae-kcal"
                type="number"
                min={300}
                max={6000}
                step={50}
                value={kcalMeta}
                onChange={(e) => setKcalMeta(Math.max(0, Number(e.target.value)))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="smae-cho">% CHO</Label>
              <Input
                id="smae-cho"
                type="number"
                min={0}
                max={100}
                value={choPct}
                onChange={(e) => setChoPct(Math.max(0, Number(e.target.value)))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="smae-pro">% PRO</Label>
              <Input
                id="smae-pro"
                type="number"
                min={0}
                max={100}
                value={proPct}
                onChange={(e) => setProPct(Math.max(0, Number(e.target.value)))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="smae-lip">% LIP</Label>
              <Input
                id="smae-lip"
                type="number"
                min={0}
                max={100}
                value={lipPct}
                onChange={(e) => setLipPct(Math.max(0, Number(e.target.value)))}
              />
            </div>
          </div>

          {!macroSumValid && (
            <p className="text-xs font-semibold text-destructive">
              La suma de % CHO + % PRO + % LIP debe ser 100% (actual: {macroSum}%).
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="space-y-1.5">
              <Label>Fase terapéutica</Label>
              <Select value={fase} onValueChange={(v) => handlePhaseChange(v as TherapeuticPhase)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(PHASE_LABELS) as TherapeuticPhase[]).map((key) => (
                    <SelectItem key={key} value={key}>
                      {PHASE_LABELS[key]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Tipo de leche</Label>
              <Select value={lecheTipo} onValueChange={(v) => setLecheTipo(v as SmaeMilkType)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="leche_descremada">Leche descremada (95 kcal)</SelectItem>
                  <SelectItem value="leche_semidescremada">Leche semidescremada (110 kcal)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Tipo de AOA</Label>
              <Select value={aoaTipo} onValueChange={(v) => setAoaTipo(v as SmaeAoaType)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="aoa_muy_bajo">MBAG · Muy bajo (40 kcal)</SelectItem>
                  <SelectItem value="aoa_bajo">BAG · Bajo (55 kcal)</SelectItem>
                  <SelectItem value="aoa_moderado">MAG · Moderado (75 kcal)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Modo verduras</Label>
              <Select value={verdurasModo} onValueChange={(v) => setVerdurasModo(v as VerdurasMode)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="smae_estandar">Estándar SMAE (25 kcal)</SelectItem>
                  <SelectItem value="formula_pizarra_4x">Fórmula pizarra 4× (100 kcal)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 rounded-2xl bg-muted/40 p-3.5">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="lactose-intolerance"
                checked={intoleranciaLactosa}
                onCheckedChange={(v) => setIntoleranciaLactosa(Boolean(v))}
              />
              <label htmlFor="lactose-intolerance" className="text-sm font-medium cursor-pointer">
                Intolerancia a la lactosa (elimina Leche y quesos frescos)
              </label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="potassium-restriction"
                checked={restriccionPotasio}
                onCheckedChange={(v) => setRestriccionPotasio(Boolean(v))}
              />
              <label htmlFor="potassium-restriction" className="text-sm font-medium cursor-pointer">
                Restricción de potasio (~1,500 mg/día · doble cocción 30%–50%)
              </label>
            </div>
          </div>

          {fase !== 'liquidos_claros' && (
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
              <div className="space-y-1">
                <Label htmlFor="base-leche" className="text-xs">Leche</Label>
                <Input
                  id="base-leche"
                  type="number"
                  min={0}
                  max={10}
                  disabled={intoleranciaLactosa || restriccionPotasio}
                  value={intoleranciaLactosa || restriccionPotasio ? 0 : lecheBase}
                  onChange={(e) => setLecheBase(Math.max(0, Number(e.target.value)))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="base-frutas" className="text-xs">Frutas</Label>
                <Input
                  id="base-frutas"
                  type="number"
                  min={0}
                  max={15}
                  value={frutasBase}
                  onChange={(e) => setFrutasBase(Math.max(0, Number(e.target.value)))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="base-cereal-con" className="text-xs">Cereales con</Label>
                <Input
                  id="base-cereal-con"
                  type="number"
                  min={0}
                  max={10}
                  value={cerealesConBase}
                  onChange={(e) => setCerealesConBase(Math.max(0, Number(e.target.value)))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="base-legumbres" className="text-xs">Legumbres</Label>
                <Input
                  id="base-legumbres"
                  type="number"
                  min={0}
                  max={10}
                  disabled={restriccionPotasio}
                  value={restriccionPotasio ? 0 : leguminosasBase}
                  onChange={(e) => setLeguminosasBase(Math.max(0, Number(e.target.value)))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="base-verduras" className="text-xs">Verduras</Label>
                <Input
                  id="base-verduras"
                  type="number"
                  min={0}
                  max={15}
                  value={verdurasBase}
                  onChange={(e) => setVerdurasBase(Math.max(0, Number(e.target.value)))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="base-grasas-cp" className="text-xs">Grasa c/p</Label>
                <Input
                  id="base-grasas-cp"
                  type="number"
                  min={0}
                  max={10}
                  value={grasasConProBase}
                  onChange={(e) => setGrasasConProBase(Math.max(0, Number(e.target.value)))}
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {cuadro && (
        <Card className="rounded-3xl border-border shadow-sm">
          <CardContent className="pt-6 space-y-5">
            <DietosyntheticTable result={cuadro} />

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-border">
              <p className="text-xs text-muted-foreground">
                La IA recibe exactamente estas raciones ya validadas únicamente para redactar el menú en 5 tiempos de comida hondureños.
              </p>
              <Button
                type="button"
                onClick={handleGenerateMenu}
                disabled={isGenerating}
                className="min-h-12 rounded-2xl font-bold shrink-0"
              >
                {isGenerating ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="mr-2 h-4 w-4" aria-hidden="true" />
                )}
                {isGenerating ? 'Generando menú...' : 'Generar menú hondureño (5 tiempos)'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {menu && (
        <Card className="rounded-3xl border-border shadow-sm">
          <CardHeader>
            <CardTitle className="font-headline text-lg font-extrabold flex items-center gap-2">
              <UtensilsCrossed className="h-5 w-5 text-primary" aria-hidden="true" />
              Menú Hondureño en 5 Tiempos de Comida
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {menu.tiempos.map((slot) => (
                <div
                  key={slot.tiempo}
                  className="rounded-2xl border border-border bg-background p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="secondary" className="font-bold">
                      {slot.tiempo}
                    </Badge>
                    <span className="text-xs font-semibold text-primary">
                      {slot.equivalentesSmae}
                    </span>
                  </div>
                  <h4 className="font-headline font-bold text-foreground">{slot.platillo}</h4>
                  <p className="text-xs text-muted-foreground">
                    <strong>Alimentos:</strong> {slot.alimentosHondurenos.join(', ')}
                  </p>
                  <p className="text-xs text-muted-foreground">{slot.preparacion}</p>
                </div>
              ))}
            </div>

            {menu.recomendacionesPreparacion.length > 0 && (
              <div className="rounded-2xl bg-muted/50 p-4 space-y-1.5 text-xs text-muted-foreground">
                <p className="font-bold text-foreground">Recomendaciones de preparación</p>
                <ul className="list-disc pl-5 space-y-0.5">
                  {menu.recomendacionesPreparacion.map((rec) => (
                    <li key={rec}>{rec}</li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
