# Karl's Cafe Inventory

A responsive inventory management dashboard for Karl's Cafe. Signed-in team
members can review inventory health, find items, make stock changes, and inspect
daily stock activity.

## Features

- **Inventory dashboard** with item and quantity totals, low- and out-of-stock
  counts, inventory valuation, low-stock items, recent stock movement, and
  recent stock activity.
- **Inventory discovery** with search by item name, SKU, or category; category,
  stock-status, and active-status filters; and sorting.
- **Inventory item management** in the Manage Items tab. Reuse inventory search
  to select and edit an item's name, category, quantity, unit, and low-stock
  threshold. Items can be activated or deactivated; the Delete item action
  deactivates the record rather than removing it, preserving its stock history.
- **Configurable low-stock thresholds** when adding or editing items. New items
  default to a threshold of 2.
- **Stock management** for additions, removals, and adjustments, with
  validation that prevents negative inventory. Quantity edits in Manage Items
  are recorded as stock adjustments in daily history.
- **Daily stock history** that aggregates changes into one record per item per
  cafe business day. The history supports date, item, contributor, and
  transaction-type filters.
- **Authentication** using Firebase Authentication, with persistent sessions,
  sign-out, password reset, and a private Firestore profile for each signed-in
  user.
- **Shared cafe inventory:** all authenticated users have the same application
  access; the app does not use user roles.

The sign-in screen does not provide self-service registration. Accounts must be
provisioned in Firebase Authentication. Supplier and purchase-order services
and data models exist in the codebase, but those workflows are not currently
exposed in the application navigation.

## Technology

- React 19 and TypeScript
- Vite
- Tailwind CSS 4
- Firebase Authentication and Cloud Firestore
- Vitest, Testing Library, and jsdom

## Requirements

- Node.js and npm
- A Firebase project with **Email/Password Authentication** enabled and a
  **Cloud Firestore** database
- Java installed to run the Firebase emulators used by the integration tests

## Getting started

1. Install dependencies:

   ```sh
   npm install
   ```

2. Create a `.env.local` file in the project root and fill in the Firebase web
   app configuration from Firebase Console → Project settings → Your apps:

   ```dotenv
   VITE_FIREBASE_API_KEY=your-api-key
   VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your-project-id
   VITE_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
   VITE_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
   VITE_FIREBASE_APP_ID=your-app-id
   VITE_MEASUREMENT_ID=your-measurement-id
   ```

   The `.env.local` file is ignored by Git. Do not commit environment files
   containing project configuration.

3. In Firebase Console, enable the Email/Password sign-in provider, create
   Firestore, and provision user accounts. The app creates or synchronizes a
   user's profile after their first successful sign-in.

4. Publish the Firestore rules in `firestore.rules` to the intended Firebase
   project. The rules are not deployed automatically. After authenticating the
   Firebase CLI, deploy them with:

   ```sh
   npx firebase-tools@15.1.0 deploy --only firestore:rules --project YOUR_PROJECT_ID
   ```

5. Start the development server:

   ```sh
   npm run dev
   ```

   Vite prints the local URL in the terminal.

## Available commands

| Command | Description |
|---|---|
| `npm run dev` | Start the Vite development server. |
| `npm run build` | Type-check the application and create a production build in `dist/`. |
| `npm run preview` | Preview the production build locally. Run `npm run build` first. |
| `npm run lint` | Run ESLint. |
| `npm test` | Type-check and run the test suite. Emulator-dependent tests are skipped when the emulators are not configured. |
| `npm run test:emulators` | Start demo-project Auth and Firestore emulators, then run the test suite against them. This uses `demo-kcim-qa` and does not target live project data. |

## Data and stock history

The app uses Cloud Firestore for inventory and profile persistence. Its main
collections include:

- `users/{uid}` — the signed-in user's private profile.
- `inventory/{itemId}` — current item quantities, unit, category, thresholds,
  active status, and optional cost and SKU details.
- `categories/{categoryId}` — inventory categories.
- `dailyStockTransactions/{date__itemId}` — one aggregate per item and business
  date.

Stock operations update the inventory quantity and daily aggregate in a
Firestore transaction. The aggregate records opening and closing quantities,
total additions and removals, adjustment totals, net change, notes, and
contributing user IDs. New operations do not create a separate history
document for every stock modification.

Business dates use the `America/New_York` timezone. A new date creates a new
aggregate on that item's next stock change; earlier aggregates are retained.
The history collection begins recording when the new stock-tracking workflow
is used and is not backfilled from legacy per-operation records.

Manage Items saves changes to the existing inventory document, so its document
ID remains unchanged. Quantity changes are recorded atomically with the daily
stock aggregate as adjustments. Deactivating or deleting an item updates its
active status but keeps the inventory record and history; the item can be
reactivated later.

For collection fields, compatibility details, relationships, and security-rule
notes, see [`docs/firestore-data-model.md`](docs/firestore-data-model.md).

## Project structure

```text
src/
  components/   React pages and reusable UI
  hooks/        Inventory, category, and supplier data hooks
  services/     Firebase access, validation, analytics, and date utilities
  types/        TypeScript data models
tests/          Unit and Firebase emulator integration tests
docs/           Firestore data model and rollout notes
firestore.rules Firestore access and data-integrity rules
firebase.json  Firebase CLI and emulator configuration
```

## Security notes

- Firestore rules require authentication for shared cafe data.
- User profiles are readable and writable only by their owner.
- Inventory, categories, and daily stock history are shared among authenticated
  users; creator IDs are metadata, not access restrictions.
- The application does not hard-delete inventory documents. Its Delete item
  action deactivates the item and retains related history.
- Review the rules and Firebase project before deploying. Deploying rules is a
  separate step from building or hosting the web app.
