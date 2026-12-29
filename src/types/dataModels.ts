import type { Timestamp } from "firebase/firestore";

export type EntityId = string;
export type UnitOfMeasure = string;

export interface Timestamped {
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface UserProfile extends Timestamped {
  id: EntityId;
  email?: string;
  displayName?: string;
}

export interface InventoryItem {
  id: EntityId;
  uid?: EntityId;
  name: string;
  sku?: string;
  description?: string;
  category: string;
  categoryId?: EntityId;
  quantity: number;
  unit: UnitOfMeasure;
  costPerUnit?: number;
  sellingPrice?: number;
  currency?: string;
  lowThreshold: number;
  supplierId?: EntityId;
  active?: boolean;
  createdByUserId?: EntityId;
  createdAt?: Timestamp | number;
  updatedAt?: Timestamp;
  lastUpdated?: Timestamp | number;
  CreatedAt?: Timestamp | number;
}

export interface NewInventoryItem {
  name: string;
  sku?: string;
  description?: string;
  category: string;
  categoryId?: EntityId;
  quantity: number;
  unit: UnitOfMeasure;
  costPerUnit?: number;
  sellingPrice?: number;
  currency?: string;
  lowThreshold: number;
  supplierId?: EntityId;
  active?: boolean;
}

export type InventoryItemEdit = Pick<
  NewInventoryItem,
  "name" | "category" | "quantity" | "unit" | "lowThreshold"
> & {
  active: boolean;
};

export interface InventoryCategory {
  id: EntityId;
  uid?: EntityId;
  name: string;
  description?: string;
  active?: boolean;
  createdByUserId?: EntityId;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type Category = InventoryCategory;

export type NewInventoryCategory = Pick<InventoryCategory, "name"> &
  Partial<Pick<InventoryCategory, "description" | "active">>;

export interface Supplier extends Timestamped {
  id: EntityId;
  uid: EntityId;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  notes?: string;
  leadTimeDays?: number;
  active: boolean;
  createdByUserId: EntityId;
}

export type NewSupplier = Pick<Supplier, "name"> &
  Partial<
    Pick<
      Supplier,
      "email" | "phone" | "address" | "notes" | "leadTimeDays" | "active"
    >
  >;

export type StockTransactionKind = "addition" | "removal" | "adjustment";

export interface StockTransaction extends Timestamped {
  id: EntityId;
  inventoryItemId: EntityId;
  kind: StockTransactionKind;
  reason: string;
  quantityChange: number;
  previousQuantity: number;
  resultingQuantity: number;
  userId: EntityId;
}

export interface DailyStockTransaction extends Timestamped {
  id: EntityId;
  inventoryItemId: EntityId;
  inventoryItemName: string;
  date: string;
  openingQuantity: number;
  totalAdded: number;
  totalRemoved: number;
  netQuantityChange: number;
  closingQuantity: number;
  adjustmentIncrease: number;
  adjustmentDecrease: number;
  businessDayStart: Timestamp;
  businessDayEnd: Timestamp;
  notes: string[];
  userIds: string[];
}

export interface StockChangeInput {
  inventoryItemId: EntityId;
  kind: StockTransactionKind;
  quantityChange: number;
  note?: string;
}

export type PurchaseOrderStatus =
  | "draft"
  | "submitted"
  | "partially_received"
  | "received"
  | "cancelled";

export interface PurchaseOrder extends Timestamped {
  id: EntityId;
  uid: EntityId;
  supplierId: EntityId;
  supplierNameSnapshot: string;
  status: PurchaseOrderStatus;
  createdByUserId: EntityId;
  expectedAt?: Timestamp;
  receivedAt?: Timestamp;
  notes?: string;
  currency?: string;
}

export interface NewPurchaseOrder {
  supplierId: EntityId;
  expectedAt?: Timestamp;
  notes?: string;
  currency?: string;
}

export interface PurchaseOrderItem extends Timestamped {
  id: EntityId;
  /** Derived from the parent path: purchaseOrders/{purchaseOrderId}/items/{id}. */
  purchaseOrderId: EntityId;
  inventoryItemId: EntityId;
  createdByUserId: EntityId;
  itemNameSnapshot: string;
  skuSnapshot?: string;
  unit: UnitOfMeasure;
  quantityOrdered: number;
  quantityReceived: number;
  unitCost: number;
}

export interface NewPurchaseOrderItem {
  inventoryItemId: EntityId;
  quantityOrdered: number;
  unitCost: number;
}
