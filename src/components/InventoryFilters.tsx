import {
  createDefaultInventoryFilters,
  matchChoice,
  type InventoryFilters as InventoryFilterValues,
} from "../services/inventoryDiscovery";
import type { Supplier } from "../types/dataModels";
import { Button, Card, SelectInput, TextInput } from "./ui";

interface InventoryFiltersProps {
  filters: InventoryFilterValues;
  categories: string[];
  suppliers: Pick<Supplier, "id" | "name">[];
  suppliersLoading: boolean;
  suppliersError: string;
  resultCount: number;
  totalCount: number;
  onChange: (changes: Partial<InventoryFilterValues>) => void;
  onReset: () => void;
}

export default function InventoryFilters({
  filters,
  categories,
  suppliers,
  suppliersLoading,
  suppliersError,
  resultCount,
  totalCount,
  onChange,
  onReset,
}: InventoryFiltersProps) {
  const isDefault =
    JSON.stringify(filters) === JSON.stringify(createDefaultInventoryFilters());

  return (
    <Card className="mb-5 p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold text-slate-900">Find inventory</h2>
          <p className="mt-1 text-sm text-slate-500">
            Search by item, SKU, or category, then combine filters.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm tabular-nums text-slate-500" aria-live="polite">
            {resultCount} of {totalCount} items
          </span>
          <Button
            type="button"
            variant="secondary"
            onClick={onReset}
            disabled={isDefault}
            className="min-h-9 px-3 py-1.5"
          >
            Reset
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <TextInput
          type="search"
          aria-label="Search by item name, SKU, or category"
          placeholder="Item, SKU, or category"
          value={filters.search}
          onChange={(event) => onChange({ search: event.target.value })}
        />
        <SelectInput
          aria-label="Filter by category"
          value={filters.category}
          onChange={(event) => onChange({ category: event.target.value })}
        >
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </SelectInput>
        <SelectInput
          aria-label="Filter by stock status"
          value={filters.stockStatus}
          onChange={(event) =>
            onChange({
              stockStatus: matchChoice<InventoryFilterValues["stockStatus"]>(
                event.target.value,
                ["all", "out", "low", "in"],
                filters.stockStatus,
              ),
            })
          }
        >
          <option value="all">All stock statuses</option>
          <option value="out">Out of stock</option>
          <option value="low">Low stock</option>
          <option value="in">In stock</option>
        </SelectInput>
        <SelectInput
          aria-label="Filter by supplier"
          value={filters.supplierId}
          onChange={(event) => onChange({ supplierId: event.target.value })}
          disabled={suppliersLoading}
        >
          <option value="">
            {suppliersLoading ? "Loading suppliers…" : "All suppliers"}
          </option>
          {suppliers.map((supplier) => (
            <option key={supplier.id} value={supplier.id}>
              {supplier.name}
            </option>
          ))}
        </SelectInput>
        <SelectInput
          aria-label="Filter by active status"
          value={filters.activeStatus}
          onChange={(event) =>
            onChange({
              activeStatus: matchChoice<InventoryFilterValues["activeStatus"]>(
                event.target.value,
                ["all", "active", "inactive"],
                filters.activeStatus,
              ),
            })
          }
        >
          <option value="all">Active and inactive</option>
          <option value="active">Active items</option>
          <option value="inactive">Inactive items</option>
        </SelectInput>
        <SelectInput
          aria-label="Sort inventory by"
          value={filters.sortBy}
          onChange={(event) =>
            onChange({
              sortBy: matchChoice<InventoryFilterValues["sortBy"]>(
                event.target.value,
                ["name", "quantity", "cost", "lastUpdated"],
                filters.sortBy,
              ),
            })
          }
        >
          <option value="name">Sort: Item name</option>
          <option value="quantity">Sort: Quantity</option>
          <option value="cost">Sort: Cost</option>
          <option value="lastUpdated">Sort: Last updated</option>
        </SelectInput>
        <SelectInput
          aria-label="Sort direction"
          value={filters.sortDirection}
          onChange={(event) =>
            onChange({
              sortDirection: matchChoice<InventoryFilterValues["sortDirection"]>(
                event.target.value,
                ["asc", "desc"],
                filters.sortDirection,
              ),
            })
          }
        >
          <option value="asc">Ascending</option>
          <option value="desc">Descending</option>
        </SelectInput>
      </div>

      {suppliersError && (
        <p className="mt-3 text-sm text-rose-700" role="alert">
          {suppliersError}
        </p>
      )}
    </Card>
  );
}
