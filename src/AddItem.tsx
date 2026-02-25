import { useState, useEffect } from "react";
import { collection, addDoc, getDocs } from "firebase/firestore";
import { db } from "../firestore";

export default function AddItem() {
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState(0);

  // category state
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [addingNewCategory, setAddingNewCategory] = useState(false);

  // fetch existing categories
  useEffect(() => {
    const fetchCategories = async () => {
      const snapshot = await getDocs(collection(db, "categories"));
      const data = snapshot.docs.map((doc) => doc.data().name);
      console.log(data)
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

    // If adding new category
    if (addingNewCategory && newCategory) {
      await addDoc(collection(db, "categories"), {
        name: newCategory,
      });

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
    <div className="w-full flex items-center justify-center">
      <div className="flex flex-col sm:flex-row gap-2 w-full max-w-2xl">

        {/* Item Name */}
        <input
          className="border p-2 rounded w-full sm:flex-1"
          placeholder="Item name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        {/* Quantity */}
        <input
          type="number"
          className="border p-2 rounded w-full sm:w-24"
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
        />

        {/* Category Dropdown */}
        <select
          className="border p-2 rounded w-full sm:w-40"
          value={selectedCategory}
          onChange={(e) => handleCategoryChange(e.target.value)}
        >
          <option value="">Select category</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
          <option value="__new__">➕ Add new</option>
        </select>

        {/* New Category Input */}
        {addingNewCategory && (
          <input
            className="border p-2 rounded w-full sm:w-40"
            placeholder="New category"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
          />
        )}

        {/* Add Button */}
        <button
          className="bg-blue-500 hover:bg-blue-700 text-white font-bold rounded p-2 w-full sm:w-24"
          onClick={handleSubmit}
        >
          Add
        </button>
      </div>
    </div>
  );
}