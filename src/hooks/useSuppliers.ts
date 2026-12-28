import { useEffect, useState } from "react";
import { fetchSuppliers } from "../services/supplierService";
import type { Supplier } from "../types/dataModels";

export function useSuppliers(enabled = true) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!enabled || loaded) return;

    let active = true;
    void fetchSuppliers()
      .then((result) => {
        if (!active) return;
        setSuppliers(result);
        setLoaded(true);
        setError("");
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(
          loadError instanceof Error
            ? `Suppliers could not be loaded: ${loadError.message}`
            : "Suppliers could not be loaded.",
        );
      });

    return () => {
      active = false;
    };
  }, [enabled, loaded]);

  return { suppliers, loading: enabled && !loaded && !error, error };
}
