import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { db } from "../firestore";
import type {
  NewPurchaseOrder,
  NewPurchaseOrderItem,
  PurchaseOrder,
  PurchaseOrderItem,
} from "../types/dataModels";
import { requireCurrentUserId } from "./currentUser";
import {
  validatePurchaseOrder,
  validatePurchaseOrderItem,
} from "./dataValidation";

export async function fetchPurchaseOrders(): Promise<PurchaseOrder[]> {
  const userId = requireCurrentUserId();
  const purchaseOrdersQuery = query(
    collection(db, "purchaseOrders"),
    where("uid", "==", userId),
  );
  const snapshot = await getDocs(purchaseOrdersQuery);

  return snapshot.docs.map((orderDoc) => {
    const data = orderDoc.data();
    if (
      data.uid !== userId ||
      typeof data.supplierId !== "string" ||
      typeof data.supplierNameSnapshot !== "string" ||
      typeof data.createdByUserId !== "string" ||
      !["draft", "submitted", "partially_received", "received", "cancelled"].includes(
        data.status,
      ) ||
      !(data.createdAt instanceof Timestamp) ||
      !(data.updatedAt instanceof Timestamp)
    ) {
      throw new Error(`Purchase order ${orderDoc.id} has invalid data.`);
    }

    return {
      id: orderDoc.id,
      uid: userId,
      supplierId: data.supplierId,
      supplierNameSnapshot: data.supplierNameSnapshot,
      status: data.status,
      createdByUserId: data.createdByUserId,
      ...(data.expectedAt instanceof Timestamp
        ? { expectedAt: data.expectedAt }
        : {}),
      ...(data.receivedAt instanceof Timestamp
        ? { receivedAt: data.receivedAt }
        : {}),
      ...(typeof data.notes === "string" ? { notes: data.notes } : {}),
      ...(typeof data.currency === "string"
        ? { currency: data.currency }
        : {}),
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
    } as PurchaseOrder;
  }).sort((left, right) => right.createdAt.toMillis() - left.createdAt.toMillis());
}

export async function addPurchaseOrder(
  input: NewPurchaseOrder,
): Promise<string> {
  validatePurchaseOrder(input);
  const userId = requireCurrentUserId();
  const supplierRef = doc(db, "suppliers", input.supplierId);
  const orderRef = doc(collection(db, "purchaseOrders"));

  await runTransaction(db, async (transaction) => {
    const supplierSnapshot = await transaction.get(supplierRef);
    if (!supplierSnapshot.exists()) {
      throw new Error(`Supplier ${input.supplierId} does not exist.`);
    }
    if (supplierSnapshot.data().uid !== userId) {
      throw new Error("Supplier does not belong to the signed-in user.");
    }
    const supplierName = supplierSnapshot.data().name;
    if (typeof supplierName !== "string" || !supplierName.trim()) {
      throw new Error(`Supplier ${input.supplierId} has no valid name.`);
    }
    if (supplierSnapshot.data().active === false) {
      throw new Error("Cannot create a purchase order for an inactive supplier.");
    }

    transaction.set(orderRef, {
      uid: userId,
      supplierId: input.supplierId,
      supplierNameSnapshot: supplierName,
      status: "draft",
      createdByUserId: userId,
      ...(input.expectedAt ? { expectedAt: input.expectedAt } : {}),
      ...(input.notes ? { notes: input.notes.trim() } : {}),
      ...(input.currency ? { currency: input.currency } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  return orderRef.id;
}

export async function fetchPurchaseOrderItems(
  purchaseOrderId: string,
): Promise<PurchaseOrderItem[]> {
  if (!purchaseOrderId.trim()) {
    throw new Error("Purchase order ID is required.");
  }
  const userId = requireCurrentUserId();
  const orderRef = doc(db, "purchaseOrders", purchaseOrderId);
  const orderSnapshot = await getDoc(orderRef);
  if (!orderSnapshot.exists() || orderSnapshot.data().uid !== userId) {
    throw new Error("Purchase order was not found for the signed-in user.");
  }
  const itemsQuery = query(
    collection(orderRef, "items"),
    orderBy("createdAt"),
  );
  const snapshot = await getDocs(itemsQuery);

  return snapshot.docs.map((itemDoc) => {
    const data = itemDoc.data();
    if (
      typeof data.inventoryItemId !== "string" ||
      typeof data.createdByUserId !== "string" ||
      typeof data.itemNameSnapshot !== "string" ||
      typeof data.unit !== "string" ||
      typeof data.quantityOrdered !== "number" ||
      typeof data.quantityReceived !== "number" ||
      typeof data.unitCost !== "number" ||
      !Number.isFinite(data.quantityOrdered) ||
      !Number.isFinite(data.quantityReceived) ||
      !Number.isFinite(data.unitCost) ||
      data.quantityOrdered <= 0 ||
      data.quantityReceived < 0 ||
      data.quantityReceived > data.quantityOrdered ||
      data.unitCost < 0 ||
      !(data.createdAt instanceof Timestamp) ||
      !(data.updatedAt instanceof Timestamp)
    ) {
      throw new Error(`Purchase order item ${itemDoc.id} has invalid data.`);
    }

    return {
      id: itemDoc.id,
      purchaseOrderId,
      inventoryItemId: data.inventoryItemId,
      createdByUserId: data.createdByUserId,
      itemNameSnapshot: data.itemNameSnapshot,
      ...(typeof data.skuSnapshot === "string"
        ? { skuSnapshot: data.skuSnapshot }
        : {}),
      unit: data.unit,
      quantityOrdered: data.quantityOrdered,
      quantityReceived: data.quantityReceived,
      unitCost: data.unitCost,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
    };
  });
}

export async function addPurchaseOrderItem(
  purchaseOrderId: string,
  input: NewPurchaseOrderItem,
): Promise<string> {
  if (!purchaseOrderId.trim()) {
    throw new Error("Purchase order ID is required.");
  }
  validatePurchaseOrderItem(input);
  const orderRef = doc(db, "purchaseOrders", purchaseOrderId);
  const inventoryRef = doc(db, "inventory", input.inventoryItemId);
  const itemRef = doc(collection(orderRef, "items"));
  const createdByUserId = requireCurrentUserId();

  await runTransaction(db, async (transaction) => {
    const orderSnapshot = await transaction.get(orderRef);
    const inventorySnapshot = await transaction.get(inventoryRef);
    if (!orderSnapshot.exists()) {
      throw new Error(`Purchase order ${purchaseOrderId} does not exist.`);
    }
    if (orderSnapshot.data().uid !== createdByUserId) {
      throw new Error("Purchase order does not belong to the signed-in user.");
    }
    if (orderSnapshot.data().status !== "draft") {
      throw new Error("Purchase order items can only be added to draft orders.");
    }
    if (!inventorySnapshot.exists()) {
      throw new Error(`Inventory item ${input.inventoryItemId} does not exist.`);
    }
    const inventoryData = inventorySnapshot.data();
    if (inventoryData.uid !== createdByUserId) {
      throw new Error("Inventory item does not belong to the signed-in user.");
    }
    if (
      typeof inventoryData.name !== "string" ||
      typeof inventoryData.unit !== "string"
    ) {
      throw new Error(`Inventory item ${input.inventoryItemId} has invalid data.`);
    }

    transaction.set(itemRef, {
      inventoryItemId: input.inventoryItemId,
      createdByUserId,
      itemNameSnapshot: inventoryData.name,
      ...(typeof inventoryData.sku === "string"
        ? { skuSnapshot: inventoryData.sku }
        : {}),
      unit: inventoryData.unit,
      quantityOrdered: input.quantityOrdered,
      quantityReceived: 0,
      unitCost: input.unitCost,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    transaction.update(orderRef, { updatedAt: serverTimestamp() });
  });

  return itemRef.id;
}
