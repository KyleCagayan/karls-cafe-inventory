import { auth } from "../firestore";

export function requireCurrentUserId(): string {
  const userId = auth.currentUser?.uid;
  if (!userId) {
    throw new Error("An authenticated user is required for this operation.");
  }
  return userId;
}
