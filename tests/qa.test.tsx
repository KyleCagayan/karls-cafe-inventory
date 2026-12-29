import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  browserLocalPersistence,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  initializeAuth,
  signOut,
} from "firebase/auth";
import {
  deleteField,
  doc,
  getDoc,
  updateDoc,
} from "firebase/firestore";
import { deleteApp, initializeApp, type FirebaseOptions } from "firebase/app";
import { connectFirestoreEmulator } from "firebase/firestore";
import { afterEach, describe, expect, it } from "vitest";
import AuthGate from "../src/components/AuthGate";
import { auth, db } from "../src/firestore";
import {
  calculateDashboardAnalytics,
  DASHBOARD_HISTORY_DAYS,
} from "../src/services/dashboardAnalytics";
import {
  getBusinessDate,
  getBusinessDayBounds,
} from "../src/services/businessCalendar";
import {
  validateInventoryItem,
  validateInventoryItemEdit,
  validatePurchaseOrder,
  validatePurchaseOrderItem,
  validateStockChange,
  validateSupplier,
} from "../src/services/dataValidation";
import {
  createDefaultInventoryFilters,
  createDefaultDailyTransactionFilters,
  filterAndSortInventory,
  filterDailyTransactions,
} from "../src/services/inventoryDiscovery";
import {
  addInventoryItem,
  fetchInventory,
} from "../src/services/inventoryService";
import {
  addPurchaseOrder,
  addPurchaseOrderItem,
  fetchPurchaseOrderItems,
  fetchPurchaseOrders,
} from "../src/services/purchaseOrderService";
import {
  fetchSuppliers,
  addSupplier,
} from "../src/services/supplierService";
import { addCategory } from "../src/services/categoryService";
import {
  applyStockChange,
  fetchDailyStockTransactions,
  fetchStockTransactions,
  setInventoryItemActive,
  updateInventoryItem,
} from "../src/services/stockTransactionService";
import {
  ensureCurrentUserProfile,
  fetchUserProfile,
} from "../src/services/userService";
import type {
  DailyStockTransaction,
  InventoryItem,
  NewInventoryItem,
} from "../src/types/dataModels";

const projectId = "demo-kcim-qa";
const testFirebaseConfig: FirebaseOptions = {
  apiKey: "demo-api-key",
  authDomain: `${projectId}.firebaseapp.com`,
  projectId,
  appId: "1:1234567890:web:qa",
};
const emulatorsAvailable =
  process.env.FIRESTORE_EMULATOR_HOST !== undefined &&
  process.env.FIREBASE_AUTH_EMULATOR_HOST !== undefined;

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

function createItemInput(
  overrides: Partial<NewInventoryItem> = {},
): NewInventoryItem {
  return {
    name: "QA inventory item",
    category: "QA",
    quantity: 0,
    unit: "pcs",
    lowThreshold: 2,
    ...overrides,
  };
}

async function createSignedInUser() {
  const email = `qa-${crypto.randomUUID()}@example.test`;
  const credential = await createUserWithEmailAndPassword(
    auth,
    email,
    "Test-password-123!",
  );
  return { user: credential.user, email };
}

function makeDailyRecord(
  overrides: Partial<DailyStockTransaction> = {},
): DailyStockTransaction {
  const now = new Date("2026-12-28T15:00:00Z");
  return {
    id: "2026-12-28__beans",
    inventoryItemId: "beans",
    inventoryItemName: "Coffee beans",
    date: "2026-12-28",
    openingQuantity: 10,
    totalAdded: 4,
    totalRemoved: 2,
    netQuantityChange: 2,
    closingQuantity: 12,
    adjustmentIncrease: 0,
    adjustmentDecrease: 0,
    businessDayStart: (awaitTimestamp(now)),
    businessDayEnd: (awaitTimestamp(new Date("2026-12-29T15:00:00Z"))),
    createdAt: awaitTimestamp(now),
    updatedAt: awaitTimestamp(now),
    notes: [],
    userIds: ["user-1"],
    ...overrides,
  };
}

function awaitTimestamp(value: Date) {
  return {
    toMillis: () => value.getTime(),
    toDate: () => value,
  } as DailyStockTransaction["createdAt"];
}

describe("pure validation and calculation checks", () => {
  it("rejects missing and invalid inventory, supplier, stock, and order fields", () => {
    expect(() => validateInventoryItem(createItemInput({ name: " " }))).toThrow(
      /Item name is required/,
    );
    expect(() =>
      validateInventoryItem(createItemInput({ quantity: -1 })),
    ).toThrow(/non-negative/);
    expect(() =>
      validateInventoryItemEdit({
        name: "Edited item",
        category: "QA",
        quantity: 1.5,
        unit: "pcs",
        lowThreshold: 2,
        active: true,
      }),
    ).toThrow(/integer/);
    expect(() =>
      validateInventoryItemEdit({
        name: "Edited item",
        category: "QA",
        quantity: 1,
        unit: "pcs",
        lowThreshold: -1,
        active: true,
      }),
    ).toThrow(/non-negative/);
    expect(() => validateSupplier({ name: " " })).toThrow(
      /Supplier name is required/,
    );
    expect(() =>
      validateSupplier({ name: "Valid supplier", active: "false" } as never),
    ).toThrow(/active status must be a boolean/i);
    expect(() =>
      validateStockChange({
        inventoryItemId: "beans",
        kind: "removal",
        quantityChange: 1,
      }),
    ).toThrow(/negative quantity change/);
    expect(() =>
      validateStockChange({
        inventoryItemId: "beans",
        kind: "adjustment",
        quantityChange: 0,
      }),
    ).toThrow(/non-zero/);
    expect(() => validatePurchaseOrder({ supplierId: "" })).toThrow(
      /Supplier ID is required/,
    );
    expect(() =>
      validatePurchaseOrderItem({
        inventoryItemId: "beans",
        quantityOrdered: -1,
        unitCost: 2,
      }),
    ).toThrow(/non-negative/);
  });

  it("continues to allow duplicate SKUs because uniqueness is not defined", () => {
    expect(() =>
      validateInventoryItem(
        createItemInput({ sku: "COFFEE-01" }),
      ),
    ).not.toThrow();
    expect(() =>
      validateInventoryItem(
        createItemInput({ sku: "COFFEE-01" }),
      ),
    ).not.toThrow();
  });

  it("handles cafe-local dates across daylight-saving transitions", () => {
    const springDay = getBusinessDayBounds("2026-03-08");
    const fallDay = getBusinessDayBounds("2026-11-01");
    expect(springDay.end.getTime() - springDay.start.getTime()).toBe(
      23 * 60 * 60 * 1000,
    );
    expect(fallDay.end.getTime() - fallDay.start.getTime()).toBe(
      25 * 60 * 60 * 1000,
    );
    expect(getBusinessDate(new Date("2026-12-29T04:30:00Z"))).toBe(
      "2026-12-28",
    );
  });

  it("calculates empty and populated dashboard metrics from supplied records", () => {
    const inventory: InventoryItem[] = [
      {
        id: "beans",
        name: "Coffee beans",
        category: "Coffee",
        quantity: 12,
        unit: "kg",
        lowThreshold: 15,
        costPerUnit: 8,
        currency: "USD",
        active: true,
      },
      {
        id: "milk",
        name: "Milk",
        category: "Dairy",
        quantity: 0,
        unit: "L",
        lowThreshold: 4,
        active: false,
      },
    ];
    const record = makeDailyRecord();
    const result = calculateDashboardAnalytics(
      inventory,
      [record],
      "2026-12-28",
    );

    expect(result.totalItems).toBe(2);
    expect(result.totalQuantity).toBe(12);
    expect(result.lowStockItems.map(({ id }) => id)).toEqual(["beans"]);
    expect(result.outOfStockItems).toBe(1);
    expect(result.unpricedItems).toBe(1);
    expect(result.valuationByCurrency).toEqual([
      { currency: "USD", amount: 96 },
    ]);
    expect(result.stockMovement).toHaveLength(DASHBOARD_HISTORY_DAYS);
    expect(result.stockMovement.at(-1)).toEqual({
      date: "2026-12-28",
      increases: 4,
      decreases: 2,
    });

    const empty = calculateDashboardAnalytics([], [], "2026-12-28");
    expect(empty.totalItems).toBe(0);
    expect(empty.totalQuantity).toBe(0);
    expect(empty.outOfStockItems).toBe(0);
    expect(empty.valuationByCurrency).toEqual([]);
  });

  it("searches, combines filters, and sorts inventory consistently", () => {
    const items: InventoryItem[] = [
      {
        id: "bread",
        name: "Sourdough",
        sku: "BR-01",
        category: "Bread",
        quantity: 0,
        unit: "loaf",
        lowThreshold: 2,
        supplierId: "supplier-a",
        costPerUnit: 3,
        lastUpdated: 30,
      },
      {
        id: "milk",
        name: "Whole Milk",
        sku: "ML-02",
        category: "Dairy",
        quantity: 2,
        unit: "L",
        lowThreshold: 3,
        supplierId: "supplier-b",
        active: false,
        costPerUnit: 2,
        lastUpdated: 20,
      },
      {
        id: "beans",
        name: "Espresso Beans",
        sku: "CO-03",
        category: "Coffee",
        quantity: 10,
        unit: "kg",
        lowThreshold: 3,
        supplierId: "supplier-a",
        lastUpdated: 10,
      },
    ];
    const defaults = createDefaultInventoryFilters();
    const findIds = (changes: Partial<typeof defaults>) =>
      filterAndSortInventory(items, { ...defaults, ...changes }).map(
        ({ id }) => id,
      );

    expect(findIds({ search: "co-03" })).toEqual(["beans"]);
    expect(findIds({ search: "sourdough" })).toEqual(["bread"]);
    expect(findIds({ search: "dairy" })).toEqual(["milk"]);
    expect(findIds({ stockStatus: "out" })).toEqual(["bread"]);
    expect(findIds({ stockStatus: "low" })).toEqual(["milk"]);
    expect(findIds({ stockStatus: "in" })).toEqual(["beans"]);
    expect(findIds({ activeStatus: "inactive" })).toEqual(["milk"]);
    expect(
      findIds({
        category: "Dairy",
        stockStatus: "low",
        activeStatus: "inactive",
      }),
    ).toEqual(["milk"]);
    expect(findIds({ sortBy: "quantity" })).toEqual([
      "bread",
      "milk",
      "beans",
    ]);
    expect(
      findIds({ sortBy: "quantity", sortDirection: "desc" }),
    ).toEqual(["beans", "milk", "bread"]);
    expect(
      findIds({ sortBy: "cost", sortDirection: "desc" }),
    ).toEqual(["bread", "milk", "beans"]);
    expect(findIds({ sortBy: "lastUpdated" })).toEqual([
      "beans",
      "milk",
      "bread",
    ]);
    expect(findIds({})).toHaveLength(items.length);
  });

  it("filters daily aggregates by date, operation, item, and contributor", () => {
    const records = [
      makeDailyRecord({
        date: "2026-12-27",
        inventoryItemId: "bread",
        inventoryItemName: "Sourdough",
        id: "2026-12-27__bread",
        totalAdded: 0,
        totalRemoved: 2,
        netQuantityChange: -2,
        closingQuantity: 8,
        userIds: ["user-2"],
      }),
      makeDailyRecord({
        date: "2026-12-28",
        inventoryItemId: "milk",
        inventoryItemName: "Milk",
        id: "2026-12-28__milk",
        totalAdded: 3,
        totalRemoved: 0,
        netQuantityChange: 3,
        closingQuantity: 13,
        userIds: ["user-1"],
      }),
    ];
    const filters = {
      ...createDefaultDailyTransactionFilters("2026-12-27"),
      dateTo: "2026-12-28",
      kind: "removal" as const,
      inventoryItemId: "bread",
      userId: "user-2",
    };

    expect(filterDailyTransactions(records, filters).map(({ id }) => id)).toEqual([
      "2026-12-27__bread",
    ]);
    expect(
      filterDailyTransactions(records, {
        ...filters,
        dateFrom: "2026-12-28",
        dateTo: "2026-12-28",
      }),
    ).toEqual([]);
  });
});

describe.skipIf(!emulatorsAvailable)("Firebase emulator integration", () => {
  it("protects the dashboard, logs in/out, and creates the signed-in profile", async () => {
    const newUser = await createSignedInUser();
    await signOut(auth);

    render(<AuthGate />);
    expect(
      await screen.findByRole("heading", { name: "Welcome to Karl's Cafe" }),
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: newUser.email },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "Test-password-123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByRole("heading", { name: "Inventory dashboard" }),
    ).toBeTruthy();
    await waitFor(async () => {
      expect(await fetchUserProfile(newUser.user.uid)).toMatchObject({
        id: newUser.user.uid,
        email: newUser.email,
      });
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(
      await screen.findByRole("heading", { name: "Welcome to Karl's Cafe" }),
    ).toBeTruthy();
  });

  it("restores a locally persistent Firebase Auth session after app reinitialization", async () => {
    const appName = `persistence-${crypto.randomUUID()}`;
    let activeApp = initializeApp(testFirebaseConfig, appName);
    try {
      const firstAuth = initializeAuth(activeApp, {
        persistence: [browserLocalPersistence],
      });
      connectAuthEmulator(firstAuth, "http://127.0.0.1:9099", {
        disableWarnings: true,
      });
      const created = await createUserWithEmailAndPassword(
        firstAuth,
        `persist-${crypto.randomUUID()}@example.test`,
        "Test-password-123!",
      );
      await firstAuth.authStateReady();

      await deleteApp(activeApp);
      activeApp = initializeApp(testFirebaseConfig, appName);
      const reloadedAuth = initializeAuth(activeApp, {
        persistence: [browserLocalPersistence],
      });
      connectAuthEmulator(reloadedAuth, "http://127.0.0.1:9099", {
        disableWarnings: true,
      });
      await reloadedAuth.authStateReady();
      expect(reloadedAuth.currentUser?.uid).toBe(created.user.uid);
      await signOut(reloadedAuth);
    } finally {
      await deleteApp(activeApp);
    }
  });

  it("denies anonymous and cross-user profile access while allowing shared inventory reads", async () => {
    const owner = await createSignedInUser();
    const profile = await ensureCurrentUserProfile(owner.user.uid);
    const inventoryId = await addInventoryItem(createItemInput());

    const anonymousApp = initializeApp(
      {
        apiKey: "demo-api-key",
        authDomain: `${projectId}.firebaseapp.com`,
        projectId,
        appId: `anonymous-${crypto.randomUUID()}`,
      },
      `anonymous-${crypto.randomUUID()}`,
    );
    const { getFirestore } = await import("firebase/firestore");
    const anonymousDb = getFirestore(anonymousApp);
    connectFirestoreEmulator(anonymousDb, "127.0.0.1", 8080);
    await expect(
      getDoc(doc(anonymousDb, "inventory", inventoryId)),
    ).rejects.toMatchObject({ code: "permission-denied" });
    await deleteApp(anonymousApp);

    await signOut(auth);
    await createSignedInUser();
    await expect(
      getDoc(doc(db, "users", profile.id)),
    ).rejects.toMatchObject({ code: "permission-denied" });
    await expect(fetchUserProfile(profile.id)).rejects.toThrow(
      /Only the signed-in user's profile/,
    );
    expect(await fetchInventory()).toHaveLength(1);
  });

  it("returns an empty inventory and supports create/read including duplicate SKUs", async () => {
    await createSignedInUser();
    expect(await fetchInventory()).toEqual([]);

    await addInventoryItem(createItemInput({ sku: "DUP-01" }));
    await addInventoryItem(
      createItemInput({ name: "Second item", sku: "DUP-01" }),
    );
    const loaded = await fetchInventory();
    expect(loaded).toHaveLength(2);
    expect(loaded.map(({ sku }) => sku)).toEqual(["DUP-01", "DUP-01"]);
  });

  it("creates positive opening stock linked to a legacy category without active", async () => {
    await createSignedInUser();
    const categoryId = await addCategory("QA category");
    await updateDoc(doc(db, "categories", categoryId), {
      active: deleteField(),
    });

    const itemId = await addInventoryItem(
      createItemInput({
        name: "QA item with category",
        category: "QA category",
        categoryId,
        quantity: 2,
      }),
    );

    expect((await fetchInventory()).find(({ id }) => id === itemId)).toMatchObject({
      category: "QA category",
      categoryId,
      quantity: 2,
    });
  });

  it("edits an inventory item without changing its ID and records quantity adjustments", async () => {
    await createSignedInUser();
    const itemId = await addInventoryItem(
      createItemInput({ name: "Original item", quantity: 3 }),
    );
    const originalSnapshot = await getDoc(doc(db, "inventory", itemId));
    const originalLastUpdated = originalSnapshot.data()?.lastUpdated;

    await updateInventoryItem(itemId, {
      name: "Updated item",
      category: "Updated category",
      quantity: 5,
      unit: "kg",
      lowThreshold: 4,
      active: false,
    });

    const updatedSnapshot = await getDoc(doc(db, "inventory", itemId));
    expect(updatedSnapshot.exists()).toBe(true);
    expect(updatedSnapshot.data()).toMatchObject({
      name: "Updated item",
      category: "Updated category",
      quantity: 5,
      unit: "kg",
      lowThreshold: 4,
      active: false,
    });
    expect(updatedSnapshot.data()?.lastUpdated?.toMillis()).toBeGreaterThanOrEqual(
      originalLastUpdated.toMillis(),
    );
    expect(await fetchInventory()).toHaveLength(1);
    expect(await fetchDailyStockTransactions(getBusinessDate())).toMatchObject([
      {
        inventoryItemId: itemId,
        inventoryItemName: "Updated item",
        adjustmentIncrease: 2,
        closingQuantity: 5,
      },
    ]);
  });

  it("deactivates and reactivates an item without changing its quantity", async () => {
    await createSignedInUser();
    const itemId = await addInventoryItem(
      createItemInput({ name: "Toggle status item", quantity: 3 }),
    );

    await setInventoryItemActive(itemId, false);
    expect((await fetchInventory()).find(({ id }) => id === itemId)).toMatchObject({
      active: false,
      quantity: 3,
    });

    await setInventoryItemActive(itemId, true);
    expect((await fetchInventory()).find(({ id }) => id === itemId)).toMatchObject({
      active: true,
      quantity: 3,
    });
  });

  it("rejects missing suppliers and allows inactive items to be discovered", async () => {
    await createSignedInUser();
    await expect(
      addInventoryItem(createItemInput({ supplierId: "missing-supplier" })),
    ).rejects.toThrow(/does not exist/);

    const archivedId = await addInventoryItem(
      createItemInput({ name: "Archived item", active: false }),
    );
    const loaded = await fetchInventory();
    expect(loaded.find(({ id }) => id === archivedId)?.active).toBe(false);
    expect(
      filterAndSortInventory(loaded, {
        ...createDefaultInventoryFilters(),
        activeStatus: "inactive",
      }),
    ).toHaveLength(1);
  });

  it("aggregates additions, removals, adjustments, and contributors in one daily record", async () => {
    const user = await createSignedInUser();
    const itemId = await addInventoryItem(
      createItemInput({ name: "Opening stock", quantity: 4 }),
    );

    await applyStockChange({
      inventoryItemId: itemId,
      kind: "addition",
      quantityChange: 3,
      note: "delivery",
    });
    await applyStockChange({
      inventoryItemId: itemId,
      kind: "removal",
      quantityChange: -2,
    });
    await applyStockChange({
      inventoryItemId: itemId,
      kind: "adjustment",
      quantityChange: -1,
    });

    const todayRecords = await fetchDailyStockTransactions(getBusinessDate());
    const matching = todayRecords.filter(
      (record) => record.inventoryItemId === itemId,
    );
    expect(matching).toHaveLength(1);
    expect(matching[0]).toMatchObject({
      openingQuantity: 0,
      totalAdded: 7,
      totalRemoved: 2,
      adjustmentDecrease: 1,
      netQuantityChange: 4,
      closingQuantity: 4,
      userIds: [user.user.uid],
    });
    expect(await fetchStockTransactions(itemId)).toEqual([]);
    expect((await fetchInventory()).find(({ id }) => id === itemId)?.quantity)
      .toBe(4);
  });

  it("prevents negative stock and leaves records untouched on failed operations", async () => {
    await createSignedInUser();
    const itemId = await addInventoryItem(
      createItemInput({ quantity: 2 }),
    );

    await expect(
      applyStockChange({
        inventoryItemId: itemId,
        kind: "removal",
        quantityChange: -3,
      }),
    ).rejects.toThrow(/cannot make inventory negative/);
    await expect(
      applyStockChange({
        inventoryItemId: "missing-item",
        kind: "addition",
        quantityChange: 1,
      }),
    ).rejects.toThrow(/does not exist/);

    expect((await fetchInventory()).find(({ id }) => id === itemId)?.quantity)
      .toBe(2);
    const dailyRecords = await fetchDailyStockTransactions(getBusinessDate());
    expect(dailyRecords).toHaveLength(1);
    expect(dailyRecords[0]).toMatchObject({
      inventoryItemId: itemId,
      totalAdded: 2,
      closingQuantity: 2,
    });
  });

  it("preserves concurrent stock increments without duplicate daily aggregates", async () => {
    await createSignedInUser();
    const itemId = await addInventoryItem(createItemInput());

    await Promise.all(
      Array.from({ length: 4 }, () =>
        applyStockChange({
          inventoryItemId: itemId,
          kind: "addition",
          quantityChange: 1,
        }),
      ),
    );

    const records = (await fetchDailyStockTransactions(getBusinessDate())).filter(
      (record) => record.inventoryItemId === itemId,
    );
    expect(records).toHaveLength(1);
    expect(records[0].totalAdded).toBe(4);
    expect(records[0].closingQuantity).toBe(4);
    expect((await fetchInventory()).find(({ id }) => id === itemId)?.quantity)
      .toBe(4);
  });

  it("creates and reads suppliers and purchase orders, rejecting missing references", async () => {
    await createSignedInUser();
    await expect(
      addPurchaseOrder({ supplierId: "missing-supplier" }),
    ).rejects.toThrow(/does not exist/);
    expect(await fetchPurchaseOrders()).toEqual([]);

    const supplierId = await addSupplier({
      name: "QA supplier",
      active: true,
    });
    expect(await fetchSuppliers()).toHaveLength(1);
    const orderId = await addPurchaseOrder({ supplierId });
    const itemId = await addInventoryItem(createItemInput());
    await addPurchaseOrderItem(orderId, {
      inventoryItemId: itemId,
      quantityOrdered: 5,
      unitCost: 2,
    });
    expect(await fetchPurchaseOrders()).toHaveLength(1);
    expect(await fetchPurchaseOrderItems(orderId)).toMatchObject([
      {
        inventoryItemId: itemId,
        quantityOrdered: 5,
        quantityReceived: 0,
      },
    ]);
  });

  it("rejects invalid order items and purchase orders for inactive suppliers", async () => {
    await createSignedInUser();
    await expect(
      addPurchaseOrderItem("missing-order", {
        inventoryItemId: "missing-item",
        quantityOrdered: 1,
        unitCost: 1,
      }),
    ).rejects.toThrow(/does not exist/);
    const inactiveSupplier = await addSupplier({
      name: "Inactive supplier",
      active: false,
    });
    await expect(
      addPurchaseOrder({ supplierId: inactiveSupplier }),
    ).rejects.toThrow(/inactive supplier/);
    await expect(
      addPurchaseOrderItem("order", {
        inventoryItemId: "beans",
        quantityOrdered: 0,
        unitCost: 1,
      }),
    ).rejects.toThrow(/greater than zero/);
  });

  it("exposes the missing partial/full purchase-order receiving workflow", async () => {
    const service = await import("../src/services/purchaseOrderService");
    expect("receivePurchaseOrderItem" in service).toBe(false);
    expect("receivePurchaseOrder" in service).toBe(false);
  });

  it.skip("partially receives purchase-order lines and updates stock atomically", () => {
    // No receiving service or UI exists to exercise this workflow yet.
  });

  it.skip("fully receives a purchase order and rejects duplicate receiving", () => {
    // No receiving service or UI exists to exercise this workflow yet.
  });
});
