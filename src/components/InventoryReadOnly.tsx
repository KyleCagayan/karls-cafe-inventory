import type { InventoryItem } from "../types/inventory";
import { useInventory } from "../hooks/useInventory";

export default function InventoryReadOnly() {
  const { items } = useInventory();

  // Group items by category
  const grouped: Record<string, InventoryItem[]> = items.reduce(
    (acc, item) => {
      if (!acc[item.category]) acc[item.category] = [];
      acc[item.category].push(item);
      return acc;
    },
    {} as Record<string, InventoryItem[]>
  );

  return (
    <div className="max-w-3xl mx-auto p-4 space-y-6">
      {Object.entries(grouped).map(([category, categoryItems]) => (
        <div key={category}>
          <h2 className="text-lg font-semibold border-b pb-1 mb-2">
            {category}
          </h2>

          <ul className="space-y-1">
            {categoryItems.map((item) => (
              <li
                key={item.id}
                className={`flex justify-between border rounded p-2 ${
                  item.quantity === 0
                    ? "bg-red-50"
                    : item.quantity <= item.lowThreshold
                    ? "bg-yellow-50"
                    : ""
                }`}
              >
                <span>{item.name}</span>
                <span>
                  {item.quantity} {item.unit}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}