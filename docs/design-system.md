# Sistema de Diseño NutriM&M — "Confianza cálida"

> **Dirección de producto:** la cercanía y constancia de un acompañante diario (**Guara**) + la claridad y respaldo de tablas oficiales de composición de alimentos (**INCAP** y **USDA**), el **Modelo de Mano** y el **semáforo de Índice Glucémico**.

---

## 1. Principios de Tono y Experiencia

- **Sin culpa ni vergüenza:** español neutro con *"tú"*. Nunca usar palabras como *"fallaste"*, *"exceso peligroso"* o colores rojos punitivos al superar calorías.
- **Un dato protagonista por pantalla:** calorías restantes en `/today`, resultado del plato en `ResultSheet`, una pregunta por pantalla en `/onboarding`.
- **Diferencial visible:** trazabilidad oficial (`SourceBadge`), porciones visuales (`HandPortionGrid`) e Índice Glucémico con ícono + palabra + color (`GlycemicBadge`).
- **Móvil-primero y Capacitor-ready:** `viewport-fit=cover`, `env(safe-area-inset-*)`, objetivos táctiles `≥ 48 px` (`min-h-12`), cero interacciones solo-hover y cero scroll horizontal en `360×640` y `390×844`.

---

## 2. Tokens de Color y Contraste WCAG AA Verificado

Definidos como variables HSL en [`src/app/globals.css`](../src/app/globals.css) y expuestos en [`tailwind.config.ts`](../tailwind.config.ts).

| Token | Claro | Oscuro | Uso principal |
| :--- | :---: | :---: | :--- |
| `--background` | `#FBFAF6` | `#101713` | Fondo general (blanco cálido / verde noche) |
| `--card` | `#FFFFFF` | `#17211B` | Superficie de tarjetas y hojas inferiores |
| `--foreground` | `#14301F` | `#EAF3EC` | Texto principal |
| `--muted-foreground` | `#5B6F61` | `#9DB1A3` | Texto secundario y leyendas |
| `--primary` | `#2F7D4F` | `#5FBF85` | Acciones principales y barra activa |
| `--primary-foreground` | `#FFFFFF` | `#0B1A11` | Texto sobre `--primary` |
| `--primary-soft` | `#A7D1AB` | `#24402E` | Chips, fondos suaves, insignias (**siempre con `--foreground`, nunca blanco**) |
| `--accent` | `#F2A65A` | `#F2A65A` | Racha, energía sobre meta (cálido no punitivo) |
| `--guara` | `#E4533F` | `#F0705C` | Plumaje de la mascota Guara y acento puntual |
| `--ig-low` / `--ig-mid` / `--ig-high` | `#2E9E5B` / `#E8A317` / `#D64545` | `#4EC47D` / `#F0B941` / `#EB6B6B` | Semáforo IG (siempre acompañado de ícono + texto) |
| `--radius` | `1.25rem` (`20 px`) | `1.25rem` | Radio base (tarjetas `20–24 px`, hojas `28 px`, botones `16 px`) |

### Pares de contraste verificados matemáticamente (WCAG 2.1)

| Par | Tema | Colores | Contraste | Nivel |
| :--- | :---: | :---: | :---: | :---: |
| `--foreground` sobre `--background` | Claro | `#14301F` / `#FBFAF6` | **13.66:1** | AAA |
| `--foreground` sobre `--card` | Claro | `#14301F` / `#FFFFFF` | **14.26:1** | AAA |
| `--muted-foreground` sobre `--background` | Claro | `#5B6F61` / `#FBFAF6` | **5.17:1** | AA |
| `--muted-foreground` sobre `--card` | Claro | `#5B6F61` / `#FFFFFF` | **5.40:1** | AA |
| `--primary-foreground` sobre `--primary` | Claro | `#FFFFFF` / `#2F7D4F` | **5.04:1** | AA |
| `--foreground` sobre `--primary-soft` | Claro | `#14301F` / `#A7D1AB` | **8.39:1** | AAA |
| `--accent-foreground` sobre `--accent` | Claro | `#14301F` / `#F2A65A` | **7.05:1** | AAA |
| `--foreground` sobre `--background` | Oscuro | `#EAF3EC` / `#101713` | **16.06:1** | AAA |
| `--foreground` sobre `--card` | Oscuro | `#EAF3EC` / `#17211B` | **14.59:1** | AAA |
| `--muted-foreground` sobre `--background` | Oscuro | `#9DB1A3` / `#101713` | **8.02:1** | AAA |
| `--muted-foreground` sobre `--card` | Oscuro | `#9DB1A3` / `#17211B` | **7.29:1** | AAA |
| `--primary-foreground` sobre `--primary` | Oscuro | `#0B1A11` / `#5FBF85` | **7.93:1** | AAA |
| `--foreground` sobre `--primary-soft` | Oscuro | `#EAF3EC` / `#24402E` | **10.03:1** | AAA |
| `--accent-foreground` sobre `--accent` | Oscuro | `#0B1A11` / `#F2A65A` | **8.87:1** | AAA |

> **Regla estricta:** nunca colocar texto blanco (`#FFFFFF`) sobre `--primary-soft` (`#A7D1AB`, contraste ≈ 1.7:1).

---

## 3. Tipografía

- **Fuente única:** **Nunito** (`400`, `600`, `700`, `800`) cargada con `next/font/google` en [`src/app/layout.tsx`](../src/app/layout.tsx).
- **Cifras alineadas:** clase `.tabular-nums` (`font-variant-numeric: tabular-nums`) en calorías, gramos, porcentajes, puntajes e IMC.
- **Escala móvil:** cifra principal `40–48 px`, títulos `22–28 px`, cuerpo `16 px`, etiquetas secundarias mínimo `12–14 px`.

---

## 4. Catálogo de Componentes (`src/components/`)

| Componente | Archivo | Responsabilidad |
| :--- | :--- | :--- |
| `AppShell` + `BottomNav` | `app-shell.tsx`, `bottom-nav.tsx` | Estructura móvil con barra inferior de 5 posiciones (`/today`, `/progress`, `/scan` central, `/coach`, `/profile`) + safe-area |
| `CalorieRing` | `calorie-ring.tsx` | Anillo SVG puro de calorías restantes/consumidas (cambia a tono cálido si supera meta, nunca rojo) |
| `MacroBar` | `macro-bar.tsx` | Barras horizontales de Proteína, Carbohidratos, Grasas y Fibra |
| `ScoreBadge` | `score-badge.tsx` | Insignia tocable del puntaje diario (0–100) con explicación en diálogo sin culpa |
| `StreakChip` | `streak-chip.tsx` | Chip de racha de días consecutivos con registro |
| `MealCard` | `meal-card.tsx` | Tarjeta de comida con miniatura `≤160 px`, kcal, `GlycemicBadge` y botón **Repetir** en 1 toque |
| `GlycemicBadge` | `glycemic-badge.tsx` | Semáforo IG accesible (ícono + palabra + color) |
| `SourceBadge` | `source-badge.tsx` | Insignia tocable `Fuente: INCAP` / `USDA` / `Estimado por IA` con diálogo explicativo |
| `HandPortionIcon` / `HandPortionGrid` | `hand-portion-icons.tsx` | 5 iconos SVG originales (`palma`, `puño`, `puñado`, `pulgar`, `punta`) |
| `ResultSheet` | `result-sheet.tsx` | Hoja inferior arrastrable (`vaul`) con carga, error + reintento, edición, Modelo de Mano y guardado |
| `UnifiedScanner` | `unified-scanner.tsx` | Flujo unificado Foto / Texto con caché local, miniaturas y confeti de primera comida |
| `WeeklyProgressCharts` | `weekly-progress-charts.tsx` | Gráficos SVG puros de 7 días (calorías y puntaje) con alternativa semántica para lectores de pantalla |
| `StepProgress`, `OptionCard`, `QuizStep` | `step-progress.tsx`, `option-card.tsx`, `quiz-step.tsx` | Primitivas accesibles del quiz de onboarding |
| `PaywallScreen` | `paywall-screen.tsx` | Maqueta informativa detrás de `NEXT_PUBLIC_PAYWALL_ENABLED=false` |
| `EmptyState` | `empty-state.tsx` | Estado vacío amable con CTA |
| `Mascot` | `mascot.tsx` | Personaje SVG original **Guara** (guacamaya roja de Honduras) |
| `FirstMealConfetti` | `first-meal-confetti.tsx` | Confeti CSS puro disparado una sola vez (`nutrimm-first-log-celebrated`) |

---

## 5. Reglas de Uso de la Mascota **Guara** (`Mascot`)

- **Identidad:** guacamaya roja de Honduras (*Ara macao*), diseño original, redondeado y minimalista (`--guara` + amarillo cálido + azul cielo suave).
- **Estados permitidos (`estado`):** `'reposo' | 'comiendo' | 'contenta' | 'pensando'`.
- **Estados prohibidos:** nunca mostrar a Guara triste, enojada, decepcionada ni reaccionando negativamente a un alimento o a superar calorías.
- **Ubicaciones aprobadas (uso moderado):**
  1. Bienvenida y revelación del plan en `/onboarding`.
  2. Estado vacío de `/today` y pantalla placeholder de `/coach`.
  3. Estado de carga (`pensando`) en `ResultSheet`.
  4. Consejo de hábito de una línea en `/today`.
- **Animaciones:** exclusivamente CSS (`.guara-float`, `.guara-bounce`, `.guara-tilt`), desactivadas automáticamente bajo `@media (prefers-reduced-motion: reduce)`.

---

## 6. Accesibilidad, Movimiento y Dependencias

- **Dependencias nuevas del rediseño:** solo **1** (`vaul`, de un máximo de 2). Cero librerías de gráficos o animación pesada.
- **Claves de almacenamiento preservadas:** `nutrimm-food-log`, `nutrimm-food-analysis-cache`, `locale`, `nutrimm-auth`.
- **Claves nuevas con prefijo `nutrimm-`:** `nutrimm-theme`, `nutrimm-country-code`, `nutrimm-profile`, `nutrimm-onboarding-draft`, `nutrimm-first-log-celebrated`.
- **Microinteracciones:** `src/lib/haptics.ts` (`haptic()` no-op en web, listo para `@capacitor/haptics`) y `src/hooks/use-back-button.ts` (botón Atrás Android).
- **Validación recomendada antes de lanzamiento:** ejecutar Lighthouse Accessibility (meta `≥ 95`) en `/today`, `/scan` y `/onboarding` en modo claro y oscuro, y prueba táctil en dispositivos físicos `360×640` y `390×844`.
