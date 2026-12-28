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
        <td colSpan={5} className="px-3 py-3 md:hidden">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2">
            <div className="min-w-0">
              <p className="break-words text-sm font-semibold text-slate-900">
                {name}
              </p>
              <p className="mt-1 break-words text-xs text-slate-500">
                <span className="font-medium">Category:</span>{" "}
                {category || "Misc"}
              </p>
              <Badge tone={isOut ? "danger" : isLow ? "warning" : "success"}>
                {isOut ? "Out of stock" : isLow ? "Low stock" : "In stock"}
              </Badge>
            </div>
            <div className="flex flex-col items-end gap-2">
              <label className="text-[11px] font-medium text-slate-500">
                On hand
                <span className="mt-1 flex items-center gap-1">
                  <TextInput
                    aria-label={`Quantity of ${name}`}
                    className="min-h-9 w-16 px-1 text-center tabular-nums"
                    type="number"
                    value={qty}
                    min={0}
                    step={1}
                    onChange={(event) => setQty(Number(event.target.value))}
                    onBlur={() => updateQuantity(qty)}
                    disabled={loading}
                  />
                  <span className="text-xs text-slate-500">{unit || "pcs"}</span>
                </span>
              </label>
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
            </div>
          </div>
        </td>
        <td className="hidden px-4 py-4 md:table-cell">
          <span className="font-semibold text-slate-900">{name}</span>
        </td>
        <td className="hidden px-4 py-4 text-sm text-slate-500 md:table-cell">
          {category || "Misc"}
        </td>
        <td className="hidden px-4 py-4 md:table-cell">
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
        <td className="hidden px-4 py-4 text-right md:table-cell">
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