import {
  Timestamp,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "../firestore";
import type { UserProfile, UserProfileInput, UserRole } from "../types/dataModels";
import { requireCurrentUserId } from "./currentUser";
import { validateUserProfileInput, validateUserRole } from "./dataValidation";

export async function fetchUserProfile(userId: string): Promise<UserProfile | null> {
  if (!userId.trim()) throw new Error("User ID is required.");
  const profileSnapshot = await getDoc(doc(db, "users", userId));
  if (!profileSnapshot.exists()) return null;

  const data = profileSnapshot.data();
  validateUserRole(data.role);
  if (
    typeof data.active !== "boolean" ||
    !(data.createdAt instanceof Timestamp) ||
    !(data.updatedAt instanceof Timestamp)
  ) {
    throw new Error(`User profile ${userId} has invalid data.`);
  }

  return {
    id: profileSnapshot.id,
    ...(typeof data.email === "string" ? { email: data.email } : {}),
    ...(typeof data.displayName === "string"
      ? { displayName: data.displayName }
      : {}),
    role: data.role,
    active: data.active,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}

export async function ensureCurrentUserProfile(
  input: UserProfileInput = {},
): Promise<void> {
  validateUserProfileInput(input);
  const userId = requireCurrentUserId();
  const profileRef = doc(db, "users", userId);

  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(profileRef);
    const existing = snapshot.exists() ? snapshot.data() : undefined;
    let role: UserRole = "staff";

    if (existing?.role !== undefined) {
      validateUserRole(existing.role);
      role = existing.role;
    }
    if (
      existing?.active !== undefined &&
      typeof existing.active !== "boolean"
    ) {
      throw new Error(`User profile ${userId} has invalid active status.`);
    }

    const email =
      input.email?.trim() ?? auth.currentUser?.email ?? undefined;
    const displayName =
      input.displayName?.trim() ??
      auth.currentUser?.displayName ??
      undefined;
    transaction.set(
      profileRef,
      {
        ...(email ? { email } : {}),
        ...(displayName ? { displayName } : {}),
        role,
        active: existing?.active ?? true,
        ...(snapshot.exists() ? {} : { createdAt: serverTimestamp() }),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  });
}
