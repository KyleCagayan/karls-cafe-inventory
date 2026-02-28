import { useState, useEffect } from "react";
import { collection, addDoc, getDocs } from "firebase/firestore";
import { db } from "../firestore";

export default function AddItem() {
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState(0);

  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [addingNewCategory, setAddingNewCategory] = useState(false);

  useEffect(() => {
    const fetchCategories = async () => {
      const snapshot = await getDocs(collection(db, "categories"));
      const data = snapshot.docs.map((doc) => doc.data().name);
      setCategories(data);
    };
    fetchCategories();
  }, []);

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

    // reset form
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
        <div className="w-full sm:w-[40%]">
          <input
            className="border p-2 rounded w-full"
            placeholder="Item name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        {/* Quantity */}
        <div className="w-full sm:w-[15%] shrink-0">
          <input
            type="number"
            className="border p-2 rounded w-full"
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value))}
          />
        </div>

        {/* Category Dropdown or New Category */}
        <div className="w-full sm:w-[30%] fshrink-0">
          {!addingNewCategory ? (
            <select
              className="border p-2 rounded w-full"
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
            <div className="flex gap-2 items-center w-full">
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
        </div>

        {/* Add Button */}
        <div className="w-full sm:w-[15%] shrink-0">
          <button
            className="bg-blue-500 hover:bg-blue-700 text-white font-bold rounded p-2 w-full"
            onClick={handleSubmit}
          >
            Add
          </button>
        </div>

      </div>
    </div>
  );
}