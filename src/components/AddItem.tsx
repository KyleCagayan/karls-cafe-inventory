import { useState } from "react";
import { collection, addDoc } from "firebase/firestore";
import { db } from "../firestore";

interface AddItemProps {
  categories: string[];
  setCategories: React.Dispatch<React.SetStateAction<string[]>>;
}

export default function AddItem({ categories, setCategories }: AddItemProps) {
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [addingNewCategory, setAddingNewCategory] = useState(false);

  const handleCategoryChange = (value: string) => {
    if (value === "__new__") {
      setAddingNewCategory(true);
      setSelectedCategory("");
    } else {
      setAddingNewCategory(false);
      setSelectedCategory(value);
    }
  };

  const handleSubmit = async () => {
    if (!name) return;

    let finalCategory = selectedCategory || "Misc";

    if (addingNewCategory && newCategory) {
      await addDoc(collection(db, "categories"), { name: newCategory });
      finalCategory = newCategory;
      setCategories((prev) => [...prev, newCategory]);
    }

    await addDoc(collection(db, "inventory"), {
      name,
      quantity,
      category: finalCategory,
      unit: "pcs",
      lowThreshold: 2,
      lastUpdated: Date.now(),
    });

    setName("");
    setQuantity(0);
    setSelectedCategory("");
    setNewCategory("");
    setAddingNewCategory(false);
  };

  return (
    <div className="w-full flex justify-center">
      <div className="flex flex-col sm:flex-row gap-2 w-full max-w-2xl">

        {/* Item Name */}
        <input
          className="border p-2 rounded w-full sm:w-[40%]"
          placeholder="Item name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        {/* Quantity */}
        <input
          type="number"
          className="border p-2 rounded w-full sm:w-[15%]"
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
        />

        {/* Category */}
        {!addingNewCategory ? (
          <select
            className="border p-2 rounded w-full sm:w-[30%]"
            value={selectedCategory}
            onChange={(e) => handleCategoryChange(e.target.value)}
          >
            <option value="">Select category</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
            <option value="__new__">➕ Add new</option>
          </select>
        ) : (
          <div className="flex gap-2 items-center w-full sm:w-[30%]">
            <input
              className="border p-2 rounded flex-1 min-w-0"
              placeholder="New category"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
            />
            <button
              className="text-gray-500 font-bold px-2 shrink-0"
              onClick={() => {
                setAddingNewCategory(false);
                setNewCategory("");
                setSelectedCategory("");
              }}
            >
              ✕
            </button>
          </div>
        )}

        {/* Add Button */}
        <button
          className="bg-blue-500 hover:bg-blue-700 text-white font-bold rounded p-2 w-full sm:w-[15%]"
          onClick={handleSubmit}
        >
          Add
        </button>
      </div>
    </div>
  );
}