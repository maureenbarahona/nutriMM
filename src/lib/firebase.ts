'use client';

import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, signInAnonymously, type Auth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

let cachedAuth: Auth | null = null;

function getFirebaseClientApp(): FirebaseApp | null {
  if (typeof window === 'undefined') return null;
  if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
    return null;
  }
  const existing = getApps()[0];
  return existing ?? initializeApp(firebaseConfig);
}

export function getFirebaseClientAuth(): Auth | null {
  if (cachedAuth) return cachedAuth;
  const app = getFirebaseClientApp();
  if (!app) return null;
  cachedAuth = getAuth(app);
  return cachedAuth;
}

/**
 * Ensures an anonymous Firebase Auth session exists and returns its fresh ID token.
 * Throws a clear error code if Firebase client config is missing.
 */
export async function getFirebaseIdToken(): Promise<string> {
  const auth = getFirebaseClientAuth();
  if (!auth) {
    throw new Error('Actions.authNotConfigured');
  }
  if (!auth.currentUser) {
    await signInAnonymously(auth);
  }
  if (!auth.currentUser) {
    throw new Error('Actions.authFailed');
  }
  return auth.currentUser.getIdToken();
}
