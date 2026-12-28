import type { InventoryItem } from "../types/inventory";
import { Badge, Card, EmptyState, LoadingState } from "./ui";

export default function InventoryReadOnly({
  items,
  totalCount,
  loading,
  error,
}: {
  items: InventoryItem[];
  totalCount: number;
  loading: boolean;
  error: string;
}) {
  const grouped: Record<string, InventoryItem[]> = items.reduce(
    (acc, item) => {
      if (!acc[item.category]) acc[item.category] = [];
      acc[item.category].push(item);
      return acc;
    },
    {} as Record<string, InventoryItem[]>
  );

  return (
    <Card className="overflow-hidden">
      {error ? (
        <p className="p-6 text-sm text-rose-700" role="alert">{error}</p>
      ) : loading ? (
        <LoadingState />
      ) : items.length === 0 ? (
        <EmptyState
          title={totalCount === 0 ? "Your inventory is empty" : "No items found"}
          description={
            totalCount === 0
              ? "Items will appear here after they are added to the inventory."
              : "Try changing the search, filters, or sort options above."
          }
        />
      ) : (
        <div className="divide-y divide-slate-100">
          {Object.entries(grouped).map(([category, categoryItems]) => (
            <section key={category} className="p-4 sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-semibold text-slate-900">{category}</h2>
                <Badge>{categoryItems.length} items</Badge>
              </div>
              <ul className="divide-y divide-slate-100">
                {categoryItems.map((item) => (
                  <ReadOnlyItem key={item.id} item={item} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Card>
  );
}

function ReadOnlyItem({ item }: { item: InventoryItem }) {
  const tone =
    item.quantity <= 0
      ? "danger"
      : item.quantity <= item.lowThreshold
        ? "warning"
        : "success";
  const status =
    item.quantity <= 0
      ? "Out of stock"
      : item.quantity <= item.lowThreshold
        ? "Low stock"
        : "In stock";

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <span className="text-sm font-medium text-slate-800">{item.name}</span>
      <div className="flex items-center gap-3">
        <span className="text-sm tabular-nums text-slate-600">
          {item.quantity} {item.unit}
        </span>
        <Badge tone={tone}>{status}</Badge>
      </div>
    </li>
  );
}