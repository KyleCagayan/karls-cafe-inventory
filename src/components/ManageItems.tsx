import { useState } from "react";
import type { FormEvent } from "react";
import {
  setInventoryItemActive,
  updateInventoryItem,
} from "../services/stockTransactionService";
import type {
  InventoryItem,
  InventoryItemEdit,
} from "../types/dataModels";
import type { InventoryFilters as InventoryFilterValues } from "../services/inventoryDiscovery";
import InventoryFilters from "./InventoryFilters";
import {
  Button,
  Card,
  EmptyState,
  LoadingState,
  TextInput,
} from "./ui";

interface EditFormValues {
  name: string;
  category: string;
  quantity: string;
  unit: string;
  lowThreshold: string;
  active: boolean;
}

interface ManageItemsProps {
  items: InventoryItem[];
  totalCount: number;
  filters: InventoryFilterValues;
  categories: string[];
  loading: boolean;
  error: string;
  onFilterChange: (changes: Partial<InventoryFilterValues>) => void;
  onFilterReset: () => void;
  onSaved: (itemId: string) => Promise<InventoryItem | undefined>;
}

function formValuesFor(item: InventoryItem): EditFormValues {
  return {
    name: item.name,
    category: item.category,
    quantity: String(item.quantity),
    unit: item.unit,
    lowThreshold: String(item.lowThreshold),
    active: item.active !== false,
  };
}

function valuesAreEqual(left: EditFormValues, right: EditFormValues): boolean {
  return (
    left.name === right.name &&
    left.category === right.category &&
    left.quantity === right.quantity &&
    left.unit === right.unit &&
    left.lowThreshold === right.lowThreshold &&
    left.active === right.active
  );
}

function parseNonNegativeInteger(value: string, field: string): number {
  if (!/^\d+$/.test(value.trim())) {
    throw new Error(`${field} must be a non-negative integer.`);
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) {
    throw new Error(`${field} must be a valid non-negative integer.`);
  }
  return parsed;
}

function formatLastUpdated(item: InventoryItem): string {
  const value = item.lastUpdated ?? item.updatedAt;
  if (typeof value === "number") return new Date(value).toLocaleString();
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof value.toDate === "function"
  ) {
    return value.toDate().toLocaleString();
  }
  return "Not recorded";
}

export default function ManageItems({
  items,
  totalCount,
  filters,
  categories,
  loading,
  error,
  onFilterChange,
  onFilterReset,
  onSaved,
}: ManageItemsProps) {
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [initialValues, setInitialValues] = useState<EditFormValues | null>(null);
  const [values, setValues] = useState<EditFormValues | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveNotice, setSaveNotice] = useState("");
  const isDirty =
    values !== null &&
    initialValues !== null &&
    !valuesAreEqual(values, initialValues);

  const selectItem = (item: InventoryItem) => {
    if (
      isDirty &&
      !window.confirm("Discard your unsaved changes and switch items?")
    ) {
      return;
    }
    const nextValues = formValuesFor(item);
    setSelectedItem(item);
    setInitialValues(nextValues);
    setValues(nextValues);
    setSaveError("");
    setSaveNotice("");
  };

  const returnToResults = () => {
    if (
      isDirty &&
      !window.confirm("Discard your unsaved changes and return to search results?")
    ) {
      return;
    }
    setSelectedItem(null);
    setInitialValues(null);
    setValues(null);
    setSaveError("");
    setSaveNotice("");
  };

  const updateValue = (
    field: Exclude<keyof EditFormValues, "active">,
    value: string,
  ) => {
    setValues((current) => (current ? { ...current, [field]: value } : current));
    setSaveError("");
    setSaveNotice("");
  };

  const updateActive = (active: boolean) => {
    setValues((current) => (current ? { ...current, active } : current));
    setSaveError("");
    setSaveNotice("");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedItem || !values || saving) return;

    setSaving(true);
    setSaveError("");
    setSaveNotice("");
    try {
      const input: InventoryItemEdit = {
        name: values.name.trim(),
        category: values.category.trim(),
        quantity: parseNonNegativeInteger(values.quantity, "Quantity"),
        unit: values.unit.trim(),
        lowThreshold: parseNonNegativeInteger(
          values.lowThreshold,
          "Low-stock threshold",
        ),
        active: values.active,
      };
      if (!input.name) throw new Error("Item name is required.");
      if (!input.category) throw new Error("Category is required.");
      if (!input.unit) throw new Error("Unit is required.");

      await updateInventoryItem(selectedItem.id, input);
      const refreshedItem = await onSaved(selectedItem.id);
      const savedItem = refreshedItem ?? { ...selectedItem, ...input };
      const nextValues = formValuesFor(savedItem);
      setSelectedItem(savedItem);
      setValues(nextValues);
      setInitialValues(nextValues);
      setSaveNotice("Inventory item saved.");
    } catch (saveFailure: unknown) {
      setSaveError(
        saveFailure instanceof Error
          ? `Changes could not be saved: ${saveFailure.message}`
          : "Changes could not be saved. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedItem || saving || !values || !values.active) return;
    if (
      !window.confirm(
        `Delete "${selectedItem.name}"? This deactivates the item and keeps its record and history. Unsaved edits will be discarded.`,
      )
    ) {
      return;
    }

    setSaving(true);
    setSaveError("");
    setSaveNotice("");
    try {
      await setInventoryItemActive(selectedItem.id, false);
      const refreshedItem = await onSaved(selectedItem.id);
      const savedItem = refreshedItem ?? { ...selectedItem, active: false };
      const nextValues = { ...formValuesFor(savedItem), active: false };
      setSelectedItem(savedItem);
      setValues(nextValues);
      setInitialValues(nextValues);
      setSaveNotice("Item deleted from active inventory. Its history was retained.");
    } catch (deleteFailure: unknown) {
      setSaveError(
        deleteFailure instanceof Error
          ? `Item could not be deleted: ${deleteFailure.message}`
          : "Item could not be deleted. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <InventoryFilters
        filters={filters}
        categories={categories}
        resultCount={items.length}
        totalCount={totalCount}
        onChange={onFilterChange}
        onReset={onFilterReset}
      />

      <div
        className={
          selectedItem
            ? "grid items-start gap-4 xl:grid-cols-[minmax(15rem,0.8fr)_minmax(0,1.2fr)]"
            : ""
        }
      >
        <Card className="overflow-hidden">
          <div className="border-b border-slate-200 px-4 py-4 sm:px-5">
            <h2 className="font-semibold text-slate-900">Matching items</h2>
            <p className="mt-1 text-sm text-slate-500">
              Select an item to edit its inventory details.
            </p>
          </div>
          {error ? (
            <p className="p-5 text-sm text-rose-700" role="alert">
              {error}
            </p>
          ) : loading ? (
            <LoadingState />
          ) : items.length === 0 ? (
            <EmptyState
              title="No items found"
              description="Try changing the search or filters above."
            />
          ) : (
            <ul className="max-h-[32rem] divide-y divide-slate-100 overflow-y-auto">
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-pressed={selectedItem?.id === item.id}
                    disabled={saving}
                    onClick={() => selectItem(item)}
                    className={`w-full px-4 py-3 text-left transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 ${
                      selectedItem?.id === item.id
                        ? "bg-maroon-50"
                        : "bg-white"
                    }`}
                  >
                    <span className="block truncate text-sm font-semibold text-slate-900">
                      {item.name}
                    </span>
                    <span className="mt-1 block text-xs text-slate-500">
                      {item.category} · {item.quantity} {item.unit}
                      {item.active === false ? " · Inactive" : ""}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {selectedItem && values && (
          <Card className="p-4 sm:p-5">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Edit inventory item
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Update the selected item. Its inventory record ID will remain
                  unchanged.
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                disabled={saving}
                onClick={returnToResults}
              >
                Back to search results
              </Button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <label className="block space-y-2 text-sm font-medium text-slate-700">
                Item name
                <TextInput
                  required
                  value={values.name}
                  disabled={saving}
                  onChange={(event) => updateValue("name", event.target.value)}
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-2 text-sm font-medium text-slate-700">
                  Category
                  <TextInput
                    required
                    value={values.category}
                    disabled={saving}
                    onChange={(event) =>
                      updateValue("category", event.target.value)
                    }
                  />
                </label>
                <label className="block space-y-2 text-sm font-medium text-slate-700">
                  Unit
                  <TextInput
                    required
                    value={values.unit}
                    disabled={saving}
                    onChange={(event) => updateValue("unit", event.target.value)}
                  />
                </label>
                <label className="block space-y-2 text-sm font-medium text-slate-700">
                  Quantity
                  <TextInput
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={values.quantity}
                    disabled={saving}
                    onChange={(event) =>
                      updateValue("quantity", event.target.value)
                    }
                  />
                </label>
                <label className="block space-y-2 text-sm font-medium text-slate-700">
                  Low-stock threshold
                  <TextInput
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={values.lowThreshold}
                    disabled={saving}
                    onChange={(event) =>
                      updateValue("lowThreshold", event.target.value)
                    }
                  />
                </label>
              </div>

              <label className="flex items-center gap-3 text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  aria-label="Active item"
                  checked={values.active}
                  disabled={saving}
                  onChange={(event) => updateActive(event.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-maroon-700 focus:ring-maroon-600"
                />
                <span>
                  Active item
                  <span className="ml-2 text-xs font-normal text-slate-500">
                    {values.active ? "Shown as active" : "Hidden from active stock"}
                  </span>
                </span>
              </label>

              <p className="text-xs text-slate-500">
                Last updated: {formatLastUpdated(selectedItem)}. This timestamp
                is updated automatically when you save.
              </p>

              {saveError && (
                <p
                  className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700"
                  role="alert"
                >
                  {saveError}
                </p>
              )}
              {saveNotice && (
                <p
                  className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
                  role="status"
                >
                  {saveNotice}
                </p>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={saving || !values.active}
                  onClick={() => void handleDelete()}
                  className="mr-auto border-rose-200 text-rose-700 hover:bg-rose-50"
                >
                  Delete item
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={saving}
                  onClick={returnToResults}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={saving || !isDirty}>
                  {saving ? "Saving…" : "Save changes"}
                </Button>
              </div>
            </form>
          </Card>
        )}
      </div>
    </div>
  );
}
