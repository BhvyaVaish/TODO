// Firebase Web App config is injected via Vite environment variables:
//   - Local dev/build: copy `.env.example` to `.env.local` (gitignored)
//   - Vercel / hosting: set `VITE_FIREBASE_*` in Project Settings -> Environment Variables
// Never commit raw API keys to tracked source files.
const env = (typeof import.meta !== "undefined" && import.meta.env) || {};

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || "",
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || "",
  projectId: env.VITE_FIREBASE_PROJECT_ID || "",
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: env.VITE_FIREBASE_APP_ID || "",
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || ""
};
