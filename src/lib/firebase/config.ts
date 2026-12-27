export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyBBtw2zTyT5b-F4d-4PbrTM9qFZF6IbG5U',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'sparkflow-6df30.firebaseapp.com',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'sparkflow-6df30',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'sparkflow-6df30.firebasestorage.app',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '1014588869625',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '1:1014588869625:web:df7f3860a00d9826148b28',
};

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const SESSION_COOKIE_NAME = 'sf_session';
