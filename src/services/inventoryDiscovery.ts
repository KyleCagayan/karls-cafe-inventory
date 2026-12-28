import type {
  DailyStockTransaction,
  InventoryItem,
  StockTransactionKind,
} from "../types/dataModels";

export type InventoryStockStatus = "all" | "out" | "low" | "in";
export type InventoryActiveStatus = "all" | "active" | "inactive";
export type InventorySortField = "name" | "quantity" | "cost" | "lastUpdated";
export type SortDirection = "asc" | "desc";

export interface InventoryFilters {
  search: string;
  category: string;
  stockStatus: InventoryStockStatus;
  supplierId: string;
  activeStatus: InventoryActiveStatus;
  sortBy: InventorySortField;
  sortDirection: SortDirection;
}

export interface DailyTransactionFilters {
  dateFrom: string;
  dateTo: string;
  kind: StockTransactionKind | "all";
  inventoryItemId: string;
  userId: string;
}

export function matchChoice<T extends string>(
  value: string,
  choices: readonly T[],
  fallback: T,
): T {
  return choices.find((choice) => choice === value) ?? fallback;
}

export function createDefaultInventoryFilters(): InventoryFilters {
  return {
    search: "",
    category: "",
    stockStatus: "all",
    supplierId: "",
    activeStatus: "all",
    sortBy: "name",
    sortDirection: "asc",
  };
}

export function createDefaultDailyTransactionFilters(
  date: string,
): DailyTransactionFilters {
  return {
    dateFrom: date,
    dateTo: date,
    kind: "all",
    inventoryItemId: "",
    userId: "",
  };
}

function itemTimestamp(item: InventoryItem): number | undefined {
  const candidates = [
    item.lastUpdated,
    item.updatedAt,
    item.createdAt,
    item.CreatedAt,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "number" && Number.isFinite(candidate)) {
      return candidate;
    }
    if (
      typeof candidate === "object" &&
      candidate !== null &&
      "toMillis" in candidate &&
      typeof candidate.toMillis === "function"
    ) {
      const millis = candidate.toMillis();
      if (Number.isFinite(millis)) return millis;
    }
  }
  return undefined;
}

function compareItems(
  left: InventoryItem,
  right: InventoryItem,
  filters: InventoryFilters,
): number {
  let comparison = 0;
  if (filters.sortBy === "name") {
    comparison = left.name.localeCompare(right.name, undefined, {
      sensitivity: "base",
    });
  } else if (filters.sortBy === "quantity") {
    comparison = left.quantity - right.quantity;
  } else if (filters.sortBy === "cost") {
    const leftCost = left.costPerUnit;
    const rightCost = right.costPerUnit;
    if (leftCost === undefined || rightCost === undefined) {
      if (leftCost === undefined && rightCost !== undefined) return 1;
      if (rightCost === undefined && leftCost !== undefined) return -1;
    } else {
      comparison = leftCost - rightCost;
    }
  } else {
    const leftUpdated = itemTimestamp(left);
    const rightUpdated = itemTimestamp(right);
    if (leftUpdated === undefined || rightUpdated === undefined) {
      if (leftUpdated === undefined && rightUpdated !== undefined) return 1;
      if (rightUpdated === undefined && leftUpdated !== undefined) return -1;
    } else {
      comparison = leftUpdated - rightUpdated;
    }
  }

  if (comparison !== 0 && filters.sortDirection === "desc") {
    comparison *= -1;
  }
  return (
    comparison ||
    left.name.localeCompare(right.name, undefined, { sensitivity: "base" }) ||
    left.id.localeCompare(right.id)
  );
}

export function filterAndSortInventory(
  items: readonly InventoryItem[],
  filters: InventoryFilters,
): InventoryItem[] {
  const search = filters.search.trim().toLowerCase();
  return items
    .filter((item) => {
      const matchesSearch =
        !search ||
        item.name.toLowerCase().includes(search) ||
        (item.sku?.toLowerCase().includes(search) ?? false) ||
        item.category.toLowerCase().includes(search);
      const matchesCategory =
        !filters.category || item.category === filters.category;
      const matchesStockStatus =
        filters.stockStatus === "all" ||
        (filters.stockStatus === "out" && item.quantity <= 0) ||
        (filters.stockStatus === "low" &&
          item.quantity > 0 &&
          item.quantity <= item.lowThreshold) ||
        (filters.stockStatus === "in" && item.quantity > item.lowThreshold);
      const matchesSupplier =
        !filters.supplierId || item.supplierId === filters.supplierId;
      const matchesActiveStatus =
        filters.activeStatus === "all" ||
        (filters.activeStatus === "active" && item.active !== false) ||
        (filters.activeStatus === "inactive" && item.active === false);

      return (
        matchesSearch &&
        matchesCategory &&
        matchesStockStatus &&
        matchesSupplier &&
        matchesActiveStatus
      );
    })
    .sort((left, right) => compareItems(left, right, filters));
}

function recordHasKind(
  record: DailyStockTransaction,
  kind: StockTransactionKind,
): boolean {
  if (kind === "addition") return record.totalAdded > 0;
  if (kind === "removal") return record.totalRemoved > 0;
  return record.adjustmentIncrease > 0 || record.adjustmentDecrease > 0;
}

export function filterDailyTransactions(
  records: readonly DailyStockTransaction[],
  filters: DailyTransactionFilters,
): DailyStockTransaction[] {
  return records
    .filter(
      (record) =>
        record.date >= filters.dateFrom &&
        record.date <= filters.dateTo &&
        (filters.kind === "all" || recordHasKind(record, filters.kind)) &&
        (!filters.inventoryItemId ||
          record.inventoryItemId === filters.inventoryItemId) &&
        (!filters.userId || record.userIds.includes(filters.userId)),
    )
    .sort(
      (left, right) =>
        right.date.localeCompare(left.date) ||
        right.updatedAt.toMillis() - left.updatedAt.toMillis() ||
        left.inventoryItemName.localeCompare(right.inventoryItemName),
    );
}
