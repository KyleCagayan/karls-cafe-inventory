import { useState } from "react";
import type { FormEvent, Dispatch, SetStateAction } from "react";
import { addCategory } from "../services/categoryService";
import { addInventoryItem } from "../services/inventoryService";
import type { Category } from "../types/dataModels";
import { Button, SelectInput, TextInput } from "./ui";

interface AddItemProps {
  categories: Category[];
  setCategories: Dispatch<SetStateAction<Category[]>>;
  onComplete: () => void;
}

export default function AddItem({
  categories,
  setCategories,
  onComplete,
}: AddItemProps) {
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState(0);
  const [lowThreshold, setLowThreshold] = useState(2);
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [addingNewCategory, setAddingNewCategory] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleCategoryChange = (value: string) => {
    if (value === "__new__") {
      setAddingNewCategory(true);
      setSelectedCategoryId("");
    } else {
      setAddingNewCategory(false);
      setSelectedCategoryId(value);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim() || saving) return;

    let finalCategoryId = selectedCategoryId;
    let finalCategory =
      categories.find((category) => category.id === selectedCategoryId)
        ?.name ?? "Misc";
    setSaving(true);
    setError("");

    try {
      if (addingNewCategory && newCategory.trim()) {
        const categoryId = await addCategory(newCategory);
        finalCategoryId = categoryId;
        finalCategory = newCategory.trim();
        setCategories((prev) => [
          ...prev,
          { id: categoryId, name: finalCategory, active: true },
        ]);
      }

      await addInventoryItem({
        name,
        quantity,
        category: finalCategory,
        ...(finalCategoryId ? { categoryId: finalCategoryId } : {}),
        unit: "pcs",
        lowThreshold,
      });

      setName("");
      setQuantity(0);
      setLowThreshold(2);
      setSelectedCategoryId("");
      setNewCategory("");
      setAddingNewCategory(false);
      onComplete();
    } catch (saveError: unknown) {
      setError(
        saveError instanceof Error
          ? `The item could not be saved: ${saveError.message}`
          : "The item could not be saved. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <label className="block space-y-2 text-sm font-medium text-slate-700">
        Item name
        <TextInput
          autoFocus
          placeholder="e.g. Whole milk"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-2 text-sm font-medium text-slate-700">
          Starting quantity
          <TextInput
            type="number"
            min="0"
            step="1"
            value={quantity}
            onChange={(event) => setQuantity(Number(event.target.value))}
          />
        </label>
        <label className="block space-y-2 text-sm font-medium text-slate-700">
          Low-stock threshold
          <TextInput
            type="number"
            min="0"
            step="any"
            value={lowThreshold}
            onChange={(event) => setLowThreshold(Number(event.target.value))}
          />
        </label>
        <label className="block space-y-2 text-sm font-medium text-slate-700">
          Category
          {!addingNewCategory ? (
            <SelectInput
              value={selectedCategoryId}
              onChange={(event) => handleCategoryChange(event.target.value)}
            >
              <option value="">Miscellaneous</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
              <option value="__new__">Add a new category</option>
            </SelectInput>
          ) : (
            <div className="flex gap-2">
              <TextInput
                placeholder="Category name"
                value={newCategory}
                onChange={(event) => setNewCategory(event.target.value)}
                required
              />
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setAddingNewCategory(false);
                  setNewCategory("");
                  setSelectedCategoryId("");
                }}
              >
                Cancel
              </Button>
            </div>
          )}
        </label>
      </div>

      {error && (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">
          {error}
        </p>
      )}
      <div className="flex justify-end border-t border-slate-100 pt-4">
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : "Add inventory item"}
        </Button>
      </div>
    </form>
  );
}