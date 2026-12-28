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
} from "firebase/firestore";
import { db } from "../firestore";
import type {
  StockChangeInput,
  StockTransaction,
  StockTransactionKind,
} from "../types/dataModels";
import { requireCurrentUserId } from "./currentUser";
import { validateStockChange } from "./dataValidation";
import { readInventoryQuantity } from "./inventoryService";

async function commitStockChange(
  inventoryItemId: string,
  kind: StockTransactionKind,
  reason: string,
  quantityChange: number | undefined,
  targetQuantity?: number,
): Promise<string | null> {
  const userId = requireCurrentUserId();
  const inventoryRef = doc(db, "inventory", inventoryItemId);
  const transactionRef = doc(
    collection(inventoryRef, "stockTransactions"),
  );

  await runTransaction(db, async (firestoreTransaction) => {
    const inventorySnapshot = await firestoreTransaction.get(inventoryRef);
    if (!inventorySnapshot.exists()) {
      throw new Error(`Inventory item ${inventoryItemId} does not exist.`);
    }

    const previousQuantity = readInventoryQuantity(
      inventoryItemId,
      inventorySnapshot.data() as Record<string, unknown>,
    );
    const change =
      targetQuantity === undefined
        ? quantityChange
        : targetQuantity - previousQuantity;
    if (change === undefined) {
      throw new Error("A stock quantity change is required.");
    }
    if (change === 0) return;

    const resultingQuantity = previousQuantity + change;
    if (!Number.isFinite(resultingQuantity) || resultingQuantity < 0) {
      throw new Error("Stock removal cannot make inventory negative.");
    }

    firestoreTransaction.update(inventoryRef, {
      quantity: resultingQuantity,
      updatedAt: serverTimestamp(),
      lastUpdated: serverTimestamp(),
    });
    firestoreTransaction.set(transactionRef, {
      kind,
      reason,
      quantityChange: change,
      previousQuantity,
      resultingQuantity,
      userId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  return transactionRef.id;
}

export async function applyStockChange(
  input: StockChangeInput,
): Promise<string> {
  validateStockChange(input);
  const transactionId = await commitStockChange(
    input.inventoryItemId,
    input.kind,
    input.reason.trim(),
    input.quantityChange,
  );
  if (!transactionId) {
    throw new Error("A stock transaction was not created.");
  }
  return transactionId;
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
  return commitStockChange(
    inventoryItemId,
    "adjustment",
    "Manual quantity adjustment",
    undefined,
    quantity,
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
