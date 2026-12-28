import {
  connectAuthEmulator,
  setPersistence,
  browserLocalPersistence,
  signOut,
} from "firebase/auth";
import { connectFirestoreEmulator } from "firebase/firestore";
import { afterEach, beforeAll, vi } from "vitest";

const projectId = "demo-kcim-qa";
const firestoreEmulator = "http://127.0.0.1:8080";
const authEmulator = "http://127.0.0.1:9099";

vi.stubEnv("VITE_FIREBASE_API_KEY", "demo-api-key");
vi.stubEnv("VITE_FIREBASE_AUTH_DOMAIN", `${projectId}.firebaseapp.com`);
vi.stubEnv("VITE_FIREBASE_PROJECT_ID", projectId);
vi.stubEnv("VITE_FIREBASE_STORAGE_BUCKET", `${projectId}.appspot.com`);
vi.stubEnv("VITE_FIREBASE_MESSAGING_SENDER_ID", "1234567890");
vi.stubEnv("VITE_FIREBASE_APP_ID", "1:1234567890:web:qa");

const { auth, db } = await import("../src/firestore");
const emulatorEnvironmentReady =
  process.env.FIRESTORE_EMULATOR_HOST !== undefined &&
  process.env.FIREBASE_AUTH_EMULATOR_HOST !== undefined;

beforeAll(async () => {
  if (!emulatorEnvironmentReady) return;
  connectAuthEmulator(auth, authEmulator, { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  await setPersistence(auth, browserLocalPersistence);
});

afterEach(async () => {
  if (!emulatorEnvironmentReady) return;
  await signOut(auth);
  const response = await fetch(
    `${firestoreEmulator}/emulator/v1/projects/${projectId}/databases/(default)/documents`,
    { method: "DELETE" },
  );
  if (!response.ok) {
    throw new Error(`Could not clear Firestore emulator data: ${response.status}`);
  }
});
