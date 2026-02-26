import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firestore";

export const addCategory = async (name: string) => {
  return await addDoc(collection(db, "categories"), {
    name,
    createdAt: serverTimestamp(),
  });
};