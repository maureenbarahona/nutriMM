# NutriM&M API (Cloud Run)

Servicio HTTP independiente en **Node 22 + TypeScript + Hono** para el análisis nutricional de NutriM&M.

## Endpoints

| Método | Ruta | Auth | Cuota | Descripción |
| :--- | :--- | :---: | :---: | :--- |
| `GET` | `/health` | No | No | Estado del servicio y configuración activa |
| `POST` | `/v1/analyze-image` | Firebase ID Token | Sí | Análisis nutricional por foto (100 g) |
| `POST` | `/v1/analyze-text` | Firebase ID Token | Sí | Análisis nutricional por nombre (100 g) |
| `POST` | `/v1/estimate-portions` | Firebase ID Token | Sí | Estimación de masa, calorías y porciones por mano |
| `POST` | `/v1/bmi` | Firebase ID Token | Sí | Estado nutricional, IMC y calorías diarias |

## Decisión técnica: Vertex AI vía ADC en lugar de `GEMINI_API_KEY`

- **Producción (Cloud Run):** `GOOGLE_GENAI_USE_VERTEXAI=true`. El contenedor se autentica automáticamente con **Application Default Credentials (ADC)** usando la Service Account de Cloud Run con el rol `roles/aiplatform.user` (y `roles/datastore.user` para cuotas en Firestore). No se gestionan ni rotan API keys estáticas.
- **Desarrollo local sin GCP:** es posible usar `GOOGLE_GENAI_USE_VERTEXAI=false` junto con `GEMINI_API_KEY` en `api/.env`.

## Desarrollo local

```bash
cd api
npm install
cp .env.example .env
npm run dev
```

## Pruebas, lint y build

```bash
cd api
npm run typecheck
npm run lint
npm test
npm run build
```

## Despliegue en Google Cloud Run (requiere confirmación antes de ejecutar)

> Ejecutar desde la **raíz del repositorio** (`https://github.com/maureenbarahona/nutriMM`) para incluir `shared/`, `api/Dockerfile` y generar `api/data/foods.db` (SQLite FTS5). Consulta la guía SRE completa (región `us-central1`, presupuesto, IAM, logs y alertas) en [`../docs/gcp-sre-architecture.md`](../docs/gcp-sre-architecture.md).

```bash
export PROJECT_ID="<TU_PROJECT_ID>"

# 1. Construir imagen Docker con Cloud Build (usa api/Dockerfile y .dockerignore)
gcloud builds submit --config api/cloudbuild.yaml --project "$PROJECT_ID" .

# 2. Desplegar en Cloud Run (us-central1, Tier 1, scale-to-zero)
# Nota: se usa el delimitador ^|^ porque ALLOWED_ORIGINS contiene comas.
gcloud run deploy nutrimm-api \
  --image "us-central1-docker.pkg.dev/$PROJECT_ID/nutrimm/nutrimm-api:latest" \
  --region us-central1 \
  --platform managed \
  --service-account "nutrimm-api-sa@$PROJECT_ID.iam.gserviceaccount.com" \
  --allow-unauthenticated \
  --cpu-throttling \
  --min-instances 0 \
  --max-instances 4 \
  --concurrency 40 \
  --timeout 60 \
  --cpu 1 \
  --memory 512Mi \
  --set-env-vars "^|^GOOGLE_GENAI_USE_VERTEXAI=true|GOOGLE_CLOUD_PROJECT=$PROJECT_ID|GOOGLE_CLOUD_LOCATION=us-central1|FIREBASE_PROJECT_ID=$PROJECT_ID|DAILY_QUOTA_LIMIT=20|ENFORCE_APPCHECK=false|MODEL_NAME=gemini-2.5-flash-lite|ALLOWED_ORIGINS=https://localhost,capacitor://localhost,http://localhost:9002" \
  --project "$PROJECT_ID"
```
