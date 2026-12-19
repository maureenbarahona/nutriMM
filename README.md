# NutriM&M (NutriSnap)

> **Plataforma web de nutrición inteligente impulsada por Inteligencia Artificial**, diseñada para traducir fotografías y descripciones de alimentos en datos nutricionales geolocalizados basados en la **Tabla de Composición de Alimentos del INCAP** (Centroamérica y Panamá).

[![Next.js](https://img.shields.io/badge/Next.js-15.5.9-000000?logo=nextdotjs)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.2.1-61DAFB?logo=react&logoColor=000)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=fff)](https://www.typescriptlang.org/)
[![Genkit](https://img.shields.io/badge/Firebase_Genkit-1.20.0-FFCA28?logo=firebase&logoColor=000)](https://firebase.google.com/docs/genkit)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?logo=tailwindcss&logoColor=fff)](https://tailwindcss.com/)
[![Firebase App Hosting](https://img.shields.io/badge/Deploy-Firebase_App_Hosting-FFA000?logo=firebase&logoColor=fff)](https://firebase.google.com/docs/app-hosting)

---

## Tabla de contenidos

1. [Visión del producto](#visión-del-producto)
2. [Funcionalidades principales](#funcionalidades-principales)
3. [Arquitectura del sistema](#arquitectura-del-sistema)
4. [Stack tecnológico](#stack-tecnológico)
5. [Estructura del proyecto](#estructura-del-proyecto)
6. [Flujos de IA (Genkit)](#flujos-de-ia-genkit)
7. [Sistema de diseño e internacionalización](#sistema-de-diseño-e-internacionalización)
8. [Inicio rápido (Desarrollo local)](#inicio-rápido-desarrollo-local)
9. [Scripts disponibles](#scripts-disponibles)
10. [Despliegue en Firebase App Hosting](#despliegue-en-firebase-app-hosting)
11. [Decisiones arquitectónicas y roadmap](#decisiones-arquitectónicas-y-roadmap)
12. [Aviso nutricional y autoría](#aviso-nutricional-y-autoría)

---

## Visión del producto

**NutriM&M** une la ingeniería Cloud e Inteligencia Artificial con la ciencia de la Nutrición Humana para hacer accesible el análisis nutricional de alimentos cotidianos. En lugar de depender exclusivamente de bases de datos genéricas, sus agentes de IA priorizan la **Tabla de Composición de Alimentos del INCAP** para Centroamérica y Panamá, combinando visión por computadora, estimación volumétrica de porciones y evaluación del **Índice Glucémico (IG)** bajo los estándares de [glycemic-index.net](https://glycemic-index.net).

---

## Funcionalidades principales

| Ruta | Módulo | Descripción | Acceso |
| :--- | :--- | :--- | :--- |
| `/` | **Inicio** | Presentación de la plataforma, visión de la creadora y accesos rápidos. | Público |
| `/scan` | **Escáner Nutricional** | Análisis fotográfico de alimentos (valores por 100 g: macronutrientes, vitaminas, minerales y % de agua) con compresión automática de imagen en cliente y geolocalización opcional. | Público |
| `/add` | **Entrada Manual con IA** | Búsqueda nutricional por nombre del alimento con **caché local instantánea** (`localStorage`) y **semáforo visual de Índice Glucémico (Bajo / Medio / Alto)**. | Público |
| `/portions` | **Cuenta tus Calorías** | Estimación visual de masa (gramos), calorías totales del plato, **Modelo de Mano** (palma, puño, puñado, pulgar, punta — ref. *PMC8115205*), semáforo de IG y recálculo interactivo si el usuario corrige los ingredientes. | Token de acceso |
| `/bmi` | **Estado Nutricional (IMC)** | Cálculo de IMC y requerimiento calórico diario personalizado por edad, género, nivel de actividad, embarazo y lactancia, con soporte de sistema **Métrico** e **Inglés/Imperial**. | Token de acceso |
| `/history` | **Historial y Resumen Diario** | Registro cronológico local agrupado por día con tabla nutricional desplegable y cálculo de progreso diario frente a valores de referencia (`Calorías`, `Proteína`, `Carbohidratos`, `Grasa`, `Fibra`). | Público |
| `/about`, `/contact`, `/privacy`, `/terms` | **Informativas y Legales** | Páginas institucionales y políticas del servicio. | Público |

---

## Arquitectura del sistema

La aplicación sigue una arquitectura **Full-Stack monolítica en Next.js App Router** con **Server Actions** como frontera segura entre el navegador y los flujos de IA de **Genkit**, desplegada sobre **Firebase App Hosting** (Cloud Run administrado).

```mermaid
flowchart LR
    subgraph Client["Navegador (React 19 Client Components)"]
        UI["Vistas App Router<br/>(/scan, /add, /portions, /bmi, /history)"]
        IMG["Compresión Canvas<br/>(fileToDataUri <= 0.7 MB)"]
        LS["Persistencia Local<br/>(food-log, analysis-cache, locale, auth)"]
        GEO["Geolocalización opcional"]
        UI --> IMG
        UI --> LS
        UI --> GEO
    end

    subgraph Server["Next.js 15 Server (Firebase App Hosting / Cloud Run)"]
        SA["Server Actions<br/>(src/app/actions.ts + Validación Zod)"]
        GK["Genkit Runtime<br/>(src/ai/genkit.ts + Flows)"]
        SA --> GK
    end

    subgraph Cloud["Google Cloud & AI"]
        SM["Cloud Secret Manager<br/>(GEMINI_API_KEY)"]
        LLM["Google Gemini API<br/>(gemini-2.5-flash-lite)"]
        SM -. "Inyección en RUNTIME" .-> Server
        GK --> LLM
    end

    UI -- "FormData / RPC (hasta 10 MB)" --> SA
```

### Principios de diseño aplicados

- **Aislamiento de credenciales en servidor:** La clave `GEMINI_API_KEY` nunca se expone al bundle del cliente; solo existe en el runtime del servidor y se consume dentro de archivos marcados con `'use server'`.
- **Optimización de ancho de banda y latencia:** Las fotografías mayores a `0.7 MB` se redimensionan y comprimen a JPEG en el navegador (`fileToDataUri`) antes de enviarse a las Server Actions (`bodySizeLimit: '10mb'`).
- **Caché local client-side (`useAnalysisCache`):** Los resultados exitosos de `/scan`, `/add` y `/portions` se almacenan en `localStorage` para acelerar consultas repetidas y reducir consumo de tokens de IA.
- **Normalización nutricional consistente:** Los registros guardados en el historial desde `/portions` (valores absolutos por plato) se normalizan a base `100 g` antes de persistirse, asegurando consistencia en la visualización y en el cálculo del resumen diario.
- **SSR habilitado en todas las rutas:** Los proveedores globales (`LanguageProvider`, `TokenProvider`) permiten prerenderizado estático/SSR completo sin bloquear el árbol con pantallas en blanco.

---

## Stack tecnológico

| Capa | Tecnología | Versión | Propósito |
| :--- | :--- | :--- | :--- |
| **Framework Full-Stack** | Next.js (App Router) | `15.5.9` | Enrutamiento, SSR/SSG y Server Actions |
| **Biblioteca UI** | React / React DOM | `19.2.1` | Componentes interactivos y hooks (`useActionState`, `useFormStatus`) |
| **Lenguaje** | TypeScript | `^5` | Tipado estricto (`strict: true`) |
| **Estilos y Componentes** | Tailwind CSS + Radix UI (shadcn/ui) | `3.4.1` | Diseño responsivo, accesible y tematizable con variables HSL |
| **Orquestación IA** | Genkit + `@genkit-ai/google-genai` | `1.20.0` | Definición tipada de prompts y flujos estructurados con Zod |
| **Formularios y Validación** | React Hook Form + Zod | `7.54.2` / `3.24.2` | Validación declarativa en cliente y en Server Actions |
| **Fechas e Íconos** | `date-fns` + `lucide-react` | `3.6.0` / `0.475.0` | Agrupación temporal por zona horaria local e iconografía |
| **Hosting y Runtime** | Firebase App Hosting | Cloud Run | Contenedor serverless gestionado con integración a Secret Manager |

---

## Estructura del proyecto

```text
nutriMM/
├── apphosting.yaml                # Configuración de Cloud Run (CPU, RAM, instancias y secretos)
├── firebase.json                  # Bloque apphosting (backendId: nutrisnap)
├── .firebaserc                    # Proyecto de Firebase vinculado
├── next.config.ts                 # Configuración de Next.js (imágenes, Server Actions, TS/ESLint estrictos)
├── tailwind.config.ts             # Tokens de diseño, fuentes y animaciones
├── postcss.config.mjs             # Pipeline PostCSS (Tailwind + Autoprefixer)
├── .eslintrc.json                 # Reglas de linting (next/core-web-vitals + next/typescript)
├── .env.example                   # Plantilla de variables de entorno
├── docs/
│   └── blueprint.md               # Especificación original del producto
└── src/
    ├── ai/
    │   ├── genkit.ts              # Instancia global de Genkit y proveedor Google AI
    │   ├── dev.ts                 # Punto de entrada para Genkit Dev UI
    │   └── flows/                 # Flujos de IA tipados (esquemas Zod de entrada/salida)
    ├── app/
    │   ├── actions.ts             # Server Actions (frontera de validación y llamadas a Genkit)
    │   ├── globals.css            # Variables CSS HSL (modo claro y oscuro)
    │   ├── layout.tsx             # RootLayout, fuentes Google (PT Sans) y Providers
    │   ├── page.tsx               # Landing page (/)
    │   ├── scan/                  # Escaneo por foto (/scan)
    │   ├── add/                   # Entrada manual (/add)
    │   ├── portions/              # Estimación de porciones y calorías (/portions)
    │   ├── bmi/                   # Calculadora IMC y calorías diarias (/bmi)
    │   ├── history/               # Historial y resumen diario (/history)
    │   └── about|contact|privacy|terms/
    ├── components/
    │   ├── ui/                    # Primitivos reutilizables shadcn/ui + Radix
    │   ├── main-layout.tsx        # Cabecera desktop, navegación móvil y selector de idioma
    │   ├── scan-form.tsx          # Formulario con useActionState y carga de imagen
    │   ├── portion-estimator-form.tsx
    │   ├── portion-result-card.tsx
    │   ├── manual-entry-form.tsx
    │   ├── nutrition-result-card.tsx
    │   ├── nutrient-table.tsx     # Clasificación automática Macro vs. Micronutrientes
    │   ├── bmi-calculator.tsx
    │   ├── history-client-page.tsx
    │   ├── history-list.tsx
    │   └── daily-summary.tsx
    ├── context/
    │   ├── language-context.tsx   # Motor i18n (es/en) con fallback automático
    │   └── token-context.tsx      # Estado de desbloqueo de módulos avanzados
    ├── hooks/
    │   ├── use-food-log.ts        # Persistencia CRUD del historial en localStorage
    │   ├── use-analysis-cache.ts  # Caché local de perfiles nutricionales
    │   ├── use-toast.ts           # Sistema global de notificaciones
    │   └── use-mobile.tsx         # Detección de viewport móvil
    ├── lib/
    │   ├── types.ts               # Contratos de dominio (Nutrient, FoodAnalysis, PortionAnalysis, FoodLogItem)
    │   ├── utils.ts               # cn(), parseNutritionString() y fileToDataUri()
    │   ├── constants.ts           # Mapa de íconos nutricionales y avatares SVG
    │   ├── placeholder-images.ts  # Cargador de imágenes de referencia
    │   └── placeholder-images.json
    └── messages/
        ├── es.json                # Diccionario en español (idioma por defecto)
        └── en.json                # Diccionario en inglés
```

---

## Flujos de IA (Genkit)

Todos los flujos están definidos en `src/ai/flows/` usando `ai.definePrompt` / `ai.defineFlow` sobre la instancia configurada en `src/ai/genkit.ts` (`googleai/gemini-2.5-flash-lite`):

| Archivo | Función exportada | Entrada principal | Salida estructurada |
| :--- | :--- | :--- | :--- |
| `analyze-food-image-and-display-nutrition.ts` | `analyzeFoodImageAndDisplayNutrition` | `photoDataUri`, `latitude?`, `longitude?`, `locale?` | `foodItem`, `nutritionalInformation` (100 g), `dataSource` |
| `analyze-food-text-and-display-nutrition.ts` | `analyzeFoodTextAndDisplayNutrition` | `foodName`, `latitude?`, `longitude?`, `locale?` | `foodItem`, `nutrients[]` (100 g), `glycemicIndex`, `dataSource` |
| `estimate-portions-from-image.ts` | `estimatePortionsFromImage` | `photoDataUri`, `overrideFoodItem?`, coordenadas, `locale?` | `foodItem`, `estimatedWeightGrams`, `totalCalories`, `nutrients[]`, `handPortions[]`, `glycemicIndex`, `reasoning`, `dataSource` |
| `calculate-bmi-indications.ts` | `calculateBMIIndications` | `bmi`, `age`, `gender`, `weight`, `height`, `activityLevel`, `isPregnant?`, `isBreastfeeding?`, `locale?` | `status`, `medicalIndications`, `estimatedDailyCalories` |
| `summarize-daily-nutrient-intake.ts` | `summarizeDailyNutrientIntake` | `foodItems[]`, `recommendedDailyValues` | `summary[]` (`dailyIntake`, `recommendedValue`, `percentageOfDailyValue`) |
| `suggest-alternative-foods.ts` | `suggestAlternativeFoods` | `foodItem`, `nutritionalProfile` | `alternatives[]`, `reasoning` *(registrado en Genkit Dev UI)* |

---

## Sistema de diseño e internacionalización

- **Identidad visual (`src/app/globals.css` y `tailwind.config.ts`):**
  - **Primario:** Verde suave (`hsl(128 32% 60%)` / `#A7D1AB` en guía base) asociado a salud y naturaleza.
  - **Fondo:** Verde muy claro (`hsl(130 50% 97%)`).
  - **Acento:** Amarillo-naranja (`hsl(33 83% 70%)`) para llamadas a la acción y énfasis.
  - **Tipografía:** `PT Sans` para encabezados y cuerpo de texto.
- **Internacionalización (`src/context/language-context.tsx`):**
  - Idioma predeterminado: **Español (`es`)** con cambio en tiempo real a **Inglés (`en`)** desde `LanguageSwitcher` (disponible en escritorio y móvil), persistido en `localStorage` bajo la clave `locale`.

---

## Inicio rápido (Desarrollo local)

### Prerrequisitos

- **Node.js `20 LTS` o `22 LTS`** (recomendado para paridad con Firebase App Hosting) y **npm**.
- Una clave de API de **Google AI Studio (Gemini)** (`GEMINI_API_KEY`).

### Instalación y ejecución

```bash
# 1. Instalar dependencias
npm install

# 2. Configurar variables de entorno locales
cp .env.example .env.local
# Edita .env.local y asigna tu clave real:
# GEMINI_API_KEY=tu_clave_de_google_ai_studio

# 3. Iniciar servidor de desarrollo (puerto 9002)
npm run dev
```

Abre `http://localhost:9002` en tu navegador.

### Probar los flujos de IA en Genkit Developer UI (opcional)

```bash
npm run genkit:watch
```

Esto inicia el panel interactivo de Genkit para inspeccionar prompts, esquemas Zod y trazas de ejecución de cada flujo.

---

## Scripts disponibles

| Comando | Acción |
| :--- | :--- |
| `npm run dev` | Inicia Next.js en modo desarrollo en `http://localhost:9002`. |
| `npm run build` | Genera el build optimizado de producción con validación estricta de TypeScript y ESLint. |
| `npm run start` | Sirve el build de producción localmente. |
| `npm run typecheck` | Ejecuta verificación de tipos sin emitir archivos (`tsc --noEmit`). |
| `npm run lint` | Ejecuta el linter de Next.js + TypeScript (`next lint`). |
| `npm run genkit:dev` | Lanza Genkit Developer UI cargando `src/ai/dev.ts`. |
| `npm run genkit:watch` | Lanza Genkit Developer UI con recarga automática ante cambios. |

---

## Despliegue en Firebase App Hosting

El proyecto está configurado para desplegarse en **Firebase App Hosting** (`firebase.json` → `backendId: "nutrisnap"`).

> **Requisito:** El proyecto de Firebase debe estar en el plan **Blaze (pago por uso)** para habilitar App Hosting y Cloud Secret Manager.

### 1. Configurar el secreto `GEMINI_API_KEY` (una sola vez)

```bash
# Crear o actualizar el secreto en Cloud Secret Manager
npx -y firebase-tools@latest apphosting:secrets:set GEMINI_API_KEY

# Conceder permiso de lectura al backend de App Hosting
npx -y firebase-tools@latest apphosting:secrets:grantaccess GEMINI_API_KEY --backend nutrisnap
```

### 2. Verificar `apphosting.yaml`

El archivo `apphosting.yaml` en la raíz controla los recursos de Cloud Run y enlaza el secreto en tiempo de ejecución:

```yaml
runConfig:
  cpu: 1
  memoryMiB: 1024
  minInstances: 0
  maxInstances: 4
  concurrency: 80

env:
  - variable: GEMINI_API_KEY
    secret: GEMINI_API_KEY
    availability:
      - RUNTIME
```

### 3. Desplegar

```bash
npx -y firebase-tools@latest deploy
```

> **Importante:** Despliega siempre con `firebase deploy` usando el bloque `apphosting` de `firebase.json` (no usar Firebase Hosting clásico, ya que la app requiere SSR y Server Actions).

---

## Decisiones arquitectónicas y roadmap

- **Persistencia local actual:** El historial (`nutrimm-food-log`) y la caché (`nutrimm-food-analysis-cache`) viven en `localStorage`, garantizando privacidad local sin costo de base de datos. Como evolución recomendada para sincronización multidispositivo, se puede integrar **Firebase Authentication + Cloud Firestore** (el SDK `firebase` ya está instalado).
- **Control de acceso a módulos avanzados:** `TokenProvider` (`src/context/token-context.tsx`) actúa actualmente como un *feature flag* en el cliente para mostrar `/portions` y `/bmi` en la navegación. Si se requiere protección real de acceso o cuotas por usuario, debe migrarse a autenticación en servidor (Firebase Auth + verificación de sesión en Server Actions).
- **Modelo de IA:** El modelo por defecto (`googleai/gemini-2.5-flash-lite`) se centraliza en un único punto (`src/ai/genkit.ts`), permitiendo cambiar a alias como `googleAI.model('gemini-flash-latest')` sin modificar los flujos.
- **Seguridad operativa:** Nunca confirmes archivos `.env*` ni credenciales en Git (ya protegidos en `.gitignore`).

---

## Aviso nutricional y autoría

> **Descargo de responsabilidad:** Las estimaciones nutricionales, de peso/porciones, Índice Glucémico e IMC generadas por Inteligencia Artificial tienen fines informativos y educativos. No sustituyen la evaluación ni las indicaciones de un profesional de la salud o nutricionista clínico.

Creado por **[Maureen Barahona](https://maureenbarahona.foo)** — *Fusionando tecnología Cloud, Inteligencia Artificial y Nutrición Humana.*
