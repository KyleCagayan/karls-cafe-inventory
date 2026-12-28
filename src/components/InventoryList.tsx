import { useState } from "react";
import Item from "./Item";
import type { InventoryItem } from "../types/dataModels";
import { Badge, Card, EmptyState, LoadingState, SelectInput, TextInput } from "./ui";

interface InventoryListProps {
  items: InventoryItem[];
  loading: boolean;
  error: string;
  categories: string[];
  onQuantityUpdated: (itemId: string, quantity: number) => void;
}

export default function InventoryList({
  items,
  loading,
  error,
  categories,
  onQuantityUpdated,
}: InventoryListProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");

  const filteredItems = items.filter((item) => {
    const matchesCategory =
      selectedCategory === "" || selectedCategory === "All Items"
        ? true
        : item.category === selectedCategory;

    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <h2 className="font-semibold text-slate-900">Inventory items</h2>
          <p className="mt-1 text-sm text-slate-500">
            Search, filter, and update on-hand quantities.
          </p>
        </div>
        <Badge>{items.length} items</Badge>
      </div>

      <div className="grid gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_220px] sm:px-6">
        <div className="relative">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          >
            <circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" strokeWidth="1.7" />
            <path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
          <TextInput
            type="search"
            aria-label="Search inventory"
            placeholder="Search inventory…"
            className="pl-9"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />
        </div>
        <SelectInput
          aria-label="Filter by category"
          value={selectedCategory}
          onChange={(event) => setSelectedCategory(event.target.value)}
        >
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </SelectInput>
      </div>

      {error ? (
        <p className="p-6 text-sm text-rose-700" role="alert">
          {error}
        </p>
      ) : loading ? (
        <LoadingState />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          title={items.length === 0 ? "Your inventory is empty" : "No items found"}
          description={
            items.length === 0
              ? "Add your first item to start tracking stock at your cafe."
              : "Try changing the search term or category filter."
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
              {filteredItems.map((item) => (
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