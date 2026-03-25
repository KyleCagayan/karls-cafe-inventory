import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../firestore";

export function useCategories(userId: string | undefined) {
  const [categories, setCategories] = useState<string[]>([]);

  useEffect(() => {
    if (!userId) return;

    const fetchCategories = async () => {
      const snapshot = await getDocs(collection(db, "categories"));
      const data = snapshot.docs.map((doc) => doc.data().name);
      setCategories(data);
    };

    fetchCategories();
  }, [userId]);

  return { categories, setCategories };
}