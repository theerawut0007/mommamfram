/**
 * Legacy compatibility shim — Sunnyvale Farm 3D now uses Neon PostgreSQL via the Express API
 * instead of Firebase Authentication or Cloud Firestore.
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

export const firebaseConfig: AppFirebaseConfig = {
  apiKey: '',
  authDomain: '',
  projectId: 'neon-backend',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
};

// The app backend API (Neon PostgreSQL on Render.com) is always enabled via /api/*
export const isFirebaseConfigured = true;

export const app = null;
export const auth = null;
export const db = null;
export const googleProvider = null;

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

export function usernameToAuthEmail(username: string): string {
  const clean = normalizeUsername(username);
  return `${clean}@game.local`;
}

export function isSyntheticAuthEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.toLowerCase().endsWith('@game.local');
}
