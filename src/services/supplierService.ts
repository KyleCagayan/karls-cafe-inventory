import {
  Timestamp,
  addDoc,
  collection,
  getDocs,
  query,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { db } from "../firestore";
import type { NewSupplier, Supplier } from "../types/dataModels";
import { requireCurrentUserId } from "./currentUser";
import { validateSupplier } from "./dataValidation";

export async function fetchSuppliers(): Promise<Supplier[]> {
  const userId = requireCurrentUserId();
  const suppliersQuery = query(
    collection(db, "suppliers"),
    where("uid", "==", userId),
  );
  const snapshot = await getDocs(suppliersQuery);

  return snapshot.docs.map((supplierDoc) => {
    const data = supplierDoc.data();
    if (
      typeof data.name !== "string" ||
      data.uid !== userId ||
      typeof data.active !== "boolean" ||
      typeof data.createdByUserId !== "string" ||
      !(data.createdAt instanceof Timestamp) ||
      !(data.updatedAt instanceof Timestamp)
    ) {
      throw new Error(`Supplier ${supplierDoc.id} has invalid data.`);
    }

    return {
      id: supplierDoc.id,
      uid: userId,
      name: data.name,
      ...(typeof data.email === "string" ? { email: data.email } : {}),
      ...(typeof data.phone === "string" ? { phone: data.phone } : {}),
      ...(typeof data.address === "string" ? { address: data.address } : {}),
      ...(typeof data.notes === "string" ? { notes: data.notes } : {}),
      ...(typeof data.leadTimeDays === "number"
        ? { leadTimeDays: data.leadTimeDays }
        : {}),
      active: data.active,
      createdByUserId: data.createdByUserId,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
    };
  });
}

export async function addSupplier(input: NewSupplier): Promise<string> {
  validateSupplier(input);
  const userId = requireCurrentUserId();
  const supplierRef = await addDoc(collection(db, "suppliers"), {
    name: input.name.trim(),
    uid: userId,
    ...(input.email ? { email: input.email.trim().toLowerCase() } : {}),
    ...(input.phone ? { phone: input.phone.trim() } : {}),
    ...(input.address ? { address: input.address.trim() } : {}),
    ...(input.notes ? { notes: input.notes.trim() } : {}),
    ...(input.leadTimeDays !== undefined
      ? { leadTimeDays: input.leadTimeDays }
      : {}),
    active: input.active ?? true,
    createdByUserId: userId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return supplierRef.id;
}
