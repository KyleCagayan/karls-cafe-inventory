import {
  collection,
  addDoc,
  updateDoc,
  doc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../firestore";

export const addInventoryItem = async (data: any) => {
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