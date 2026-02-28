import { useState } from "react";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "../firestore";

interface ItemProps {
  id: string;
  name: string;
  quantity: number;
  lowThreshold: number;
}

export default function Item({
  id,
  name,
  quantity,
  lowThreshold,
}: ItemProps) {
  const [qty, setQty] = useState(quantity);
  const [loading, setLoading] = useState(false);

  // const isOut = qty === 0;
  const isLow = qty > 0 && qty <= lowThreshold;

  console.log(lowThreshold);

  const updateQuantity = async (newQty: number) => {
    setQty(newQty); // optimistic UI
    setLoading(true);
    try {
      await updateDoc(doc(db, "inventory", id), { quantity: newQty });
    } catch (err) {
      console.error("Failed to update quantity", err);
      setQty(quantity);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={`flex flex-row items-center gap-2 w-full max-w-lg px-4 my-1 py-2 rounded ${
        isLow ? "bg-red-50 border border-red-300" : ""
      }`}
    >
      <div className="flex-1 font-medium">{name}</div>

      {/* Low indicator */}
      {isLow && (
        <span className="text-xs font-semibold bg-red-500 text-white px-2 py-1 rounded-full">
          LOW
        </span>
      )}

      <input
        type="number"
        className={`border p-1 rounded w-16 text-center ${
          isLow ? "border-red-400 text-red-600" : ""
        }`}
        value={qty}
        min={0}
        onChange={(e) => setQty(Number(e.target.value))}
        onBlur={() => updateQuantity(qty)}
        disabled={loading}
      />

      <button
        className="bg-green-500 hover:bg-green-600 text-white rounded px-3 py-1"
        onClick={() => updateQuantity(qty + 1)}
        disabled={loading}
      >
        +
      </button>

      <button
        className="bg-red-500 hover:bg-red-600 text-white rounded px-3 py-1"
        onClick={() => updateQuantity(Math.max(0, qty - 1))}
        disabled={loading}
      >
        -
      </button>
    </div>
  );
}