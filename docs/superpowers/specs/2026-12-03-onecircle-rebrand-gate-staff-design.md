# OneCircle: rebrand, gate register and staff (Phase 0 + Phase 1) — design

- **Date:** 2026-12-03
- **Branch:** `enhancement` (from `main` at `b5651ef`), local only, nothing pushed
- **Reader-friendly roadmap:** `docs/ONECIRCLE-ROADMAP.md` (all phases, plain language)
- **Database:** dev DB (`buildinmaint-dev`) only. Production migrations happen later, with the owner's explicit go-ahead.

## Goal

1. Rename the app from "Build Maintain" to **OneCircle** ("One Platform | One Community"), with the new logo, favicon and a brand theme.
2. Add a **gate register**: a `WATCHMAN` login records visitors in and out on a phone; admins see and export the register; members see their own flat's visitors.
3. Turn **Cleaners into Staff** with a role (Cleaner, Watchman, Gardener, Lift Operator, Other), keeping all pay logic and numbers identical.

The rule for the whole round: existing behaviour and numbers do not change.

## Decisions (made with the owner)

| Topic | Decision |
|---|---|
| Scope of this round | Rebrand + roadmap + Phase 1 (gate + staff). Society/wing/unit is a later phase. |
| Brand colours | New `onecircle` theme, made the default; the 8 existing themes stay. |
| Who records visitors | A `WATCHMAN` role with its own login and a `/gate` screen. |
| Watchman pay | Cleaners → Staff with a `role` column; same tables and logic. |
| Approach | Additive modules beside the existing `Building` model (approach A). |

## Part 0: rebrand

### Assets
- Move the 4 PNGs from the repo root into `brand/` (tracked): the wordmark `onecircle-logo.png`, the marks `onecircle-mark.png` (white background) and `onecircle-mark-transparent.png`, and `brand-colours.png`.
- Generate with the committed script `scripts/make-brand-icons.mjs` (`sharp`, already a Next dependency), so the icons can be regenerated if the logo changes:
  - `src/app/icon.png` (64×64 favicon with rounded corners via the Next file convention; replaces `src/app/icon.svg`)
  - `src/app/apple-icon.png` (180×180)
  - `public/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` (mark centred in the maskable safe zone on a `#013584` background)
  - `public/brand/onecircle-logo.png` (wordmark, trimmed, for the login page)
  - Android `mipmap-*/ic_launcher*.png`
- The transparent mark has stray pixels around the "1", and its navy "1" would vanish on a dark background. So every icon is generated from the **white-background** mark on a white tile, and the Android adaptive icon background is white. Check by eye at small sizes.
- **Local DB:** development moves to a Docker Postgres (`onecircle-db`, port 5433) holding a copy of the dev DB. Login still uses the cloud dev Supabase project (owner's choice, 2026-12-03).

### Text
| Where | Change |
|---|---|
| `src/app/layout.tsx` metadata | title `OneCircle`, description = tagline |
| `src/app/manifest.ts` | `name: "OneCircle"`, `short_name: "OneCircle"`, `theme_color: #013584` |
| `src/app/login/page.tsx` | wordmark image + tagline in place of the "Build Maintain" title |
| `src/components/nav-shell.tsx` | header text `OneCircle`, logo = mark image |
| `src/lib/export/dues-workbook.ts` | `wb.creator = "OneCircle"` |
| PDF titles / receipt image | any "Build Maintain" text becomes "OneCircle" (grep confirms there is none today) |
| `android/` | `android:label="OneCircle"`, saved-image folder `Pictures/OneCircle`, receipt name, launcher icons, `versionCode 3` / `versionName 1.2`. Package `app.buildmaintain` and the signing key stay, so it installs over the old app. |
| `README.md` | name + tagline |

The web address `buildinmaint.vercel.app` and the `assetlinks.json` package stay unchanged.

### Theme `onecircle`
- New first entry in `THEMES` (`src/lib/themes.ts`): name "OneCircle", font Plus Jakarta Sans, swatches `#013584 / #015ECB / #F4F8FD`, `darkMode: true`, no widgets.
- `globals.css`: a `[data-skin="onecircle"]` block and its dark block. The token mapping in light mode:
  - `--primary` `#015ECB`
  - sidebar `#013584`, sidebar-accent `#01459A`
  - `--ring` `#0371E2`
  - `--accent` `#B9E5FC` (with Deep Navy text)
  - charts `#015ECB`, `#269AF9`, `#38A9FC`, `#4DB6FD`, `#0252AE`
  - background `#F4F8FD`
  
  Dark mode: background `#06142B`, card `#0B1E3D`, `--primary` `#38A9FC`.
- The default theme becomes `onecircle`: `Settings.theme @default("onecircle")`, the theme fallback in code, and the login page's look. A migration changes only the column default. On the dev DB, existing settings rows are updated to `onecircle` by a script. Production rows are left alone (the owner decides at go-live).
- `scripts/check-themes.ts` already checks that every theme has every token, so it covers the new block.

## Part 1: gate register + staff

### 1.1 Role guards become allow-lists (must land first)

Today `requireAdminContext()`, `getAdminNavContext()` (`src/lib/building-context.ts`), `requireRoleOrRedirect()` (`src/lib/auth.ts`) and `src/app/page.tsx` treat any role other than MEMBER/BUILDING_ADMIN as SUPER_ADMIN or as an `/admin` user. With a fourth role, that would leak admin access.

- New pure module `src/lib/roles.ts`:
  - `homeFor(role): "/admin" | "/member" | "/gate"`
  - `ADMIN_ROLES = ["SUPER_ADMIN", "BUILDING_ADMIN"]`
  - `canAccess(role, area: "admin" | "member" | "gate")`
- `requireAdminContext` / `getAdminNavContext`: if the role is not in `ADMIN_ROLES`, redirect to `homeFor(role)`. The SUPER_ADMIN branch checks `=== "SUPER_ADMIN"` explicitly.
- `requireRoleOrRedirect` and `src/app/page.tsx` use `homeFor`.
- Proxy (`src/lib/supabase/middleware.ts`): `/gate` is a protected route. The `/login` bounce condition stays the same (a watchman has a `buildingId`).
- Grep every `role ===` / `role !==` in `src/` and convert any "else = admin" assumption.
- `scripts/check-roles.ts` tests `homeFor`/`canAccess` for every role × area.

### 1.2 Schema (one hand-written, purely additive migration `20261203000000_onecircle_gate_staff`)

```prisma
enum Role { SUPER_ADMIN BUILDING_ADMIN MEMBER WATCHMAN }

enum StaffRole { CLEANER WATCHMAN GARDENER LIFT_OPERATOR OTHER }

enum VisitorType { GUEST DELIVERY CAB SERVICE OTHER }

model Cleaner {            // table name unchanged: "cleaners"
  // ...existing fields...
  role StaffRole @default(CLEANER)
}

model VisitorEntry {
  id           String      @id @default(uuid())
  buildingId   String
  name         String
  phone        String?
  type         VisitorType @default(GUEST)
  flatId       String?
  vehicleNo    String?
  peopleCount  Int         @default(1)
  note         String?
  inAt         DateTime    @default(now())
  outAt        DateTime?
  recordedById String?
  exitedById   String?
  createdAt    DateTime    @default(now())

  building   Building @relation(fields: [buildingId], references: [id], onDelete: Cascade)
  flat       Flat?    @relation(fields: [flatId], references: [id], onDelete: SetNull)
  recordedBy Profile? @relation("VisitorRecordedBy", fields: [recordedById], references: [id], onDelete: SetNull)
  exitedBy   Profile? @relation("VisitorExitedBy", fields: [exitedById], references: [id], onDelete: SetNull)

  @@index([buildingId, inAt])
  @@index([buildingId, outAt])
  @@map("visitor_entries")
}
```

- The migration also enables RLS on `visitor_entries` with no policies, like every other table.
- `ALTER TYPE ... ADD VALUE` cannot run inside a transaction block on older Postgres. Supabase Postgres 15+ allows it, but the new value can't be *used* in the same transaction, and nothing in this migration uses it.
- The Prisma model is kept as `Cleaner` to avoid touching every query. The UI says "Staff". A model rename can happen later if wanted.
- `resetAllData` and building delete already cascade by `buildingId`. Building delete must also remove `WATCHMAN` logins from Supabase auth, the same way it does for members.

### 1.3 Watchman logins

- `/admin/users` gets **Members | Watchmen** tabs (query param `?tab=watchmen`).
- New actions in `src/app/admin/users/watchman-actions.ts`: `createWatchman`, `updateWatchman`, `resetWatchmanPassword`, `setWatchmanActive`, `deleteWatchman`.
  - All use `requireAdminContext()` and `withErrors()`.
  - All filter `role: "WATCHMAN"` and `buildingId`, mirroring how the member actions keep `role: "MEMBER"`.
  - They use the same Supabase-login-then-profile pattern with rollback, `mustChangePassword: true`, password minimum 8, and audit actions `CREATE_WATCHMAN` etc.
- The existing member actions are unchanged.

### 1.4 Gate screen `/gate` (WATCHMAN only)

- `src/app/gate/layout.tsx`: `requireRoleOrRedirect("WATCHMAN")`, the forced-password gate (same as the member layout), the building's theme, and a minimal header (logo, building name, theme toggle, sign out). No sidebar.
- `src/app/gate/page.tsx`:
  - "New visitor" button that opens a dialog form.
  - "Inside now" list (`outAt: null`, newest first) with an **Exit** button on each entry.
  - "Today" list (entries since local midnight IST, capped at 100).
- Actions `src/app/gate/actions.ts`:
  - `addVisitor`: validates and records `recordedById`. If a `flatId` is given, it must belong to the watchman's building.
  - `markExit`: the entry must be in the watchman's building with `outAt` null; it sets `outAt` and `exitedById`.
  - Both use `withErrors()` and an audit log entry.
- Pure validation in `src/lib/visitors.ts`:
  - `parseVisitorInput(form)`: name 1–80 chars; phone optional and normalised with the existing `whatsappNumber`-style digits check; people 1–50; vehicle upper-cased and trimmed.
  - `visitorDuration(inAt, outAt)` and `todayRangeIST()`.
  - Tested in `scripts/check-visitors.ts`.

### 1.5 Admin visitor register `/admin/visitors`

- Uses `requireAdminContext()`. Filters by date from/to (default: today), flat, type and status (inside/left/all), with paging at 50 like the audit log.
- Admins can edit an entry (all fields including the times, with out-time after in-time validated) and delete it, each with an audit entry.
- Admins can also mark an exit.
- Excel export: `GET /api/admin/export/visitors?from=&to=...` using `exceljs` and the same styling helpers as the existing exports.
- Nav item "Visitors" (`DoorOpen` icon), placed after Staff.

### 1.6 Member "My visitors" `/member/visitors`

- Shows visitors where `flatId` is the member's flat, last 90 days, read-only. Members with no flat see an empty state.
- Nav item "My Visitors".

### 1.7 Staff

- New route `/admin/staff` holds the current cleaners page.
- `src/app/admin/cleaners/page.tsx` becomes a `redirect("/admin/staff")`. Its actions file moves into `src/app/admin/staff/` with imports updated.
- The dialog gets a **Role** select (default Cleaner). The table gets a Role column and a role filter.
- Labels change from "Cleaner" to "Staff" where they mean the group. The transaction `head` in `finance.ts` stays as it is unless its text says "Cleaner salary", in which case it becomes "Staff salary". Totals are unchanged.
- `scripts/check-cleaner-advance.ts` keeps passing unchanged.

## Error handling

- Every new action uses `withErrors()` and returns `{ error }`. Dialogs use `succeeded()` toasts and disable their submit button while saving (saves take about 3 s against the remote DB).
- Every action that receives an id checks that it belongs to the caller's building (and to the right role, for watchman profiles) before acting.

## Testing

1. `npm test` gains `check-roles.ts` and `check-visitors.ts`. All existing checks must still pass.
2. `npm run lint` and `npx tsc --noEmit` must be clean.
3. Numbers unchanged: before the migration, a throwaway script saves the dashboard overview, the Total Dues report totals and the Staff/Cleaners month figures for every dev building. After the migration it compares them and they must be identical.
4. Browser walk-through with Chrome DevTools MCP on the dev DB:
   - super admin: switcher, Themes shows OneCircle, Visitors, Staff
   - building admin: create a watchman
   - watchman: forced password change, add visitor, mark exit; `/admin` and `/member` redirect to `/gate`
   - member: My visitors; `/gate` redirects away
   - regression pass: Payments, Maintenance, Monthly Report and Total Dues downloads
5. Android: build the debug APK and check the label and icon on the emulator. The release APK is built only when the owner asks.

## Out of scope (in the roadmap)

Visitor photos, member approval of visitors, pre-approved passes, regular visitors and staff attendance (Phase 1b); notices and complaints (Phase 2); society → wing → unit (Phase 3); committee roles (Phase 4); UPI and reminders (Phase 5); tenants and amenities (Phase 6); self sign-up and subscriptions (Phase 7).
