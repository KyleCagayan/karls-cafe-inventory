import {
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AddItem from "../src/components/AddItem";
import { addInventoryItem } from "../src/services/inventoryService";

vi.mock("../src/services/inventoryService", () => ({
  addInventoryItem: vi.fn(),
}));

vi.mock("../src/services/categoryService", () => ({
  addCategory: vi.fn(),
}));

describe("AddItem error handling", () => {
  afterEach(cleanup);

  beforeEach(() => {
    vi.mocked(addInventoryItem).mockReset();
  });

  it("shows the database failure instead of hiding it behind a generic message", async () => {
    vi.mocked(addInventoryItem).mockRejectedValue(
      new Error("Missing or insufficient permissions."),
    );
    render(
      <AddItem
        categories={[]}
        setCategories={vi.fn()}
        onComplete={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText("Item name"), {
      target: { value: "QA item" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add inventory item" }));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Missing or insufficient permissions.",
    );
  });
});
