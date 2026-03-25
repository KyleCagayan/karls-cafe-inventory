import { signOut, type User } from "firebase/auth";
import { auth } from "../firestore";
import { useState } from "react";
import { useCategories } from "../hooks/useCategories";
import InventoryList from "./InventoryList";
import InventoryReadOnly from "./InventoryReadOnly";
import AddItem from "./AddItem";

interface Props {
  user: User;
}

export default function Dashboard({ user }: Props) {
  const { categories, setCategories } = useCategories(user.uid);
  const [viewMode, setViewMode] = useState<"edit" | "readonly">("edit");

  return (
    <div className="flex flex-col p-4 bg-[#F9FAFB] w-full">
      <div className="flex justify-between items-center py-5">
        <div className="text-5xl text-left sm:text-center">Karl's Cafe</div>

        <div className="flex flex-col-reverse w-32 md:w-50 gap-2 md:flex-row">
          {/* Toggle Read-Only Button */}
          <button
            onClick={() =>
              setViewMode(viewMode === "edit" ? "readonly" : "edit")
            }
            className="text-sm bg-gray-200 px-3 py-1 md:px-4 md:py-2 rounded hover:bg-gray-300"
          >
            {viewMode === "edit" ? "Read-Only View" : "Edit Inventory"}
          </button>

          {/* Logout */}
          <button
            onClick={() => signOut(auth)}
            className="text-sm bg-gray-200 px-3 py-1 md:px-4 md:py-2 rounded hover:bg-gray-300"
          >
            Logout
          </button>
        </div>
      </div>

      {/* Conditional Rendering */}
      {viewMode === "edit" ? (
        <>
          <InventoryList categories={categories} />
          <hr className="my-4 border-t border-gray-300" />
          <AddItem categories={categories} setCategories={setCategories} />
        </>
      ) : (
        <InventoryReadOnly />
      )}
    </div>
  );
}