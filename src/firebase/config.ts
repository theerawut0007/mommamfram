import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { Auth, GoogleAuthProvider, getAuth } from 'firebase/auth';
import { Firestore, getFirestore } from 'firebase/firestore';
import appletFirebaseConfig from '../../firebase-applet-config.json';

/**
 * Single centralized Firebase configuration file.
 *
 * You can paste your own Firebase project credentials via VITE_FIREBASE_*
 * environment variables (in `.env`), or use the provisioned project config
 * inside `firebase-applet-config.json`.
 */
export interface AppFirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  firestoreDatabaseId?: string;
}

const env = (typeof import.meta !== 'undefined' && (import.meta as unknown as { env?: Record<string, string | undefined> }).env) || {};

const PLACEHOLDER_MARKERS = ['YOUR_', 'REPLACE_ME', 'TODO', 'placeholder', 'remixed-project-id'];

function isRealValue(val: string | undefined): val is string {
  if (!val || val.trim().length < 4) return false;
  return !PLACEHOLDER_MARKERS.some((marker) => val.includes(marker));
}

export const firebaseConfig: AppFirebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || appletFirebaseConfig.apiKey || '',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || appletFirebaseConfig.authDomain || '',
  projectId: env.VITE_FIREBASE_PROJECT_ID || appletFirebaseConfig.projectId || '',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || appletFirebaseConfig.storageBucket || '',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || appletFirebaseConfig.messagingSenderId || '',
  appId: env.VITE_FIREBASE_APP_ID || appletFirebaseConfig.appId || '',
  firestoreDatabaseId: env.VITE_FIREBASE_DATABASE_ID || appletFirebaseConfig.firestoreDatabaseId || '(default)',
};

export const isFirebaseConfigured: boolean =
  isRealValue(firebaseConfig.apiKey) &&
  isRealValue(firebaseConfig.projectId) &&
  isRealValue(firebaseConfig.appId);

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let googleProviderInstance: GoogleAuthProvider | null = null;

if (isFirebaseConfigured) {
  appInstance = getApps().length ? getApp() : initializeApp(firebaseConfig);
  authInstance = getAuth(appInstance);
  dbInstance =
    firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)'
      ? getFirestore(appInstance, firebaseConfig.firestoreDatabaseId)
      : getFirestore(appInstance);
  googleProviderInstance = new GoogleAuthProvider();
  googleProviderInstance.setCustomParameters({ prompt: 'select_account' });
}

export const app = appInstance;
export const auth = authInstance as Auth;
export const db = dbInstance as Firestore;
export const googleProvider = googleProviderInstance as GoogleAuthProvider;

// ---------- Username + 6-Digit PIN Normalization Helpers ----------

export const USERNAME_REGEX = /^[a-z0-9_]{3,16}$/;
export const PIN_REGEX = /^\d{6}$/;

export function normalizeUsername(raw: string): string {
  return String(raw || '').trim().toLowerCase();
}

export function sanitizeUsernameInput(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 16);
}

export function isValidUsername(raw: string): boolean {
  return USERNAME_REGEX.test(normalizeUsername(raw));
}

export function isValidPin(raw: string): boolean {
  return PIN_REGEX.test(String(raw || '').trim());
}

/**
 * Maps a normalized username to a synthetic email strictly under the hood
 * so Firebase Email/Password Auth works without ever showing email UI.
 */
export function usernameToAuthEmail(username: string): string {
  const clean = normalizeUsername(username);
  return `${clean}@game.local`;
}

export function isSyntheticAuthEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.toLowerCase().endsWith('@game.local');
}
