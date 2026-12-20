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

## Arquitectura actual (100 % Google Cloud Platform)

NutriM&M empaqueta el **frontend estático** (Next.js 16 App Router, sin SDKs de IA ni secretos) y el **backend** (`/api`, Node 22 + Hono + `@google/adk` + SQLite FTS5) en **un único servicio de Google Cloud Run (`us-central1`, Tier 1)**, compartiendo esquemas Zod y matemática nutricional determinística en `shared/`.

```mermaid
flowchart TB
    subgraph Clients["Clientes (Web + Capacitor Android)"]
        WEB["Web App (mismo origen Cloud Run · 0 CORS)"]
        APK["App Android (Capacitor · capacitor://localhost)"]
        LS["Storage local (nutrimm-food-log, caché LRU, perfil, locale)"]
        WEB --> LS
        APK --> LS
    end

    subgraph CR["Cloud Run Único: nutrimm (us-central1, Tier 1, min=0)"]
        STATIC["Frontend Next.js estático (out/)"]
        LOG["Logs JSON estructurados (Cloud Logging)"]
        SESS["POST /v1/session (HMAC-SHA256) + reCAPTCHA opcional"]
        QUOTA["Cuota diaria por uid + IP hasheada (Firestore -> 429)"]
        IMG["sharp: reescalado <= 1024 px JPEG"]
        ADK["Google ADK (@google/adk) + tool lookup_food"]
        SQLITE["SQLite FTS5 embebida (INCAP / USDA, $0/mes)"]
        MATH["shared/nutrition-math.ts (IMC + Mifflin-St Jeor)"]
        STATIC -. "/v1/*" .-> LOG
        LOG --> SESS --> QUOTA --> IMG --> ADK
        ADK --> SQLITE
        QUOTA --> MATH
    end

    subgraph GCP["Google Cloud Platform — <TU_PROJECT_ID> (us-central1)"]
        VAI["Vertex AI (gemini-3.5-flash-lite vía ADC)"]
        FS["Cloud Firestore nativo (@google-cloud/firestore, TTL 30d)"]
        MON["Cloud Monitoring (Uptime + 5xx + p95 + 429 + Budget)"]
        ADK --> VAI
        QUOTA --> FS
        LOG --> MON
    end

    WEB -- "HTTPS gestionado gratis" --> STATIC
    APK -- "HTTPS JSON + Bearer Token" --> LOG
```

> **Guía completa SRE 100 % GCP, región óptima para Honduras, costos y alertas:** consulta [`docs/gcp-sre-architecture.md`](docs/gcp-sre-architecture.md).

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
├── Dockerfile                     # Contenedor unificado (out/ + /api + foods.db) para Cloud Run
├── cloudbuild.yaml                # Build de imagen única en Cloud Build
├── .dockerignore                  # Contexto mínimo (< 1 MB)
├── scripts/
│   └── gcp-cleanup.sh             # Script seguro (dry-run por defecto) para limpiar recursos GCP
├── shared/                        # Fuente única de verdad (compartida por frontend y /api)
│   ├── schemas.ts                 # Esquemas Zod y tipos de dominio / requests / responses
│   └── nutrition-math.ts          # IMC OMS, Mifflin-St Jeor, resumen diario y escalado 100 g
├── api/                           # Servicio HTTP Cloud Run (Node 22 + Hono + @google/adk)
│   ├── .env.example               # Variables de entorno del backend
│   ├── README.md                  # Referencia de endpoints y scripts
│   ├── package.json
│   ├── tsconfig.json
│   ├── src/
│   │   ├── index.ts               # Arranque HTTP (0.0.0.0:$PORT)
│   │   ├── app.ts                 # /health, /v1/session, /v1/* y servidor estático out/
│   │   ├── config.ts              # Carga tipada de variables de entorno
│   │   ├── firestore.ts           # Cliente nativo @google-cloud/firestore vía ADC
│   │   ├── static-web.ts          # Servidor seguro para el export estático Next.js
│   │   ├── middleware/
│   │   │   ├── session.ts         # Tokens anónimos HMAC-SHA256 + reCAPTCHA Enterprise opcional
│   │   │   ├── quota.ts           # Cuota diaria transaccional por uid + IP hasheada (429)
│   │   │   └── logger.ts          # Logs JSON estructurados para Cloud Logging
│   │   ├── cache/
│   │   │   └── text-cache.ts      # Caché compartida en Cloud Firestore con TTL 30 días
│   │   ├── db/                    # SQLite FTS5 (INCAP / USDA) y mapa de países
│   │   ├── agents/                # Agentes @google/adk y tool lookup_food
│   │   └── utils/image.ts         # Validación y reescalado ≤ 1024 px (sharp)
│   └── tests/                     # 18 pruebas automatizadas (auth HMAC, cuotas, FTS5, ADK)
├── src/                           # Frontend Next.js 16 App Router + React 19 + Tailwind 3.4
│   ├── app/                       # /today, /progress, /scan, /coach, /profile, /onboarding
│   ├── components/                # Sistema de diseño "Confianza cálida" + Mascot Guara
│   ├── context/                   # LanguageProvider, ThemeProvider, TokenProvider
│   ├── hooks/                     # use-food-log, use-analysis-cache, use-user-profile, use-entitlements
│   ├── lib/                       # api.ts (sesión HMAC), score.ts, profile.ts, plan-config.ts, thumbnail.ts
│   └── messages/                  # es.json y en.json
├── docs/
│   ├── gcp-sre-architecture.md    # Arquitectura GCP, costos, runbook, logs y alertas
│   └── design-system.md           # Tokens WCAG AA, componentes y reglas de Guara
└── tests/                         # 14 pruebas unitarias del frontend (score, profile, thumbnail)
```

---

## Backend (`/api` — Cloud Run + ADK)

| Método | Endpoint | Auth | Cuota | Descripción |
| :--- | :--- | :---: | :---: | :--- |
| `GET` | `/health` | No | No | Verifica estado del servicio (`vertexAi`, `recaptchaEnforced`, `staticFrontend`) |
| `POST` | `/v1/session` | No | No | Emite token de sesión anónima firmado con HMAC-SHA256 |
| `POST` | `/v1/analyze-image` | Bearer Session Token | Sí | Identificación por foto (`≤ 1024 px`) + nutrientes por 100 g + `source` |
| `POST` | `/v1/analyze-text` | Bearer Session Token | Sí | Búsqueda nutricional por nombre + caché Firestore + IG + `source` |
| `POST` | `/v1/estimate-portions` | Bearer Session Token | Sí | Estimación de gramos, calorías, Modelo de Mano, IG y `source` |
| `POST` | `/v1/bmi` | Bearer Session Token | Sí | IMC + Mifflin-St Jeor en código + indicaciones textuales vía ADK |

---

## Módulo compartido (`shared/`)

- **`shared/schemas.ts`:** todos los contratos de petición y respuesta en Zod (`AnalyzeImageRequestSchema`, `AnalyzeTextRequestSchema`, `EstimatePortionsRequestSchema`, `BMIRequestSchema`, `FoodAnalysisSchema`, `PortionAnalysisSchema`, `BMIResultSchema`, `FoodLogItemSchema`).
- **`shared/nutrition-math.ts`:** funciones puras reutilizables en backend, frontend y pruebas unitarias (`calculateBMIMetrics`, `calculateDailySummary`, `scaleNutrients`, `normalizeNutrientKey`).

---

## Guía paso a paso: Cómo probarlo en local

### Prerrequisitos

- **Node.js `22 LTS`** (recomendado; compatible con `>= 20`) y **npm**.
- Para pruebas automatizadas (`npm --prefix api test`): **no necesitas credenciales GCP ni API keys** (usan mocks en memoria).
- Para llamadas reales a Gemini desde `/api` en local:
  - **Opción A (Vertex AI vía ADC — igual que producción):** `gcloud auth application-default login` + `GOOGLE_GENAI_USE_VERTEXAI=true` + `GOOGLE_CLOUD_PROJECT=<TU_PROJECT_ID>`.
  - **Opción B (solo dev local con API key):** `GOOGLE_GENAI_USE_VERTEXAI=false` + `GEMINI_API_KEY=<tu-clave>`.

### Paso 1 — Instalar dependencias (frontend y backend)

```bash
npm install
npm --prefix api install
```

### Paso 2 — Ejecutar la suite de verificación completa (32 pruebas, sin credenciales)

```bash
# 1. Backend (/api): tipos, linter, 18 pruebas y build + SQLite FTS5
npm --prefix api run typecheck
npm --prefix api run lint
npm --prefix api test
npm --prefix api run build

# 2. Frontend (raíz): tipos, linter, 14 pruebas y build de producción
npm run typecheck
npm run lint
./api/node_modules/.bin/tsx --test tests/*.test.ts
npm run build
```

### Paso 3 — Configurar variables de entorno locales de `/api`

```bash
cp api/.env.example api/.env
```

Edita `api/.env`:
- Con **Vertex AI (ADC):**
  ```env
  PORT=8080
  ALLOWED_ORIGINS=http://localhost:9002,https://localhost,capacitor://localhost
  DAILY_QUOTA_LIMIT=20
  SESSION_SECRET=dev-secret-local-change-in-prod
  ENFORCE_RECAPTCHA=false
  GOOGLE_GENAI_USE_VERTEXAI=true
  GOOGLE_CLOUD_PROJECT=<TU_PROJECT_ID>
  GOOGLE_CLOUD_LOCATION=us-central1
  MODEL_NAME=gemini-3.5-flash-lite
  ```
- O con **Gemini API Key solo para dev local:**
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
# {"status":"ok","vertexAi":true,"recaptchaEnforced":false,"staticFrontend":false}

# Confirmar que /v1/* rechaza peticiones sin token de sesión:
curl -i -X POST http://localhost:8080/v1/analyze-text \
  -H "Content-Type: application/json" \
  -d '{"foodName":"Manzana"}'
# HTTP/1.1 401 Unauthorized
```

**Terminal 2 — Frontend (Next.js en `http://localhost:9002`):**
```bash
npm run dev
```

Abre `http://localhost:9002` en tu navegador. El cliente HTTP [`src/lib/api.ts`](src/lib/api.ts) solicita automáticamente un token firmado en `POST /v1/session` y lo adjunta a cada análisis.

> **Nota sobre `npm run build`:** detén `npm run dev` antes de ejecutar `npm run build` para evitar escritura simultánea sobre `.next/`.

---

## Variables de entorno

### Backend (`api/.env` — plantilla en [`api/.env.example`](api/.env.example))

| Variable | Por defecto | Descripción |
| :--- | :--- | :--- |
| `PORT` | `8080` | Puerto HTTP (inyectado automáticamente por Cloud Run) |
| `ALLOWED_ORIGINS` | `http://localhost:9002,http://localhost:3000,https://localhost,capacitor://localhost` | Lista CORS separada por comas (en web mismo origen no requiere CORS) |
| `DAILY_QUOTA_LIMIT` | `20` | Límite diario por sesión anónima (`3x` por IP hasheada) en Cloud Firestore |
| `SESSION_SECRET` | *(efímero en dev)* | Secreto HMAC-SHA256 para firmar tokens anónimos en `/v1/session` |
| `SESSION_TTL_SECONDS` | `604800` | Vigencia del token anónimo (7 días) |
| `ENFORCE_RECAPTCHA` | `false` | Activa validación obligatoria de `X-Recaptcha-Token` (reCAPTCHA Enterprise) |
| `GOOGLE_GENAI_USE_VERTEXAI` | `true` | `true` usa Vertex AI vía ADC; `false` usa `GEMINI_API_KEY` |
| `GOOGLE_CLOUD_PROJECT` | — | ID de proyecto GCP para Vertex AI y Cloud Firestore |
| `GOOGLE_CLOUD_LOCATION` | `us-central1` | Región de Vertex AI (`us-central1` o `global`) |
| `MODEL_NAME` | `gemini-3.5-flash-lite` | Modelo Gemini configurado para los agentes ADK |
| `STATIC_DIR` | *(vacío)* | Ruta al export estático (`out/`) para servir web + API en el mismo Cloud Run |
| `GEMINI_API_KEY` | *(vacío)* | Solo requerido en dev local si `GOOGLE_GENAI_USE_VERTEXAI=false` |

### Frontend (`.env.local` — plantilla en [`.env.example`](.env.example))

| Variable | Descripción |
| :--- | :--- |
| `NEXT_PUBLIC_API_BASE` | Vacío en producción Cloud Run (mismo origen `/v1/*`); URL del servicio Cloud Run en Capacitor Android |
| `NEXT_PUBLIC_PAYWALL_ENABLED` | `false` por defecto; muestra la vista previa de paywall al final del onboarding si es `true` |
| `CAPACITOR_APP_ID` | *(Opcional)* `applicationId` de Android para Capacitor (por defecto `com.nutrimm.app`) |

---

## Scripts disponibles

### Frontend (raíz)

| Comando | Acción |
| :--- | :--- |
| `npm run dev` | Inicia Next.js en `http://localhost:9002` |
| `npm run typecheck` | Verificación estricta de TypeScript (`tsc --noEmit`) |
| `npm run lint` | Linter ESLint 9 sobre `src/` y `shared/` |
| `npm run build` | Compilación de producción web |
| `npm run build:static` | Exporta bundle estático en `out/` (`BUILD_TARGET=android` / `static`) |
| `npm run build:android` | Exporta `out/` y ejecuta `npx cap sync android` |
| `npm run start` | Sirve el build de producción |

### Backend (`/api`)

| Comando | Acción |
| :--- | :--- |
| `npm --prefix api run dev` | Servidor Hono con recarga automática (`tsx watch`) en `:8080` |
| `npm --prefix api run build:db` | Genera `api/data/foods.db` (SQLite FTS5) desde CSV (`incap.csv` / `incap.sample.csv`) |
| `npm --prefix api test` | Suite de pruebas automatizadas (`node:test` + `tsx`, 18 pruebas) |
| `npm --prefix api run typecheck` | Verificación estricta de TypeScript (`tsc --noEmit`) |
| `npm --prefix api run lint` | ESLint 9 flat config sobre `src`, `tests` y `scripts` |
| `npm --prefix api run build` | Limpia `dist/`, compila TS (`api/dist/`) y construye `api/data/foods.db` |
| `npm --prefix api start` | Ejecuta el bundle compilado en Node 22 |

---

## Cómo construir el APK de Android (Capacitor)

> Requiere **Android Studio + Android SDK** (`ANDROID_HOME` configurado) y Java 17+.

```bash
# 1. Configurar .env.local con NEXT_PUBLIC_API_BASE apuntando a tu URL de Cloud Run
cp .env.example .env.local

# 2. (Una sola vez) Agregar la plataforma nativa Android
npx cap add android

# 3. Exportar el frontend estático (out/) y sincronizar assets + plugins (@capacitor/camera, @capacitor/app)
npm run build:android

# 4. Abrir en Android Studio para compilar/firmar el APK o AAB
npx cap open android
```

---

## Despliegue en Google Cloud (100 % GCP Puro, SRE Cost-Optimal)

Toda la arquitectura de producción en Google Cloud, selección de región para Honduras (**`us-central1`**), estimación de costos (**\$0–\$3 USD/mes**), permisos IAM de mínimo privilegio (`nutrimm-api-sa`), limpieza automática de Artifact Registry, logs estructurados, Uptime Checks y alertas están documentados paso a paso en **[`docs/gcp-sre-architecture.md`](docs/gcp-sre-architecture.md)**.

Archivos clave de despliegue:
- [`Dockerfile`](Dockerfile) y [`cloudbuild.yaml`](cloudbuild.yaml): construyen el contenedor unificado (Next.js `out/` + `/api` + `foods.db` SQLite FTS5) en un solo paso con `gcloud builds submit`.
- [`.dockerignore`](.dockerignore): reduce el contexto de subida a `< 1 MB`.
- [`scripts/gcp-cleanup.sh`](scripts/gcp-cleanup.sh): limpieza segura (`--dry-run` por defecto) antes de un redespliegue desde cero.

---

## Estado de fases (Backend + Rediseño UI)

### Refactorización Backend, GCP Puro & Capacitor
- [x] **Fase 0 — Auditoría:** línea base `7,978` LOC (`cloc`), inventario de flujos y confirmación de ausencia de CSV INCAP.
- [x] **Fase 1 — Backend en Cloud Run (`/api`):** Hono + Node 22, sesiones anónimas firmadas (HMAC-SHA256), cuotas en Cloud Firestore (`@google-cloud/firestore`), CORS Capacitor, esquemas Zod compartidos (`shared/schemas.ts`), limpieza de código muerto.
- [x] **Fase 2 — Google ADK (`@google/adk`):** reemplazo total de Genkit por `@google/adk`, herramienta `lookup_food`, `source` trazable, cálculos determinísticos (`shared/nutrition-math.ts`), reescalado servidor `≤ 1024 px` (`sharp`).
- [x] **Fase 3 — Base de datos SQLite FTS5 + Caché Firestore:** ingesta INCAP/USDA en build time (`api/scripts/build-food-db.ts` + 5 filas `DUMMY` + conversor PDF `incap_pdf_to_csv.py`), mapa `countryCode → tabla`, caché compartida en Firestore con TTL (`textCache`).
- [x] **Fase 4 — Frontend listo para Capacitor + Servicio Único Cloud Run:** cliente HTTP `src/lib/api.ts` sin dependencias externas de autenticación, eliminación de `src/app/actions.ts` y geolocalización, `src/lib/storage.ts` + caché LRU sin data URIs, `output: 'export'`, `@capacitor/camera`, `@capacitor/app` y contenedor único en Cloud Run.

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
3. **Proyecto GCP:** seguir el runbook completo 100 % `gcloud` en [`docs/gcp-sre-architecture.md`](docs/gcp-sre-architecture.md) (región `us-central1`, presupuesto \$10 USD, `nutrimm-api-sa`, Cloud Run único `nutrimm`, Firestore TTL y alertas).
4. **Textos legales, arte final de Guara y precios del paywall:** revisar `/privacy`, `/terms`, `/about`, decidir si refinar el arte vectorial de [`Mascot`](src/components/mascot.tsx) y definir precios/planes antes de habilitar `NEXT_PUBLIC_PAYWALL_ENABLED=true`.
5. **Endurecimiento anti-abuso y Google Play Console:** opcionalmente activar Google Cloud reCAPTCHA Enterprise (`ENFORCE_RECAPTCHA=true`, 10,000/mes gratis) y compilar el AAB firmado en Android Studio (`npm run build:android`).
6. **Pipeline de medicamentos–alimentos (futuro):** tus scripts (`cima_fetch.py`, `drugfood_extract.py`, `ingredients_es.txt`) quedaron resguardados en `api/scripts/drugfood/` para su extracción y validación farmacéutica/nutricional antes de publicarse.

---

## Aviso nutricional y autoría

> **Descargo de responsabilidad:** Las estimaciones nutricionales, de porciones, Índice Glucémico e IMC tienen fines informativos y educativos. No sustituyen la evaluación de un profesional de la salud o nutricionista clínico.

Creado por **[Maureen Barahona](https://maureenbarahona.foo)** — *Tecnología Cloud, Inteligencia Artificial y Nutrición Humana.*
