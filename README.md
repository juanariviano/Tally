<div align="center">

<img src="apps/web/src/app/icon.svg" alt="Tally logo" width="88" height="88">

# Tally

**Track group expenses and see who needs to pay whom.**<br>
For roommates, travel companions, and anyone who shares bills.

![Next.js 16](https://img.shields.io/badge/Next.js-16-171717?logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Auth%20%2B%20Firestore-DD2C00?logo=firebase&logoColor=white)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind%20CSS-4-087EA4?logo=tailwindcss&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-workspace-225A47?logo=pnpm&logoColor=white)

[How it works](#-how-it-works) · [Get started](#-run-tally) · [Sample data](#-try-tally-with-sample-data) · [API](#-api) · [Testing](#-testing) · [Security](#-data-access-and-storage) · [Repository layout](#-repository-layout)

</div>

## 🧭 How it works

Record who paid and who shares the expense. Tally updates each member's balance
and calculates the transfers when an admin starts a settlement. Anyone with an
invite link can join as a guest by entering their name.

| Task | What you can do |
| --- | --- |
| Split a bill | Split evenly, pay for yourself, charge the full amount to one person, enter custom amounts, or split by receipt item. |
| Record an expense from a receipt | Scan a receipt photo with Qwen 3.8 27B through Groq after setting up an API key. Review the results before saving the expense. |
| Record expenses offline | Save expenses to a local queue. Tally submits them when your connection returns. |
| Settle up | Under **Belum lunas** (Pending), members see the transfers they need to send or receive. Admins see every pending transfer. Recipients can confirm a transfer after the payer marks it as sent. |
| Remind a payer | Recipients and admins can send a Tally notification or open a draft message via **WhatsApp manual** (Manual WhatsApp reminder). |
| Check your inbox | Open **Notifikasi** (Notifications) to see reminders and payment status updates. The navigation badge counts unread messages among the 20 most recent. |

```mermaid
flowchart LR
    Web["Browser · Next.js"] -->|"Read according to access rules"| DB[("Firestore")]
    DB -.->|Real-time updates| Web
    Web -->|"POST /api/{fn}"| API["Next.js Route Handler · Vercel"]
    API --> Server["@tally/server · validation and authorization"]
    Server --> Core["@tally/core · splits and balances"]
    Server -->|Write expenses and balances| DB
```

Tally uses Firebase Auth and Firestore. The server updates expenses and balance
summaries in a single Firestore transaction. The browser receives updates through
listeners and keeps session data in memory for offline use. To keep data and drafts
across sessions on a personal device, turn on **Akun → Perangkat tepercaya**
(Account → Trusted device). Tally runs on Firebase Spark and Vercel Hobby.
[Tally architecture](docs/ARSITEKTUR.md) · [Hosting decision](docs/adr/0009-backend-vercel-tanpa-blaze.md)

<details>
<summary><b>Splitting and settlement rules</b></summary>

- Tally stores all amounts as whole Indonesian rupiah.
- The largest remainder method ensures that the shares add up to the total.
  When weights are equal, members receive the leftover rupiah in the order they
  joined. Splitting Rp100,000 three ways yields Rp33,334, Rp33,333, and Rp33,333.
- Tally allocates receipt taxes, service charges, and discounts in proportion to
  each member's subtotal.
- The settlement algorithm matches the member who owes the most with the member
  who is owed the most. For `n` members, this greedy algorithm generates at most
  `n − 1` transfers. Finding the global minimum number of transfers is NP-hard.

[Split implementation](packages/core/src/split.ts) · [Settlement implementation](packages/core/src/settle.ts)

</details>

## 🚀 Run Tally

Use Node.js 22 and the pnpm version specified in [`package.json`](package.json).
After cloning the repository, run all commands from the repository root.

```bash
corepack enable pnpm
pnpm install --frozen-lockfile
```

### With the Firebase emulators

Use this mode for local development and testing. The Firebase Emulator Suite uses
the local project ID `demo-tally` and requires Java 21.

1. Start the Auth and Firestore emulators in one terminal.

   ```bash
   pnpm emulators
   ```

2. Once the emulators are ready, load the sample data from another terminal.

   ```bash
   pnpm seed
   ```

3. Start the app, then open [localhost:3000](http://localhost:3000).

   ```bash
   pnpm dev:emulator
   ```

### With your own Firebase project

If `apps/web/.env.local` is missing, create it from the example configuration.

```bash
cp apps/web/.env.example apps/web/.env.local
```

Set the Firebase environment variables and service account credentials in that
file, then start the app. The setup guide explains where to find these values
and how to prepare a Vercel deployment.
[Manual setup guide](docs/SETUP-MANUAL.md)

```bash
pnpm dev
```

> [!IMPORTANT]
> `pnpm dev` reads and writes data in the Firebase project you configure. If you enforce App Check, Firestore may reject requests from localhost. Use `pnpm dev:emulator` to test groups and notifications with local data.

<details>
<summary><b>Feature configuration and App Check</b></summary>

| Variable | Purpose |
| --- | --- |
| `RECEIPT_AI_*` | Configures the receipt scanning provider, model, and API key. |
| `NEXT_PUBLIC_FIREBASE_VAPID_KEY` | Enables push notifications through Firebase Cloud Messaging (FCM). |
| `NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY` | Sets the reCAPTCHA Enterprise site key registered with Firebase App Check for the production domain. |
| `ENFORCE_APP_CHECK` | Set to `true` in the Vercel Production environment to require App Check tokens for the API. Configure Cloud Firestore separately in the Firebase Console. |
| `CRON_SECRET` | Authenticates the scheduled reminder job on Vercel. |

[See all variables in .env.example](apps/web/.env.example)

</details>

## 🧪 Try Tally with sample data

1. Sign in to the app connected to the emulator with the email `juan@contoh.id`
   and the password `tally123`.
2. Open **Liburan Bali 2026**, select **Catat** (Record), and enter
   `Es kelapa 60rb` as the title. Tally reads `60rb` as Rp60,000 and fills in the amount.
3. Save the expense and see how it affects balances in **Ringkasan** (Summary).
4. Open **Pelunasan** (Settlement) to see transfers awaiting confirmation.
   Open **Anggota** (Members) to create an invite link.
5. Open **Notifikasi** (Notifications) and select an unread message to see the
   navigation badge count decrease.

## 🔌 API

App operations use `POST /api/{fn}` with a JSON body. When
`ENFORCE_APP_CHECK=true`, the API requires a token in the `X-Firebase-AppCheck`
header. Endpoints that require sign-in also take a Firebase ID token in the
`Authorization: Bearer` header.

The server returns `{ result }` on success. On failure, it returns
`{ error: { code, message } }` and may include `details`. Call `previewInvite`
before signing in to display the invitation.

| Operation | Example endpoints |
| --- | --- |
| Groups and members | `createGroup`, `addMember`, `closeGroup`, `deleteGroup` |
| Invitations | `createInvite`, `previewInvite`, `joinGroup` |
| Expenses and receipts | `addTransaction`, `updateTransaction`, `deleteTransaction`, `scanReceipt` |
| Settlements | `settleUp`, `markSettlementPaid`, `confirmSettlement`, `rejectSettlement` |
| Notifications and manual reminders | `markNotificationRead`, `sendSettlementReminder` |
| Scheduled reminders | `GET /api/cron/reminders` with `CRON_SECRET` |

[Handler list](packages/server/src/handlers/index.ts) · [Input and output types](packages/core/src/api.ts)

## ✅ Testing

| Command | What it runs |
| --- | --- |
| `pnpm check:quick` | Type checking, linting, and unit tests. |
| `pnpm test` | Money logic tests, property-based tests, and server unit tests with Vitest and fast-check. |
| `pnpm test:emulator` | Server integration tests and Firestore security rules tests against the emulators. |
| `pnpm check` | Quick checks and emulator tests. |
| `pnpm build` | Next.js production build. |
| `pnpm test:e2e` | Playwright tests with the emulators, sample data, and a running app. |
| `pnpm audit --prod` | Checks production dependencies for known security advisories. |

To run Playwright locally, start the emulators with Java 21, load the sample data,
and start the app as described in [With the Firebase emulators](#with-the-firebase-emulators).
Playwright uses Google Chrome for the local mobile project. Install Firefox and
WebKit before running cross-browser tests.

```bash
pnpm --filter @tally/web exec playwright install firefox webkit
pnpm test:e2e
```

`pnpm deploy:rules --project PROJECT_ID` deploys Firestore security rules and indexes.
`pnpm deploy:all --project PROJECT_ID` also enables email and anonymous sign-in.
Enable Google sign-in in the Firebase Console. [Firebase setup guide](docs/SETUP-MANUAL.md#1-firebase)

[CI configuration](.github/workflows/ci.yml) · [Playwright configuration](apps/web/playwright.config.ts)

## 🔒 Data access and storage

- Firestore rules limit reads of group data to group members. Group writes go
  through the API. Firestore rules let users change their own display names directly.
- In production, enforce App Check for Cloud Firestore in the Firebase Console
  and set `ENFORCE_APP_CHECK=true` for the Tally API. The server checks the user's
  identity, the request schema, and the user's role before writing.
- Invite tokens expire, can be revoked, and are stored as hashes. Claim links are
  tied to a membership when created and can only be used once. Only regular
  members with a guest account that can still be verified can reclaim a membership.
- Only account owners can read their inboxes. Push notifications show a generic
  message. Payment details are available in the inbox. Signing out clears local
  drafts and disables push notifications on that device.
- Tally sends receipt photos to the scanning provider when you request a scan.
  It stores the expense details you confirm.
- Payers, recipients, and admins can view payment proof photos up to 700 KB from
  the server. Tally excludes these photos from the persistent cache and deletes
  them when the group closes. Admins can delete closed groups and their history.
- Store service account keys, receipt scanning API keys, and `CRON_SECRET` in
  server environment variables. [Firestore security rules](firestore.rules) · [Security details](docs/ARSITEKTUR.md)

## 🗂️ Repository layout

```text
Tally/
├── .github/
│   └── workflows/
│       └── ci.yml              # GitHub Actions checks and build
├── apps/
│   └── web/                    # Next.js app and Playwright tests
├── docs/
│   ├── adr/                    # Architecture decision records
│   ├── ARSITEKTUR.md
│   ├── KEPUTUSAN.md
│   └── SETUP-MANUAL.md
├── packages/
│   ├── core/                   # Money logic and API contracts
│   └── server/                 # API, authentication, and Firestore services
├── tests/
│   └── rules/                  # Firestore security rules tests
├── .editorconfig
├── .gitignore
├── .nvmrc                      # Node.js version
├── README.md
├── firebase.json               # Firebase and emulator configuration
├── firestore.indexes.json
├── firestore.rules
├── package.json                # Workspace scripts
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
└── tsconfig.base.json
```

[Web app routes, components, and utilities](apps/web/README.md#-app-layout)

<details>
<summary><b>Core and server packages and Firestore tests</b></summary>

```text
packages/
├── core/
│   └── src/
│       ├── testing/            # Data generators for property-based tests
│       ├── api.ts              # Endpoint contracts
│       ├── balances.ts         # Net balances by member
│       ├── ledger.ts           # Balance summary updates and transaction order
│       ├── money.ts            # Integer arithmetic for rupiah amounts
│       ├── schemas.ts          # Shared validation schemas
│       ├── settle.ts           # Settlement transfer calculation
│       └── split.ts            # Expense splitting
└── server/
    ├── scripts/
    │   └── seed.ts             # Sample accounts and groups for the emulators
    ├── src/
    │   ├── ai/                 # Receipt scanning providers and validation
    │   ├── handlers/           # Endpoint mapping and request validation
    │   ├── lib/                # Firebase Admin SDK, images, tokens, and logging
    │   ├── policies/           # Member and admin access checks
    │   ├── services/           # Business operations and Firestore transactions
    │   ├── http.ts             # HTTP adapter and token verification
    │   └── index.ts            # Server package entry point
    └── test/                   # Integration tests against the emulators
```

```text
tests/
└── rules/
    ├── env.ts
    ├── firestore.rules.test.ts
    └── vitest.config.ts
```

</details>

## 📚 Documentation

| Document | Contents |
| --- | --- |
| [Architecture](docs/ARSITEKTUR.md) | Write flow, Firestore data model, and access checks. |
| [Setup guide](docs/SETUP-MANUAL.md) | Firebase, Vercel, receipt scanning, and notifications. |
| [Decision log](docs/KEPUTUSAN.md) | Summary of product and technical decisions. |
| [Web app](apps/web/README.md) | Routes and components, browser support, and content security policy. |
