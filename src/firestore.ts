// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,// "API_KEY",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN, // "PROJECT_ID.firebaseapp.com",
  // The value of `databaseURL` depends on the location of the database
//   databaseURL: import.meta.env.VITE_DATABASE_NAME, // "https://DATABASE_NAME.firebaseio.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID, // "PROJECT_ID",
  // The value of `storageBucket` depends on when you provisioned your default bucket (learn more)
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET, //"PROJECT_ID.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID, // "SENDER_ID",
  appId: import.meta.env.VITE_FIREBASE_APP_ID, // "APP_ID",
  // For Firebase JavaScript SDK v7.20.0 and later, `measurementId` is an optional field
  measurementId: import.meta.env.VITE_MEASUREMENT_ID // "G-MEASUREMENT_ID",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);

// Initialize Firebase Authentication and get a reference to the service
export const auth = getAuth(app);
