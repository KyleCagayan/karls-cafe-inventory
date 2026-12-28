import { useEffect, useState } from "react";
import { fetchCategories } from "../services/categoryService";
import type { Category } from "../types/dataModels";

export function useCategories(
  userId: string | undefined,
  enabled = true,
) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!userId || !enabled) return;

    const loadCategories = async () => {
      setError("");
      try {
        setCategories(await fetchCategories());
      } catch (error) {
        console.error("Failed to load categories", error);
        setError(
          error instanceof Error
            ? `Categories could not be loaded: ${error.message}`
            : "Categories could not be loaded.",
        );
      }
    };

    void loadCategories();
  }, [userId, enabled]);

  return { categories, setCategories, error };
}