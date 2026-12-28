import { useState } from "react";
import { updateInventoryQuantity } from "../services/stockTransactionService";
import { Badge, Button, TextInput } from "./ui";

interface ItemProps {
  id: string;
  name: string;
  quantity: number;
  lowThreshold: number;
  category: string;
  unit: string;
  onQuantityUpdated: (itemId: string, quantity: number) => void;
}

export default function Item({
  id,
  name,
  quantity,
  lowThreshold,
  category,
  unit,
  onQuantityUpdated,
}: ItemProps) {
  const [qty, setQty] = useState(quantity);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const isOut = qty <= 0;
  const isLow = qty > 0 && qty <= lowThreshold;

  const updateQuantity = async (newQty: number) => {
    const safeQuantity = Math.max(0, Math.floor(newQty));
    if (safeQuantity === quantity) {
      setQty(safeQuantity);
      return;
    }
    const previousQuantity = quantity;
    setQty(safeQuantity);
    setLoading(true);
    setError("");
    try {
      await updateInventoryQuantity(id, safeQuantity);
      onQuantityUpdated(id, safeQuantity);
    } catch {
      setError("Could not update quantity.");
      setQty(previousQuantity);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <tr className="border-t border-slate-100 transition-colors hover:bg-slate-50/70">
        <td className="px-4 py-4 sm:px-6">
          <span className="font-semibold text-slate-900">{name}</span>
        </td>
        <td className="hidden px-4 py-4 text-sm text-slate-500 sm:table-cell">
          {category || "Misc"}
        </td>
        <td className="px-4 py-4">
          <div className="flex items-center gap-2">
            <TextInput
              aria-label={`Quantity of ${name}`}
              className="min-h-9 w-20 px-2 text-center tabular-nums"
              type="number"
              value={qty}
              min={0}
              step={1}
              onChange={(event) => setQty(Number(event.target.value))}
              onBlur={() => updateQuantity(qty)}
              disabled={loading}
            />
            <span className="text-sm text-slate-500">{unit || "pcs"}</span>
          </div>
        </td>
        <td className="hidden px-4 py-4 md:table-cell">
          <Badge tone={isOut ? "danger" : isLow ? "warning" : "success"}>
            {isOut ? "Out of stock" : isLow ? "Low stock" : "In stock"}
          </Badge>
        </td>
        <td className="px-4 py-4 text-right">
          <div className="inline-flex items-center gap-1">
            <Button
              type="button"
              variant="secondary"
              aria-label={`Decrease ${name} quantity`}
              onClick={() => updateQuantity(qty - 1)}
              disabled={loading || qty <= 0}
              className="min-h-9 w-9 px-0"
            >
              −
            </Button>
            <Button
              type="button"
              variant="secondary"
              aria-label={`Increase ${name} quantity`}
              onClick={() => updateQuantity(qty + 1)}
              disabled={loading}
              className="min-h-9 w-9 px-0"
            >
              +
            </Button>
          </div>
        </td>
      </tr>
      {error && (
        <tr>
          <td colSpan={5} className="px-6 pb-3 text-xs text-rose-700" role="alert">
            {error}
          </td>
        </tr>
      )}
    </>
  );
}