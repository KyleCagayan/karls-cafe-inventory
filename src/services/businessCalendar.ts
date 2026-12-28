export const CAFE_TIME_ZONE = "America/New_York";

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: CAFE_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const dateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: CAFE_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function partsRecord(parts: Intl.DateTimeFormatPart[]) {
  return Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );
}

function dateKeyFromParts(parts: Intl.DateTimeFormatPart[]): string {
  const values = partsRecord(parts);
  return `${values.year}-${values.month}-${values.day}`;
}

export function getBusinessDate(date = new Date()): string {
  return dateKeyFromParts(dateFormatter.formatToParts(date));
}

export function shiftBusinessDate(dateKey: string, dayOffset: number): string {
  assertBusinessDate(dateKey);
  if (!Number.isInteger(dayOffset)) {
    throw new Error("Business date offset must be a whole number of days.");
  }

  const [year, month, day] = dateKey.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + dayOffset));
  return [
    String(shifted.getUTCFullYear()).padStart(4, "0"),
    String(shifted.getUTCMonth() + 1).padStart(2, "0"),
    String(shifted.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

export function assertBusinessDate(dateKey: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    throw new Error("Date must use the YYYY-MM-DD format.");
  }
  const [year, month, day] = dateKey.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw new Error("Date is not a valid calendar day.");
  }
}

function localMidnightAsUtc(dateKey: string): Date {
  assertBusinessDate(dateKey);
  const [year, month, day] = dateKey.split("-").map(Number);
  const targetWallTime = Date.UTC(year, month - 1, day);
  let guess = targetWallTime;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const values = partsRecord(
      dateTimeFormatter.formatToParts(new Date(guess)),
    );
    const observedWallTime = Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day),
      Number(values.hour),
      Number(values.minute),
      Number(values.second),
    );
    const correction = targetWallTime - observedWallTime;
    guess += correction;
    if (correction === 0) break;
  }

  return new Date(guess);
}

export function getBusinessDayBounds(dateKey: string): {
  start: Date;
  end: Date;
} {
  assertBusinessDate(dateKey);
  const [year, month, day] = dateKey.split("-").map(Number);
  const nextDate = new Date(Date.UTC(year, month - 1, day + 1));
  const nextDateKey = [
    nextDate.getUTCFullYear(),
    String(nextDate.getUTCMonth() + 1).padStart(2, "0"),
    String(nextDate.getUTCDate()).padStart(2, "0"),
  ].join("-");

  return {
    start: localMidnightAsUtc(dateKey),
    end: localMidnightAsUtc(nextDateKey),
  };
}

export function formatBusinessDate(dateKey: string): string {
  assertBusinessDate(dateKey);
  return new Intl.DateTimeFormat("en-US", {
    timeZone: CAFE_TIME_ZONE,
    dateStyle: "long",
  }).format(new Date(`${dateKey}T12:00:00Z`));
}

export function dailyStockDocumentId(
  dateKey: string,
  inventoryItemId: string,
): string {
  assertBusinessDate(dateKey);
  if (!inventoryItemId.trim() || inventoryItemId.includes("/")) {
    throw new Error("A valid inventory item ID is required.");
  }
  return `${dateKey}__${inventoryItemId}`;
}
