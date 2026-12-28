import { useEffect, useMemo, useRef, useState } from "react";
import {
  applyStockChange,
  fetchDailyStockTransactions,
} from "../services/stockTransactionService";
import {
  formatBusinessDate,
  getBusinessDate,
} from "../services/businessCalendar";
import type {
  DailyStockTransaction,
  InventoryItem,
  StockTransactionKind,
} from "../types/dataModels";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingState,
  PageHeader,
  SelectInput,
  TextInput,
} from "./ui";

interface StockManagementProps {
  items: Pick<InventoryItem, "id" | "name" | "quantity" | "unit">[];
  inventoryLoading: boolean;
  onStockUpdated: (itemId: string, quantity: number) => void;
}

export default function StockManagement({
  items,
  inventoryLoading,
  onStockUpdated,
}: StockManagementProps) {
  const [inventoryItemId, setInventoryItemId] = useState("");
  const [kind, setKind] = useState<StockTransactionKind>("addition");
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitMessage, setSubmitMessage] = useState("");
  const [selectedDate, setSelectedDate] = useState(getBusinessDate);
  const [today, setToday] = useState(getBusinessDate);
  const previousToday = useRef(today);
  const [dailyRecords, setDailyRecords] = useState<DailyStockTransaction[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");
  const [historyRefresh, setHistoryRefresh] = useState(0);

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
    if (previousToday.current !== today) {
      const lastToday = previousToday.current;
      previousToday.current = today;
      setSelectedDate((date) => (date === lastToday ? today : date));
    }
  }, [today]);

  useEffect(() => {
    let active = true;

    const loadHistory = async () => {
      setHistoryLoading(true);
      setHistoryError("");
      try {
        const records = await fetchDailyStockTransactions(selectedDate);
        if (active) setDailyRecords(records);
      } catch (error: unknown) {
        if (active) {
          setHistoryError(
            error instanceof Error
              ? `Daily stock history could not be loaded: ${error.message}`
              : "Daily stock history could not be loaded.",
          );
        }
      } finally {
        if (active) setHistoryLoading(false);
      }
    };

    void loadHistory();
    return () => {
      active = false;
    };
  }, [selectedDate, historyRefresh]);

  const totals = useMemo(
    () =>
      dailyRecords.reduce(
        (sum, record) => ({
          added: sum.added + record.totalAdded,
          removed: sum.removed + record.totalRemoved,
          net: sum.net + record.netQuantityChange,
        }),
        { added: 0, removed: 0, net: 0 },
      ),
    [dailyRecords],
  );

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError("");
    setSubmitMessage("");

    const amount = Number(quantity);
    if (!inventoryItemId) {
      setSubmitError("Choose an inventory item.");
      return;
    }
    if (!Number.isFinite(amount)) {
      setSubmitError("Enter a valid quantity.");
      return;
    }
    if ((kind === "adjustment" && amount === 0) || (kind !== "adjustment" && amount <= 0)) {
      setSubmitError(
        kind === "adjustment"
          ? "Adjustment quantity cannot be zero."
          : "Quantity must be greater than zero.",
      );
      return;
    }

    const quantityChange =
      kind === "removal" ? -amount : amount;

    setSubmitting(true);
    try {
      const result = await applyStockChange({
        inventoryItemId,
        kind,
        quantityChange,
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      setQuantity("");
      setNote("");
      setSubmitMessage("Stock updated and added to today's daily totals.");
      setHistoryRefresh((refresh) => refresh + 1);
      onStockUpdated(inventoryItemId, result.resultingQuantity);
    } catch (error: unknown) {
      setSubmitError(
        error instanceof Error ? error.message : "Unable to update stock.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Inventory operations"
        title="Stock management"
        description="Record stock additions, removals, and adjustments. Changes for each item are consolidated into one record per cafe business day."
      />

      <Card className="mb-6 p-5 sm:p-6">
        <h2 className="font-semibold text-slate-900">Update stock</h2>
        <p className="mt-1 text-sm text-slate-500">
          Each update is applied atomically to inventory and today’s aggregate.
        </p>
        <form
          className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4"
          onSubmit={(event) => void handleSubmit(event)}
        >
          <label className="space-y-2 text-sm font-medium text-slate-700">
            Inventory item
            <SelectInput
              value={inventoryItemId}
              onChange={(event) => setInventoryItemId(event.target.value)}
              disabled={inventoryLoading || submitting}
              required
            >
              <option value="">Choose an item</option>
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.quantity} {item.unit})
                </option>
              ))}
            </SelectInput>
          </label>

          <label className="space-y-2 text-sm font-medium text-slate-700">
            Operation
            <SelectInput
              value={kind}
              onChange={(event) =>
                setKind(event.target.value as StockTransactionKind)
              }
              disabled={submitting}
            >
              <option value="addition">Add stock</option>
              <option value="removal">Remove stock</option>
              <option value="adjustment">Adjust stock</option>
            </SelectInput>
          </label>

          <label className="space-y-2 text-sm font-medium text-slate-700">
            {kind === "addition"
              ? "Quantity to add"
              : kind === "removal"
                ? "Quantity to remove"
                : "Quantity adjustment"}
            <TextInput
              type="number"
              step="any"
              min={kind === "adjustment" ? undefined : "0"}
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              placeholder={kind === "adjustment" ? "+ / − quantity" : "0"}
              disabled={submitting}
              required
            />
            {kind === "adjustment" && (
              <span className="block text-xs font-normal text-slate-500">
                Use a positive number to increase stock or a negative number to
                decrease it.
              </span>
            )}
          </label>

          <label className="space-y-2 text-sm font-medium text-slate-700">
            Note <span className="font-normal text-slate-400">(optional)</span>
            <TextInput
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={500}
              placeholder="Reason for this change"
              disabled={submitting}
            />
          </label>

          <div className="flex flex-col gap-3 md:col-span-2 xl:col-span-4">
            {submitError && (
              <p
                className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700"
                role="alert"
              >
                {submitError}
              </p>
            )}
            {submitMessage && (
              <p
                className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
                role="status"
              >
                {submitMessage}
              </p>
            )}
            <Button
              type="submit"
              disabled={submitting || inventoryLoading || items.length === 0}
              className="self-start"
            >
              {submitting ? "Updating stock…" : "Record stock change"}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-slate-200 px-4 py-4 sm:flex-row sm:items-end sm:justify-between sm:px-6">
          <div>
            <h2 className="font-semibold text-slate-900">
              Daily stock changes — {formatBusinessDate(selectedDate)}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              One aggregated row per item changed on the selected date.
            </p>
          </div>
          <label className="space-y-1 text-sm font-medium text-slate-700">
            History date
            <TextInput
              type="date"
              value={selectedDate}
              max={today}
              onChange={(event) => {
                if (event.target.value) setSelectedDate(event.target.value);
              }}
              className="w-full sm:w-auto"
            />
          </label>
        </div>

        {historyLoading ? (
          <LoadingState label="Loading daily stock changes…" />
        ) : historyError ? (
          <p className="p-6 text-sm text-rose-700" role="alert">
            {historyError}
          </p>
        ) : dailyRecords.length === 0 ? (
          <EmptyState
            title="No stock changes on this date"
            description="Items will appear here after stock is added, removed, or adjusted."
          />
        ) : (
          <>
            <div className="grid gap-3 border-b border-slate-100 bg-slate-50/70 p-4 sm:grid-cols-3">
              <DailyTotal label="Total added" value={totals.added} tone="success" />
              <DailyTotal label="Total removed" value={totals.removed} tone="warning" />
              <DailyTotal
                label="Net change"
                value={totals.net}
                tone={totals.net < 0 ? "danger" : "neutral"}
                signed
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left">
                <thead className="bg-white text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-3 sm:px-6">Item</th>
                    <th scope="col" className="px-4 py-3 text-right">Opening</th>
                    <th scope="col" className="px-4 py-3 text-right">Added</th>
                    <th scope="col" className="px-4 py-3 text-right">Removed</th>
                    <th scope="col" className="px-4 py-3 text-right">Adjust +</th>
                    <th scope="col" className="px-4 py-3 text-right">Adjust −</th>
                    <th scope="col" className="px-4 py-3 text-right">Net change</th>
                    <th scope="col" className="px-4 py-3 text-right">Closing</th>
                  </tr>
                </thead>
                <tbody>
                  {dailyRecords.map((record) => (
                    <tr
                      key={record.id}
                      className="border-t border-slate-100 text-sm"
                    >
                      <td className="px-4 py-4 sm:px-6">
                        <p className="font-medium text-slate-900">
                          {record.inventoryItemName}
                        </p>
                        {record.notes.length > 0 && (
                          <p className="mt-1 max-w-xs text-xs text-slate-500">
                            {record.notes.join(" · ")}
                          </p>
                        )}
                      </td>
                      <QuantityCell value={record.openingQuantity} />
                      <QuantityCell value={record.totalAdded} />
                      <QuantityCell value={record.totalRemoved} />
                      <QuantityCell value={record.adjustmentIncrease} />
                      <QuantityCell value={record.adjustmentDecrease} />
                      <QuantityCell value={record.netQuantityChange} signed />
                      <td className="px-4 py-4 text-right font-semibold tabular-nums text-slate-900">
                        {record.closingQuantity}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
    </>
  );
}

function QuantityCell({ value, signed = false }: { value: number; signed?: boolean }) {
  const display = signed && value > 0 ? `+${value}` : value;
  return (
    <td className="px-4 py-4 text-right tabular-nums text-slate-600">
      {display}
    </td>
  );
}

function DailyTotal({
  label,
  value,
  tone,
  signed = false,
}: {
  label: string;
  value: number;
  tone: "success" | "warning" | "danger" | "neutral";
  signed?: boolean;
}) {
  const display = signed && value > 0 ? `+${value}` : value;
  return (
    <Card className="flex items-center justify-between px-4 py-3">
      <span className="text-sm text-slate-500">{label}</span>
      <Badge tone={tone}>{display}</Badge>
    </Card>
  );
}
