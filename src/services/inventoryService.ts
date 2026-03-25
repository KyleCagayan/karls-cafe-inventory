import {
  collection,
  addDoc,
  updateDoc,
  doc,
  getDocs,
  query,
  orderBy,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../firestore";
import type { InventoryItem } from "../types/inventory";

export const fetchInventory = async () => {
  const q = query(
    collection(db, "inventory"),
    orderBy("category"),
    orderBy("name")
  );

  const snapshot = await getDocs(q);

  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  }));
};

export const addInventoryItem = async (data: InventoryItem) => {
  return await addDoc(collection(db, "inventory"), {
    ...data,
    createdAt: serverTimestamp(),
    lastUpdated: serverTimestamp(),
  });
};

export const updateInventoryQuantity = async (
  id: string,
  quantity: number
) => {
  return await updateDoc(doc(db, "inventory", id), {
    quantity,
    lastUpdated: serverTimestamp(),
  });
};