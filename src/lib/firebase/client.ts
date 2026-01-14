import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { getAnalytics, isSupported } from 'firebase/analytics';

const firebaseConfig = {
  apiKey: "AIzaSyC9zUkdQULNoe-G2KR97xdUDpdWAnUARe0",
  authDomain: "pastavicenzo.firebaseapp.com",
  databaseURL: "https://pastavicenzo-default-rtdb.firebaseio.com",
  projectId: "pastavicenzo",
  storageBucket: "pastavicenzo.firebasestorage.app",
  messagingSenderId: "575935344286",
  appId: "1:575935344286:web:8b7fceca33be909a76958f",
  measurementId: "G-18L2TJMBCN"
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const firebaseApp = app;
export const firebaseAuth = getAuth(app);
export const firebaseDb = getFirestore(app);
export const firebaseStorage = getStorage(app);

// Analytics solo en el cliente
export const getFirebaseAnalytics = () => {
  if (typeof window !== 'undefined') {
    try {
      return getAnalytics(app);
    } catch (error) {
      console.warn('Analytics no disponible:', error);
      return null;
    }
  }
  return null;
};
