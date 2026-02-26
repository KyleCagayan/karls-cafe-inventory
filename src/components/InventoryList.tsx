import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import Item from "./Item";
import { db } from "../firestore";

interface InventoryItem {
  id: string;
  name: string;
  quantity: number;
  lowThreshold: number;
}

export default function InventoryList() {
  const [items, setItems] = useState<InventoryItem[]>([]);

  // Fetch all items once
  const fetchItems = async () => {
    const snapshot = await getDocs(collection(db, "inventory"));
    const data = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as InventoryItem[];
    setItems(data);
  };

  useEffect(() => {
    fetchItems();
  }, []);

  return (
    <div className="flex flex-col items-center">
        {items.map((item) => (
        <Item
            key={item.id}
            id={item.id}
            name={item.name}
            quantity={item.quantity}
            lowThreshold={item.lowThreshold}
        />
        ))}
    </div>
  );
}