import {
  addDoc,
  collection,
  getDocs,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../firestore";
import { requireCurrentUserId } from "./currentUser";
import { validateCategory } from "./dataValidation";
import type { Category, NewInventoryCategory } from "../types/dataModels";

export async function fetchCategories(): Promise<Category[]> {
  requireCurrentUserId();
  const snapshot = await getDocs(collection(db, "categories"));

  return snapshot.docs
    .map((categoryDoc) => {
      const data = categoryDoc.data();
      if (typeof data.name !== "string" || !data.name.trim()) {
        throw new Error(`Category ${categoryDoc.id} has no valid name.`);
      }

      return {
        ...data,
        id: categoryDoc.id,
        ...(typeof data.uid === "string" ? { uid: data.uid } : {}),
        name: data.name,
      } as Category;
    })
    .sort((left, right) => left.name.localeCompare(right.name));
}

export async function addCategory(
  input: string | NewInventoryCategory,
): Promise<string> {
  const category: NewInventoryCategory =
    typeof input === "string" ? { name: input } : input;
  validateCategory(category);
  const userId = requireCurrentUserId();
  const categoryRef = await addDoc(collection(db, "categories"), {
    name: category.name.trim(),
    ...(category.description
      ? { description: category.description.trim() }
      : {}),
    uid: userId,
    active: category.active ?? true,
    createdByUserId: userId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return categoryRef.id;
}