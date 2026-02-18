// client/src/firebase.js
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyBzhxWKfVmZb929C58O6q1jipZ2-vx2OGo",
  authDomain: "token-35a01.firebaseapp.com",
  projectId: "token-35a01",
  storageBucket: "token-35a01.firebasestorage.app",
  messagingSenderId: "893054593561",
  appId: "1:893054593561:web:5e8c42cd4e908201089888",
  measurementId: "G-YLD0N63S9G"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);

// Initialize Auth & Providers
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();