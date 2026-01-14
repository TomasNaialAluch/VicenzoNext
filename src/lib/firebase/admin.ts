import type { App } from 'firebase-admin/app';
import { getApps, initializeApp, cert, getApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { getFirestore as getAdminFirestore } from 'firebase-admin/firestore';
import { getStorage as getAdminStorage } from 'firebase-admin/storage';

let adminApp: App | null = null;

function ensureAdminApp(): App {
  if (adminApp) return adminApp;
  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!serviceAccountJson) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT no está configurada');
  }
  const credentials = JSON.parse(serviceAccountJson);
  adminApp = getApps().length ? getApp() : initializeApp({ credential: cert(credentials) });
  return adminApp;
}

export function adminAuth() {
  return getAdminAuth(ensureAdminApp());
}

export function adminDb() {
  return getAdminFirestore(ensureAdminApp());
}

export function adminStorage() {
  return getAdminStorage(ensureAdminApp());
}
