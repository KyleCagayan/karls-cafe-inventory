import { useCallback, useEffect, useState } from "react";
import { fetchInventory } from "../services/inventoryService";
import type { InventoryItem } from "../types/inventory";

export function useInventory() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const loadInventory = async () => {
      setLoading(true);
      setError("");
      try {
        const data = await fetchInventory();
        if (active) setItems(data);
      } catch (error) {
        console.error("Failed to load inventory", error);
        if (active) {
          setError(
            error instanceof Error
              ? `Inventory could not be loaded: ${error.message}`
              : "Inventory could not be loaded.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadInventory();
    return () => {
      active = false;
    };
  }, []);

  const refresh = useCallback(async (): Promise<InventoryItem[] | null> => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchInventory();
      setItems(data);
      return data;
    } catch (error) {
      console.error("Failed to refresh inventory", error);
      setError(
        error instanceof Error
          ? `Inventory could not be loaded: ${error.message}`
          : "Inventory could not be loaded.",
      );
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const updateLocalQuantity = useCallback(
    (itemId: string, quantity: number) => {
      setItems((currentItems) =>
        currentItems.map((item) =>
          item.id === itemId ? { ...item, quantity } : item,
        ),
      );
    },
    [],
  );

  return { items, loading, error, refresh, updateLocalQuantity };
}