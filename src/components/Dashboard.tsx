import { signOut, type User } from "firebase/auth";
import { useMemo, useState } from "react";
import { useCategories } from "../hooks/useCategories";
import { useInventory } from "../hooks/useInventory";
import { useSuppliers } from "../hooks/useSuppliers";
import {
  createDefaultDailyTransactionFilters,
  createDefaultInventoryFilters,
  filterAndSortInventory,
  type DailyTransactionFilters,
  type InventoryFilters as InventoryFilterState,
} from "../services/inventoryDiscovery";
import { getBusinessDate } from "../services/businessCalendar";
import type { AppPage } from "./AppLayout";
import AppLayout from "./AppLayout";
import AddItem from "./AddItem";
import DashboardHome from "./DashboardHome";
import InventoryFilters from "./InventoryFilters";
import InventoryList from "./InventoryList";
import InventoryReadOnly from "./InventoryReadOnly";
import StockManagement from "./StockManagement";
import { auth } from "../firestore";
import {
  Button,
  EmptyState,
  Modal,
  PageHeader,
} from "./ui";

interface Props {
  user: User;
}

export default function Dashboard({ user }: Props) {
  const [activePage, setActivePage] = useState<AppPage>("Dashboard");
  const { categories, setCategories, error: categoriesError } = useCategories(
    user.uid,
    activePage === "Inventory",
  );
  const {
    suppliers,
    loading: suppliersLoading,
    error: suppliersError,
  } = useSuppliers(activePage === "Inventory");
  const {
    items,
    loading: inventoryLoading,
    error: inventoryError,
    refresh,
    updateLocalQuantity,
  } = useInventory();
  const [viewMode, setViewMode] = useState<"edit" | "readonly">("edit");
  const [showAddItem, setShowAddItem] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [inventoryFilters, setInventoryFilters] = useState<InventoryFilterState>(
    createDefaultInventoryFilters,
  );
  const [transactionFilters, setTransactionFilters] =
    useState<DailyTransactionFilters>(() =>
      createDefaultDailyTransactionFilters(getBusinessDate()),
    );
  const filteredInventory = useMemo(
    () => filterAndSortInventory(items, inventoryFilters),
    [items, inventoryFilters],
  );
  const categoryOptions = useMemo(
    () =>
      [
        ...new Set([
          ...categories.map((category) => category.name),
          ...items.map((item) => item.category),
        ]),
      ].sort((left, right) => left.localeCompare(right)),
    [categories, items],
  );

  const handleLogout = async () => {
    setLogoutError("");
    try {
      await signOut(auth);
    } catch (error: unknown) {
      setLogoutError(
        error instanceof Error ? error.message : "Unable to sign out.",
      );
    }
  };
  const updateInventoryFilters = (changes: Partial<InventoryFilterState>) =>
    setInventoryFilters((current) => ({ ...current, ...changes }));
  const updateTransactionFilters = (
    changes: Partial<DailyTransactionFilters>,
  ) => setTransactionFilters((current) => ({ ...current, ...changes }));

  return (
    <AppLayout
      user={user}
      activePage={activePage}
      onNavigate={setActivePage}
      onLogout={() => void handleLogout()}
    >
      {logoutError && (
        <p
          className="mb-5 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700"
          role="alert"
        >
          {logoutError}
        </p>
      )}
      {activePage === "Dashboard" ? (
        <DashboardHome
          userId={user.uid}
          items={items}
          loading={inventoryLoading}
          error={inventoryError}
          onOpenInventory={() => setActivePage("Inventory")}
          onOpenStock={() => setActivePage("Stock Management")}
        />
      ) : activePage === "Inventory" ? (
        <>
          <PageHeader
            eyebrow="Stock overview"
            title="Inventory"
            description="Keep an eye on what you have on hand and update stock as your team works."
            actions={
              <>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() =>
                    setViewMode((mode) =>
                      mode === "edit" ? "readonly" : "edit",
                    )
                  }
                >
                  {viewMode === "edit" ? "Read-only view" : "Edit inventory"}
                </Button>
                {viewMode === "edit" && (
                  <Button type="button" onClick={() => setShowAddItem(true)}>
                    <span aria-hidden="true" className="text-lg leading-none">
                      +
                    </span>
                    Add item
                  </Button>
                )}
              </>
            }
          />
          {categoriesError && (
            <p
              className="mb-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800"
              role="status"
            >
              {categoriesError}
            </p>
          )}
          <InventoryFilters
            filters={inventoryFilters}
            categories={categoryOptions}
            suppliers={suppliers}
            suppliersLoading={suppliersLoading}
            suppliersError={suppliersError}
            resultCount={filteredInventory.length}
            totalCount={items.length}
            onChange={updateInventoryFilters}
            onReset={() => setInventoryFilters(createDefaultInventoryFilters())}
          />
          {viewMode === "edit" ? (
            <InventoryList
              items={filteredInventory}
              totalCount={items.length}
              loading={inventoryLoading}
              error={inventoryError}
              onQuantityUpdated={updateLocalQuantity}
            />
          ) : (
            <InventoryReadOnly
              items={filteredInventory}
              totalCount={items.length}
              loading={inventoryLoading}
              error={inventoryError}
            />
          )}
          <Modal
            open={showAddItem}
            onClose={() => setShowAddItem(false)}
            title="Add inventory item"
          >
            <AddItem
              categories={categories}
              setCategories={setCategories}
              onComplete={() => {
                setShowAddItem(false);
                void refresh();
              }}
            />
          </Modal>
        </>
      ) : activePage === "Stock Management" ? (
        <StockManagement
          items={items}
          inventoryLoading={inventoryLoading}
          onStockUpdated={updateLocalQuantity}
          filters={transactionFilters}
          onFiltersChange={updateTransactionFilters}
          currentUserId={user.uid}
        />
      ) : (
        <EmptyState
          title={`${activePage} is coming soon`}
          description="This area is reserved for a future workflow. Your current inventory tools remain available from the Inventory section."
          action={
            <Button type="button" onClick={() => setActivePage("Inventory")}>
              Go to inventory
            </Button>
          }
        />
      )}
    </AppLayout>
  );
}
