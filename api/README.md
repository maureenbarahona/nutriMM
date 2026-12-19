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

> Ejecutar desde la **raíz del repositorio** para incluir `shared/`.

```bash
# 1. (Una sola vez) Habilitar APIs y permisos de la Service Account
gcloud services enable run.googleapis.com aiplatform.googleapis.com firestore.googleapis.com artifactregistry.googleapis.com

# 2. Construir imagen y desplegar en Cloud Run
gcloud run deploy nutrimm-api \
  --source . \
  --region us-central1 \
  --platform managed \
  --allow-unauthenticated \
  --min-instances 0 \
  --max-instances 4 \
  --concurrency 40 \
  --timeout 60 \
  --cpu 1 \
  --memory 1Gi \
  --set-env-vars "GOOGLE_GENAI_USE_VERTEXAI=true,GOOGLE_CLOUD_PROJECT=studio-7391090817-b9413,GOOGLE_CLOUD_LOCATION=us-central1,FIREBASE_PROJECT_ID=studio-7391090817-b9413,DAILY_QUOTA_LIMIT=20,ENFORCE_APPCHECK=false,MODEL_NAME=gemini-2.5-flash-lite,ALLOWED_ORIGINS=https://localhost,capacitor://localhost"
```

> Si se usa `Dockerfile` explícito en lugar de buildpacks, construye con `gcloud builds submit --config` o `docker build -f api/Dockerfile -t gcr.io/<PROJECT_ID>/nutrimm-api .` y despliega con `--image`.
