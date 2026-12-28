import type {
  DailyStockTransaction,
  InventoryItem,
} from "../types/dataModels";
import { shiftBusinessDate } from "./businessCalendar";

export const DASHBOARD_HISTORY_DAYS = 7;
const RECENT_ACTIVITY_LIMIT = 8;

export interface DashboardAnalytics {
  totalItems: number;
  totalQuantity: number;
  lowStockItems: InventoryItem[];
  outOfStockItems: number;
  inStockItems: number;
  valuationByCurrency: { currency: string; amount: number }[];
  unpricedItems: number;
  categoryDistribution: { category: string; count: number }[];
  valuationByCategory: {
    category: string;
    values: { currency: string; amount: number }[];
  }[];
  stockMovement: {
    date: string;
    increases: number;
    decreases: number;
  }[];
  recentActivity: DailyStockTransaction[];
}

function categoryName(item: InventoryItem): string {
  return item.category.trim() || "Misc";
}

function valuationCurrency(item: InventoryItem): string {
  const currency = item.currency?.trim().toUpperCase();
  return currency && /^[A-Z]{3}$/.test(currency)
    ? currency
    : "Unspecified";
}

export function calculateDashboardAnalytics(
  items: readonly InventoryItem[],
  records: readonly DailyStockTransaction[],
  today: string,
): DashboardAnalytics {
  const categoryCounts = new Map<string, number>();
  const currencyTotals = new Map<string, number>();
  const categoryCurrencyTotals = new Map<string, Map<string, number>>();
  const recordsByDate = new Map<string, DailyStockTransaction[]>();
  const lowStockItems: InventoryItem[] = [];
  let totalQuantity = 0;
  let outOfStockItems = 0;
  let inStockItems = 0;
  let unpricedItems = 0;

  for (const item of items) {
    const category = categoryName(item);
    categoryCounts.set(category, (categoryCounts.get(category) ?? 0) + 1);
    totalQuantity += item.quantity;

    if (item.quantity <= 0) {
      outOfStockItems += 1;
    } else if (item.quantity <= item.lowThreshold) {
      lowStockItems.push(item);
    } else {
      inStockItems += 1;
    }

    if (item.costPerUnit === undefined) {
      unpricedItems += 1;
      continue;
    }

    const value = item.quantity * item.costPerUnit;
    if (!Number.isFinite(value)) {
      throw new Error(`Inventory valuation is invalid for ${item.name}.`);
    }
    const currency = valuationCurrency(item);
    currencyTotals.set(currency, (currencyTotals.get(currency) ?? 0) + value);
    const categoryValues = categoryCurrencyTotals.get(category) ?? new Map();
    categoryValues.set(currency, (categoryValues.get(currency) ?? 0) + value);
    categoryCurrencyTotals.set(category, categoryValues);
  }

  for (const record of records) {
    const dateRecords = recordsByDate.get(record.date) ?? [];
    dateRecords.push(record);
    recordsByDate.set(record.date, dateRecords);
  }

  const stockMovement = Array.from(
    { length: DASHBOARD_HISTORY_DAYS },
    (_, index) => {
      const date = shiftBusinessDate(
        today,
        index - (DASHBOARD_HISTORY_DAYS - 1),
      );
      const dateRecords = recordsByDate.get(date) ?? [];
      return {
        date,
        increases: dateRecords.reduce(
          (sum, record) =>
            sum + record.totalAdded + record.adjustmentIncrease,
          0,
        ),
        decreases: dateRecords.reduce(
          (sum, record) =>
            sum + record.totalRemoved + record.adjustmentDecrease,
          0,
        ),
      };
    },
  );

  const currencySort = (left: string, right: string) => {
    if (left === "Unspecified" || right === "Unspecified") {
      if (left === right) return 0;
      return left === "Unspecified" ? 1 : -1;
    }
    return left.localeCompare(right);
  };

  lowStockItems.sort(
    (left, right) =>
      left.quantity - right.quantity ||
      left.name.localeCompare(right.name),
  );

  return {
    totalItems: items.length,
    totalQuantity,
    lowStockItems,
    outOfStockItems,
    inStockItems,
    valuationByCurrency: [...currencyTotals]
      .map(([currency, amount]) => ({ currency, amount }))
      .sort((left, right) => currencySort(left.currency, right.currency)),
    unpricedItems,
    categoryDistribution: [...categoryCounts]
      .map(([category, count]) => ({ category, count }))
      .sort(
        (left, right) =>
          right.count - left.count ||
          left.category.localeCompare(right.category),
      ),
    valuationByCategory: [...categoryCurrencyTotals]
      .map(([category, totals]) => ({
        category,
        values: [...totals]
          .map(([currency, amount]) => ({ currency, amount }))
          .sort((left, right) => currencySort(left.currency, right.currency)),
      }))
      .sort((left, right) => left.category.localeCompare(right.category)),
    stockMovement,
    recentActivity: [...records]
      .sort(
        (left, right) =>
          right.date.localeCompare(left.date) ||
          right.updatedAt.toMillis() - left.updatedAt.toMillis() ||
          left.inventoryItemName.localeCompare(right.inventoryItemName),
      )
      .slice(0, RECENT_ACTIVITY_LIMIT),
  };
}
