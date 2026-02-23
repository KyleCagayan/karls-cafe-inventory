import { useState } from "react";
import { collection, addDoc } from "firebase/firestore";
import {db} from "../firestore";

export default function AddItem() {
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState(0);

  const handleSubmit = async () => {
    if (!name) return;

    await addDoc(collection(db, "inventory"), {
      name,
      quantity,
      category: "Misc",
      unit: "pcs",
      lowThreshold: 2,
      createdAt: Date.now(),
    });

    setName("");
    setQuantity(0);
  };

  return (
    <div className="w-full flex justify-center">
      <div className="flex flex-col sm:flex-row items-center gap-2 w-full max-w-lg px-4">
        <input
          className="border p-2 rounded w-full sm:w-auto"
          placeholder="Item name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <input
          type="number"
          className="border p-2 rounded w-full sm:w-24"
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
        />

        <button
          className="bg-blue-500 hover:bg-blue-700 text-white font-bold rounded p-2 w-full sm:w-auto"
          onClick={handleSubmit}
        >
          Add
        </button>
      </div>
    </div>
  );
}