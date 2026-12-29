import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ManageItems from "../src/components/ManageItems";
import { createDefaultInventoryFilters } from "../src/services/inventoryDiscovery";
import {
  setInventoryItemActive,
  updateInventoryItem,
} from "../src/services/stockTransactionService";
import type { InventoryItem } from "../src/types/dataModels";

vi.mock("../src/services/stockTransactionService", () => ({
  setInventoryItemActive: vi.fn(),
  updateInventoryItem: vi.fn(),
}));

const items: InventoryItem[] = [
  {
    id: "milk-id",
    name: "Whole milk",
    category: "Dairy",
    quantity: 3,
    unit: "L",
    lowThreshold: 2,
  },
  {
    id: "beans-id",
    name: "Coffee beans",
    category: "Coffee",
    quantity: 5,
    unit: "kg",
    lowThreshold: 1,
  },
];

function renderManageItems(
  onSaved = vi.fn(async (): Promise<InventoryItem | undefined> => undefined),
) {
  return {
    onSaved,
    ...render(
      <ManageItems
        items={items}
        totalCount={items.length}
        filters={createDefaultInventoryFilters()}
        categories={["Coffee", "Dairy"]}
        loading={false}
        error=""
        onFilterChange={vi.fn()}
        onFilterReset={vi.fn()}
        onSaved={onSaved}
      />,
    ),
  };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("ManageItems", () => {
  it("prepopulates and saves editable fields for the existing item", async () => {
    vi.mocked(updateInventoryItem).mockResolvedValue();
    const { onSaved } = renderManageItems();

    fireEvent.click(screen.getByRole("button", { name: /Whole milk/ }));
    expect(
      (screen.getByLabelText("Item name") as HTMLInputElement).value,
    ).toBe("Whole milk");
    expect(
      (screen.getByLabelText("Category") as HTMLInputElement).value,
    ).toBe("Dairy");
    expect(
      (screen.getByLabelText("Quantity") as HTMLInputElement).value,
    ).toBe("3");
    expect(
      (screen.getByLabelText("Unit") as HTMLInputElement).value,
    ).toBe("L");
    expect(
      (screen.getByLabelText("Low-stock threshold") as HTMLInputElement).value,
    ).toBe("2");
    expect(
      (screen.getByLabelText("Active item") as HTMLInputElement).checked,
    ).toBe(true);

    fireEvent.change(screen.getByLabelText("Item name"), {
      target: { value: "Oat milk" },
    });
    fireEvent.change(screen.getByLabelText("Category"), {
      target: { value: "Alt dairy" },
    });
    fireEvent.change(screen.getByLabelText("Quantity"), {
      target: { value: "7" },
    });
    fireEvent.change(screen.getByLabelText("Unit"), {
      target: { value: "cartons" },
    });
    fireEvent.change(screen.getByLabelText("Low-stock threshold"), {
      target: { value: "4" },
    });
    fireEvent.click(screen.getByLabelText("Active item"));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(updateInventoryItem).toHaveBeenCalledWith("milk-id", {
        name: "Oat milk",
        category: "Alt dairy",
        quantity: 7,
        unit: "cartons",
        lowThreshold: 4,
        active: false,
      });
    });
    expect(onSaved).toHaveBeenCalledOnce();
    expect((await screen.findByRole("status")).textContent).toContain(
      "Inventory item saved.",
    );
  });

  it("warns before switching items with unsaved changes", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    renderManageItems();

    fireEvent.click(screen.getByRole("button", { name: /Whole milk/ }));
    fireEvent.change(screen.getByLabelText("Item name"), {
      target: { value: "Changed name" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Coffee beans/ }));

    expect(confirm).toHaveBeenCalledWith(
      "Discard your unsaved changes and switch items?",
    );
    expect(
      (screen.getByLabelText("Item name") as HTMLInputElement).value,
    ).toBe("Changed name");
  });

  it("deactivates an item after confirmation and retains the selected record", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.mocked(setInventoryItemActive).mockResolvedValue();
    const { onSaved } = renderManageItems();

    fireEvent.click(screen.getByRole("button", { name: /Whole milk/ }));
    fireEvent.click(screen.getByRole("button", { name: "Delete item" }));

    await waitFor(() => {
      expect(setInventoryItemActive).toHaveBeenCalledWith("milk-id", false);
    });
    expect(onSaved).toHaveBeenCalledOnce();
    expect((await screen.findByRole("status")).textContent).toContain(
      "Item deleted from active inventory.",
    );
    expect(
      (screen.getByLabelText("Active item") as HTMLInputElement).checked,
    ).toBe(false);
  });
});
