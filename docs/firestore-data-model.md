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
values remain readable. A positive opening quantity creates its stock
transaction atomically with the new inventory document.

Firestore creates collections when their first document is written. New
collections described below remain unused until their corresponding service
is called. Signed-in users share inventory, categories, and inventory stock
history; authentication keeps unauthenticated users out. User profiles remain
private, while the not-yet-exposed supplier and purchase-order services retain
their owner-scoped access. The rules are in
[`firestore.rules`](../firestore.rules) and are not deployed automatically.

## Collections and relationships

Document IDs are Firestore-generated IDs unless noted. Relationships are
stored as IDs rather than `DocumentReference` values, so documents remain
portable and can be read without client-side reference objects.

### `users/{uid}`

The document ID is the Firebase Authentication UID.

| Field | Requirement | Meaning |
|---|---|---|
| `role` | Required | `owner`, `manager`, or `staff`; new client-created profiles default to `staff`. |
| `active` | Required | Whether the profile is enabled. |
| `email`, `displayName` | Optional | Profile details. |
| `createdAt`, `updatedAt` | Required | Firestore server timestamps. |

Inventory authors, supplier creators, purchase-order creators, and stock
transaction actors refer to this UID. Roles must be protected by security
rules or trusted administration; client validation is not authorization.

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
| `uid` | Required | Firebase Auth UID that owns the supplier. |
| `name` | Required | Non-empty supplier name. |
| `active` | Required | Soft-active state. |
| `createdByUserId` | Required | Creator UID. |
| `email`, `phone`, `address`, `notes` | Optional | Contact details; email is validated when supplied. |
| `leadTimeDays` | Optional | Non-negative whole number. |
| `createdAt`, `updatedAt` | Required | Server timestamps. |

Inventory items optionally link to a supplier with `supplierId`. Purchase
orders also link to a supplier by ID.

### `inventory/{itemId}/stockTransactions/{transactionId}`

Stock history is nested under the inventory item it affects. The parent path
provides the item relationship; `inventoryItemId` is added to the TypeScript
model when reading and is not redundantly stored in each transaction. Access
is inherited through the parent inventory item and is available to signed-in
users.

| Field | Requirement | Meaning |
|---|---|---|
| `kind` | Required | `addition`, `removal`, or `adjustment`. |
| `reason` | Required | Non-empty explanation (up to 500 characters). |
| `quantityChange` | Required | Signed, finite, non-zero change: additions positive, removals negative; adjustments may be either. |
| `previousQuantity`, `resultingQuantity` | Required | Non-negative quantities with `resultingQuantity = previousQuantity + quantityChange`. |
| `userId` | Required | UID of the actor. |
| `createdAt`, `updatedAt` | Required | Server timestamps. Transactions are written append-only; `updatedAt` is set at creation and not subsequently changed. |

Stock updates use a Firestore transaction to update the inventory quantity and
append its history entry atomically, preventing concurrent adjustments from
recording a stale previous quantity.

### `purchaseOrders/{orderId}`

| Field | Requirement | Meaning |
|---|---|---|
| `uid` | Required | Firebase Auth UID that owns the purchase order. |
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
finite non-negative quantities and prices, transaction sign and quantity
conservation, supported status/role values, and basic string length/format
limits. Firestore security rules must enforce equivalent authorization and
integrity constraints for untrusted clients.

Inventory and category reads are shared across signed-in users; stock history
is readable for every shared inventory item. Supplier and purchase-order
queries remain scoped with `uid == currentAuthUid`. Lists are sorted
client-side, avoiding an equality-plus-order composite index. Stock history
and order-line subcollections use a single-field timestamp ordering. No new
composite index is introduced by this model. Future collection-group reporting
across nested stock transactions or purchase-order items may require composite
indexes and must be added alongside the query that needs them.

## Manual setup / migration

- No existing documents are rewritten or deleted; no database migration is
  required for the code changes.
- Publish the reviewed [`firestore.rules`](../firestore.rules) in Firebase
  Console → Firestore Database → Rules. Inventory, categories, and stock
  history are available to any authenticated user; user profiles remain
  private and supplier/purchase-order records remain owner-scoped.
- [`firebase.json`](../firebase.json) points the Firebase CLI at this rules
  file. After authenticating the CLI and selecting the correct Firebase
  project, deploy with
  `firebase deploy --only firestore:rules --project YOUR_PROJECT_ID`. Review
  the rules and project before publishing.
- Existing inventory/category `uid` values are preserved as metadata, but are
  no longer used to filter reads or authorize edits. No UID values are
  backfilled or changed by this code.
- No new composite index is required for the current service queries.
- Legacy inventory items will only gain the new timestamp/author fields when
  subsequently written through the updated services; they are not backfilled.
