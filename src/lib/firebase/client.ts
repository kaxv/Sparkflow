import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, initializeFirestore, type Firestore } from 'firebase/firestore';

let db: Firestore | undefined;

type Config = { apiKey?: string; authDomain?: string; projectId?: string; appId?: string };
declare global {
  interface Window { __FIREBASE_CONFIG__?: Config }
}

// Runtime values (injected by layout.tsx) win; build-time values are the fallback.
function getConfig(): Config {
  const runtime = typeof window === 'undefined' ? undefined : window.__FIREBASE_CONFIG__;
  return {
    apiKey: runtime?.apiKey || process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: runtime?.authDomain || process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: runtime?.projectId || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    appId: runtime?.appId || process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  };
}

export function missingFirebaseConfig(): string[] {
  const config = getConfig();
  const names: [keyof Config, string][] = [['apiKey', 'API_KEY'], ['authDomain', 'AUTH_DOMAIN'], ['projectId', 'PROJECT_ID'], ['appId', 'APP_ID']];
  return names.filter(([key]) => !config[key]).map(([, name]) => `NEXT_PUBLIC_FIREBASE_${name}`);
}

function getFirebaseApp(): FirebaseApp {
  return getApps().length ? getApp() : initializeApp(getConfig());
}

export function getFirebaseAuth(): Auth {
  return getAuth(getFirebaseApp());
}

export function getFirebaseDb(): Firestore {
  if (db) return db;
  const app = getFirebaseApp();
  try {
    db = initializeFirestore(app, { ignoreUndefinedProperties: true });
  } catch {
    db = getFirestore(app); // already initialized (hot reload)
  }
  return db;
}
