import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getAnalytics, isSupported } from "firebase/analytics";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyAWOTlhESgfcCfJB8juZGf45z9a4yEiWww",
  authDomain: "json101-bcc0b.firebaseapp.com",
  projectId: "json101-bcc0b",
  storageBucket: "json101-bcc0b.firebasestorage.app",
  messagingSenderId: "986405398574",
  appId: "1:986405398574:web:a71b701375308f82e6d7bf",
  measurementId: "G-4CDX6CB8X0"
};

// Initialize Firebase
export const app = initializeApp(firebaseConfig);

// Initialize Services
export const db = getFirestore(app);
export const auth = getAuth(app);

// Safely initialize Analytics since it is only supported in browser environments
export const analytics = typeof window !== "undefined" 
  ? isSupported().then(yes => yes ? getAnalytics(app) : null)
  : Promise.resolve(null);
