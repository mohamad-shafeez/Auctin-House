// client/src/firebase.js
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const requiredEnv = (name) => {
  const value = import.meta.env[name];
  if (!value) {
    throw new Error(
      `Missing Firebase configuration: ${name}. ` +
        "Copy .env.example to .env and set the VITE_FIREBASE_* values."
    );
  }
  return value;
};

// Firebase web configuration is public by design, but it should not be hard-coded
// in source. Restrict the API key by HTTP referrer in the Google Cloud console.
const firebaseConfig = {
  apiKey: requiredEnv("VITE_FIREBASE_API_KEY"),
  authDomain: requiredEnv("VITE_FIREBASE_AUTH_DOMAIN"),
  projectId: requiredEnv("VITE_FIREBASE_PROJECT_ID"),
  storageBucket: requiredEnv("VITE_FIREBASE_STORAGE_BUCKET"),
  messagingSenderId: requiredEnv("VITE_FIREBASE_MESSAGING_SENDER_ID"),
  appId: requiredEnv("VITE_FIREBASE_APP_ID"),
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
