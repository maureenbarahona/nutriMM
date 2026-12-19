import { Firestore } from '@google-cloud/firestore';

let cachedDb: Firestore | null = null;

/**
 * Native Google Cloud Firestore client authenticated via Cloud Run ADC
 * (Service Account with `roles/datastore.user`). Zero Firebase Admin SDK.
 */
export function getFirestoreDb(): Firestore {
  if (!cachedDb) {
    const projectId =
      process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT || undefined;
    cachedDb = new Firestore(projectId ? { projectId } : {});
  }
  return cachedDb;
}
