<div align="center">

<img src="src/app/icon.svg" alt="Tally logo" width="64" height="64">

# @tally/web

**Next.js app for tracking shared expenses and settling up.**

[Run the app](#-run-the-app) · [App layout](#-app-layout) · [Browser support](#-browser-support) · [Security](#-content-security-policy)

</div>

## 🚀 Run the app

Run development and testing commands from the repository root. The main README
covers setup with the Firebase Emulator Suite or your own Firebase project.
[Run Tally](../../README.md#-run-tally)

The interface uses Tailwind CSS and Radix-based shadcn/ui components. Motion
handles animations. React Hook Form and Zod handle forms.

## 🗂️ App layout

```text
apps/web/
├── e2e/
│   ├── alur-utama.spec.ts       # Groups, invitations, expenses, and settlements
│   ├── kalkulator.spec.ts       # Receipt splitting calculator
│   └── web-platform.spec.ts     # Cross-browser UI behavior
├── public/
│   └── firebase-messaging-sw.js # Service worker for push notifications
├── src/
│   ├── app/                     # Pages, app assets, and route handlers
│   ├── components/              # UI, forms, and navigation
│   ├── hooks/                   # Session, Firestore listeners, theme, and offline queue
│   └── lib/                     # Firebase, date formatting, images, and utilities
├── .env.example                 # Sample configuration for local development and production
├── AGENTS.md
├── README.md
├── components.json              # shadcn/ui configuration
├── next.config.ts               # Next.js configuration and HTTP headers
├── package.json
├── playwright.config.ts
└── vercel.json                  # sin1 region and reminder schedule
```

<details>
<summary><b>Pages and API routes</b></summary>

```text
src/app/
├── (app)/                       # Signed-in area
│   ├── akun/                    # Profile, notifications, and theme
│   ├── notifikasi/              # Inbox and read status
│   └── groups/                  # Group list
│       ├── page.tsx
│       └── [groupId]/           # Group summary and navigation
│           ├── anggota/         # Members, payment methods, and invitations
│           ├── pengaturan/      # Rename groups, manage reminders, close or delete groups
│           ├── settle/          # Settlements
│           ├── transaksi/       # Expense list
│           │   ├── [txId]/      # Expense details
│           │   │   └── ubah/    # Edit an expense
│           │   └── baru/        # New expense form
│           ├── layout.tsx
│           └── page.tsx
├── (auth)/
│   ├── daftar/
│   ├── lupa-sandi/
│   └── masuk/
├── api/
│   ├── [fn]/                    # POST /api/{fn} → @tally/server
│   └── cron/
│       └── reminders/           # GET /api/cron/reminders
├── join/
│   └── [token]/                 # Invitation preview and guest access
├── pwa-icon/
│   └── [size]/                  # App icons by size
├── globals.css
├── icon.svg
├── landing.css
├── layout.tsx
├── manifest.ts
└── page.tsx                     # Home page and receipt splitting calculator
```

</details>

<details>
<summary><b>Components, hooks, and utilities</b></summary>

```text
src/
├── components/
│   ├── app/                     # App shell and group navigation
│   ├── auth/                    # Authentication actions
│   ├── brand/                   # Logo
│   ├── feedback/                # Save, empty, error, and offline states
│   ├── groups/                  # Group creation form
│   ├── landing/                 # Home page, receipt demo, and calculator
│   ├── layout/                  # Headers, panels, and page transitions
│   ├── members/                 # Avatars, invitations, and member editing
│   ├── money/                   # Amount formatting and balance displays
│   ├── motion/                  # UI animations
│   ├── settle/                  # Transfer cards and payment confirmation
│   ├── transactions/            # Expense forms and lists
│   ├── ui/                      # shadcn/ui components
│   ├── ui-extra/                # Additional Tally UI controls
│   └── providers.tsx            # App providers
├── hooks/
│   ├── use-group.tsx            # Group balances, members, and transfers
│   ├── use-notifications.tsx    # Inbox and unread count
│   ├── use-outbox.tsx           # Retries queued expenses
│   └── use-transactions.ts      # Firestore expense listener
└── lib/
    ├── firebase/
    │   ├── callable.ts          # Typed API client
    │   ├── client.ts            # Firebase SDK for the browser
    │   └── config.ts            # Cloud project or emulator configuration
    ├── images.ts                # Compresses receipt and payment proof photos
    ├── messaging.ts             # Push notifications
    └── outbox.ts                # Local queue storage
```

</details>

## 🌐 Browser support

Tally targets Chrome and Edge 111, Firefox 128, and Safari 16.4 on macOS and iOS
as minimum versions. CI runs smoke tests on Chromium, Firefox, and WebKit with
an iPhone device profile. The Playwright version pinned in the repository
determines which browser versions CI uses. [Playwright configuration](playwright.config.ts)

## 🔒 Content security policy

The Content Security Policy (CSP) restricts form submissions to the Tally origin.
It also blocks `<base>` elements, plugins, and embedding of Tally pages.

Test `script-src` in report-only mode before enforcing it. Check Google Sign-In,
App Check, and the inline scripts Next.js uses for hydration and streaming.
[Header configuration](next.config.ts) · [Tally architecture](../../docs/ARSITEKTUR.md)
