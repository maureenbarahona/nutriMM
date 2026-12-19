# NutriM&M (NutriSnap)

> **Plataforma web y móvil-ready de nutrición inteligente**, impulsada por **Google Agent Development Kit (`@google/adk`)**, **Next.js 16**, **Cloud Run**, **SQLite FTS5** y cálculos nutricionales determinísticos, diseñada con trazabilidad hacia tablas oficiales de composición de alimentos (**INCAP** para Centroamérica y Panamá / **USDA** como respaldo).

[![Next.js](https://img.shields.io/badge/Next.js-16.5-000000?logo=nextdotjs)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.2-61DAFB?logo=react&logoColor=000)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=fff)](https://www.typescriptlang.org/)
[![Google ADK](https://img.shields.io/badge/Google_ADK-2.7.0-4285F4?logo=google&logoColor=fff)](https://github.com/google/adk-js)
[![Hono](https://img.shields.io/badge/API-Hono_+_Node_22-E36002?logo=hono&logoColor=fff)](https://hono.dev/)
[![Cloud Run](https://img.shields.io/badge/Backend-Cloud_Run_us--central1-4285F4?logo=googlecloud&logoColor=fff)](https://cloud.google.com/run)

---

## Tabla de contenidos

1. [Arquitectura actual](#arquitectura-actual)
2. [Estructura del monorepo](#estructura-del-monorepo)
3. [Backend (`/api` — Cloud Run + ADK)](#backend-api--cloud-run--adk)
4. [Módulo compartido (`shared/`)](#módulo-compartido-shared)
5. [Guía paso a paso: Cómo probarlo en local](#guía-paso-a-paso-cómo-probarlo-en-local)
6. [Variables de entorno](#variables-de-entorno)
7. [Scripts disponibles](#scripts-disponibles)
8. [Despliegue en Google Cloud Run](#despliegue-en-google-cloud-run)
9. [Estado de fases de refactorización](#estado-de-fases-de-refactorización)
10. [Aviso nutricional y autoría](#aviso-nutricional-y-autoría)

---

## Arquitectura actual

NutriM&M separa el **frontend** (Next.js 16 App Router en Firebase App Hosting + export estático para Capacitor Android, sin SDKs de IA ni secretos) del **backend independiente** (`/api`, Node 22 + Hono + `@google/adk` en Cloud Run `us-central1`), compartiendo esquemas Zod y matemática nutricional determinística en `shared/`.

```mermaid
flowchart TB
    subgraph Clients["Clientes (Web + Capacitor Android)"]
        WEB["Frontend Next.js 16 (Firebase App Hosting: nutrisnap)"]
        APK["App Android (Capacitor · capacitor://localhost)"]
        LS["Storage local (nutrimm-food-log, caché LRU, locale)"]
        WEB --> LS
        APK --> LS
    end

    subgraph API["Backend Cloud Run: nutrimm-api (us-central1, Tier 1)"]
        LOG["Logs JSON estructurados (Cloud Logging)"]
        CORS["CORS (App Hosting + Capacitor)"]
        AUTH["Firebase Auth ID Token + App Check opcional"]
        QUOTA["Cuota diaria por uid (Firestore -> 429)"]
        IMG["sharp: reescalado <= 1024 px JPEG"]
        ADK["Google ADK (@google/adk) + tool lookup_food"]
        SQLITE["SQLite FTS5 embebida (INCAP / USDA, $0/mes)"]
        MATH["shared/nutrition-math.ts (IMC + Mifflin-St Jeor)"]
        LOG --> CORS --> AUTH --> QUOTA --> IMG --> ADK
        ADK --> SQLITE
        QUOTA --> MATH
    end

    subgraph GCP["Google Cloud Platform — <TU_PROJECT_ID> (us-central1)"]
        VAI["Vertex AI (gemini-2.5-flash-lite vía ADC)"]
        FS["Cloud Firestore (quotas + textCache TTL 30d)"]
        MON["Cloud Monitoring (Uptime + 5xx + p95 + 429 + Budget)"]
        ADK --> VAI
        QUOTA --> FS
        LOG --> MON
    end

    WEB -- "HTTPS JSON + Bearer Token" --> LOG
    APK -- "HTTPS JSON + Bearer Token" --> LOG
```

> **Guía completa SRE, región óptima para Honduras, costos y alertas:** consulta [`docs/gcp-sre-architecture.md`](docs/gcp-sre-architecture.md).

### Decisiones técnicas clave

- **Google ADK oficial (`@google/adk`):** reemplaza por completo a Genkit (0 dependencias de Genkit en el repositorio). Los agentes usan `LlmAgent`, `FunctionTool` (`lookup_food`), `outputSchema` (Zod) e `InMemoryRunner.runEphemeral`.
- **Vertex AI vía ADC en Cloud Run:** por defecto (`GOOGLE_GENAI_USE_VERTEXAI=true`), el backend autentica contra Vertex AI usando la Service Account de Cloud Run (`roles/aiplatform.user`), eliminando API keys estáticas en producción. Para desarrollo local sin GCP, soporta `GOOGLE_GENAI_USE_VERTEXAI=false` + `GEMINI_API_KEY`.
- **Cero aritmética nutricional en el LLM:**
  - Resumen diario (`calculateDailySummary`), clasificación OMS de IMC y requerimiento calórico diario (**Mifflin-St Jeor** + actividad + embarazo/lactancia) se ejecutan en código puro ([shared/nutrition-math.ts](shared/nutrition-math.ts)).
  - Cuando `lookup_food` devuelve coincidencia en base de datos, los nutrientes salen directamente del registro (escalados por `gramos / 100`) con trazabilidad `source: "INCAP:<id>" | "USDA:<id>"`. Sin coincidencia se etiqueta explícitamente como `source: "AI_ESTIMATE"`.
- **Reducción de tokens:** todas las imágenes recibidas por `/api` se validan y reescalan en servidor con `sharp` a máximo **1024 px** en JPEG compacto antes de enviarse al modelo.

---

## Estructura del monorepo

```text
nutriMM/
├── shared/                        # Fuente única de verdad (compartida por frontend y /api)
│   ├── schemas.ts                 # Esquemas Zod y tipos de dominio / requests / responses
│   └── nutrition-math.ts          # IMC OMS, Mifflin-St Jeor, resumen diario y escalado 100 g
├── api/                           # Servicio HTTP independiente para Cloud Run (Node 22 + Hono)
│   ├── Dockerfile                 # Multi-stage node:22-slim (contexto: raíz del repo)
│   ├── .env.example               # Variables de entorno del backend
│   ├── README.md                  # Comandos de despliegue en Cloud Run
│   ├── package.json
│   ├── tsconfig.json
│   ├── eslint.config.mjs
│   ├── src/
│   │   ├── index.ts               # Arranque HTTP (0.0.0.0:$PORT)
│   │   ├── app.ts                 # Rutas /health y /v1/* + CORS + límite 10 MB
│   │   ├── config.ts              # Carga tipada de variables de entorno
│   │   ├── firebase.ts            # Inicialización singleton de firebase-admin (ADC)
│   │   ├── middleware/
│   │   │   ├── auth.ts            # Verificación Firebase Auth ID Token + App Check opcional
│   │   │   └── quota.ts           # Cuota diaria transaccional en Firestore (429)
│   │   ├── agents/
│   │   │   ├── config.ts          # Modelo ADK, prompts concisos y schemas de salida
│   │   │   ├── food-lookup.ts     # Contrato FoodLookupFn (se conecta a SQLite FTS5 en Fase 3)
│   │   │   └── nutrition-service.ts # Agentes ADK + ensamblado determinístico de nutrientes
│   │   └── utils/
│   │       └── image.ts           # Validación y reescalado de imágenes ≤ 1024 px (sharp)
│   └── tests/
│       ├── app.test.ts            # Pruebas HTTP: 401 auth/App Check, 429 cuota, CORS, 400/200
│       └── phase2.test.ts         # Pruebas: Mifflin-St Jeor, resumen diario, sharp, ADK/source
├── src/                           # Frontend Next.js 15 App Router + React 19 + Tailwind 3.4
│   ├── app/                       # Rutas, layout, globals.css y puente temporal actions.ts
│   ├── components/                # UI limpia (shadcn/ui mínimo + componentes de dominio)
│   ├── context/                   # LanguageProvider (es/en) y TokenProvider
│   ├── hooks/                     # use-food-log, use-analysis-cache, use-toast
│   ├── lib/                       # types (reexporta shared/schemas), utils, constants
│   └── messages/                  # es.json y en.json
├── package.json                   # Dependencias del frontend (0 vulnerabilidades, sin Genkit)
├── next.config.ts                 # TypeScript y ESLint estrictos en build
├── apphosting.yaml                # Configuración Firebase App Hosting (frontend web)
└── firebase.json                  # Configuración Firebase
```

---

## Backend (`/api` — Cloud Run + ADK)

| Método | Endpoint | Auth | Cuota | Descripción |
| :--- | :--- | :---: | :---: | :--- |
| `GET` | `/health` | No | No | Verifica estado del servicio, modo Vertex AI y estado de App Check |
| `POST` | `/v1/analyze-image` | Bearer ID Token | Sí | Identificación por foto (reescalada ≤ 1024 px) + nutrientes por 100 g + `source` |
| `POST` | `/v1/analyze-text` | Bearer ID Token | Sí | Búsqueda nutricional por nombre + IG + `source` |
| `POST` | `/v1/estimate-portions` | Bearer ID Token | Sí | Estimación de gramos, calorías, Modelo de Mano, IG y `source` |
| `POST` | `/v1/bmi` | Bearer ID Token | Sí | IMC + Mifflin-St Jeor en código + indicaciones textuales vía ADK |

---

## Módulo compartido (`shared/`)

- **`shared/schemas.ts`:** todos los contratos de petición y respuesta en Zod (`AnalyzeImageRequestSchema`, `AnalyzeTextRequestSchema`, `EstimatePortionsRequestSchema`, `BMIRequestSchema`, `FoodAnalysisSchema`, `PortionAnalysisSchema`, `BMIResultSchema`, `FoodLogItemSchema`).
- **`shared/nutrition-math.ts`:** funciones puras reutilizables en backend, frontend y pruebas unitarias (`calculateBMIMetrics`, `calculateDailySummary`, `scaleNutrients`, `normalizeNutrientKey`).

---

## Guía paso a paso: Cómo probarlo en local

### Prerrequisitos

- **Node.js `22 LTS`** (recomendado; compatible con `>= 20`) y **npm**.
- Para pruebas automatizadas (`npm --prefix api test`): **no necesitas credenciales GCP ni API keys** (usan mocks en memoria).
- Para llamadas reales a Gemini desde `/api` en local: elige una de estas dos opciones:
  - **Opción A (Vertex AI vía ADC — igual que producción):** `gcloud auth application-default login` + `GOOGLE_GENAI_USE_VERTEXAI=true` + `GOOGLE_CLOUD_PROJECT=<tu-proyecto>`.
  - **Opción B (solo dev local con API key):** `GOOGLE_GENAI_USE_VERTEXAI=false` + `GEMINI_API_KEY=<tu-clave-de-ai-studio>`.

### Paso 1 — Instalar dependencias (frontend y backend)

```bash
# Desde la raíz del repositorio
npm install
npm --prefix api install
```

### Paso 2 — Ejecutar la suite de verificación completa (sin credenciales)

```bash
# 1. Backend (/api): tipos, linter, 11 pruebas automatizadas y compilación
npm --prefix api run typecheck
npm --prefix api run lint
npm --prefix api test
npm --prefix api run build

# 2. Frontend (raíz): tipos, linter y build de producción
npm run typecheck
npm run lint
npm run build
```

Las 11 pruebas de `/api` validan sin depender de la nube:
- `GET /health` sin autenticación (`200`).
- Rechazo `401` sin header `Authorization` o con token inválido.
- Verificación `401` de `X-Firebase-AppCheck` cuando `ENFORCE_APPCHECK=true`.
- Cuota diaria por `uid` devolviendo `429` y headers `X-Quota-Limit` / `X-Quota-Remaining`.
- CORS habilitado para `https://localhost` y `capacitor://localhost`, bloqueando orígenes desconocidos.
- Validación Zod (`400`) y respuestas estructuradas (`200`) en los 4 endpoints `/v1/*`.
- Cálculo determinístico de IMC + **Mifflin-St Jeor** (incluyendo embarazo `+300 kcal` y lactancia `+500 kcal`).
- Resumen diario con mapeo ES/EN y exclusión de ácidos grasos saturados del total de grasas.
- Reescalado de imágenes con `sharp` a máximo `1024 px` JPEG.
- Ensamblado con trazabilidad `INCAP:<id>` (priorizando BD sobre memoria del LLM) y respaldo `AI_ESTIMATE`.

### Paso 3 — Configurar variables de entorno locales de `/api`

```bash
cp api/.env.example api/.env
```

Edita `api/.env`:
- Si usas **Vertex AI (ADC):**
  ```env
  PORT=8080
  ALLOWED_ORIGINS=http://localhost:9002,https://localhost,capacitor://localhost
  FIREBASE_PROJECT_ID=<TU_PROJECT_ID>
  DAILY_QUOTA_LIMIT=20
  ENFORCE_APPCHECK=false
  GOOGLE_GENAI_USE_VERTEXAI=true
  GOOGLE_CLOUD_PROJECT=<TU_PROJECT_ID>
  GOOGLE_CLOUD_LOCATION=us-central1
  MODEL_NAME=gemini-2.5-flash-lite
  ```
- Si usas **Gemini API Key solo para dev local:**
  ```env
  GOOGLE_GENAI_USE_VERTEXAI=false
  GEMINI_API_KEY=tu_clave_real
  ```

### Paso 4 — Levantar ambos servicios en dos terminales

**Terminal 1 — Backend (`/api` en `http://localhost:8080`):**
```bash
npm --prefix api run dev
```

Verifica que respondió:
```bash
curl http://localhost:8080/health
# {"status":"ok","vertexAi":true,"appCheckEnforced":false}

# Confirmar que /v1/* rechaza peticiones sin token Firebase Auth:
curl -i -X POST http://localhost:8080/v1/analyze-text \
  -H "Content-Type: application/json" \
  -d '{"foodName":"Manzana"}'
# HTTP/1.1 401 Unauthorized
```

**Terminal 2 — Frontend (Next.js en `http://localhost:9002`):**
```bash
npm run dev
```

Abre `http://localhost:9002` en tu navegador.

> **Nota sobre la conexión Frontend → `/api`:** El middleware de `/api` exige un ID Token válido de Firebase Auth en `Authorization: Bearer <token>`. El cliente HTTP del frontend con **Firebase Auth anónima** (`src/lib/api.ts`) se conecta en la **Fase 4** de la refactorización; hasta entonces, para probar `/v1/*` contra `/api` en local usa `curl` con un Firebase ID Token real o la suite `npm --prefix api test`. El módulo `/history` (resumen diario) ya funciona 100 % en local sin depender del LLM.
> **Nota sobre `npm run build`:** detén `npm run dev` antes de ejecutar `npm run build` para evitar escritura simultánea sobre `.next/`.

---

## Variables de entorno

### Backend (`api/.env` — plantilla en [`api/.env.example`](api/.env.example))

| Variable | Por defecto | Descripción |
| :--- | :--- | :--- |
| `PORT` | `8080` | Puerto HTTP (inyectado automáticamente por Cloud Run) |
| `ALLOWED_ORIGINS` | `http://localhost:9002,http://localhost:3000,https://localhost,capacitor://localhost` | Lista CORS separada por comas |
| `FIREBASE_PROJECT_ID` | — | ID del proyecto Firebase para `firebase-admin` (Auth, App Check, Firestore) |
| `DAILY_QUOTA_LIMIT` | `20` | Límite diario de análisis por `uid` |
| `ENFORCE_APPCHECK` | `false` | Activa validación obligatoria de `X-Firebase-AppCheck` |
| `GOOGLE_GENAI_USE_VERTEXAI` | `true` | `true` usa Vertex AI vía ADC; `false` usa `GEMINI_API_KEY` |
| `GOOGLE_CLOUD_PROJECT` | — | ID de proyecto GCP para Vertex AI |
| `GOOGLE_CLOUD_LOCATION` | `us-central1` | Región de Vertex AI |
| `MODEL_NAME` | `gemini-2.5-flash-lite` | Modelo Gemini configurado para los agentes ADK |
| `GEMINI_API_KEY` | *(vacío)* | Solo requerido en dev local si `GOOGLE_GENAI_USE_VERTEXAI=false` |

### Frontend (`.env.local` — plantilla en [`.env.example`](.env.example))

| Variable | Descripción |
| :--- | :--- |
| `NEXT_PUBLIC_API_BASE` | URL base del backend en Cloud Run (por defecto `http://localhost:8080`) |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | API Key pública de tu Web App en Firebase (Auth anónima; sin secretos) |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Dominio Auth de Firebase (`<project>.firebaseapp.com`) |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | ID del proyecto Firebase (`<TU_PROJECT_ID>`) |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | App ID pública de tu Web App en Firebase |
| `CAPACITOR_APP_ID` | *(Opcional)* `applicationId` de Android para Capacitor (por defecto `com.nutrimm.app`) |

---

## Scripts disponibles

### Frontend (raíz)

| Comando | Acción |
| :--- | :--- |
| `npm run dev` | Inicia Next.js en `http://localhost:9002` |
| `npm run typecheck` | Verificación estricta de TypeScript (`tsc --noEmit`) |
| `npm run lint` | Linter Next.js + TypeScript (`next lint`) |
| `npm run build` | Compilación de producción web con TS y ESLint estrictos |
| `npm run build:static` | Exporta bundle estático en `out/` (`BUILD_TARGET=android`) |
| `npm run build:android` | Exporta `out/` y ejecuta `npx cap sync android` |
| `npm run start` | Sirve el build de producción |

### Backend (`/api`)

| Comando | Acción |
| :--- | :--- |
| `npm --prefix api run dev` | Servidor Hono con recarga automática (`tsx watch`) en `:8080` |
| `npm --prefix api run build:db` | Genera `api/data/foods.db` (SQLite FTS5) desde CSV (`incap.csv` / `incap.sample.csv`) |
| `npm --prefix api test` | Suite de pruebas automatizadas (`node:test` + `tsx`, 16 pruebas) |
| `npm --prefix api run typecheck` | Verificación estricta de TypeScript (`tsc --noEmit`) |
| `npm --prefix api run lint` | ESLint 9 flat config sobre `src`, `tests` y `scripts` |
| `npm --prefix api run build` | Compila TS (`api/dist/`) y construye `api/data/foods.db` |
| `npm --prefix api start` | Ejecuta el bundle compilado en Node 22 |

---

## Cómo construir el APK de Android (Capacitor)

> Requiere **Android Studio + Android SDK** (`ANDROID_HOME` configurado) y Java 17+.

```bash
# 1. Configurar .env.local con NEXT_PUBLIC_API_BASE apuntando a tu URL de Cloud Run y NEXT_PUBLIC_FIREBASE_*
cp .env.example .env.local

# 2. (Una sola vez) Agregar la plataforma nativa Android
npx cap add android

# 3. Exportar el frontend estático (out/) y sincronizar assets + plugins (@capacitor/camera, @capacitor/app)
npm run build:android

# 4. Abrir en Android Studio para compilar/firmar el APK o AAB
npx cap open android
```

---

## Despliegue en Google Cloud (SRE Cost-Optimal)

Toda la arquitectura de producción, selección de región para Honduras (**`us-central1`**), estimación de costos (**\$0–\$3 USD/mes** en fase inicial), permisos IAM de mínimo privilegio (`nutrimm-api-sa`), limpieza automática de Artifact Registry, logs estructurados, Uptime Checks y alertas están documentados paso a paso en **[`docs/gcp-sre-architecture.md`](docs/gcp-sre-architecture.md)**.

Archivos clave de despliegue:
- [`api/cloudbuild.yaml`](api/cloudbuild.yaml) y [`api/Dockerfile`](api/Dockerfile): construyen el backend con `shared/` y `foods.db` (SQLite FTS5) embebida.
- [`apphosting.yaml`](apphosting.yaml) y [`firebase.json`](firebase.json): configuración de Firebase App Hosting (`nutrisnap`, `minInstances: 0`, `maxInstances: 2`, `512 MiB`, sin secretos `GEMINI_API_KEY`).
- [`firestore.rules`](firestore.rules): reglas de seguridad desplegadas junto a App Hosting mediante `npx -y firebase-tools@latest deploy --only apphosting,firestore:rules --project <TU_PROJECT_ID> --non-interactive`.

---

## Estado de fases (Backend + Rediseño UI)

### Refactorización Backend & Capacitor (Fases 0–4)
- [x] **Fase 0 — Auditoría:** línea base `7,978` LOC (`cloc`), inventario de flujos y confirmación de ausencia de CSV INCAP.
- [x] **Fase 1 — Backend en Cloud Run (`/api`):** Hono + Node 22, Firebase Auth, App Check opcional, cuotas en Firestore, CORS Capacitor, esquemas Zod compartidos (`shared/schemas.ts`), limpieza de código muerto.
- [x] **Fase 2 — Google ADK (`@google/adk`):** reemplazo total de Genkit por `@google/adk@2.7.0`, herramienta `lookup_food`, `source` trazable, cálculos determinísticos (`shared/nutrition-math.ts`), reescalado servidor `≤ 1024 px` (`sharp`).
- [x] **Fase 3 — Base de datos SQLite FTS5 + Reglas Firestore:** ingesta INCAP/USDA en build time (`api/scripts/build-food-db.ts` + 5 filas `DUMMY` + conversor PDF `incap_pdf_to_csv.py`), mapa `countryCode → tabla`, caché compartida en Firestore con TTL (`textCache`), `firestore.rules`.
- [x] **Fase 4 — Frontend listo para Capacitor (Android):** cliente HTTP `src/lib/api.ts` con Firebase Auth anónima, eliminación total de `src/app/actions.ts` y geolocalización, `src/lib/storage.ts` + caché LRU sin data URIs, `output: 'export'` en `BUILD_TARGET=android`, `@capacitor/camera`, `@capacitor/app`.

### Rediseño UI/UX "Confianza cálida" (Fases 1–5)
- [x] **UI Fase 1 — Base visual y navegación:** tokens WCAG AA claro/oscuro, tipografía **Nunito**, `AppShell` + `BottomNav` (5 posiciones: `/today`, `/progress`, `/scan`, `/coach`, `/profile`), redirecciones (`/add`, `/portions`, `/history`, `/bmi`) y safe-area.
- [x] **UI Fase 2 — Pantalla "Hoy":** `CalorieRing` SVG, `MacroBar`, `MealCard` con botón **Repetir** en 1 toque sin IA, `StreakChip`, `GlycemicBadge`, puntaje del día (`src/lib/score.ts` + pruebas).
- [x] **UI Fase 3 — Escaneo unificado y `ResultSheet`:** flujo único Foto/Texto (`UnifiedScanner`), hoja inferior arrastrable (`vaul`), `HandPortionIcons`, `SourceBadge`, tarjeta bloqueada sin acceso avanzado, miniaturas `≤ 160 px` (`src/lib/thumbnail.ts` + pruebas) y gráficos semanales SVG en `/progress`.
- [x] **UI Fase 4 — Onboarding y Perfil:** quiz retomable con reglas de seguridad (`src/lib/plan-config.ts`, `src/lib/profile.ts` + pruebas), paso *"Prueba tu primera comida"* antes del paywall, maqueta `PaywallScreen` (`NEXT_PUBLIC_PAYWALL_ENABLED=false`) y `/profile` completo.
- [x] **UI Fase 5 — Mascota Guara, pulido y documentación:** personaje SVG original [`Mascot`](src/components/mascot.tsx), `haptic()`, confeti de primera comida, verificación matemática de contraste AA claro/oscuro, [`docs/design-system.md`](docs/design-system.md) y [`docs/gcp-sre-architecture.md`](docs/gcp-sre-architecture.md).

---

## Pendientes que requieren tu decisión o acción

1. **Validación clínica (nutricionista):** validar los pisos calóricos (`1200` / `1500` kcal), ritmo máximo (`≤ 0.5 kg/sem`) en [`src/lib/plan-config.ts`](src/lib/plan-config.ts) y los pesos/umbrales del puntaje diario en [`src/lib/score.ts`](src/lib/score.ts).
2. **Datos oficiales INCAP:** ejecutar `api/scripts/incap_pdf_to_csv.py` sobre el PDF oficial del INCAP para generar `api/data/incap.csv` y correr `npm --prefix api run build:db` (reemplazando las 5 filas `DUMMY`).
3. **Proyecto GCP & Firebase:** seguir el runbook completo en [`docs/gcp-sre-architecture.md`](docs/gcp-sre-architecture.md) (región `us-central1`, presupuesto \$10 USD, `nutrimm-api-sa`, Cloud Run, Firestore TTL + reglas, Anonymous Sign-In, App Hosting y alertas).
4. **Textos legales, arte final de Guara y precios del paywall:** revisar `/privacy`, `/terms`, `/about`, decidir si refinar el arte vectorial de [`Mascot`](src/components/mascot.tsx) y definir precios/planes antes de habilitar `NEXT_PUBLIC_PAYWALL_ENABLED=true`.
5. **App Check / Play Integrity y Google Play Console:** registrar la app en Firebase App Check (Play Integrity + reCAPTCHA Enterprise), activar `ENFORCE_APPCHECK=true` en Cloud Run y compilar el AAB firmado en Android Studio (`npm run build:android`).
6. **Pipeline de medicamentos–alimentos (futuro):** tus scripts (`cima_fetch.py`, `drugfood_extract.py`, `ingredients_es.txt`) quedaron resguardados en `api/scripts/drugfood/` para su extracción y validación farmacéutica/nutricional antes de publicarse.

---

## Aviso nutricional y autoría

> **Descargo de responsabilidad:** Las estimaciones nutricionales, de porciones, Índice Glucémico e IMC tienen fines informativos y educativos. No sustituyen la evaluación de un profesional de la salud o nutricionista clínico.

Creado por **[Maureen Barahona](https://maureenbarahona.foo)** — *Tecnología Cloud, Inteligencia Artificial y Nutrición Humana.*
