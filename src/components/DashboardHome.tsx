import { useEffect, useMemo, useState } from "react";
import type {
  DailyStockTransaction,
  InventoryItem,
} from "../types/dataModels";
import {
  calculateDashboardAnalytics,
  DASHBOARD_HISTORY_DAYS,
} from "../services/dashboardAnalytics";
import {
  formatBusinessDate,
  getBusinessDate,
  shiftBusinessDate,
} from "../services/businessCalendar";
import { fetchRecentDailyStockTransactions } from "../services/stockTransactionService";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingState,
  PageHeader,
  SelectInput,
} from "./ui";

interface DashboardHomeProps {
  userId: string;
  items: InventoryItem[];
  loading: boolean;
  error: string;
  onOpenInventory: () => void;
  onOpenStock: () => void;
}

export default function DashboardHome({
  userId,
  items,
  loading,
  error,
  onOpenInventory,
  onOpenStock,
}: DashboardHomeProps) {
  const [today, setToday] = useState(getBusinessDate);
  const [dailyRecords, setDailyRecords] = useState<DailyStockTransaction[]>([]);
  const [activityLoading, setActivityLoading] = useState(true);
  const [activityError, setActivityError] = useState("");
  const [selectedValuationCurrency, setSelectedValuationCurrency] =
    useState("");

  useEffect(() => {
    const refreshBusinessDate = () => setToday(getBusinessDate());
    const intervalId = window.setInterval(refreshBusinessDate, 60_000);
    window.addEventListener("focus", refreshBusinessDate);
    document.addEventListener("visibilitychange", refreshBusinessDate);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshBusinessDate);
      document.removeEventListener("visibilitychange", refreshBusinessDate);
    };
  }, []);

  useEffect(() => {
    let active = true;

    const loadActivity = async () => {
      setActivityLoading(true);
      setActivityError("");
      try {
        const startDate = shiftBusinessDate(
          today,
          -(DASHBOARD_HISTORY_DAYS - 1),
        );
        const records = await fetchRecentDailyStockTransactions(
          startDate,
          today,
        );
        if (active) setDailyRecords(records);
      } catch (loadError: unknown) {
        if (active) {
          setActivityError(
            loadError instanceof Error
              ? `Recent stock activity could not be loaded: ${loadError.message}`
              : "Recent stock activity could not be loaded.",
          );
        }
      } finally {
        if (active) setActivityLoading(false);
      }
    };

    void loadActivity();
    return () => {
      active = false;
    };
  }, [today, userId]);

  const calculation = useMemo(() => {
    try {
      return {
        analytics: calculateDashboardAnalytics(items, dailyRecords, today),
        error: "",
      };
    } catch (calculationError: unknown) {
      return {
        analytics: null,
        error:
          calculationError instanceof Error
            ? calculationError.message
            : "Inventory analytics could not be calculated.",
      };
    }
  }, [items, dailyRecords, today]);

  const analytics = calculation.analytics;
  const valuationCurrencies =
    analytics?.valuationByCurrency.map(({ currency }) => currency) ?? [];
  const activeCurrency = valuationCurrencies.includes(
    selectedValuationCurrency,
  )
    ? selectedValuationCurrency
    : (valuationCurrencies[0] ?? "");
  const valuationRows =
    analytics && activeCurrency
      ? analytics.valuationByCategory.flatMap(({ category, values }) => {
          const value = values.find(
            (entry) => entry.currency === activeCurrency,
          );
          return value ? [{ category, amount: value.amount }] : [];
        })
      : [];
  const maxCategoryValue = Math.max(
    0,
    ...valuationRows.map(({ amount }) => amount),
  );

  return (
    <>
      <PageHeader
        eyebrow="Karl's Cafe"
        title="Inventory dashboard"
        description="Inventory health and recent stock movement, calculated from your current inventory and daily stock records."
        actions={
          <>
            <Button type="button" variant="secondary" onClick={onOpenInventory}>
              View inventory
            </Button>
            <Button type="button" onClick={onOpenStock}>
              Manage stock
            </Button>
          </>
        }
      />

      {loading ? (
        <Card className="mb-6">
          <LoadingState label="Loading inventory analytics…" />
        </Card>
      ) : error ? (
        <p
          className="mb-6 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700"
          role="alert"
        >
          {error}
        </p>
      ) : calculation.error ? (
        <p
          className="mb-6 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700"
          role="alert"
        >
          {calculation.error}
        </p>
      ) : analytics ? (
        <>
          {activityError && (
            <p
              className="mb-6 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700"
              role="alert"
            >
              {activityError}
            </p>
          )}

          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <MetricCard
              label="Inventory items"
              value={formatNumber(analytics.totalItems)}
              detail="Tracked in inventory"
            />
            <MetricCard
              label="Total quantity"
              value={formatQuantity(analytics.totalQuantity)}
              detail="Combined across all units"
            />
            <MetricCard
              label="Low stock"
              value={formatNumber(analytics.lowStockItems.length)}
              detail="Above zero and at or below minimum"
              tone="warning"
            />
            <MetricCard
              label="Out of stock"
              value={formatNumber(analytics.outOfStockItems)}
              detail="Current quantity is zero"
              tone="danger"
            />
            <MetricCard
              label="Inventory valuation"
              value={valuationMetricValue(analytics.valuationByCurrency)}
              detail={valuationMetricDetail(
                analytics.valuationByCurrency,
                analytics.unpricedItems,
              )}
            />
          </div>

          <div className="mb-6 grid gap-6 xl:grid-cols-2">
            <ChartCard
              title="Inventory by category"
              description="Item counts grouped by their current category."
            >
              {analytics.categoryDistribution.length === 0 ? (
                <EmptyState
                  title="No inventory to categorize"
                  description="Category distribution will appear after items are added."
                />
              ) : (
                <HorizontalBars
                  rows={analytics.categoryDistribution.map((row) => ({
                    label: row.category,
                    value: row.count,
                    displayValue: formatNumber(row.count),
                    color: "bg-emerald-600",
                  }))}
                />
              )}
            </ChartCard>

            <ChartCard
              title="Stock status"
              description="Current on-hand quantities compared with minimum thresholds."
            >
              {analytics.totalItems === 0 ? (
                <EmptyState
                  title="No stock status yet"
                  description="Stock status will appear after items are added."
                />
              ) : (
                <HorizontalBars
                  rows={[
                    {
                      label: "Out of stock",
                      value: analytics.outOfStockItems,
                      displayValue: formatNumber(analytics.outOfStockItems),
                      color: "bg-rose-500",
                    },
                    {
                      label: "Low stock",
                      value: analytics.lowStockItems.length,
                      displayValue: formatNumber(analytics.lowStockItems.length),
                      color: "bg-amber-500",
                    },
                    {
                      label: "In stock",
                      value: analytics.inStockItems,
                      displayValue: formatNumber(analytics.inStockItems),
                      color: "bg-emerald-600",
                    },
                  ]}
                />
              )}
            </ChartCard>

            <ChartCard
              title="Inventory valuation by category"
              description={
                analytics.unpricedItems > 0
                  ? `${analytics.unpricedItems} item(s) without unit cost are excluded. Values are not converted between currencies.`
                  : "Current quantity multiplied by recorded unit cost."
              }
              action={
                valuationCurrencies.length > 1 ? (
                  <SelectInput
                    aria-label="Valuation chart currency"
                    className="min-h-9 w-auto py-1"
                    value={activeCurrency}
                    onChange={(event) =>
                      setSelectedValuationCurrency(event.target.value)
                    }
                  >
                    {valuationCurrencies.map((currency) => (
                      <option key={currency} value={currency}>
                        {currency}
                      </option>
                    ))}
                  </SelectInput>
                ) : activeCurrency ? (
                  <Badge>{activeCurrency}</Badge>
                ) : undefined
              }
            >
              {valuationRows.length === 0 ? (
                <EmptyState
                  title="No unit-cost data available"
                  description="Add unit costs to inventory items to see their valuation by category."
                />
              ) : (
                <HorizontalBars
                  rows={valuationRows.map((row) => ({
                    label: row.category,
                    value: row.amount,
                    displayValue: formatCurrency(row.amount, activeCurrency),
                    color: "bg-sky-600",
                  }))}
                  maxValue={maxCategoryValue}
                />
              )}
            </ChartCard>

            <ChartCard
              title="Recent stock movement"
              description={`Daily quantity increases and decreases over the last ${DASHBOARD_HISTORY_DAYS} cafe business days.`}
            >
              {activityLoading ? (
                <LoadingState label="Loading stock movement…" />
              ) : activityError ? (
                <ActivityUnavailable />
              ) : dailyRecords.length === 0 ? (
                <EmptyState
                  title="No recent stock movement"
                  description="Daily movement appears here after stock is changed."
                />
              ) : (
                <StockMovementChart rows={analytics.stockMovement} />
              )}
            </ChartCard>
          </div>

          <div className="mb-6 grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            <ChartCard
              title="Low-stock items"
              description="Every item at or below its minimum stock threshold, with out-of-stock items first."
              action={
                <Button
                  type="button"
                  variant="secondary"
                  onClick={onOpenInventory}
                >
                  Inventory
                </Button>
              }
            >
              <LowStockList items={items} />
            </ChartCard>

            <ChartCard
              title="Recent stock activity"
              description={`Daily aggregates for the last ${DASHBOARD_HISTORY_DAYS} business days; one row per item per day.`}
              action={
                <Button
                  type="button"
                  variant="secondary"
                  onClick={onOpenStock}
                >
                  Stock history
                </Button>
              }
            >
              {activityLoading ? (
                <LoadingState label="Loading recent stock activity…" />
              ) : activityError ? (
                <ActivityUnavailable />
              ) : analytics.recentActivity.length === 0 ? (
                <EmptyState
                  title="No recent stock activity"
                  description="Daily stock changes will appear here after inventory is updated."
                />
              ) : (
                <RecentActivity records={analytics.recentActivity} />
              )}
            </ChartCard>
          </div>
        </>
      ) : null}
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
  value: string;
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
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${marker[tone]}`} />
      </div>
      <p className="mt-4 break-words text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
        {value}
      </p>
      <p className="mt-1 text-xs leading-5 text-slate-500">{detail}</p>
    </Card>
  );
}

function ChartCard({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card className="overflow-hidden">
      <div className="flex min-h-[88px] items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6">
        <div>
          <h2 className="font-semibold text-slate-900">{title}</h2>
          <p className="mt-1 text-sm leading-5 text-slate-500">{description}</p>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="p-4 sm:p-6">{children}</div>
    </Card>
  );
}

function HorizontalBars({
  rows,
  maxValue,
}: {
  rows: {
    label: string;
    value: number;
    displayValue: string;
    color: string;
  }[];
  maxValue?: number;
}) {
  const maximum = maxValue ?? Math.max(0, ...rows.map((row) => row.value));
  const accessibleMaximum = Math.max(1, maximum);

  return (
    <ul className="space-y-5">
      {rows.map((row) => {
        const width =
          maximum > 0 ? Math.max(0, (row.value / maximum) * 100) : 0;
        return (
          <li key={row.label}>
            <div className="mb-2 flex items-center justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-medium text-slate-700">
                {row.label}
              </span>
              <span className="shrink-0 tabular-nums text-slate-500">
                {row.displayValue}
              </span>
            </div>
            <div
              className="h-2.5 overflow-hidden rounded-full bg-slate-100"
              role="progressbar"
              aria-label={row.label}
              aria-valuemin={0}
              aria-valuemax={accessibleMaximum}
              aria-valuenow={row.value}
            >
              <div
                className={`h-full rounded-full ${row.color}`}
                style={{ width: `${width}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function StockMovementChart({
  rows,
}: {
  rows: { date: string; increases: number; decreases: number }[];
}) {
  const maximum = Math.max(
    1,
    ...rows.flatMap((row) => [row.increases, row.decreases]),
  );

  return (
    <div>
      <div className="mb-5 flex flex-wrap gap-4 text-xs text-slate-600">
        <ChartLegend color="bg-emerald-600" label="Increases" />
        <ChartLegend color="bg-rose-500" label="Decreases" />
      </div>
      <div className="grid min-h-52 grid-cols-7 items-end gap-2 sm:gap-4">
        {rows.map((row) => (
          <div key={row.date} className="min-w-0 text-center">
            <div className="flex h-36 items-end justify-center gap-1">
              <div
                className="w-3 rounded-t bg-emerald-600 sm:w-5"
                style={{
                  height: barHeight(row.increases, maximum),
                }}
                title={`Increases: ${formatQuantity(row.increases)}`}
              />
              <div
                className="w-3 rounded-t bg-rose-500 sm:w-5"
                style={{
                  height: barHeight(row.decreases, maximum),
                }}
                title={`Decreases: ${formatQuantity(row.decreases)}`}
              />
              <span className="sr-only">
                {formatBusinessDate(row.date)}: increases{" "}
                {formatQuantity(row.increases)}, decreases{" "}
                {formatQuantity(row.decreases)}
              </span>
            </div>
            <p className="mt-2 text-[11px] font-medium text-slate-600">
              {weekdayLabel(row.date)}
            </p>
            <p className="text-[10px] text-slate-400">{monthDayLabel(row.date)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function ChartLegend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className={`h-2.5 w-2.5 rounded-sm ${color}`} />
      {label}
    </span>
  );
}

function LowStockList({ items }: { items: InventoryItem[] }) {
  const attentionItems = [...items]
    .filter((item) => item.quantity <= item.lowThreshold)
    .sort(
      (left, right) =>
        Number(right.quantity <= 0) - Number(left.quantity <= 0) ||
        left.quantity - right.quantity ||
        left.name.localeCompare(right.name),
    );

  if (items.length === 0) {
    return (
      <EmptyState
        title="No inventory to check"
        description="Add items to see their current stock status."
      />
    );
  }
  if (attentionItems.length === 0) {
    return (
      <EmptyState
        title="No items need restocking"
        description="Every item is above its minimum stock threshold."
      />
    );
  }

  return (
    <div className="max-h-[440px] divide-y divide-slate-100 overflow-y-auto">
      {attentionItems.map((item) => {
        const outOfStock = item.quantity <= 0;
        return (
          <div
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-900">
                {item.name}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {item.category || "Misc"} · Minimum{" "}
                {formatQuantity(item.lowThreshold)} {item.unit}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <span className="text-sm tabular-nums text-slate-700">
                {formatQuantity(item.quantity)} {item.unit}
              </span>
              <Badge tone={outOfStock ? "danger" : "warning"}>
                {outOfStock ? "Out of stock" : "Low stock"}
              </Badge>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function RecentActivity({
  records,
}: {
  records: DailyStockTransaction[];
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-left">
        <thead className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          <tr>
            <th scope="col" className="pb-3 pr-4">Item</th>
            <th scope="col" className="pb-3 pr-4">Daily changes</th>
            <th scope="col" className="pb-3 pr-4 text-right">Net</th>
            <th scope="col" className="pb-3 text-right">Date</th>
          </tr>
        </thead>
        <tbody>
          {records.map((record) => (
            <tr key={record.id} className="border-t border-slate-100 text-sm">
              <td className="py-3 pr-4 font-medium text-slate-800">
                {record.inventoryItemName}
              </td>
              <td className="py-3 pr-4 text-xs leading-5 text-slate-600">
                {activitySummary(record)}
              </td>
              <td className="py-3 pr-4 text-right font-semibold tabular-nums text-slate-800">
                {formatSignedQuantity(record.netQuantityChange)}
              </td>
              <td className="py-3 text-right text-xs text-slate-500">
                {formatBusinessDate(record.date)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ActivityUnavailable() {
  return (
    <EmptyState
      title="Activity unavailable"
      description="Recent movement could not be loaded. See the error message above."
    />
  );
}

function activitySummary(record: DailyStockTransaction): string {
  const changes: string[] = [];
  if (record.totalAdded > 0) {
    changes.push(`Added ${formatQuantity(record.totalAdded)}`);
  }
  if (record.totalRemoved > 0) {
    changes.push(`Removed ${formatQuantity(record.totalRemoved)}`);
  }
  if (record.adjustmentIncrease > 0 || record.adjustmentDecrease > 0) {
    const increase =
      record.adjustmentIncrease > 0
        ? `+${formatQuantity(record.adjustmentIncrease)}`
        : "";
    const decrease =
      record.adjustmentDecrease > 0
        ? `−${formatQuantity(record.adjustmentDecrease)}`
        : "";
    changes.push(`Adjusted ${[increase, decrease].filter(Boolean).join(" / ")}`);
  }
  return changes.join(" · ");
}

function valuationMetricValue(
  totals: { currency: string; amount: number }[],
): string {
  if (totals.length === 0) return "—";
  if (totals.length > 1) return "Multiple";
  return formatCurrency(totals[0].amount, totals[0].currency);
}

function valuationMetricDetail(
  totals: { currency: string; amount: number }[],
  unpricedItems: number,
): string {
  const currencySummary =
    totals.length > 1
      ? totals
          .map(({ currency, amount }) =>
            currency === "Unspecified"
              ? `${formatQuantity(amount)} unspecified`
              : `${currency} ${formatQuantity(amount)}`,
          )
          .join(" · ")
      : totals.length === 1
        ? "Priced inventory"
        : "No unit costs recorded";
  return unpricedItems > 0
    ? `${currencySummary} · ${unpricedItems} unpriced`
    : currencySummary;
}

function formatCurrency(value: number, currency: string): string {
  if (currency === "Unspecified") {
    return `${formatQuantity(value)} (currency not set)`;
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatSignedQuantity(value: number): string {
  return value > 0 ? `+${formatQuantity(value)}` : formatQuantity(value);
}

function formatQuantity(value: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
  }).format(value);
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(value);
}

function barHeight(value: number, maximum: number): string {
  return value > 0 ? `${Math.max(3, (value / maximum) * 100)}%` : "0%";
}

function weekdayLabel(date: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
  }).format(new Date(`${date}T12:00:00Z`));
}

function monthDayLabel(date: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "numeric",
    day: "numeric",
  }).format(new Date(`${date}T12:00:00Z`));
}
