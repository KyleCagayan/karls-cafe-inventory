import type {
  NewInventoryCategory,
  NewInventoryItem,
  NewPurchaseOrder,
  NewPurchaseOrderItem,
  NewSupplier,
  StockChangeInput,
  UserProfileInput,
  UserRole,
} from "../types/dataModels";

const userRoles: readonly UserRole[] = ["owner", "manager", "staff"];
const stockKinds = ["addition", "removal", "adjustment"] as const;

export function requireText(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${field} is required.`);
  }
  return value.trim();
}

export function requireNonNegativeNumber(
  value: unknown,
  field: string,
): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new Error(`${field} must be a non-negative number.`);
  }
  return value;
}

export function validateUserProfileInput(input: UserProfileInput): void {
  if (input.email !== undefined) requireText(input.email, "Email");
  if (input.displayName !== undefined) {
    requireText(input.displayName, "Display name");
  }
}

export function validateUserRole(role: unknown): asserts role is UserRole {
  if (
    typeof role !== "string" ||
    !userRoles.some((supportedRole) => supportedRole === role)
  ) {
    throw new Error("User role is not supported.");
  }
}

export function validateInventoryItem(input: NewInventoryItem): void {
  requireText(input.name, "Item name");
  requireText(input.category, "Category");
  requireText(input.unit, "Unit");
  requireNonNegativeNumber(input.quantity, "Quantity");
  requireNonNegativeNumber(input.lowThreshold, "Minimum stock threshold");

  if (input.sku !== undefined) {
    const sku = requireText(input.sku, "SKU");
    if (sku.length > 64 || !/^[A-Za-z0-9._/-]+$/.test(sku)) {
      throw new Error("SKU must be at most 64 characters and use letters, numbers, '.', '_', '/' or '-'.");
    }
  }
  if (input.description !== undefined && input.description.length > 2000) {
    throw new Error("Description must be 2000 characters or fewer.");
  }
  if (input.costPerUnit !== undefined) {
    requireNonNegativeNumber(input.costPerUnit, "Cost per unit");
  }
  if (input.sellingPrice !== undefined) {
    requireNonNegativeNumber(input.sellingPrice, "Selling price");
  }
  if (
    input.currency !== undefined &&
    !/^[A-Z]{3}$/.test(input.currency)
  ) {
    throw new Error("Currency must be a three-letter uppercase code.");
  }
  if (input.supplierId !== undefined) {
    requireText(input.supplierId, "Supplier ID");
  }
  if (input.categoryId !== undefined) {
    requireText(input.categoryId, "Category ID");
  }
  if (input.active !== undefined && typeof input.active !== "boolean") {
    throw new Error("Active status must be a boolean.");
  }
}

export function validateCategory(input: NewInventoryCategory): void {
  requireText(input.name, "Category name");
  if (input.description !== undefined && input.description.length > 1000) {
    throw new Error("Category description must be 1000 characters or fewer.");
  }
  if (input.active !== undefined && typeof input.active !== "boolean") {
    throw new Error("Category active status must be a boolean.");
  }
}

export function validateSupplier(input: NewSupplier): void {
  requireText(input.name, "Supplier name");
  if (input.email !== undefined) {
    const email = requireText(input.email, "Supplier email");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Supplier email must be a valid email address.");
    }
  }
  if (input.phone !== undefined) requireText(input.phone, "Supplier phone");
  if (input.address !== undefined) requireText(input.address, "Supplier address");
  if (input.notes !== undefined && input.notes.length > 2000) {
    throw new Error("Supplier notes must be 2000 characters or fewer.");
  }
  if (input.leadTimeDays !== undefined) {
    const days = requireNonNegativeNumber(input.leadTimeDays, "Lead time");
    if (!Number.isInteger(days)) {
      throw new Error("Lead time must be a whole number of days.");
    }
    if (input.active !== undefined && typeof input.active !== "boolean") {
      throw new Error("Supplier active status must be a boolean.");
    }
  }
}

export function validateStockChange(input: StockChangeInput): void {
  requireText(input.inventoryItemId, "Inventory item ID");
  const reason = requireText(input.reason, "Transaction reason");
  if (reason.length > 500) {
    throw new Error("Transaction reason must be 500 characters or fewer.");
  }
  if (!stockKinds.includes(input.kind)) {
    throw new Error("Stock transaction type is not supported.");
  }
  if (typeof input.quantityChange !== "number" || !Number.isFinite(input.quantityChange) || input.quantityChange === 0) {
    throw new Error("Quantity change must be a non-zero finite number.");
  }
  if (input.kind === "addition" && input.quantityChange < 0) {
    throw new Error("Stock additions must have a positive quantity change.");
  }
  if (input.kind === "removal" && input.quantityChange > 0) {
    throw new Error("Stock removals must have a negative quantity change.");
  }
}

export function validatePurchaseOrder(input: NewPurchaseOrder): void {
  requireText(input.supplierId, "Supplier ID");
  if (input.notes !== undefined && input.notes.length > 4000) {
    throw new Error("Purchase order notes must be 4000 characters or fewer.");
  }
  if (
    input.currency !== undefined &&
    !/^[A-Z]{3}$/.test(input.currency)
  ) {
    throw new Error("Currency must be a three-letter uppercase code.");
  }
}

export function validatePurchaseOrderItem(
  input: NewPurchaseOrderItem,
): void {
  requireText(input.inventoryItemId, "Inventory item ID");
  const ordered = requireNonNegativeNumber(
    input.quantityOrdered,
    "Ordered quantity",
  );
  if (ordered === 0) {
    throw new Error("Ordered quantity must be greater than zero.");
  }
  requireNonNegativeNumber(input.unitCost, "Unit cost");
}
