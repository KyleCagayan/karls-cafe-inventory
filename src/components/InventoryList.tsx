import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import Item from "./Item";
import { db } from "../firestore";

interface InventoryItem {
  id: string;
  name: string;
  quantity: number;
  lowThreshold: number;
  category: string;
}

interface InventoryListProps {
  categories: string[];
}

export default function InventoryList({ categories }: InventoryListProps) {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");

  const fetchItems = async () => {
    const snapshot = await getDocs(collection(db, "inventory"));
    const data = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as InventoryItem[];
    setItems(data);
  };

  useEffect(() => {
    fetchItems();
  }, []);

  const filteredItems = items.filter((item) => {
    const matchesCategory =
      selectedCategory === "" || selectedCategory === "All Items"
        ? true
        : item.category === selectedCategory;

    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="flex flex-col items-center w-full">
      {/* Search */}
      <input
        type="text"
        placeholder="Search..."
        className="border p-2 rounded w-full max-w-2xl mb-2"
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
      />

      {/* Pills row */}
      <div className="flex space-x-2 overflow-x-auto pb-2 scrollbar-hide w-full max-w-2xl mb-4">
        {["All Items", ...categories].map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`flex-shrink-0 px-4 py-1 rounded-full border ${
              selectedCategory === cat
                ? "bg-blue-500 text-white border-blue-500"
                : "bg-gray-100 text-gray-700 border-gray-300"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Item list */}
      <div className="flex flex-col items-center w-full">
        {filteredItems.map((item) => (
          <Item
            key={item.id}
            id={item.id}
            name={item.name}
            quantity={item.quantity}
            lowThreshold={item.lowThreshold}
          />
        ))}
      </div>
    </div>
  );
}