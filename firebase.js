// ===== firebase.js =====
// Initialize Firebase and export auth + db instances

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getAuth
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js";

// ⚠️ REPLACE with your Firebase project config from Firebase Console
const firebaseConfig = {
  apiKey: "AIzaSyCtmHBE4zQI-zhqw8xAX5awO6aN2WRgxbs",
  authDomain: "habit-tracker-7ce53.firebaseapp.com",
  projectId: "habit-tracker-7ce53",
  storageBucket: "habit-tracker-7ce53.firebasestorage.app",
  messagingSenderId: "990423802956",
  appId: "1:990423802956:web:199d752a95b851589200e9",
  measurementId: "G-VDKJM12H6Y"
};

// Initialize Firebase App
const app = initializeApp(firebaseConfig);

// Export auth and firestore instances
export const auth = getAuth(app);

// Use persistent cache to prevent data disappearing on refresh
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({tabManager: persistentMultipleTabManager()})
});

// Export storage
export const storage = getStorage(app);
