import {
  collection,
  doc,
  getDocs,
  serverTimestamp,
  Timestamp,
  runTransaction,
} from "firebase/firestore";
import { db } from "../firestore";
import type {
  InventoryItem,
  NewInventoryItem,
} from "../types/dataModels";
import { requireCurrentUserId } from "./currentUser";
import { validateInventoryItem } from "./dataValidation";
import {
  dailyStockDocumentId,
  getBusinessDate,
  getBusinessDayBounds,
} from "./businessCalendar";

function timestampOrNumber(value: unknown): Timestamp | number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (value instanceof Timestamp) return value;
  return undefined;
}

function mapInventoryDocument(
  id: string,
  data: Record<string, unknown>,
): InventoryItem {
  const lowThreshold =
    data.lowThreshold ?? data["low threshhold"] ?? data["low threshold"];
  if (typeof data.name !== "string" || !data.name.trim()) {
    throw new Error(`Inventory item ${id} has no valid name.`);
  }
  if (
    typeof data.quantity !== "number" ||
    !Number.isFinite(data.quantity) ||
    data.quantity < 0
  ) {
    throw new Error(`Inventory item ${id} has an invalid quantity.`);
  }
  if (
    lowThreshold !== undefined &&
    (typeof lowThreshold !== "number" ||
      !Number.isFinite(lowThreshold) ||
      lowThreshold < 0)
  ) {
    throw new Error(`Inventory item ${id} has an invalid low-stock threshold.`);
  }
  if (
    (data.category !== undefined && typeof data.category !== "string") ||
    (data.unit !== undefined && typeof data.unit !== "string")
  ) {
    throw new Error(`Inventory item ${id} has invalid category or unit data.`);
  }
  for (const [field, value] of [
    ["cost per unit", data.costPerUnit],
    ["selling price", data.sellingPrice],
  ] as const) {
    if (
      value !== undefined &&
      (typeof value !== "number" || !Number.isFinite(value) || value < 0)
    ) {
      throw new Error(`Inventory item ${id} has an invalid ${field}.`);
    }
  }
  for (const [field, value] of [
    ["category ID", data.categoryId],
    ["supplier ID", data.supplierId],
    ["creator user ID", data.createdByUserId],
  ] as const) {
    if (value !== undefined && typeof value !== "string") {
      throw new Error(`Inventory item ${id} has an invalid ${field}.`);
    }
  }
  if (data.active !== undefined && typeof data.active !== "boolean") {
    throw new Error(`Inventory item ${id} has an invalid active status.`);
  }

  const legacyCreatedAt = timestampOrNumber(data.CreatedAt);
  const createdAt =
    timestampOrNumber(data.createdAt) ?? legacyCreatedAt;
  const updatedAt = timestampOrNumber(data.updatedAt);
  const lastUpdated = timestampOrNumber(data.lastUpdated);
  return {
    id,
    ...(typeof data.uid === "string" ? { uid: data.uid } : {}),
    name: data.name,
    quantity: data.quantity,
    category:
      typeof data.category === "string" && data.category.trim()
        ? data.category
        : "Misc",
    unit: typeof data.unit === "string" && data.unit.trim() ? data.unit : "pcs",
    lowThreshold: typeof lowThreshold === "number" ? lowThreshold : 2,
    ...(typeof data.sku === "string" ? { sku: data.sku } : {}),
    ...(typeof data.description === "string"
      ? { description: data.description }
      : {}),
    ...(typeof data.categoryId === "string"
      ? { categoryId: data.categoryId }
      : {}),
    ...(typeof data.costPerUnit === "number"
      ? { costPerUnit: data.costPerUnit }
      : {}),
    ...(typeof data.sellingPrice === "number"
      ? { sellingPrice: data.sellingPrice }
      : {}),
    ...(typeof data.currency === "string" ? { currency: data.currency } : {}),
    ...(typeof data.supplierId === "string"
      ? { supplierId: data.supplierId }
      : {}),
    ...(typeof data.active === "boolean" ? { active: data.active } : {}),
    ...(typeof data.createdByUserId === "string"
      ? { createdByUserId: data.createdByUserId }
      : {}),
    ...(createdAt !== undefined ? { createdAt } : {}),
    ...(updatedAt instanceof Timestamp ? { updatedAt } : {}),
    ...(lastUpdated !== undefined ? { lastUpdated } : {}),
    ...(legacyCreatedAt !== undefined ? { CreatedAt: legacyCreatedAt } : {}),
  };
}

export async function fetchInventory(): Promise<InventoryItem[]> {
  requireCurrentUserId();
  const snapshot = await getDocs(collection(db, "inventory"));
  return snapshot.docs
    .map((inventoryDoc) =>
      mapInventoryDocument(
        inventoryDoc.id,
        inventoryDoc.data() as Record<string, unknown>,
      ),
    )
    .sort(
      (left, right) =>
        left.category.localeCompare(right.category) ||
        left.name.localeCompare(right.name),
    );
}

export async function addInventoryItem(
  data: NewInventoryItem,
): Promise<string> {
  validateInventoryItem(data);
  const itemRef = doc(collection(db, "inventory"));
  const userId = requireCurrentUserId();

  await runTransaction(db, async (transaction) => {
    if (data.categoryId) {
      const categorySnapshot = await transaction.get(
        doc(db, "categories", data.categoryId),
      );
      if (!categorySnapshot.exists()) {
        throw new Error(`Category ${data.categoryId} does not exist.`);
      }
      if (categorySnapshot.data().active === false) {
        throw new Error("Inactive categories cannot be assigned to inventory.");
      }
    }

    if (data.supplierId) {
      const supplierSnapshot = await transaction.get(
        doc(db, "suppliers", data.supplierId),
      );
      if (!supplierSnapshot.exists()) {
        throw new Error(`Supplier ${data.supplierId} does not exist.`);
      }
      if (supplierSnapshot.data().active === false) {
        throw new Error("Inactive suppliers cannot be assigned to inventory.");
      }
    }

    const timestamp = serverTimestamp();
    const businessDate =
      data.quantity > 0 ? getBusinessDate() : undefined;
    transaction.set(itemRef, {
      name: data.name.trim(),
      uid: userId,
      ...(data.sku ? { sku: data.sku.trim() } : {}),
      ...(data.description ? { description: data.description.trim() } : {}),
      category: data.category.trim(),
      ...(data.categoryId ? { categoryId: data.categoryId } : {}),
      quantity: data.quantity,
      unit: data.unit.trim(),
      ...(data.costPerUnit !== undefined
        ? { costPerUnit: data.costPerUnit }
        : {}),
      ...(data.sellingPrice !== undefined
        ? { sellingPrice: data.sellingPrice }
        : {}),
      ...(data.currency ? { currency: data.currency } : {}),
      lowThreshold: data.lowThreshold,
      ...(data.supplierId ? { supplierId: data.supplierId } : {}),
      active: data.active ?? true,
      createdByUserId: userId,
      createdAt: timestamp,
      updatedAt: timestamp,
      lastUpdated: timestamp,
      ...(businessDate ? { stockAggregationDate: businessDate } : {}),
    });

    if (businessDate) {
      const bounds = getBusinessDayBounds(businessDate);
      transaction.set(
        doc(
          db,
          "dailyStockTransactions",
          dailyStockDocumentId(businessDate, itemRef.id),
        ),
        {
          inventoryItemId: itemRef.id,
          inventoryItemName: data.name.trim(),
          date: businessDate,
          openingQuantity: 0,
          totalAdded: data.quantity,
          totalRemoved: 0,
          netQuantityChange: data.quantity,
          closingQuantity: data.quantity,
          adjustmentIncrease: 0,
          adjustmentDecrease: 0,
          businessDayStart: Timestamp.fromDate(bounds.start),
          businessDayEnd: Timestamp.fromDate(bounds.end),
          notes: [],
          userIds: [userId],
          createdAt: timestamp,
          updatedAt: timestamp,
        },
      );
    }
  });

  return itemRef.id;
}

export function readInventoryQuantity(
  id: string,
  data: Record<string, unknown>,
): number {
  if (
    typeof data.quantity !== "number" ||
    !Number.isFinite(data.quantity) ||
    data.quantity < 0
  ) {
    throw new Error(`Inventory item ${id} has an invalid quantity.`);
  }
  return data.quantity;
}