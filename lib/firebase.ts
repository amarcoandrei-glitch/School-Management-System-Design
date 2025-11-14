// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getAuth, browserLocalPersistence, setPersistence } from "firebase/auth";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore";
import { getStorage } from "firebase/storage";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyC_d2Vm7RYMi6ujTYnaCvlAwfFYNY_yKWU",
  authDomain: "schoolconnect-20e09.firebaseapp.com",
  projectId: "schoolconnect-20e09",
  storageBucket: "schoolconnect-20e09.firebasestorage.app",
  messagingSenderId: "606682816855",
  appId: "1:606682816855:web:825ff7e71645a111b99e12",
  measurementId: "G-PSS0X60HSC"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firestore with new cache API (faster than enableMultiTabIndexedDbPersistence)
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager()
  })
});

// Initialize other Firebase services
export const auth = getAuth(app);
export const storage = getStorage(app);

// Set auth persistence to LOCAL (persists across browser sessions)
if (typeof window !== 'undefined') {
  setPersistence(auth, browserLocalPersistence).catch((error) => {
    console.warn('Auth persistence error:', error);
  });
}

// Initialize Analytics (only in browser environment)
let analytics;
if (typeof window !== 'undefined') {
  analytics = getAnalytics(app);
}

export { analytics };
export default app;