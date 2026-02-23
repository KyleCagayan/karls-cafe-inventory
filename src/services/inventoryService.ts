// src/services/inventoryService.ts
import { db } from "../../firestore";
import type { InventoryItem } from "../models/InventoryItem";
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  orderBy
} from "firebase/firestore";

const inventoryCol = collection(db, "inventory");

export const subscribeInventory = (callback: (items: InventoryItem[]) => void) => {
  const q = query(inventoryCol, orderBy("name", "asc"));
  return onSnapshot(q, (snapshot) => {
    const items: InventoryItem[] = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...(doc.data() as Omit<InventoryItem, "id">)
    }));
    callback(items);
  });
};

export const addItem = (item: Omit<InventoryItem, "id" | "lastUpdated">) =>
  addDoc(inventoryCol, { ...item, lastUpdated: Date.now() });

export const updateItem = (id: string, updates: Partial<InventoryItem>) =>
  updateDoc(doc(inventoryCol, id), { ...updates, lastUpdated: Date.now() });

export const deleteItem = (id: string) => deleteDoc(doc(inventoryCol, id));