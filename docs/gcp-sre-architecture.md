# Arquitectura GCP, Optimización de Costos y SRE — NutriM&M

> **Proyecto GCP / Firebase:** `studio-7391090817-b9413`  
> **Región principal recomendada (desde Honduras):** `us-central1` (Iowa, EE. UU. — Tier 1)  
> **App Hosting Backend ID:** `nutrisnap`  
> **Objetivo SRE:** Máxima confiabilidad y observabilidad real operando **dentro del Free Tier de GCP** o por debajo de **\$1–\$5 USD/mes** en tráfico inicial.

---

## 1. Arquitectura de Producción en Google Cloud

```mermaid
flowchart TB
    subgraph Users["Usuarios en Honduras y Centroamérica"]
        WEB["Web App (Navegador móvil y escritorio)"]
        APK["App Android (Capacitor · capacitor://localhost)"]
    end

    subgraph Edge["Capa de Entrada y Frontend — us-central1"]
        CDN["Cloud CDN + HTTPS Global"]
        APH["Firebase App Hosting (backendId: nutrisnap)<br/>Next.js 16 · min=0 · max=2 · 512 MiB"]
        FBAUTH["Firebase Authentication<br/>(Sesión anónima · ID Tokens JWT)"]
        APPCHK["Firebase App Check<br/>(Play Integrity + reCAPTCHA · opcional)"]
    end

    subgraph Compute["Backend Serverless — us-central1 (Tier 1)"]
        CR["Cloud Run: nutrimm-api<br/>Node 22 + Hono + @google/adk<br/>min=0 · max=4 · 1 vCPU · 512 MiB–1 GiB<br/>CPU throttling (cobro solo por request)"]
        SQLITE["SQLite FTS5 Embebida (solo lectura)<br/>INCAP + USDA en imagen de contenedor<br/>($0/mes — sin Cloud SQL)"]
        SA["Service Account dedicada<br/>nutrimm-api-sa (mínimo privilegio)"]
    end

    subgraph DataAI["Datos e IA — us-central1 (egress $0 intra-región)"]
        VAI["Vertex AI · gemini-2.5-flash-lite<br/>Autenticado por ADC (roles/aiplatform.user)"]
        FS["Cloud Firestore (us-central1, single-region)<br/>users/{uid}/quotas/{YYYY-MM-DD}<br/>textCache/{hash} con TTL 30 días"]
    end

    subgraph Ops["SRE, Observabilidad y Control de Costos"]
        AR["Artifact Registry (us-central1)<br/>Política de limpieza: últimas 3 imágenes"]
        LOG["Cloud Logging (JSON estructurado)<br/>Exclusión de /health 200 · 50 GiB/mes gratis"]
        MON["Cloud Monitoring<br/>Uptime Check + Alertas 5xx / p95 / 429"]
        BUD["Cloud Billing Budgets<br/>Alertas al 50%, 80% y 100% ($10 USD)"]
    end

    WEB --> CDN --> APH
    WEB --> FBAUTH
    APK --> FBAUTH
    WEB -- "HTTPS JSON + Bearer Token" --> CR
    APK -- "HTTPS JSON + Bearer Token" --> CR
    APPCHK -. "Header X-Firebase-AppCheck" .-> CR
    CR --- SQLITE
    CR -. "Identidad IAM" .-> SA
    SA -- "roles/aiplatform.user" --> VAI
    SA -- "roles/datastore.user" --> FS
    CR --> LOG --> MON
    CR --> MON
    AR -. "Despliegue contenedor" .-> CR
    BUD -. "Control gasto proyecto" .-> DataAI
```

---

## 2. Selección de Región Óptima para Honduras

Para usuarios ubicados en **Honduras (CST, UTC-6)**, la decisión SRE no depende solo de ping crudo, sino de **co-ubicación de servicios + Pricing Tier 1 + soporte de Firebase App Hosting + cuotas de Vertex AI**.

| Región | Ubicación | Latencia aprox. desde Honduras | Cloud Run Pricing Tier | Free Tier Cloud Run | Firebase App Hosting | Vertex AI Gemini 2.5 Flash-Lite | Veredicto SRE |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **`us-central1`** | Iowa, EE. UU. | ~65–85 ms | **Tier 1 (más barata)** | **Sí** | **Sí (primaria)** | **Sí (máxima cuota)** | **Recomendada (#1)** |
| `us-east1` | Carolina del Sur | ~45–65 ms | Tier 1 | Sí | No soportada | Sí | Obligaría a separar App Hosting y API (egress inter-región) |
| `us-east4` | Norte de Virginia | ~55–75 ms | Tier 1 | Sí | Sí | Sí | Buena alternativa, pero precios ligeramente mayores en Firestore/AI que `us-central1` |
| `us-south1` | Dallas, Texas | ~50–70 ms | **Tier 2 (más cara)** | **No** | No soportada | Limitada | **Descartada** por costo y falta de Free Tier |

### Por qué **`us-central1`** gana para NutriM&M:
1. **Un solo hub sin egress inter-región (`$0`):** Firebase App Hosting (`nutrisnap`), Cloud Run (`nutrimm-api`), Firestore (single-region `us-central1`), Vertex AI (`gemini-2.5-flash-lite`) y Artifact Registry conviven en `us-central1`.
2. **Tier 1 + Always Free completo:** Aprovecha al máximo las cuotas gratuitas mensuales de Cloud Run, Cloud Build, Artifact Registry, Firestore y Cloud Logging.
3. **Impacto imperceptible para el usuario:** En flujos de análisis nutricional con visión (2–5 segundos), ~15 ms de diferencia de RTT frente a `us-east1` son imperceptibles, mientras el ahorro en arquitectura co-ubicada y sin egress es permanente.

> **Importante sobre Firestore:** Crea la base de datos en modo **Native** en **single-region `us-central1`** (NO multi-región `nam5`), lo cual reduce ~50 % los costos de almacenamiento y operaciones al escalar, y mantiene la cuota gratuita diaria (`50k` lecturas / `20k` escrituras / `1 GiB`).

---

## 3. Estrategia de Costos (Estimado MVP: \$0 – \$3 USD/mes)

| Componente | Configuración Cost-Optimal | Free Tier incluido | Costo estimado (100–1,000 usuarios/mes) |
| :--- | :--- | :--- | :---: |
| **Firebase App Hosting** (`nutrisnap`) | `minInstances: 0`, `maxInstances: 2`, `512 MiB`, `1 vCPU`, `concurrency: 80` | 10 GiB CDN + cuota Cloud Run | **\$0.00** |
| **Cloud Run** (`nutrimm-api`) | `min=0`, `max=4`, `concurrency=40`, `--cpu-throttling` (billing request-based), `512 MiB` (subir a `1 GiB` solo si OOM con fotos grandes) | 2M req · 180k vCPU-s · 360k GiB-s | **\$0.00** |
| **Base nutricional INCAP/USDA** | **SQLite FTS5** compilada en build dentro de la imagen Docker (cero Cloud SQL / cero Memorystore) | Incluido en contenedor | **\$0.00** (ahorra ~\$50+/mes) |
| **Cloud Firestore** (`us-central1`) | Solo cuotas diarias + `textCache` con **TTL nativo** (30 días) | 50k lecturas/día · 20k escrituras/día · 1 GiB | **\$0.00** |
| **Vertex AI** (`gemini-2.5-flash-lite`) | Modelo ultra-económico + reescalado servidor `≤ 1024 px` + `textCache` compartida + cuota `20 req/uid/día` | Pago por token | **\$0.20 – \$2.50** |
| **Artifact Registry** | Política de limpieza automática: conservar solo **3 versiones** | 0.5 GB/mes gratis | **\$0.00** |
| **Cloud Build** | Compilación bajo demanda con `api/cloudbuild.yaml` | 2,500 min/mes gratis | **\$0.00** |
| **Cloud Logging & Monitoring** | Logs JSON estructurados + exclusión de `/health` (`DEBUG`) + retención 30 días | 50 GiB logs/mes · 1M uptime checks | **\$0.00** |
| **Secret Manager** | **0 secretos** (ADC reemplaza `GEMINI_API_KEY`) | — | **\$0.00** |

### Frenos de seguridad contra facturas sorpresa
1. **Billing Budget obligatorio** de **\$10 USD/mes** con alertas al 50 % (\$5), 80 % (\$8) y 100 % (\$10).
2. **`maxInstances` acotado** (`4` en API, `2` en App Hosting) + **cuota transaccional por `uid`** (`DAILY_QUOTA_LIMIT=20`) en Firestore.
3. **`--cpu-throttling`** en Cloud Run: si nadie usa la app de madrugada, pagas exactamente **\$0.00**.
4. **Limpieza automática en Artifact Registry**: sin ella, cada deploy acumula ~250 MB y empieza a cobrar almacenamiento.

---

## 4. Runbook de Publicación en `studio-7391090817-b9413`

> **Prerrequisitos en tu máquina local (con Google Cloud SDK + Firebase CLI autenticados):**
> ```bash
> gcloud auth login
> gcloud config set project studio-7391090817-b9413
> ```

### Paso 0 — Crear alerta de presupuesto (antes de desplegar)

En [Google Cloud Console → Billing → Budgets & alerts](https://console.cloud.google.com/billing/budgets?project=studio-7391090817-b9413):
- Presupuesto mensual: **\$10 USD** (ámbito: proyecto `studio-7391090817-b9413`).
- Umbrales: **50 %**, **80 %** y **100 %** (actual y pronosticado) por correo electrónico.

### Paso 1 — Habilitar únicamente las APIs necesarias

```bash
gcloud services enable \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  artifactregistry.googleapis.com \
  aiplatform.googleapis.com \
  firestore.googleapis.com \
  logging.googleapis.com \
  monitoring.googleapis.com \
  --project=studio-7391090817-b9413
```

### Paso 2 — Crear Service Account de mínimo privilegio para `/api`

Nunca uses la Default Compute Engine Service Account (tiene `roles/editor`).

```bash
# 1. Crear Service Account dedicada
gcloud iam service-accounts create nutrimm-api-sa \
  --display-name="NutriM&M Cloud Run API" \
  --project=studio-7391090817-b9413

# 2. Otorgar SOLO Vertex AI User y Firestore User
gcloud projects add-iam-policy-binding studio-7391090817-b9413 \
  --member="serviceAccount:nutrimm-api-sa@studio-7391090817-b9413.iam.gserviceaccount.com" \
  --role="roles/aiplatform.user"

gcloud projects add-iam-policy-binding studio-7391090817-b9413 \
  --member="serviceAccount:nutrimm-api-sa@studio-7391090817-b9413.iam.gserviceaccount.com" \
  --role="roles/datastore.user"
```

### Paso 3 — Crear Artifact Registry en `us-central1` con limpieza automática

```bash
# 1. Crear repositorio Docker en us-central1
gcloud artifacts repositories create nutrimm \
  --repository-format=docker \
  --location=us-central1 \
  --description="Contenedores NutriM&M API" \
  --project=studio-7391090817-b9413

# 2. Política de limpieza: conservar solo las 3 versiones más recientes (mantiene el uso < 0.5 GB gratis)
cat <<'EOF' > /tmp/ar-cleanup-policy.json
[
  {
    "name": "keep-last-3",
    "action": {"type": "Keep"},
    "mostRecentVersions": {
      "keepCount": 3
    }
  },
  {
    "name": "delete-old",
    "action": {"type": "Delete"},
    "condition": {
      "olderThan": "86400s"
    }
  }
]
EOF

gcloud artifacts repositories set-cleanup-policies nutrimm \
  --location=us-central1 \
  --policy=/tmp/ar-cleanup-policy.json \
  --project=studio-7391090817-b9413
```

### Paso 4 — Construir y desplegar el backend `nutrimm-api` en Cloud Run

> **Nota SRE:** Se usa `api/cloudbuild.yaml` desde la **raíz del repositorio** (en lugar de `gcloud run deploy --source .`) para compilar `api/Dockerfile` junto con `shared/` y generar `api/data/foods.db` (SQLite FTS5) dentro de la imagen.

```bash
# 1. Construir imagen en Cloud Build (desde la raíz del repo)
gcloud builds submit \
  --config=api/cloudbuild.yaml \
  --project=studio-7391090817-b9413 \
  .

# 2. Desplegar en Cloud Run (us-central1, Tier 1, scale-to-zero)
# Reemplaza https://TU-DOMINIO-APPHOSTING.hosted.app por la URL real de Firebase App Hosting en ALLOWED_ORIGINS
gcloud run deploy nutrimm-api \
  --image=us-central1-docker.pkg.dev/studio-7391090817-b9413/nutrimm/nutrimm-api:latest \
  --region=us-central1 \
  --platform=managed \
  --service-account=nutrimm-api-sa@studio-7391090817-b9413.iam.gserviceaccount.com \
  --allow-unauthenticated \
  --cpu-throttling \
  --cpu=1 \
  --memory=512Mi \
  --min-instances=0 \
  --max-instances=4 \
  --concurrency=40 \
  --timeout=60 \
  --set-env-vars="GOOGLE_GENAI_USE_VERTEXAI=true,GOOGLE_CLOUD_PROJECT=studio-7391090817-b9413,GOOGLE_CLOUD_LOCATION=us-central1,FIREBASE_PROJECT_ID=studio-7391090817-b9413,DAILY_QUOTA_LIMIT=20,ENFORCE_APPCHECK=false,MODEL_NAME=gemini-2.5-flash-lite,ALLOWED_ORIGINS=https://localhost,capacitor://localhost,http://localhost:9002" \
  --project=studio-7391090817-b9413
```

> Si en pruebas con fotos de alta resolución notas picos de memoria en `sharp`, sube solo `--memory=1Gi`.

Verifica el despliegue:
```bash
API_URL=$(gcloud run services describe nutrimm-api --region=us-central1 --format='value(status.url)' --project=studio-7391090817-b9413)
curl "$API_URL/health"
```

### Paso 5 — Configurar TTL nativo en Firestore y desplegar reglas + Frontend (App Hosting)

```bash
# 1. Habilitar TTL automático en textCache (limpieza gratis a los 30 días)
gcloud firestore fields ttls update expiresAt \
  --collection-group=textCache \
  --enable-ttl \
  --project=studio-7391090817-b9413

# 2. Actualizar apphosting.yaml con la URL real de Cloud Run (NEXT_PUBLIC_API_BASE)
#    y las claves públicas NEXT_PUBLIC_FIREBASE_API_KEY / NEXT_PUBLIC_FIREBASE_APP_ID

# 3. Validar reglas de Firestore y desplegar App Hosting + Firestore Rules
npx -y firebase-tools@latest deploy \
  --only apphosting,firestore:rules \
  --project studio-7391090817-b9413 \
  --non-interactive
```

> **Paso final de CORS:** Una vez que Firebase App Hosting devuelva la URL pública del frontend (`https://nutrisnap--studio-7391090817-b9413.us-central1.hosted.app` o tu dominio personalizado), agrégala a `ALLOWED_ORIGINS` en `nutrimm-api` con `gcloud run services update nutrimm-api --region=us-central1 --update-env-vars="ALLOWED_ORIGINS=..."`.

---

## 5. Logs, Monitoreo y Alertas (Costo: \$0 en Free Tier)

### 5.1 Logs estructurados en Cloud Logging

El backend [`api/src/middleware/logger.ts`](../api/src/middleware/logger.ts) escribe **JSON estructurado** compatible con Cloud Logging en `stdout`:
- `severity`: `DEBUG` (`/health` 200), `INFO` (2xx), `WARNING` (`401`/`403`/`429`), `ERROR` (`5xx`).
- `route`, `method`, `status`, `latencyMs`, `uid` (ID anónimo Firebase, **cero PII ni imágenes base64**), `quotaRemaining`.
- `logging.googleapis.com/trace`: correlaciona automáticamente cada request con Cloud Trace.

**Filtro de exclusión recomendado para cuidar el Free Tier (50 GiB/mes):**
Descarta los logs `DEBUG` de healthchecks en `_Default` log sink:
```bash
gcloud logging sinks update _Default \
  --add-exclusion="name=exclude-health-debug,description=Drop routine 200 /health logs,filter=resource.type=\"cloud_run_revision\" AND resource.labels.service_name=\"nutrimm-api\" AND severity=\"DEBUG\"" \
  --project=studio-7391090817-b9413
```

**Consultas útiles en Logs Explorer:**
```text
# 1. Errores 5xx del API
resource.type="cloud_run_revision"
resource.labels.service_name="nutrimm-api"
severity>=ERROR

# 2. Picos de cuota alcanzada (429) o tokens rechazados (401)
resource.type="cloud_run_revision"
resource.labels.service_name="nutrimm-api"
(jsonPayload.status=429 OR jsonPayload.status=401)

# 3. Análisis de visión lentos (> 8 segundos)
resource.type="cloud_run_revision"
resource.labels.service_name="nutrimm-api"
jsonPayload.latencyMs>8000
```

### 5.2 Métrica basada en logs para abuso / cuotas (429 y 401)

```bash
gcloud logging metrics create nutrimm_quota_and_auth_blocks \
  --description="Cuenta respuestas 401 y 429 en nutrimm-api" \
  --log-filter='resource.type="cloud_run_revision" AND resource.labels.service_name="nutrimm-api" AND (jsonPayload.status=429 OR jsonPayload.status=401)' \
  --project=studio-7391090817-b9413
```

### 5.3 Uptime Check (Disponibilidad 24/7 gratis)

Configura un **HTTP Uptime Check** cada **5 minutos** sobre `https://<TU-CLOUD-RUN-URL>/health` (esperando HTTP `200` y body conteniendo `"status":"ok"`):
- En **Cloud Monitoring → Uptime checks → Create Uptime Check** (o con `gcloud monitoring uptime create`).
- Crea un **Notification Channel** de tipo Email (tu correo SRE) y asócialo a las alertas de abajo.

### 5.4 Matriz de Alertas SRE Recomendadas

| # | Alerta | Señal / Métrica | Condición | Severidad | Acción recomendada |
| :-: | :--- | :--- | :--- | :---: | :--- |
| 1 | **Presupuesto mensual** | Cloud Billing Budget | 50 %, 80 %, 100 % de \$10 USD | Crítica | Revisar consumo Vertex AI / activar `ENFORCE_APPCHECK=true` |
| 2 | **Caída del API** | Uptime Check `/health` | Falla en ≥ 2 regiones consecutivas (5 min) | Crítica | Revisar revisiones Cloud Run y logs `severity>=ERROR` |
| 3 | **Tasa de errores 5xx** | `run.googleapis.com/request_count` (`response_code_class="5xx"`) | ≥ 5 errores en 5 min | Alta | Revisar cuotas Vertex AI (`429`/`503`) o permisos IAM |
| 4 | **Latencia p95 alta** | `run.googleapis.com/request_latencies` | p95 > 15 s durante 10 min | Media | Verificar tamaño de imágenes / latencia de `us-central1` Vertex AI |
| 5 | **Pico de abuso / cuota** | Log metric `nutrimm_quota_and_auth_blocks` | > 30 eventos en 5 min | Media | Habilitar `ENFORCE_APPCHECK=true` (reCAPTCHA + Play Integrity) |

### 5.5 SLOs sugeridos (fase inicial)

- **Disponibilidad (`/health` + `/v1/*` sin 5xx):** `99.5 %` mensual (~3.6 h de presupuesto de error/mes).
- **Latencia `/v1/analyze-text` (con caché Firestore):** p95 `< 800 ms`.
- **Latencia `/v1/analyze-image` y `/v1/estimate-portions` (ADK + Vertex AI):** p95 `< 7 s`.
- **Contención de memoria Cloud Run:** `< 80 %` de 512 MiB en operación normal.

---

## 6. Checklist SRE antes de abrir tráfico público

- [ ] Plan **Blaze** activo en `studio-7391090817-b9413` con **Billing Budget de \$10 USD** creado.
- [ ] **Anonymous Sign-In** habilitado en Firebase Authentication.
- [ ] **Firestore** creado en single-region **`us-central1`** + reglas `firestore.rules` desplegadas + TTL en `textCache.expiresAt`.
- [ ] **`nutrimm-api-sa`** creada con solo `roles/aiplatform.user` y `roles/datastore.user`.
- [ ] **Artifact Registry** `us-central1` con política `keep-last-3`.
- [ ] **`nutrimm-api`** desplegado en `us-central1`, `/health` respondiendo `200`, y dominio real de App Hosting añadido a `ALLOWED_ORIGINS`.
- [ ] **App Hosting (`nutrisnap`)** desplegado con `firebase deploy` y `NEXT_PUBLIC_API_BASE` apuntando a Cloud Run.
- [ ] **Uptime Check** + alertas (5xx, latencia, abuso 429/401) conectadas a tu correo.
- [ ] *(Siguiente paso de endurecimiento)* Activar **Firebase App Check** (Play Integrity + reCAPTCHA Enterprise) y cambiar `ENFORCE_APPCHECK=true`.
