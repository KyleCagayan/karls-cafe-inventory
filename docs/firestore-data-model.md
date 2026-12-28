# Firestore data model

## Compatibility and rollout

The existing top-level `inventory` and `categories` collections are retained.
Inventory reads continue to accept the current fields (`name`, `quantity`,
`category`, `unit`, `lowThreshold`, and `lastUpdated`) and do not rewrite old
documents. Missing legacy `unit`, `category`, and `lowThreshold` values are
presented as `pcs`, `Misc`, and `2`; invalid names or quantities are reported
instead of being silently coerced.

No bulk migration is required. New and edited inventory records receive
`createdAt`/`updatedAt` server timestamps; `lastUpdated` is also maintained
for compatibility. The legacy `CreatedAt` spelling and numeric timestamp
values remain readable. A positive opening quantity creates its daily stock
aggregate atomically with the new inventory document.

Firestore creates collections when their first document is written. New
collections described below remain unused until their corresponding service
is called. Signed-in users share inventory, categories, and inventory stock
history, suppliers, and purchase orders; authentication keeps unauthenticated
users out. User profiles remain private. The rules are in
[`firestore.rules`](../firestore.rules) and are not deployed automatically.

## Collections and relationships

Document IDs are Firestore-generated IDs unless noted. Relationships are
stored as IDs rather than `DocumentReference` values, so documents remain
portable and can be read without client-side reference objects.

### `users/{uid}`

The document ID is the Firebase Authentication UID.

| Field | Requirement | Meaning |
|---|---|---|
| `email`, `displayName` | Optional | Profile details synchronized from Firebase Authentication when available. |
| `createdAt` | Required | Firebase Authentication account creation date. |
| `updatedAt` | Required | Firestore server timestamp refreshed when the profile is synchronized. |

The document ID is the profile's user ID. Each user can retrieve and update
only their own profile. Existing legacy fields are preserved but do not grant
or restrict application access.

### `inventory/{itemId}`

Retains the current collection and core field names.

| Field | Requirement | Meaning |
|---|---|---|
| `uid` | Written on new records; optional on legacy records | Creator/legacy UID metadata; it does not restrict access to shared inventory. |
| `name` | Required | Non-empty item name. |
| `quantity` | Required | Finite number greater than or equal to zero. Fractional quantities are allowed for measured goods. |
| `unit` | Required | Non-empty unit label (for example `pcs`, `kg`, or `L`). |
| `category` | Required | Existing category name snapshot, retained for compatibility. |
| `lowThreshold` | Required for new writes | Non-negative stock warning threshold. The reader also accepts legacy `low threshhold` and `low threshold` spellings. |
| `sku`, `description` | Optional | SKU (up to 64 supported characters) and description (up to 2000 characters). |
| `categoryId`, `supplierId` | Optional | IDs of `categories` and `suppliers` documents. |
| `costPerUnit`, `sellingPrice` | Optional | Non-negative numeric prices; `currency` is an optional three-letter uppercase code. |
| `active` | Optional on legacy records; default `true` for new writes | Soft-active state. |
| `createdByUserId` | Optional on legacy records; written on new records | UID of the creating user. |
| `createdAt`, `updatedAt` | Optional on legacy records; server timestamps on new writes | Lifecycle timestamps. |
| `lastUpdated` | Legacy-compatible | Accepts the existing numeric value or Firestore timestamp; refreshed on quantity changes. |

`category` remains the display snapshot. New selections also persist
`categoryId` for a stable relationship; the legacy `Misc` fallback may have no
category document ID. Existing name-based category documents and inventory
records do not need to be rewritten.

SKU format is validated when supplied, but SKU uniqueness is not currently
enforced. If the cafe requires globally unique SKUs, add a transaction-backed
SKU reservation/index after deciding how to handle any duplicates in legacy
data.

### `categories/{categoryId}`

| Field | Requirement | Meaning |
|---|---|---|
| `uid` | Written on new records; optional on legacy records | Creator/legacy UID metadata; categories are shared among signed-in users. |
| `name` | Required | Non-empty category name. |
| `description` | Optional | Up to 1000 characters. |
| `active` | Optional for legacy records; defaults to `true` on new writes | Soft-active state. |
| `createdByUserId` | Optional | UID of the creator. |
| `createdAt`, `updatedAt` | Optional on legacy records; server timestamps on new writes | Lifecycle timestamps. |

Existing category documents containing only `name` remain valid.

### `suppliers/{supplierId}`

| Field | Requirement | Meaning |
|---|---|---|
| `uid` | Required | UID of the supplier record's creator; not an access filter. |
| `name` | Required | Non-empty supplier name. |
| `active` | Required | Soft-active state. |
| `createdByUserId` | Required | Creator UID. |
| `email`, `phone`, `address`, `notes` | Optional | Contact details; email is validated when supplied. |
| `leadTimeDays` | Optional | Non-negative whole number. |
| `createdAt`, `updatedAt` | Required | Server timestamps. |

Inventory items optionally link to a supplier with `supplierId`. Purchase
orders also link to a supplier by ID.

### `dailyStockTransactions/{YYYY-MM-DD__itemId}`

One document aggregates all stock changes for one inventory item during one
calendar day in the cafe's `America/New_York` timezone. Its deterministic
document ID prevents duplicate daily records for an item and date. The date
field supports equality and bounded date-range history queries.

| Field | Requirement | Meaning |
|---|---|---|
| `inventoryItemId`, `inventoryItemName` | Required | Item ID and display-name snapshot. |
| `date` | Required | Cafe-local date in `YYYY-MM-DD` form. |
| `openingQuantity`, `closingQuantity` | Required | Stock at the start of the tracked period and after the latest change. |
| `totalAdded`, `totalRemoved` | Required | Positive magnitudes for explicit additions and removals. |
| `adjustmentIncrease`, `adjustmentDecrease` | Required | Positive magnitudes for adjustment increases and decreases. |
| `netQuantityChange` | Required | `totalAdded - totalRemoved + adjustmentIncrease - adjustmentDecrease`. |
| `businessDayStart`, `businessDayEnd` | Required | Timestamp bounds for the cafe-local day, including daylight-saving transitions. |
| `notes` | Required | Optional user notes retained for changes during the day. |
| `userIds` | Required for new writes; optional on legacy records | Unique UIDs of users who contributed a stock change to this daily aggregate. Existing records without the field have no recoverable contributor attribution; an update while the business day is still open records only the updating user. |
| `createdAt`, `updatedAt` | Required | Server timestamps; `updatedAt` changes on each aggregate update. |

Stock operations and the aggregate are written in one Firestore transaction.
The inventory document stores `stockAggregationDate` to identify the day of its
latest quantity change. The first stock change creates that day's record with
the current stock as its opening quantity; a new day gets a separate record
without changing or deleting earlier records. Positive opening stock on a
newly created inventory item is recorded as an addition from zero. The current
day may be updated; rules reject updates after the stored business-day end and
keep those bounds immutable. The client calculates the bounds in the cafe
timezone; Firestore rules do not independently verify that the stored bounds
match the date and timezone. A trusted server endpoint would be needed if
tamper-resistant historical immutability against direct writes from signed-in
clients is required. Existing
`inventory/{itemId}/stockTransactions/{transactionId}` documents are retained
and readable for compatibility, but new stock operations do not write
per-operation documents there.

The history page queries a selected inclusive date range, then filters daily
records by item, contributor, and operation types present in each aggregate.
An aggregate may include additions, removals, and adjustments on the same day,
so an operation-type filter means “the day includes this kind,” not that the
daily record represents one individual operation.

### `purchaseOrders/{orderId}`

| Field | Requirement | Meaning |
|---|---|---|
| `uid` | Required | UID of the purchase order's creator; not an access filter. |
| `supplierId`, `supplierNameSnapshot` | Required | Supplier relationship and name snapshot at order creation. |
| `status` | Required | `draft`, `submitted`, `partially_received`, `received`, or `cancelled`; new orders start as `draft`. |
| `createdByUserId` | Required | Creator UID. |
| `expectedAt`, `receivedAt`, `notes`, `currency` | Optional | Expected/actual dates, notes (up to 4000 characters), and three-letter currency code. |
| `createdAt`, `updatedAt` | Required | Server timestamps. |

The supplier name snapshot preserves the order’s original supplier label if
the supplier record is renamed.

### `purchaseOrders/{orderId}/items/{itemId}`

Order lines are a subcollection so an order is not constrained by Firestore’s
document-size limit. The parent path supplies `purchaseOrderId` in the
TypeScript model; it is not duplicated in the stored line. Ownership is
inherited from the parent purchase order.

| Field | Requirement | Meaning |
|---|---|---|
| `inventoryItemId`, `createdByUserId` | Required | Inventory relation and creator UID. |
| `itemNameSnapshot`, `unit` | Required | Item name and unit as ordered. |
| `skuSnapshot` | Optional | SKU at order time. |
| `quantityOrdered` | Required | Finite quantity greater than zero. |
| `quantityReceived` | Required | Starts at zero; must remain between zero and ordered quantity. |
| `unitCost` | Required | Non-negative cost; currency is inherited from the parent purchase order. |
| `createdAt`, `updatedAt` | Required | Server timestamps. |

The snapshots avoid requiring joins to display historical order lines.

## Validation and query notes

Validation lives in the data/service layer and covers required names/IDs,
finite non-negative quantities and prices, stock-operation sign and quantity
conservation, supported purchase-order status values, and basic string
length/format limits. Firestore security rules enforce authentication and
data-integrity constraints for client writes.

Inventory, category, supplier, purchase-order, and daily stock aggregate reads
are shared across signed-in users; creator UIDs are not access filters.
Daily aggregate contributor UIDs support history filtering but do not grant
or restrict access. Inventory discovery filters and sorting are applied to
the already-loaded inventory set. Daily history uses a bounded date-range
query; legacy stock history and order-line subcollections use a single-field
timestamp ordering. No new composite index is introduced by this model.

The dashboard derives counts and valuation-by-category data from the inventory
collection read it already needs. It reads daily aggregates for the most recent
seven cafe business dates using a bounded date query. Valuation uses current
quantity multiplied by `costPerUnit`; items without a cost are excluded, and
amounts in different currencies are kept separate rather than converted.

## Manual setup / migration

- No existing documents are rewritten or deleted; no database migration is
  required for the code changes.
- The `dailyStockTransactions` collection is created automatically on its
  first stock change. Existing per-operation history is not backfilled into
  daily aggregates; daily history begins with the first operation recorded by
  this implementation.
- Publish the updated rules before deploying client code that writes
  contributor UIDs. No data migration is needed. Historical aggregate
  documents remain readable without `userIds` and cannot be backfilled with
  accurate contributors from aggregated data.
- Publish the reviewed [`firestore.rules`](../firestore.rules) in Firebase
  Console → Firestore Database → Rules. Cafe operational data is available
  to any authenticated user; user profiles remain private to their owner.
- [`firebase.json`](../firebase.json) points the Firebase CLI at this rules
  file. After authenticating the CLI and selecting the correct Firebase
  project, deploy with
  `firebase deploy --only firestore:rules --project YOUR_PROJECT_ID`. Review
  the rules and project before publishing.
- Existing `uid` values are preserved as creator metadata, but are not used to
  filter reads or authorize edits. No UID values are backfilled or changed.
- No new composite index is required for the current service queries.
- Legacy inventory items will only gain the new timestamp/author fields when
  subsequently written through the updated services; they are not backfilled.
