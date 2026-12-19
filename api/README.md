# NutriM&M API (100 % GCP — Cloud Run + Vertex AI + Firestore)

Servicio HTTP independiente en **Node 22 + TypeScript + Hono** para el análisis nutricional de NutriM&M, capaz de servir también el frontend estático (`out/`) desde el mismo contenedor de Cloud Run.

## Endpoints

| Método | Ruta | Auth | Cuota | Descripción |
| :--- | :--- | :---: | :---: | :--- |
| `GET` | `/health` | No | No | Estado del servicio (`vertexAi`, `recaptchaEnforced`, `staticFrontend`) |
| `POST` | `/v1/session` | No | No | Emite token de sesión anónima firmado con HMAC-SHA256 |
| `POST` | `/v1/analyze-image` | Bearer Session Token | Sí | Análisis nutricional por foto (`≤ 1024 px`) + `source` |
| `POST` | `/v1/analyze-text` | Bearer Session Token | Sí | Análisis nutricional por nombre + `textCache` + `source` |
| `POST` | `/v1/estimate-portions` | Bearer Session Token | Sí | Estimación de gramos, calorías, Modelo de Mano e IG |
| `POST` | `/v1/bmi` | Bearer Session Token | Sí | Estado nutricional OMS, Mifflin-St Jeor e indicaciones |
| `GET` | `/*` | No | No | Sirve el frontend estático Next.js (`out/`) si `STATIC_DIR` está configurado |

## Desarrollo local

```bash
cd api
npm install
cp .env.example .env
npm run dev
```

## Pruebas, lint y build

```bash
npm --prefix api run typecheck
npm --prefix api run lint
npm --prefix api test
npm --prefix api run build
```

## Despliegue en Google Cloud Run (100 % GCP puro)

Consulta el runbook completo paso a paso (presupuesto, IAM, Artifact Registry, Firestore TTL, logs y alertas) en [`../docs/gcp-sre-architecture.md`](../docs/gcp-sre-architecture.md).
