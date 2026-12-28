import {
  Timestamp,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "../firestore";
import type { UserProfile } from "../types/dataModels";
import { requireCurrentUserId } from "./currentUser";

function mapUserProfile(
  userId: string,
  data: Record<string, unknown>,
): UserProfile {
  if (
    !(data.createdAt instanceof Timestamp) ||
    !(data.updatedAt instanceof Timestamp) ||
    (data.email !== undefined && typeof data.email !== "string") ||
    (data.displayName !== undefined && typeof data.displayName !== "string")
  ) {
    throw new Error(`User profile ${userId} has invalid data.`);
  }

  return {
    id: userId,
    ...(typeof data.email === "string" ? { email: data.email } : {}),
    ...(typeof data.displayName === "string"
      ? { displayName: data.displayName }
      : {}),
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}

export async function fetchUserProfile(
  userId: string,
): Promise<UserProfile | null> {
  const currentUserId = requireCurrentUserId();
  if (!userId.trim() || userId !== currentUserId) {
    throw new Error("Only the signed-in user's profile can be retrieved.");
  }

  const profileSnapshot = await getDoc(doc(db, "users", currentUserId));
  if (!profileSnapshot.exists()) return null;

  return mapUserProfile(currentUserId, profileSnapshot.data());
}

export async function ensureCurrentUserProfile(
  expectedUserId: string,
): Promise<UserProfile> {
  const userId = requireCurrentUserId();
  const currentUser = auth.currentUser;
  if (
    !expectedUserId.trim() ||
    userId !== expectedUserId ||
    currentUser?.uid !== userId
  ) {
    throw new Error("The profile must belong to the signed-in user.");
  }

  const profileRef = doc(db, "users", userId);
  const accountCreationTime = currentUser.metadata.creationTime;
  if (!accountCreationTime) {
    throw new Error(`Firebase did not provide a creation date for user ${userId}.`);
  }
  const accountCreatedAt = new Date(accountCreationTime);
  if (!Number.isFinite(accountCreatedAt.getTime())) {
    throw new Error(`Firebase provided an invalid creation date for user ${userId}.`);
  }
  const profileCreatedAt = Timestamp.fromDate(accountCreatedAt);

  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(profileRef);
    const existing = snapshot.exists() ? snapshot.data() : undefined;

    if (
      existing?.createdAt !== undefined &&
      !(existing.createdAt instanceof Timestamp)
    ) {
      throw new Error(`User profile ${userId} has an invalid creation date.`);
    }

    transaction.set(
      profileRef,
      {
        ...(currentUser.email ? { email: currentUser.email } : {}),
        ...(currentUser.displayName
          ? { displayName: currentUser.displayName }
          : {}),
        ...(existing?.createdAt instanceof Timestamp
          ? {}
          : { createdAt: profileCreatedAt }),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  });

  const profile = await fetchUserProfile(userId);
  if (!profile) {
    throw new Error(`User profile ${userId} could not be created.`);
  }
  return profile;
}
