import { signOut, type User } from "firebase/auth";
import { auth } from "../firestore";
import { useState } from "react";
import { useCategories } from "../hooks/useCategories";
import { useInventory } from "../hooks/useInventory";
import type { AppPage } from "./AppLayout";
import AppLayout from "./AppLayout";
import InventoryList from "./InventoryList";
import InventoryReadOnly from "./InventoryReadOnly";
import AddItem from "./AddItem";
import StockManagement from "./StockManagement";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingState,
  Modal,
  PageHeader,
} from "./ui";

interface Props {
  user: User;
}

export default function Dashboard({ user }: Props) {
  const { categories, setCategories, error: categoriesError } = useCategories(user.uid);
  const {
    items,
    loading: inventoryLoading,
    error: inventoryError,
    refresh,
  } = useInventory();
  const [activePage, setActivePage] = useState<AppPage>("Dashboard");
  const [viewMode, setViewMode] = useState<"edit" | "readonly">("edit");
  const [showAddItem, setShowAddItem] = useState(false);
  const [inventoryKey, setInventoryKey] = useState(0);
  const [logoutError, setLogoutError] = useState("");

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
          items={items}
          loading={inventoryLoading}
          error={inventoryError}
          onOpenInventory={() => setActivePage("Inventory")}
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
                    <span aria-hidden="true" className="text-lg leading-none">+</span>
                    Add item
                  </Button>
                )}
              </>
            }
          />
          {categoriesError && (
            <p className="mb-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800" role="status">
              {categoriesError}
            </p>
          )}
          {viewMode === "edit" ? (
            <InventoryList
              key={inventoryKey}
              categories={categories.map((category) => category.name)}
            />
          ) : (
            <InventoryReadOnly />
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
                setInventoryKey((key) => key + 1);
                void refresh();
              }}
            />
          </Modal>
        </>
      ) : activePage === "Stock Management" ? (
        <StockManagement
          items={items}
          inventoryLoading={inventoryLoading}
          onStockUpdated={refresh}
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

function DashboardHome({
  items,
  loading,
  error,
  onOpenInventory,
}: {
  items: {
    id: string;
    name: string;
    quantity: number;
    lowThreshold: number;
    category: string;
    unit: string;
  }[];
  loading: boolean;
  error: string;
  onOpenInventory: () => void;
}) {
  const lowStock = items.filter(
    (item) => item.quantity > 0 && item.quantity <= item.lowThreshold,
  ).length;
  const outOfStock = items.filter((item) => item.quantity <= 0).length;
  const categories = new Set(items.map((item) => item.category)).size;
  const prioritizedItems = [...items].sort((left, right) => {
    const priority = (item: (typeof items)[number]) =>
      item.quantity <= 0 ? 0 : item.quantity <= item.lowThreshold ? 1 : 2;
    return priority(left) - priority(right);
  });
  const attentionItems = prioritizedItems.filter(
    (item) => item.quantity <= 0 || item.quantity <= item.lowThreshold,
  );

  return (
    <>
      <PageHeader
        eyebrow="Karl's Cafe"
        title="Good to see you"
        description="Here's a quick look at the supplies your cafe has on hand."
        actions={
          <Button type="button" onClick={onOpenInventory}>
            View inventory
          </Button>
        }
      />

      {error && (
        <p className="mb-5 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <Card className="mb-6">
          <LoadingState label="Loading your dashboard…" />
        </Card>
      ) : (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="Total items" value={items.length} detail="Tracked in inventory" />
          <MetricCard label="Low stock" value={lowStock} detail="At or below the threshold" tone="warning" />
          <MetricCard label="Out of stock" value={outOfStock} detail="Items needing attention" tone="danger" />
          <MetricCard label="Categories" value={categories} detail="Across your inventory" />
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div>
            <h2 className="font-semibold text-slate-900">Stock at a glance</h2>
            <p className="mt-1 text-sm text-slate-500">
              Items that need restocking.
            </p>
          </div>
          <Button type="button" variant="secondary" onClick={onOpenInventory}>
            View all
          </Button>
        </div>
        {loading ? (
          <LoadingState />
        ) : error ? (
          <p className="px-4 py-8 text-center text-sm text-slate-500 sm:px-6">
            Stock preview is unavailable right now.
          </p>
        ) : items.length === 0 ? (
          <EmptyState
            title="No inventory to show"
            description="Add items to your inventory to see a stock summary here."
            action={
              <Button type="button" onClick={onOpenInventory}>
                Open inventory
              </Button>
            }
          />
        ) : attentionItems.length === 0 ? (
          <EmptyState
            title="No stock alerts"
            description="There are no out-of-stock or low-stock items right now."
          />
        ) : (
          <div className="divide-y divide-slate-100 border-t border-slate-100">
            {attentionItems.map((item) => {
              const isOut = item.quantity <= 0;
              const isLow =
                !isOut && item.quantity <= item.lowThreshold;
              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">{item.name}</p>
                    <p className="mt-1 text-xs text-slate-500">{item.category || "Misc"}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm tabular-nums text-slate-600">
                      {item.quantity} {item.unit || "pcs"}
                    </span>
                    <Badge tone={isOut ? "danger" : isLow ? "warning" : "success"}>
                      {isOut ? "Out of stock" : isLow ? "Low stock" : "In stock"}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </>
  );
}

function MetricCard({
  label,
  value,
  detail,
  tone = "neutral",
}: {
  label: string;
  value: number;
  detail: string;
  tone?: "neutral" | "warning" | "danger";
}) {
  const marker = {
    neutral: "bg-emerald-600",
    warning: "bg-amber-500",
    danger: "bg-rose-500",
  };

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={`h-2.5 w-2.5 rounded-full ${marker[tone]}`} />
      </div>
      <p className="mt-4 text-3xl font-bold tracking-tight text-slate-950">
        {value}
      </p>
      <p className="mt-1 text-xs text-slate-500">{detail}</p>
    </Card>
  );
}