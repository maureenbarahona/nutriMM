#!/usr/bin/env bash
# Safe, dry-run-by-default cleanup script for NutriM&M GCP resources before a fresh deploy.
#
# Usage:
#   export PROJECT_ID="<TU_PROJECT_ID>"
#   ./scripts/gcp-cleanup.sh                # Dry-run: inspects and prints what would be cleaned
#   ./scripts/gcp-cleanup.sh --execute      # Cleans Cloud Run, Artifact Registry, log metrics & nutrimm-api-sa
#   ./scripts/gcp-cleanup.sh --execute --keep-iam   # Keeps nutrimm-api-sa and its IAM bindings
#
# Safety guarantees:
#   - NEVER deletes the GCP project or billing account.
#   - NEVER deletes the Firestore database.

set -euo pipefail

PROJECT_ID="${PROJECT_ID:-}"
REGION="${REGION:-us-central1}"
EXECUTE=false
KEEP_IAM=false

for arg in "$@"; do
  case "$arg" in
    --execute) EXECUTE=true ;;
    --keep-iam) KEEP_IAM=true ;;
    --include-iam) KEEP_IAM=false ;;
    -h|--help)
      sed -n '2,12p' "$0"
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      exit 1
      ;;
  esac
done

if [[ -z "$PROJECT_ID" ]]; then
  echo "ERROR: Define PROJECT_ID antes de ejecutar:" >&2
  echo '  export PROJECT_ID="<TU_PROJECT_ID>"' >&2
  exit 1
fi

run_cmd() {
  if [[ "$EXECUTE" == "true" ]]; then
    echo "+ $*"
    "$@" || true
  else
    echo "[DRY-RUN] $*"
  fi
}

echo "================================================================"
echo " NutriM&M GCP Cleanup"
echo " Project : $PROJECT_ID"
echo " Region  : $REGION"
echo " Mode    : $([[ "$EXECUTE" == "true" ]] && echo "EXECUTE (destructivo)" || echo "DRY-RUN (solo lectura)")"
echo "================================================================"

# 0. Check billing status (informational)
BILLING_ENABLED=$(gcloud billing projects describe "$PROJECT_ID" --format='value(billingEnabled)' 2>/dev/null || echo "unknown")
echo "Billing enabled: $BILLING_ENABLED"
echo

if [[ "$EXECUTE" == "true" ]]; then
  read -r -p "¿Confirmas limpiar los recursos previos de NutriM&M en '$PROJECT_ID'? (escribe SI para continuar): " CONFIRM
  if [[ "$CONFIRM" != "SI" ]]; then
    echo "Cancelado por el usuario. No se modificó nada."
    exit 0
  fi
fi

# 1. Old Cloud Run services (previous split API / Firebase App Hosting / unified service)
echo "--- 1. Servicios Cloud Run ($REGION) ---"
for SVC in nutrimm-api nutrimm nutrisnap; do
  if gcloud run services describe "$SVC" --region="$REGION" --project="$PROJECT_ID" >/dev/null 2>&1; then
    run_cmd gcloud run services delete "$SVC" --region="$REGION" --project="$PROJECT_ID" --quiet
  else
    echo "  (no existe servicio Cloud Run: $SVC)"
  fi
done

# 2. Old Artifact Registry repository (frees all cached images -> 0 GB)
echo "--- 2. Artifact Registry ($REGION/nutrimm) ---"
if gcloud artifacts repositories describe nutrimm --location="$REGION" --project="$PROJECT_ID" >/dev/null 2>&1; then
  run_cmd gcloud artifacts repositories delete nutrimm --location="$REGION" --project="$PROJECT_ID" --quiet
else
  echo "  (no existe repositorio Artifact Registry: nutrimm)"
fi

# 3. Old Cloud Build staging bucket objects (optional cleanup of build tarballs)
echo "--- 3. Logs metrics & exclusion filter ---"
if gcloud logging metrics describe nutrimm_quota_and_auth_blocks --project="$PROJECT_ID" >/dev/null 2>&1; then
  run_cmd gcloud logging metrics delete nutrimm_quota_and_auth_blocks --project="$PROJECT_ID" --quiet
else
  echo "  (no existe métrica: nutrimm_quota_and_auth_blocks)"
fi
run_cmd gcloud logging sinks update _Default --remove-exclusions=exclude-health-debug --project="$PROJECT_ID"

# 4. IAM / Service Account cleanup (cleaned by default unless --keep-iam is passed)
SA_EMAIL="nutrimm-api-sa@${PROJECT_ID}.iam.gserviceaccount.com"
if [[ "$KEEP_IAM" == "false" ]]; then
  echo "--- 4. Service Account e IAM (nutrimm-api-sa) ---"
  if gcloud iam service-accounts describe "$SA_EMAIL" --project="$PROJECT_ID" >/dev/null 2>&1; then
    run_cmd gcloud projects remove-iam-policy-binding "$PROJECT_ID" --member="serviceAccount:${SA_EMAIL}" --role="roles/aiplatform.user"
    run_cmd gcloud projects remove-iam-policy-binding "$PROJECT_ID" --member="serviceAccount:${SA_EMAIL}" --role="roles/datastore.user"
    run_cmd gcloud iam service-accounts delete "$SA_EMAIL" --project="$PROJECT_ID" --quiet
  else
    echo "  (no existe Service Account: nutrimm-api-sa)"
  fi
else
  echo "--- 4. Service Account (conservada por --keep-iam) ---"
  echo "  Se conserva nutrimm-api-sa y Firestore (default)."
fi

echo
if [[ "$EXECUTE" == "true" ]]; then
  echo "Limpieza completada. Ahora habilita Billing (si estaba en False) y ejecuta el runbook en docs/gcp-sre-architecture.md."
else
  echo "Dry-run finalizado sin cambios. Ejecuta con --execute para aplicar la limpieza."
fi
