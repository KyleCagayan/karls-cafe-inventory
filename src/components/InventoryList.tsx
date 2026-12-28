import Item from "./Item";
import type { InventoryItem } from "../types/dataModels";
import { Badge, Card, EmptyState, LoadingState } from "./ui";

interface InventoryListProps {
  items: InventoryItem[];
  totalCount: number;
  loading: boolean;
  error: string;
  onQuantityUpdated: (itemId: string, quantity: number) => void;
}

export default function InventoryList({
  items,
  totalCount,
  loading,
  error,
  onQuantityUpdated,
}: InventoryListProps) {
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <h2 className="font-semibold text-slate-900">Inventory items</h2>
          <p className="mt-1 text-sm text-slate-500">
            Review and update on-hand quantities.
          </p>
        </div>
        <Badge>
          {items.length} shown
          {items.length !== totalCount ? ` of ${totalCount}` : ""}
        </Badge>
      </div>

      {error ? (
        <p className="p-6 text-sm text-rose-700" role="alert">
          {error}
        </p>
      ) : loading ? (
        <LoadingState />
      ) : items.length === 0 ? (
        <EmptyState
          title={totalCount === 0 ? "Your inventory is empty" : "No items found"}
          description={
            totalCount === 0
              ? "Add your first item to start tracking stock at your cafe."
              : "Try changing the search, filters, or sort options above."
          }
        />
      ) : (
        <div className="overflow-x-hidden md:overflow-x-auto">
          <table className="w-full table-fixed text-left md:min-w-[640px] md:table-auto">
            <thead className="hidden bg-white text-xs font-semibold uppercase tracking-wide text-slate-500 md:table-header-group">
              <tr>
                <th scope="col" className="px-4 py-3 sm:px-6">Item</th>
                <th scope="col" className="hidden px-4 py-3 sm:table-cell">Category</th>
                <th scope="col" className="px-4 py-3">On hand</th>
                <th scope="col" className="hidden px-4 py-3 md:table-cell">Status</th>
                <th scope="col" className="px-4 py-3 text-right">Adjust</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <Item
                  key={item.id}
                  id={item.id}
                  name={item.name}
                  quantity={item.quantity}
                  lowThreshold={item.lowThreshold}
                  category={item.category}
                  unit={item.unit}
                  onQuantityUpdated={onQuantityUpdated}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}