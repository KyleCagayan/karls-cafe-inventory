import { useEffect, useState } from "react";
import { fetchInventory } from "../services/inventoryService";

export function useInventory() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchInventory().then((data) => {
      console.log("Fetched Items: ", data)
      setItems(data);
      setLoading(false);
    });
  }, []);

  return { items, loading };
}