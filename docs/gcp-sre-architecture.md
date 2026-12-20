# Arquitectura 100 % GCP Puro, Costos y SRE — NutriM&M

> **Rama:** `gcp-pure` (**100 % Google Cloud Platform nativo**)  
> **Proyecto GCP:** `<TU_PROJECT_ID>`  
> **Región óptima (desde Honduras):** `us-central1` (Iowa, EE. UU. — Tier 1)  
> **Servicio único:** Cloud Run `nutrimm` (sirve Frontend estático `out/` + API `/v1/*` + SQLite FTS5)  
> **Costo mensual inicial estimado:** **\$0.00 fijos** + **\$0.20 – \$2.50 USD/mes** por tokens de Vertex AI.

---

## 1. Arquitectura 100 % Google Cloud (Un Solo Servicio Cloud Run)

```mermaid
flowchart TB
    subgraph Clients["Usuarios en Honduras y Centroamérica"]
        WEB["Web App (Navegador móvil y escritorio)"]
        APK["App Android (Capacitor · capacitor://localhost)"]
    end

    subgraph CR["Cloud Run Único: nutrimm (us-central1 · Tier 1 · min=0 · max=4 · 512 MiB)"]
        STATIC["Frontend Next.js estático (out/)<br/>Servido por Hono con Cache-Control inmutable"]
        SESS["POST /v1/session + Auth Middleware<br/>Token anónimo firmado (HMAC-SHA256)<br/>+ reCAPTCHA Enterprise opcional"]
        API["API Hono + @google/adk + sharp ≤ 1024 px"]
        SQLITE["SQLite FTS5 embebida (INCAP + USDA)<br/>($0/mes — cero Cloud SQL)"]
        SA["Service Account dedicada<br/>nutrimm-api-sa (mínimo privilegio)"]
        STATIC -. "mismo origen /v1/* (0 CORS)" .-> SESS
        SESS --> API --> SQLITE
    end

    subgraph GCP["Servicios Nativos GCP — us-central1 (egress $0 intra-región)"]
        VAI["Vertex AI · gemini-3.5-flash-lite<br/>vía ADC (roles/aiplatform.user)"]
        FS["Cloud Firestore nativo (@google-cloud/firestore)<br/>users/{uid}/quotas + ipQuotas + textCache (TTL 30d)"]
        AR["Artifact Registry (us-central1)<br/>Política keep-last-3 (<0.5 GB gratis)"]
        OBS["Cloud Logging (50 GiB gratis) +<br/>Cloud Monitoring (Uptime + Alertas) + Billing Budget"]
    end

    WEB -- "HTTPS gestionado gratis" --> STATIC
    APK -- "HTTPS /v1/* + CORS Capacitor" --> SESS
    CR -. "Identidad IAM" .-> SA
    SA -- "roles/aiplatform.user" --> VAI
    SA -- "roles/datastore.user" --> FS
    CR --> OBS
    AR -. "1 sola imagen Docker" .-> CR
```

> **Por qué un único Cloud Run y NO Cloud Storage + Load Balancer:** en GCP puro, un Load Balancer HTTPS sobre Cloud Storage cuesta **~\$18 USD/mes fijos**. Cloud Run incluye **HTTPS gestionado, HTTP/2 y dominio personalizado gratis** dentro de los **2 millones de requests/mes del Always Free Tier**, y al servir `out/` + `/v1/*` desde el mismo origen eliminas CORS en web.

---

## 2. Región Óptima desde Honduras: **`us-central1`**

| Región | Latencia aprox. desde Honduras | Cloud Run Pricing Tier | Free Tier Cloud Run | Vertex AI Gemini 2.5 Flash-Lite | Firestore single-region | Veredicto SRE |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **`us-central1`** | ~65–85 ms | **Tier 1** | **Sí** | **Sí (máxima cuota)** | **Sí (Free Tier)** | **Óptima (#1)** |
| `us-east1` | ~45–65 ms | Tier 1 | Sí | Sí | Sí | Alternativa válida si todos los servicios se crean en `us-east1` |
| `us-south1` | ~50–70 ms | **Tier 2** | **No** | Limitada | Más cara | **Descartada** por costo |

---

## 3. Costos y Capas Gratuitas (MVP: \$0 – \$3 USD/mes)

| Recurso GCP | Configuración | Capa gratuita mensual | Costo inicial |
| :--- | :--- | :--- | :---: |
| **Cloud Run (`nutrimm`)** | `min=0`, `max=4`, `512 MiB`, `1 vCPU`, `concurrency=40`, `--cpu-throttling` | 2M req · 180k vCPU-s · 360k GiB-s | **\$0.00** |
| **SQLite FTS5 (INCAP/USDA)** | Embebida dentro de la imagen Docker | Incluida | **\$0.00** |
| **Cloud Firestore (`us-central1`)** | Cuotas por `uid` + IP hasheada + `textCache` (TTL 30d), solo acceso server-side | 50k lecturas/día · 20k escrituras/día · 1 GiB | **\$0.00** |
| **Vertex AI (`gemini-3.5-flash-lite`)** | ADC sin API keys + `sharp ≤ 1024 px` + `textCache` + cuota `20/día` | Pago por token | **\$0.20 – \$2.50** |
| **Cloud Build + Artifact Registry** | `cloudbuild.yaml` + `.dockerignore` (`<1 MB`) + limpieza `keep-last-3` | 2,500 build-min/mes · 0.5 GB AR | **\$0.00** |
| **Cloud Logging & Monitoring** | JSON estructurado + exclusión `/health` (`DEBUG`) + Uptime Check | 50 GiB logs/mes · 1M Uptime Checks | **\$0.00** |
| **reCAPTCHA Enterprise** *(opcional)* | Detrás de `ENFORCE_RECAPTCHA=true` | 10,000 evaluaciones/mes gratis | **\$0.00** |

---

## 4. Runbook 100 % `gcloud` desde GitHub (`<TU_PROJECT_ID>`)

> Ejecuta todo directamente en **Google Cloud Shell** (`https://shell.cloud.google.com`) o en tu terminal local con `gcloud` y `git`. Solo requiere CLI de Google Cloud (`gcloud`).

### Paso 0 — Facturación (Billing), presupuesto, limpieza opcional y clonado

1. **Habilitar Billing (obligatorio para Cloud Run, Cloud Build y Vertex AI):**
   - Aunque la arquitectura opera dentro del **Always Free Tier (\$0 fijos)**, Google Cloud exige una **cuenta de facturación vinculada** para permitir despliegues de Cloud Run.
   - *(Opcional — proyecto GCP 100 % nuevo)* Si deseas partir de un proyecto completamente virgen en Google Cloud:
     ```bash
     export PROJECT_ID="nutrimm-prod-$(date +%Y%m)"
     gcloud projects create "$PROJECT_ID" --name="NutriMM Prod"
     gcloud billing accounts list
     gcloud billing projects link "$PROJECT_ID" --billing-account="<BILLING_ACCOUNT_ID>"
     ```
   - Ve a **Google Cloud Console → Billing → Budgets & alerts** y crea un **Budget de \$10 USD/mes** con alertas al **50 %**, **80 %** y **100 %**.
2. *(Opcional — empezar limpio si hubo despliegues previos)* Usa el script seguro con dry-run por defecto [`scripts/gcp-cleanup.sh`](../scripts/gcp-cleanup.sh) (nunca borra tu proyecto ni Firestore):
   ```bash
   export PROJECT_ID="<TU_PROJECT_ID>"
   chmod +x scripts/gcp-cleanup.sh
   ./scripts/gcp-cleanup.sh             # Simulación (no borra nada)
   ./scripts/gcp-cleanup.sh --execute   # Limpia servicios previos de Cloud Run, Artifact Registry y métricas
   ```
3. En Cloud Shell / terminal:

```bash
export PROJECT_ID="<TU_PROJECT_ID>"
export REGION="us-central1"

gcloud config set project "$PROJECT_ID"

git clone https://github.com/maureenbarahona/nutriMM.git
cd nutriMM
git checkout gcp-pure
```

### Paso 1 — Habilitar APIs nativas de GCP

```bash
gcloud services enable \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  artifactregistry.googleapis.com \
  aiplatform.googleapis.com \
  firestore.googleapis.com \
  logging.googleapis.com \
  monitoring.googleapis.com \
  --project="$PROJECT_ID"
```

### Paso 2 — Crear Service Account de mínimo privilegio (Cloud Run y Cloud Build)

```bash
# Crear nutrimm-api-sa solo si no existe (idempotente)
if ! gcloud iam service-accounts describe "nutrimm-api-sa@${PROJECT_ID}.iam.gserviceaccount.com" --project="$PROJECT_ID" >/dev/null 2>&1; then
  gcloud iam service-accounts create nutrimm-api-sa \
    --display-name="NutriM&M Cloud Run Service" \
    --project="$PROJECT_ID"
fi

gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:nutrimm-api-sa@${PROJECT_ID}.iam.gserviceaccount.com" \
  --role="roles/aiplatform.user"

gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:nutrimm-api-sa@${PROJECT_ID}.iam.gserviceaccount.com" \
  --role="roles/datastore.user"

PROJECT_NUMBER=$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')
for SA in "${PROJECT_NUMBER}@cloudbuild.gserviceaccount.com" "${PROJECT_NUMBER}-compute@developer.gserviceaccount.com"; do
  gcloud projects add-iam-policy-binding "$PROJECT_ID" \
    --member="serviceAccount:${SA}" \
    --role="roles/artifactregistry.writer" >/dev/null 2>&1 || true
  gcloud projects add-iam-policy-binding "$PROJECT_ID" \
    --member="serviceAccount:${SA}" \
    --role="roles/logging.logWriter" >/dev/null 2>&1 || true
done
```

### Paso 3 — Crear Artifact Registry con limpieza automática (`keep-last-3`)

```bash
# Crear repositorio Docker solo si no existe (idempotente)
if ! gcloud artifacts repositories describe nutrimm --location="$REGION" --project="$PROJECT_ID" >/dev/null 2>&1; then
  gcloud artifacts repositories create nutrimm \
    --repository-format=docker \
    --location="$REGION" \
    --description="Contenedor unificado NutriM&M" \
    --project="$PROJECT_ID"
fi

cat <<'EOF' > /tmp/ar-cleanup-policy.json
[
  {
    "name": "keep-last-3",
    "action": {"type": "Keep"},
    "mostRecentVersions": { "keepCount": 3 }
  },
  {
    "name": "delete-old",
    "action": {"type": "Delete"},
    "condition": { "olderThan": "86400s" }
  }
]
EOF

gcloud artifacts repositories set-cleanup-policies nutrimm \
  --location="$REGION" \
  --policy=/tmp/ar-cleanup-policy.json \
  --project="$PROJECT_ID"
```

### Paso 4 — Configurar Firestore nativo y TTL automático

```bash
# Crear base (default) solo si aún no existe (idempotente)
if ! gcloud firestore databases describe --database="(default)" --project="$PROJECT_ID" >/dev/null 2>&1; then
  gcloud firestore databases create \
    --location="$REGION" \
    --type=firestore-native \
    --project="$PROJECT_ID"
fi

# Habilitar TTL nativo en textCache (idempotente)
gcloud firestore fields ttls update expiresAt \
  --collection-group=textCache \
  --enable-ttl \
  --project="$PROJECT_ID" || true
```

### Paso 5 — Construir y desplegar el servicio único `nutrimm` en Cloud Run

```bash
# 1. Generar secreto HMAC de sesión (guárdalo si quieres conservar sesiones entre redespliegues)
export SESSION_SECRET=$(openssl rand -hex 32)

# 2. Construir imagen única (Frontend estático out/ + API + SQLite FTS5)
gcloud builds submit \
  --config=cloudbuild.yaml \
  --project="$PROJECT_ID" \
  .

# 3. Desplegar en Cloud Run (us-central1, Tier 1, scale-to-zero)
gcloud run deploy nutrimm \
  --image="${REGION}-docker.pkg.dev/${PROJECT_ID}/nutrimm/nutrimm:latest" \
  --region="$REGION" \
  --platform=managed \
  --service-account="nutrimm-api-sa@${PROJECT_ID}.iam.gserviceaccount.com" \
  --allow-unauthenticated \
  --cpu-throttling \
  --cpu=1 \
  --memory=512Mi \
  --min-instances=0 \
  --max-instances=4 \
  --concurrency=40 \
  --timeout=60 \
  --set-env-vars="^|^GOOGLE_GENAI_USE_VERTEXAI=true|GOOGLE_CLOUD_PROJECT=${PROJECT_ID}|GOOGLE_CLOUD_LOCATION=${REGION}|DAILY_QUOTA_LIMIT=20|ENFORCE_RECAPTCHA=false|MODEL_NAME=gemini-3.5-flash-lite|SESSION_SECRET=${SESSION_SECRET}|ALLOWED_ORIGINS=https://localhost,capacitor://localhost" \
  --project="$PROJECT_ID"
```

Verifica el despliegue (Web + API en la misma URL):
```bash
APP_URL=$(gcloud run services describe nutrimm --region="$REGION" --format='value(status.url)' --project="$PROJECT_ID")
echo "APP_URL=$APP_URL"
curl -sS "$APP_URL/health"
```
Abre `$APP_URL` en tu navegador: ya tienes la web completa y el API funcionando juntos en el mismo dominio HTTPS.

---

## 5. Logs, Monitoreo y Alertas (Costo: \$0 en Free Tier)

### 5.1 Exclusión de logs `DEBUG` (`/health`) para proteger los 50 GiB/mes gratis

```bash
gcloud logging sinks update _Default \
  --add-exclusion='name=exclude-health-debug,description=Drop routine 200 healthcheck logs,filter=resource.type="cloud_run_revision" AND resource.labels.service_name="nutrimm" AND severity="DEBUG"' \
  --project="$PROJECT_ID"
```

### 5.2 Métrica basada en logs para bloqueos `401` / `429`

```bash
gcloud logging metrics create nutrimm_quota_and_auth_blocks \
  --description="Cuenta respuestas 401 y 429 en nutrimm" \
  --log-filter='resource.type="cloud_run_revision" AND resource.labels.service_name="nutrimm" AND (jsonPayload.status=429 OR jsonPayload.status=401)' \
  --project="$PROJECT_ID"
```

### 5.3 Consultas rápidas en Logs Explorer

```text
# Errores 5xx
resource.type="cloud_run_revision" AND resource.labels.service_name="nutrimm" AND severity>=ERROR

# Cuotas agotadas (429) o sesiones inválidas (401)
resource.type="cloud_run_revision" AND resource.labels.service_name="nutrimm" AND (jsonPayload.status=429 OR jsonPayload.status=401)

# Análisis de visión lentos (> 8 s)
resource.type="cloud_run_revision" AND resource.labels.service_name="nutrimm" AND jsonPayload.latencyMs>8000
```

### 5.4 Alertas SRE recomendadas (Cloud Monitoring)

| # | Alerta | Métrica | Condición | Severidad |
| :-: | :--- | :--- | :--- | :---: |
| 1 | **Presupuesto** | Cloud Billing Budget | 50 %, 80 %, 100 % de \$10 USD | Crítica |
| 2 | **Disponibilidad** | Uptime Check HTTPS en `$APP_URL/health` (cada 5 min) | Falla en ≥ 2 regiones | Crítica |
| 3 | **Errores 5xx** | `run.googleapis.com/request_count` (`5xx`) | ≥ 5 errores en 5 min | Alta |
| 4 | **Latencia p95** | `run.googleapis.com/request_latencies` | p95 > 15 s durante 10 min | Media |
| 5 | **Pico de abuso** | Log metric `nutrimm_quota_and_auth_blocks` | > 30 eventos en 5 min | Media |
