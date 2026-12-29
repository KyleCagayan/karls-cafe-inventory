import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { db } from "../firestore";
import {
  assertBusinessDate,
  dailyStockDocumentId,
  getBusinessDate,
  getBusinessDayBounds,
} from "./businessCalendar";
import type {
  DailyStockTransaction,
  InventoryItemEdit,
  StockChangeInput,
  StockTransaction,
  StockTransactionKind,
} from "../types/dataModels";
import { requireCurrentUserId } from "./currentUser";
import {
  validateInventoryItemEdit,
  validateStockChange,
} from "./dataValidation";
import { readInventoryQuantity } from "./inventoryService";

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.every((entry: unknown) => typeof entry === "string")
  );
}

function mapDailyStockRecord(
  id: string,
  data: Record<string, unknown>,
): DailyStockTransaction {
  const userIds = data.userIds === undefined ? [] : data.userIds;
  if (!isStringArray(userIds)) {
    throw new Error(`Daily stock record ${id} has invalid user IDs.`);
  }
  if (
    typeof data.inventoryItemId !== "string" ||
    typeof data.inventoryItemName !== "string" ||
    !data.inventoryItemName.trim() ||
    typeof data.date !== "string" ||
    ![
      data.openingQuantity,
      data.totalAdded,
      data.totalRemoved,
      data.netQuantityChange,
      data.closingQuantity,
      data.adjustmentIncrease,
      data.adjustmentDecrease,
    ].every(
      (value) => typeof value === "number" && Number.isFinite(value),
    ) ||
    !(data.businessDayStart instanceof Timestamp) ||
    !(data.businessDayEnd instanceof Timestamp) ||
    !(data.createdAt instanceof Timestamp) ||
    !(data.updatedAt instanceof Timestamp) ||
    !Array.isArray(data.notes) ||
    !data.notes.every((note) => typeof note === "string")
  ) {
    throw new Error(`Daily stock record ${id} has invalid data.`);
  }

  assertBusinessDate(data.date);
  if (dailyStockDocumentId(data.date, data.inventoryItemId) !== id) {
    throw new Error(`Daily stock record ${id} has an invalid document ID.`);
  }
  const bounds = getBusinessDayBounds(data.date);
  if (
    data.businessDayStart.toMillis() !== bounds.start.getTime() ||
    data.businessDayEnd.toMillis() !== bounds.end.getTime()
  ) {
    throw new Error(`Daily stock record ${id} has invalid business-day bounds.`);
  }

  const totalAdded = data.totalAdded as number;
  const totalRemoved = data.totalRemoved as number;
  const openingQuantity = data.openingQuantity as number;
  const netQuantityChange = data.netQuantityChange as number;
  const closingQuantity = data.closingQuantity as number;
  const adjustmentIncrease = data.adjustmentIncrease as number;
  const adjustmentDecrease = data.adjustmentDecrease as number;
  const expectedNet =
    totalAdded - totalRemoved + adjustmentIncrease - adjustmentDecrease;

  if (
    openingQuantity < 0 ||
    totalAdded < 0 ||
    totalRemoved < 0 ||
    closingQuantity < 0 ||
    adjustmentIncrease < 0 ||
    adjustmentDecrease < 0 ||
    Math.abs(netQuantityChange - expectedNet) > 1e-9 ||
    Math.abs(closingQuantity - openingQuantity - netQuantityChange) > 1e-9
  ) {
    throw new Error(`Daily stock record ${id} has inconsistent totals.`);
  }

  return {
    id,
    inventoryItemId: data.inventoryItemId,
    inventoryItemName: data.inventoryItemName,
    date: data.date,
    openingQuantity,
    totalAdded,
    totalRemoved,
    netQuantityChange,
    closingQuantity,
    adjustmentIncrease,
    adjustmentDecrease,
    businessDayStart: data.businessDayStart,
    businessDayEnd: data.businessDayEnd,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
    notes: data.notes,
    userIds,
  };
}

async function commitStockChange(
  inventoryItemId: string,
  kind: StockTransactionKind,
  quantityChange: number | undefined,
  note?: string,
  targetQuantity?: number,
  itemUpdates?: Omit<InventoryItemEdit, "quantity">,
): Promise<{ dailyRecordId: string; resultingQuantity: number } | null> {
  const currentUserId = requireCurrentUserId();
  const inventoryRef = doc(db, "inventory", inventoryItemId);
  let committedResult: {
    dailyRecordId: string;
    resultingQuantity: number;
  } | null = null;

  await runTransaction(db, async (firestoreTransaction) => {
    const inventorySnapshot = await firestoreTransaction.get(inventoryRef);
    if (!inventorySnapshot.exists()) {
      throw new Error(`Inventory item ${inventoryItemId} does not exist.`);
    }

    const inventoryData = inventorySnapshot.data();
    if (typeof inventoryData.name !== "string" || !inventoryData.name.trim()) {
      throw new Error(`Inventory item ${inventoryItemId} has no valid name.`);
    }
    const previousQuantity = readInventoryQuantity(
      inventoryItemId,
      inventoryData as Record<string, unknown>,
    );
    const change =
      targetQuantity === undefined
        ? quantityChange
        : targetQuantity - previousQuantity;
    if (change === undefined) {
      throw new Error("A stock quantity change is required.");
    }
    if (change === 0) {
      if (itemUpdates) {
        firestoreTransaction.update(inventoryRef, {
          ...itemUpdates,
          updatedAt: serverTimestamp(),
          lastUpdated: serverTimestamp(),
        });
      }
      return;
    }

    const resultingQuantity = previousQuantity + change;
    if (!Number.isFinite(resultingQuantity) || resultingQuantity < 0) {
      throw new Error("Stock removal cannot make inventory negative.");
    }

    const businessDate = getBusinessDate();
    const dailyRecordId = dailyStockDocumentId(
      businessDate,
      inventoryItemId,
    );
    const dailyRecordRef = doc(db, "dailyStockTransactions", dailyRecordId);
    const dailySnapshot = await firestoreTransaction.get(dailyRecordRef);
    const existing = dailySnapshot.exists()
      ? mapDailyStockRecord(
          dailySnapshot.id,
          dailySnapshot.data() as Record<string, unknown>,
        )
      : undefined;

    if (
      existing &&
      Math.abs(existing.closingQuantity - previousQuantity) > 1e-9
    ) {
      throw new Error(
        `Daily stock record for ${inventoryItemId} does not match current inventory.`,
      );
    }

    const totalAdded =
      (existing?.totalAdded ?? 0) + (kind === "addition" ? change : 0);
    const totalRemoved =
      (existing?.totalRemoved ?? 0) + (kind === "removal" ? -change : 0);
    const adjustmentIncrease =
      (existing?.adjustmentIncrease ?? 0) +
      (kind === "adjustment" && change > 0 ? change : 0);
    const adjustmentDecrease =
      (existing?.adjustmentDecrease ?? 0) +
      (kind === "adjustment" && change < 0 ? -change : 0);
    const openingQuantity = existing?.openingQuantity ?? previousQuantity;
    const netQuantityChange =
      totalAdded -
      totalRemoved +
      adjustmentIncrease -
      adjustmentDecrease;
    const notes = [...(existing?.notes ?? [])];
    const userIds = [...new Set([...(existing?.userIds ?? []), currentUserId])];
    const normalizedNote = note?.trim();
    if (normalizedNote) notes.push(normalizedNote);

    if (Math.abs(openingQuantity + netQuantityChange - resultingQuantity) > 1e-9) {
      throw new Error("Daily stock totals would not match the resulting quantity.");
    }

    const bounds = getBusinessDayBounds(businessDate);
    firestoreTransaction.update(inventoryRef, {
      ...itemUpdates,
      quantity: resultingQuantity,
      updatedAt: serverTimestamp(),
      lastUpdated: serverTimestamp(),
      stockAggregationDate: businessDate,
    });
    firestoreTransaction.set(dailyRecordRef, {
      inventoryItemId,
      inventoryItemName: itemUpdates?.name ?? inventoryData.name,
      date: businessDate,
      openingQuantity,
      totalAdded,
      totalRemoved,
      netQuantityChange,
      closingQuantity: resultingQuantity,
      adjustmentIncrease,
      adjustmentDecrease,
      businessDayStart: Timestamp.fromDate(bounds.start),
      businessDayEnd: Timestamp.fromDate(bounds.end),
      notes,
      userIds,
      createdAt: existing?.createdAt ?? serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    committedResult = { dailyRecordId, resultingQuantity };
  });

  return committedResult;
}

export async function applyStockChange(
  input: StockChangeInput,
): Promise<{ dailyRecordId: string; resultingQuantity: number }> {
  validateStockChange(input);
  const result = await commitStockChange(
    input.inventoryItemId,
    input.kind,
    input.quantityChange,
    input.note,
  );
  if (!result) throw new Error("A stock change was not recorded.");
  return result;
}

export async function updateInventoryQuantity(
  inventoryItemId: string,
  quantity: number,
): Promise<string | null> {
  if (!inventoryItemId.trim()) {
    throw new Error("Inventory item ID is required.");
  }
  if (!Number.isFinite(quantity) || quantity < 0) {
    throw new Error("Quantity must be a non-negative number.");
  }
  const result = await commitStockChange(
    inventoryItemId,
    "adjustment",
    undefined,
    undefined,
    quantity,
  );
  return result?.dailyRecordId ?? null;
}

export async function updateInventoryItem(
  inventoryItemId: string,
  input: InventoryItemEdit,
): Promise<void> {
  if (!inventoryItemId.trim()) {
    throw new Error("Inventory item ID is required.");
  }
  validateInventoryItemEdit(input);
  await commitStockChange(
    inventoryItemId,
    "adjustment",
    undefined,
    undefined,
    input.quantity,
    {
      name: input.name.trim(),
      category: input.category.trim(),
      unit: input.unit.trim(),
      lowThreshold: input.lowThreshold,
      active: input.active,
    },
  );
}

export async function setInventoryItemActive(
  inventoryItemId: string,
  active: boolean,
): Promise<void> {
  if (!inventoryItemId.trim()) {
    throw new Error("Inventory item ID is required.");
  }
  if (typeof active !== "boolean") {
    throw new Error("Active status must be a boolean.");
  }
  requireCurrentUserId();
  const inventoryRef = doc(db, "inventory", inventoryItemId);
  await runTransaction(db, async (firestoreTransaction) => {
    const inventorySnapshot = await firestoreTransaction.get(inventoryRef);
    if (!inventorySnapshot.exists()) {
      throw new Error(`Inventory item ${inventoryItemId} does not exist.`);
    }
    firestoreTransaction.update(inventoryRef, {
      active,
      updatedAt: serverTimestamp(),
      lastUpdated: serverTimestamp(),
    });
  });
}

export async function fetchDailyStockTransactions(
  date: string,
): Promise<DailyStockTransaction[]> {
  assertBusinessDate(date);
  requireCurrentUserId();

  const dailyQuery = query(
    collection(db, "dailyStockTransactions"),
    where("date", "==", date),
  );
  const snapshot = await getDocs(dailyQuery);
  return snapshot.docs
    .map((dailyRecord) =>
      mapDailyStockRecord(
        dailyRecord.id,
        dailyRecord.data() as Record<string, unknown>,
      ),
    )
    .sort((left, right) =>
      left.inventoryItemName.localeCompare(right.inventoryItemName),
    );
}

export async function fetchRecentDailyStockTransactions(
  startDate: string,
  endDate: string,
): Promise<DailyStockTransaction[]> {
  assertBusinessDate(startDate);
  assertBusinessDate(endDate);
  if (startDate > endDate) {
    throw new Error("The start date must not be after the end date.");
  }
  requireCurrentUserId();

  const recentQuery = query(
    collection(db, "dailyStockTransactions"),
    where("date", ">=", startDate),
    where("date", "<=", endDate),
    orderBy("date", "desc"),
  );
  const snapshot = await getDocs(recentQuery);
  return snapshot.docs
    .map((dailyRecord) =>
      mapDailyStockRecord(
        dailyRecord.id,
        dailyRecord.data() as Record<string, unknown>,
      ),
    )
    .sort(
      (left, right) =>
        right.date.localeCompare(left.date) ||
        right.updatedAt.toMillis() - left.updatedAt.toMillis() ||
        left.inventoryItemName.localeCompare(right.inventoryItemName),
    );
}

export async function fetchStockTransactions(
  inventoryItemId: string,
  pageSize = 50,
): Promise<StockTransaction[]> {
  if (!inventoryItemId.trim()) {
    throw new Error("Inventory item ID is required.");
  }
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    throw new Error("Transaction page size must be from 1 to 100.");
  }

  requireCurrentUserId();
  const inventoryRef = doc(db, "inventory", inventoryItemId);
  const inventorySnapshot = await getDoc(inventoryRef);
  if (!inventorySnapshot.exists()) {
    throw new Error(`Inventory item ${inventoryItemId} does not exist.`);
  }

  const transactionsQuery = query(
    collection(
      inventoryRef,
      "stockTransactions",
    ),
    orderBy("createdAt", "desc"),
    limit(pageSize),
  );
  const snapshot = await getDocs(transactionsQuery);

  return snapshot.docs.map((transactionDoc) => {
    const data = transactionDoc.data();
    if (
      !["addition", "removal", "adjustment"].includes(data.kind) ||
      typeof data.reason !== "string" ||
      !data.reason.trim() ||
      typeof data.quantityChange !== "number" ||
      typeof data.previousQuantity !== "number" ||
      typeof data.resultingQuantity !== "number" ||
      !Number.isFinite(data.quantityChange) ||
      !Number.isFinite(data.previousQuantity) ||
      !Number.isFinite(data.resultingQuantity) ||
      data.quantityChange === 0 ||
      data.previousQuantity < 0 ||
      data.resultingQuantity < 0 ||
      Math.abs(
        data.resultingQuantity -
          (data.previousQuantity + data.quantityChange),
      ) > 1e-9 ||
      (data.kind === "addition" && data.quantityChange < 0) ||
      (data.kind === "removal" && data.quantityChange > 0) ||
      typeof data.userId !== "string" ||
      !(data.createdAt instanceof Timestamp) ||
      !(data.updatedAt instanceof Timestamp)
    ) {
      throw new Error(
        `Stock transaction ${transactionDoc.id} has invalid data.`,
      );
    }

    return {
      id: transactionDoc.id,
      inventoryItemId,
      kind: data.kind as StockTransactionKind,
      reason: data.reason,
      quantityChange: data.quantityChange,
      previousQuantity: data.previousQuantity,
      resultingQuantity: data.resultingQuantity,
      userId: data.userId,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
    };
  });
}
