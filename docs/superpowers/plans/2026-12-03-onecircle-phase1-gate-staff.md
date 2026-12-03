# OneCircle Phase 1 (Gate Register + Staff) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:**
- A watchman logs in on a phone and records visitors in and out.
- Admins see, correct and export the register; members see their own flat's visitors.
- Cleaners become Staff with a role.
- Nothing that exists today changes behaviour or numbers.

**Architecture:**
- One additive migration: the `WATCHMAN` role, the `StaffRole` / `VisitorType` enums, `cleaners.role`, and a new `visitor_entries` table.
- Role checks become allow-lists from one pure module (`src/lib/roles.ts`), so the new role can't reach `/admin`.
- The gate is a new `/gate` area that reuses `NavShell` (theme, dark mode, phone drawer, sign out) with its own one-item nav.
- Visitor rules are pure functions in `src/lib/visitors.ts` with a `tsx` self-check, like the rest of the app.

**Tech Stack:** Next.js 16.4.3 App Router (server actions), Prisma 7.10 + `@prisma/adapter-pg`, Supabase Auth admin API, zod, shadcn/Base UI, exceljs, `tsx` + `node:assert` checks.

**Spec:** `docs/superpowers/specs/2026-12-03-onecircle-rebrand-gate-staff-design.md` (Part 1).

## Global Constraints

- Branch `enhancement`, **local only, never push**. Migrations go to the local Docker DB (`localhost:5433`) only.
- Every admin query/action is scoped through `requireAdminContext()` → `buildingId`, and checks ownership before any update/delete by id.
- Members-page actions keep `role: "MEMBER"`. Watchman actions filter `role: "WATCHMAN"`.
- New admin actions use `withErrors()`; their dialogs use `succeeded()` and disable submit while saving.
- Audit every create/update/delete with `logAudit(actorId, ACTION, entityType, id, details, buildingId)`.
- Password minimum 8; new logins get `mustChangePassword: true`.
- Existing numbers must not change: cleaner salary transactions keep the head `"Cleaner Salary"` for role `CLEANER`.
- Before each commit: `npm test`, `npm run lint`, `npx tsc --noEmit`.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>`.
- Times are shown in IST (`en-IN`). The server sets `TZ=Asia/Kolkata`; pure helpers use a fixed +05:30 offset so the checks don't depend on the machine's time zone.

## File map

| File | Responsibility |
|---|---|
| `prisma/schema.prisma`, `prisma/migrations/20261203010000_gate_register_and_staff_roles/` | New enums, `Cleaner.role`, `VisitorEntry` |
| `src/lib/roles.ts` | `homeFor(role)`, `canAccess(role, area)`, `ADMIN_ROLES` (pure) |
| `scripts/check-roles.ts` | Every role × area |
| `src/lib/auth.ts`, `src/lib/building-context.ts`, `src/app/page.tsx`, `src/app/login/actions.ts`, `src/lib/supabase/middleware.ts` | Use the allow-list |
| `src/lib/staff.ts` | `STAFF_ROLES`, `staffRoleLabel()` (pure) |
| `src/lib/visitors.ts` | `VISITOR_TYPES`, `visitorTypeLabel()`, `parseVisitorInput()`, `istDayRange()`, `visitorDuration()` (pure) |
| `scripts/check-visitors.ts` | Visitor rules |
| `src/app/admin/staff/*` (moved from `cleaners/`) | Staff page with Role |
| `src/app/admin/cleaners/page.tsx` | Redirect to `/admin/staff` |
| `src/app/admin/users/watchman-actions.ts`, `add-watchman-dialog.tsx`, `edit-watchman-dialog.tsx` | Watchman logins |
| `src/app/admin/users/page.tsx`, `member-row-actions.tsx` | Members / Watchmen tabs; row actions for both kinds |
| `src/app/gate/layout.tsx`, `page.tsx`, `actions.ts`, `visitor-form-dialog.tsx`, `exit-button.tsx` | Watchman gate screen |
| `src/app/admin/visitors/page.tsx`, `actions.ts`, `edit-visitor-dialog.tsx` | Admin register |
| `src/app/api/admin/export/visitors/route.ts` | Excel export |
| `src/app/member/visitors/page.tsx` | Member's own visitors |
| `src/components/nav-shell.tsx` | `gate` role nav; Staff, Visitors, My Visitors links |
| `src/app/admin/settings/actions.ts`, `danger-zone.tsx` | Reset also removes watchman logins and visitors |

---

### Task 1: Schema and migration

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/20261203010000_gate_register_and_staff_roles/migration.sql`

**Interfaces:**
- Produces: Prisma enums `Role.WATCHMAN`, `StaffRole`, `VisitorType`; model `VisitorEntry` with relations `building`, `flat`, `recordedBy`, `exitedBy`; `Cleaner.role: StaffRole`.

- [ ] **Step 1: Schema.**
  - Add `WATCHMAN` to `enum Role`.
  - Add the enums:

```prisma
enum StaffRole {
  CLEANER
  WATCHMAN
  GARDENER
  LIFT_OPERATOR
  OTHER
}

enum VisitorType {
  GUEST
  DELIVERY
  CAB
  SERVICE
  OTHER
}
```

  - Add `role StaffRole @default(CLEANER)` to `model Cleaner`, with the comment `// shown as "Staff" in the app; the table keeps its old name`.
  - Add `visitorEntries VisitorEntry[]` to `Building` and `Flat`.
  - Add `recordedVisitors VisitorEntry[] @relation("VisitorRecordedBy")` and `exitedVisitors VisitorEntry[] @relation("VisitorExitedBy")` to `Profile`.
  - Add:

```prisma
// One visitor's visit, recorded at the gate by a watchman (or corrected by an admin).
// outAt null = still inside.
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

- [ ] **Step 2: Generate the SQL** from the difference between the local DB and the schema:

Run: `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script > /tmp/m.sql` (if the flag names differ in this Prisma version, check `npx prisma migrate diff --help`).
Expected SQL contents:
  - `ALTER TYPE "Role" ADD VALUE 'WATCHMAN';`
  - two `CREATE TYPE`
  - `ALTER TABLE "cleaners" ADD COLUMN "role" "StaffRole" NOT NULL DEFAULT 'CLEANER';`
  - `CREATE TABLE "visitor_entries"`
  - two indexes and four foreign keys
  - **nothing that drops or alters an existing column** (if it does, stop and investigate)

  Save it as the migration file with a header comment `-- Phase 1: gate register + staff roles. Additive only.`, and append:

```sql
-- Same as every other table: no access through Supabase's public API, only via Prisma.
ALTER TABLE "visitor_entries" ENABLE ROW LEVEL SECURITY;
```

- [ ] **Step 3: Apply locally.** `npx prisma migrate deploy && npx prisma generate`. Expected: `1 migration applied`; `npx prisma migrate status` reports up to date.
- [ ] **Step 4: Checks.** `npm test && npx tsc --noEmit`. Expected: pass (no code uses the new types yet).
- [ ] **Step 5: Commit** `git add prisma && git commit -m "Schema: watchman role, staff roles and visitor register (additive)"`.

---

### Task 2: Role allow-lists

**Files:**
- Create: `src/lib/roles.ts`, `scripts/check-roles.ts`
- Modify: `package.json` (test), `src/lib/auth.ts:35`, `src/lib/building-context.ts:25-63`, `src/app/page.tsx`, `src/app/login/actions.ts:32`, `src/lib/supabase/middleware.ts` (protected routes)

**Interfaces:**
- Produces: `type Area = "admin" | "member" | "gate"`; `ADMIN_ROLES: readonly Role[]`; `canAccess(role: Role, area: Area): boolean`; `homeFor(role: Role): "/admin" | "/member" | "/gate"`.

- [ ] **Step 1: Failing test** `scripts/check-roles.ts`:

```ts
// Self-check: each role reaches only its own area, and lands on its own home page.
// Usage: npx tsx scripts/check-roles.ts
import assert from "node:assert";
import { canAccess, homeFor, type Area } from "../src/lib/roles";

const expected = {
  SUPER_ADMIN: { home: "/admin", areas: ["admin"] },
  BUILDING_ADMIN: { home: "/admin", areas: ["admin"] },
  MEMBER: { home: "/member", areas: ["member"] },
  WATCHMAN: { home: "/gate", areas: ["gate"] },
} as const;
const AREAS: Area[] = ["admin", "member", "gate"];

for (const [role, want] of Object.entries(expected) as [keyof typeof expected, (typeof expected)[keyof typeof expected]][]) {
  assert.equal(homeFor(role), want.home, `${role} home`);
  for (const area of AREAS) {
    assert.equal(canAccess(role, area), (want.areas as readonly string[]).includes(area), `${role} → ${area}`);
  }
  assert.ok(canAccess(role, homeFor(role).slice(1) as Area), `${role} can open its own home`);
}
console.log("OK: roles");
```

Add `&& tsx scripts/check-roles.ts` to the end of the `test` script.

- [ ] **Step 2: Run it.** `npx tsx scripts/check-roles.ts`. Expected: FAIL, `Cannot find module '../src/lib/roles'`.
- [ ] **Step 3: `src/lib/roles.ts`**

```ts
// Which role may open which part of the app, and where each role lands after login.
// Allow-lists: a role not listed for an area can't open it, so a new role can never fall into /admin.
import type { Role } from "@/generated/prisma/client";

export type Area = "admin" | "member" | "gate";

export const ADMIN_ROLES: readonly Role[] = ["SUPER_ADMIN", "BUILDING_ADMIN"];

const AREA_ROLES: Record<Area, readonly Role[]> = {
  admin: ADMIN_ROLES,
  member: ["MEMBER"],
  gate: ["WATCHMAN"],
};

export function canAccess(role: Role, area: Area): boolean {
  return AREA_ROLES[area].includes(role);
}

export function homeFor(role: Role): "/admin" | "/member" | "/gate" {
  switch (role) {
    case "SUPER_ADMIN":
    case "BUILDING_ADMIN":
      return "/admin";
    case "MEMBER":
      return "/member";
    case "WATCHMAN":
      return "/gate";
  }
}
```

- [ ] **Step 4: Wire it in.**
  - `src/lib/auth.ts` `requireRoleOrRedirect`: `redirect(homeFor(profile.role))`.
  - `src/app/page.tsx` and `src/app/login/actions.ts:32`: `redirect(homeFor(profile.role))`.
  - `src/lib/building-context.ts`, in both `requireAdminContext` and `getAdminNavContext`, replace `if (profile.role === "MEMBER") redirect("/member");` with `if (!canAccess(profile.role, "admin")) redirect(homeFor(profile.role));`. Keep the `BUILDING_ADMIN` branch; the rest is now only reachable by `SUPER_ADMIN`. Fix the comment `// SUPER_ADMIN` → `// SUPER_ADMIN (the only other admin role)`.
  - `src/lib/supabase/middleware.ts`: `const isProtectedRoute = path.startsWith("/admin") || path.startsWith("/member") || path.startsWith("/gate");`
- [ ] **Step 5: Run.** `npm test && npm run lint && npx tsc --noEmit`. Expected: `OK: roles`, all pass.
- [ ] **Step 6: Commit** `"Role checks become allow-lists (roles.ts); /gate is a protected area"`.

---

### Task 3: Cleaners become Staff

**Files:**
- Create: `src/lib/staff.ts`
- Move: `src/app/admin/cleaners/{page,actions,cleaner-dialog,payments-dialog}.tsx|ts` → `src/app/admin/staff/` (`git mv`)
- Create: `src/app/admin/cleaners/page.tsx` (redirect)
- Modify: `src/app/admin/staff/page.tsx`, `cleaner-dialog.tsx`, `actions.ts`; `src/lib/finance.ts:97-102`; `src/components/nav-shell.tsx:29`; `src/app/admin/settings/danger-zone.tsx`, `src/app/admin/buildings/delete-building-dialog.tsx` (wording "staff")

**Interfaces:**
- Produces: `STAFF_ROLES: { value: StaffRole; label: string }[]`, `staffRoleLabel(role: StaffRole): string`.

- [ ] **Step 1: `src/lib/staff.ts`**

```ts
// Staff roles (the Staff page; stored on the cleaners table). Labels are what the admin sees.
import type { StaffRole } from "@/generated/prisma/client";

export const STAFF_ROLES: { value: StaffRole; label: string }[] = [
  { value: "CLEANER", label: "Cleaner" },
  { value: "WATCHMAN", label: "Watchman" },
  { value: "GARDENER", label: "Gardener" },
  { value: "LIFT_OPERATOR", label: "Lift Operator" },
  { value: "OTHER", label: "Other" },
];

export function staffRoleLabel(role: StaffRole): string {
  return STAFF_ROLES.find((r) => r.value === role)?.label ?? "Staff";
}
```

  Add these asserts to `scripts/check-visitors.ts` when it is created in Task 5: `staffRoleLabel("CLEANER") === "Cleaner"` and `staffRoleLabel("LIFT_OPERATOR") === "Lift Operator"`.
- [ ] **Step 2: Move.** `git mv src/app/admin/cleaners src/app/admin/staff`, then create `src/app/admin/cleaners/page.tsx`:

```tsx
import { redirect } from "next/navigation";

// Cleaners became Staff (Phase 1); keep old links and bookmarks working.
export default function CleanersRedirect() {
  redirect("/admin/staff");
}
```

- [ ] **Step 3: Actions.**
  - In `src/app/admin/staff/actions.ts`, replace every `revalidatePath("/admin/cleaners")` with `revalidatePath("/admin/staff")`.
  - Add `role: z.enum(["CLEANER", "WATCHMAN", "GARDENER", "LIFT_OPERATOR", "OTHER"]).default("CLEANER")` to `cleanerSchema`, and read `role: formData.get("role") ?? undefined` in both create and update.
  - Update writes `role: parsed.role` alongside `name`.
  - Error text "Cleaner not found" → "Staff member not found".
- [ ] **Step 4: Dialog.** In `cleaner-dialog.tsx`:
  - the prop gains `role: StaffRole`
  - title "Add Staff" / "Edit Staff"
  - a Role `<select name="role">` (same native select style as the page's month filter, `h-9 rounded-md border bg-background px-3 text-sm w-full`) listing `STAFF_ROLES`, default `cleaner?.role ?? "CLEANER"`
- [ ] **Step 5: Page.** In `staff/page.tsx`:
  - heading "Staff", button "Add Staff", empty text "No staff added yet."
  - a **Role** column after Name showing `staffRoleLabel(cleaner.role)`
  - pass `role` to the edit dialog
  - delete text "Delete {name}? This also removes their payment history." stays
- [ ] **Step 6: Finance head.** In `src/lib/finance.ts`, the cleaner transaction becomes:

```ts
      description: `${staffRoleLabel(e.cleanerPayment.cleaner.role)} Salary — ${e.cleanerPayment.cleaner.name}`,
      head: `${staffRoleLabel(e.cleanerPayment.cleaner.role)} Salary`,
```

  (`include: { cleanerPayment: { include: { cleaner: true } } }` already loads `role`.) Cleaners keep exactly "Cleaner Salary".
- [ ] **Step 7: Nav and wording.**
  - `nav-shell.tsx`: `{ href: "/admin/staff", label: "Staff", icon: Sparkles }`.
  - In `danger-zone.tsx` and `delete-building-dialog.tsx`: "cleaner(s)" → "staff".
- [ ] **Step 8: Run.** `npm test && npm run lint && npx tsc --noEmit`. Expected: pass (`check-cleaner-advance` unchanged).
- [ ] **Step 9: Commit** `"Cleaners become Staff with a role (same tables, same numbers)"`.

---

### Task 4: Watchman logins

**Files:**
- Create: `src/app/admin/users/watchman-actions.ts`, `add-watchman-dialog.tsx`, `edit-watchman-dialog.tsx`
- Modify: `src/app/admin/users/page.tsx` (tabs), `member-row-actions.tsx` (`kind` prop), `src/app/admin/settings/actions.ts` (`resetAllData` removes watchmen too)

**Interfaces:**
- Produces:
  - `createWatchman(_prev, formData)` and `updateWatchman(_prev, formData)` returning `{ error?: string }`
  - `resetWatchmanPassword(_prev, formData)`
  - `setWatchmanActive = withErrors((id: string, isActive: boolean) => …)`
  - `deleteWatchman = withErrors((id: string) => …)`
  - `MemberRowActions({ id, isActive, kind?: "member" | "watchman" })`

- [ ] **Step 1: Actions.** `watchman-actions.ts` follows `actions.ts` function by function, with three differences:
  - every lookup uses `role: "WATCHMAN"`
  - creation sets `role: "WATCHMAN"`
  - `revalidatePath("/admin/users")` only (no flats)

  Audit entity `"Profile"`, actions `CREATE_WATCHMAN`, `UPDATE_WATCHMAN`, `ACTIVATE`/`DEACTIVATE`, `DELETE_WATCHMAN`, `RESET_PASSWORD`. Update allows name/email/phone; email changes follow the member pattern exactly (pre-check, update the auth email, roll back on DB failure). Errors: "Watchman not found".
- [ ] **Step 2: Row actions.** Add the prop `kind?: "member" | "watchman"` (default `"member"`) to `MemberRowActions`. Pick `{ setActive, resetPassword, remove }` from either `./actions` or `./watchman-actions`. The delete confirm for watchmen reads "Delete this watchman? This permanently removes their login. Their gate entries stay."
- [ ] **Step 3: Dialogs.** `add-watchman-dialog.tsx` is `AddMemberDialog` with the title "Add Watchman", the button "Add Watchman" and `createWatchman`. `edit-watchman-dialog.tsx` has name/email/phone (no flat) and calls `updateWatchman`, using the same `onSubmit` + `succeeded()` pattern as the cleaner dialog.
- [ ] **Step 4: Page tabs.** `UsersPage` takes `searchParams: Promise<{ tab?: string }>`.
  - `tab === "watchmen"` shows the Watchmen table: Name, Email, Phone, Status, Actions, with an `AddWatchmanDialog` in the header.
  - Otherwise it shows today's members table, unchanged.
  - Tabs are two `Link`s styled as a segmented control (`rounded-lg border p-1`, active = `bg-primary text-primary-foreground`): "Members (n)" → `/admin/users`, "Watchmen (n)" → `/admin/users?tab=watchmen`.
- [ ] **Step 5: Reset all data.** In `resetAllData`:
  - select profiles with `role: { in: ["MEMBER", "WATCHMAN"] }` for auth deletion
  - delete `prisma.profile.deleteMany({ where: { role: { in: ["MEMBER", "WATCHMAN"] }, buildingId } })`
  - add `prisma.visitorEntry.deleteMany({ where: { buildingId } })` as the first item in the transaction

  `danger-zone.tsx` wording adds "watchmen, visitor records". (Building delete already removes every profile of the building and cascades visitors.)
- [ ] **Step 6: Run.** `npm test && npm run lint && npx tsc --noEmit`.
- [ ] **Step 7: Commit** `"Watchman logins under Members (create, edit, reset password, deactivate, delete)"`.

---

### Task 5: Visitor rules (pure) and the gate screen

**Files:**
- Create: `src/lib/visitors.ts`, `scripts/check-visitors.ts`, `src/app/gate/layout.tsx`, `src/app/gate/page.tsx`, `src/app/gate/actions.ts`, `src/app/gate/visitor-form-dialog.tsx`, `src/app/gate/exit-button.tsx`
- Modify: `package.json` (test), `src/components/nav-shell.tsx` (`gate` role)

**Interfaces:**
- Produces:
  - `VISITOR_TYPES: { value: VisitorType; label: string }[]`
  - `visitorTypeLabel(t: VisitorType): string`
  - `parseVisitorInput(form: FormData): { ok: true; data: VisitorInput } | { ok: false; error: string }`, where `VisitorInput = { name: string; phone: string | null; type: VisitorType; flatId: string | null; vehicleNo: string | null; peopleCount: number; note: string | null }`
  - `istDayRange(dateIST: string /* YYYY-MM-DD */): { gte: Date; lt: Date }`
  - `istToday(now?: Date): string`
  - `visitorDuration(inAt: Date, outAt: Date | null, now?: Date): string`
  - `formatIST(d: Date): string`
  - `addVisitor(formData): Promise<{ error?: string }>`, `markExit(id: string): Promise<{ error?: string }>`
  - `VisitorFormDialog({ flats, action, visitor?, trigger })`, reused in Task 6

- [ ] **Step 1: Failing test** `scripts/check-visitors.ts`:

```ts
// Self-check for the gate register rules. Usage: npx tsx scripts/check-visitors.ts
import assert from "node:assert";
import { istDayRange, istToday, parseVisitorInput, visitorDuration, visitorTypeLabel } from "../src/lib/visitors";
import { staffRoleLabel } from "../src/lib/staff";

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

// Valid input is cleaned: trimmed, vehicle upper-cased without spaces, blanks become null.
const ok = parseVisitorInput(form({ name: "  Ramesh ", phone: " 98200 12345 ", type: "DELIVERY", flatId: "", vehicleNo: " mh02 ab 1234 ", peopleCount: "2", note: "" }));
assert.ok(ok.ok);
if (ok.ok) {
  assert.deepEqual(ok.data, { name: "Ramesh", phone: "9820012345", type: "DELIVERY", flatId: null, vehicleNo: "MH02AB1234", peopleCount: 2, note: null });
}

// Defaults: type Guest, one person.
const min = parseVisitorInput(form({ name: "Asha" }));
assert.ok(min.ok && min.data.type === "GUEST" && min.data.peopleCount === 1 && min.data.phone === null);

// Rejections, each with a message for the watchman.
for (const [bad, why] of [
  [{ name: "" }, "name required"],
  [{ name: "x".repeat(81) }, "name too long"],
  [{ name: "A", phone: "12345" }, "phone too short"],
  [{ name: "A", peopleCount: "0" }, "people at least 1"],
  [{ name: "A", peopleCount: "51" }, "people at most 50"],
  [{ name: "A", type: "BURGLAR" }, "unknown type"],
  [{ name: "A", flatId: "not-a-uuid" }, "bad flat id"],
] as const) {
  const r = parseVisitorInput(form(bad as Record<string, string>));
  assert.ok(!r.ok, why);
  if (!r.ok) assert.ok(r.error.length > 0, `${why}: has a message`);
}

// An IST day is 00:00 to 24:00 India time = 18:30 UTC the day before.
const day = istDayRange("2026-12-03");
assert.equal(day.gte.toISOString(), "2026-12-02T18:30:00.000Z");
assert.equal(day.lt.toISOString(), "2026-12-03T18:30:00.000Z");
assert.equal(istToday(new Date("2026-12-02T19:00:00Z")), "2026-12-03"); // 00:30 IST
assert.equal(istToday(new Date("2026-12-02T18:00:00Z")), "2026-12-02"); // 23:30 IST

// Duration text.
const t0 = new Date("2026-12-03T05:00:00Z");
assert.equal(visitorDuration(t0, new Date("2026-12-03T05:45:00Z")), "45 min");
assert.equal(visitorDuration(t0, new Date("2026-12-03T07:05:00Z")), "2 h 5 min");
assert.equal(visitorDuration(t0, null, new Date("2026-12-03T05:10:00Z")), "10 min");

assert.equal(visitorTypeLabel("CAB"), "Cab");
assert.equal(staffRoleLabel("CLEANER"), "Cleaner");
assert.equal(staffRoleLabel("LIFT_OPERATOR"), "Lift Operator");
console.log("OK: visitors");
```

Add `&& tsx scripts/check-visitors.ts` to the `test` script.

- [ ] **Step 2: Run it.** Expected: FAIL, module not found.
- [ ] **Step 3: `src/lib/visitors.ts`**

```ts
// Gate register rules, kept pure so scripts/check-visitors.ts can test them.
import { z } from "zod";
import type { VisitorType } from "@/generated/prisma/client";

export const VISITOR_TYPES: { value: VisitorType; label: string }[] = [
  { value: "GUEST", label: "Guest" },
  { value: "DELIVERY", label: "Delivery" },
  { value: "CAB", label: "Cab" },
  { value: "SERVICE", label: "Service" },
  { value: "OTHER", label: "Other" },
];

export function visitorTypeLabel(t: VisitorType): string {
  return VISITOR_TYPES.find((v) => v.value === t)?.label ?? "Other";
}

export type VisitorInput = {
  name: string;
  phone: string | null;
  type: VisitorType;
  flatId: string | null;
  vehicleNo: string | null;
  peopleCount: number;
  note: string | null;
};

const blank = (v: FormDataEntryValue | null) => (typeof v === "string" && v.trim() ? v.trim() : undefined);

const schema = z.object({
  name: z.string({ error: "Enter the visitor's name." }).min(1, "Enter the visitor's name.").max(80, "Name is too long (80 letters max)."),
  phone: z
    .string()
    .transform((s) => s.replace(/\D/g, ""))
    .refine((s) => s.length >= 10 && s.length <= 13, "Mobile number should have 10 digits.")
    .optional(),
  type: z.enum(["GUEST", "DELIVERY", "CAB", "SERVICE", "OTHER"], { error: "Pick a visitor type." }).default("GUEST"),
  flatId: z.string().uuid("Pick a flat from the list.").optional(),
  vehicleNo: z.string().max(20, "Vehicle number is too long.").transform((s) => s.replace(/\s+/g, "").toUpperCase()).optional(),
  peopleCount: z.coerce.number({ error: "People must be a number." }).int().min(1, "At least 1 person.").max(50, "50 people max.").default(1),
  note: z.string().max(200, "Note is too long (200 letters max).").optional(),
});

export function parseVisitorInput(form: FormData): { ok: true; data: VisitorInput } | { ok: false; error: string } {
  const r = schema.safeParse({
    name: blank(form.get("name")),
    phone: blank(form.get("phone")),
    type: blank(form.get("type")),
    flatId: blank(form.get("flatId")),
    vehicleNo: blank(form.get("vehicleNo")),
    peopleCount: blank(form.get("peopleCount")),
    note: blank(form.get("note")),
  });
  if (!r.success) return { ok: false, error: r.error.issues[0].message };
  const d = r.data;
  return {
    ok: true,
    data: {
      name: d.name,
      phone: d.phone ?? null,
      type: d.type,
      flatId: d.flatId ?? null,
      vehicleNo: d.vehicleNo || null,
      peopleCount: d.peopleCount,
      note: d.note ?? null,
    },
  };
}

const IST_OFFSET_MS = 330 * 60 * 1000;

// "YYYY-MM-DD" of the given moment in India.
export function istToday(now: Date = new Date()): string {
  return new Date(now.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

// The UTC range covering one India calendar day.
export function istDayRange(dateIST: string): { gte: Date; lt: Date } {
  const start = new Date(`${dateIST}T00:00:00.000Z`).getTime() - IST_OFFSET_MS;
  return { gte: new Date(start), lt: new Date(start + 24 * 60 * 60 * 1000) };
}

// "45 min" / "2 h 5 min"; still inside = time so far.
export function visitorDuration(inAt: Date, outAt: Date | null, now: Date = new Date()): string {
  const mins = Math.max(0, Math.round(((outAt ?? now).getTime() - inAt.getTime()) / 60000));
  const h = Math.floor(mins / 60);
  return h ? `${h} h ${mins % 60} min` : `${mins} min`;
}

// "3 Dec, 10:42 am" in India time.
export function formatIST(d: Date): string {
  return d.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}
```

  (If the zod version in `package.json` is 3.x, replace `{ error: ... }` with `{ required_error: ..., invalid_type_error: ... }` / `{ errorMap }`. Check with `npm ls zod`.)
- [ ] **Step 4: Run it.** `npx tsx scripts/check-visitors.ts`. Expected: `OK: visitors`.
- [ ] **Step 5: Nav.** In `nav-shell.tsx`:
  - add `gate: [{ href: "/gate", label: "Gate", icon: DoorOpen }]` to `NAV_BY_ROLE` and import `DoorOpen`
  - member base links become `[Dashboard, { href: "/member/visitors", label: "My Visitors", icon: DoorOpen }]`
  - add `{ href: "/admin/visitors", label: "Visitors", icon: DoorOpen }` to admin, right after Staff

  The `role` prop type already follows `keyof typeof NAV_BY_ROLE`.
- [ ] **Step 6: Gate layout.** `src/app/gate/layout.tsx`:

```tsx
import { redirect } from "next/navigation";
import { requireRoleOrRedirect } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { NavShell } from "@/components/nav-shell";
import { ForcePasswordChangeDialog } from "@/components/force-password-change-dialog";

export default async function GateLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireRoleOrRedirect("WATCHMAN");
  if (!profile.buildingId) redirect("/login");
  if (profile.mustChangePassword) return <ForcePasswordChangeDialog />;
  const settings = await getSettings(profile.buildingId);

  return (
    <NavShell role="gate" title={settings.buildingName} userName={profile.name} skin={settings.theme}>
      {children}
    </NavShell>
  );
}
```

- [ ] **Step 7: Gate actions.** `src/app/gate/actions.ts`:

```ts
"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { withErrors } from "@/lib/action-result";
import { parseVisitorInput } from "@/lib/visitors";

async function watchman() {
  const profile = await requireRole("WATCHMAN").catch(() => null);
  if (!profile?.buildingId) throw new Error("Please sign in again.");
  return { profile, buildingId: profile.buildingId };
}

export const addVisitor = withErrors(async (formData: FormData) => {
  const { profile, buildingId } = await watchman();
  const parsed = parseVisitorInput(formData);
  if (!parsed.ok) throw new Error(parsed.error);
  if (parsed.data.flatId && !(await prisma.flat.findFirst({ where: { id: parsed.data.flatId, floor: { buildingId } } }))) {
    throw new Error("That flat is not in this building.");
  }
  const entry = await prisma.visitorEntry.create({ data: { ...parsed.data, buildingId, recordedById: profile.id } });
  await logAudit(profile.id, "VISITOR_IN", "VisitorEntry", entry.id, { name: entry.name, type: entry.type }, buildingId);
  revalidatePath("/gate");
});

export const markExit = withErrors(async (id: string) => {
  const { profile, buildingId } = await watchman();
  const { count } = await prisma.visitorEntry.updateMany({
    where: { id, buildingId, outAt: null },
    data: { outAt: new Date(), exitedById: profile.id },
  });
  if (!count) throw new Error("This visitor has already left or was removed.");
  await logAudit(profile.id, "VISITOR_OUT", "VisitorEntry", id, undefined, buildingId);
  revalidatePath("/gate");
});
```

- [ ] **Step 8: Form dialog.** `src/app/gate/visitor-form-dialog.tsx`, a client component:
  - Props: `{ flats: { id: string; label: string }[]; action: (fd: FormData) => Promise<{ error?: string }>; visitor?: { id: string; name: string; phone: string | null; type: VisitorType; flatId: string | null; vehicleNo: string | null; peopleCount: number; note: string | null; inAt?: string; outAt?: string | null }; showTimes?: boolean; trigger: React.ReactNode; title: string }`.
  - Fields: Name (`autoFocus`, required), Mobile (`inputMode="tel"`), Type (five large toggle buttons in a `grid grid-cols-3 gap-2`, the selected one `variant="default"`, stored in a hidden `type` input), Flat (native select with an empty "— Not for a flat —" option), Vehicle no., People (`type="number" min=1 max=50 defaultValue=1`), Note.
  - When `showTimes` (admin edit): `datetime-local` inputs `inAt` and `outAt`, plus hidden `id`.
  - Submit button "Save" (`size="lg" className="w-full"`), disabled while pending. `onSubmit` → `succeeded(action(fd))` → close and `toast.success("Saved")`.
- [ ] **Step 9: Exit button.** `src/app/gate/exit-button.tsx` is a client component taking `{ id, action }`. It is a `Button` (`variant="outline"`, label "Exit") in `useTransition`, calling `succeeded(action(id))`.
- [ ] **Step 10: Gate page.** `src/app/gate/page.tsx` is a server component:
  - `requireRoleOrRedirect("WATCHMAN")` → `buildingId`
  - in parallel: `inside` = entries with `outAt: null` (newest first, `take: 200`, include `flat: { include: { floor: true } }`); `today` = entries with `inAt` in `istDayRange(istToday())` (newest first, `take: 100`, same include); `flats` of the building ordered like the Members page
  - Render:
    1. A full-width `VisitorFormDialog` trigger `<Button size="lg" className="h-14 w-full text-base">+ New visitor</Button>`, title "New visitor", `action={addVisitor}`.
    2. A Card "Inside now (n)", one row per entry: bold name, then `type · flat label · vehicle` in muted text, then `formatIST(inAt)` and the `visitorDuration`, with an `ExitButton` on the right. Empty state: "Nobody is inside."
    3. A Card "Today (n)": the same row style without the button, showing "Left {formatIST(outAt)}" or an "Inside" badge.
  - Flat label: `${floor.name} / ${flatNumber}`.
- [ ] **Step 11: Run.** `npm test && npm run lint && npx tsc --noEmit`.
- [ ] **Step 12: Commit** `"Gate screen for watchmen: new visitor, inside now, mark exit, today's log"`.

---

### Task 6: Admin visitor register + Excel export

**Files:**
- Create: `src/app/admin/visitors/page.tsx`, `src/app/admin/visitors/actions.ts`, `src/app/admin/visitors/visitor-row-actions.tsx`, `src/app/api/admin/export/visitors/route.ts`

**Interfaces:**
- Consumes: `VisitorFormDialog`, `ExitButton`, `parseVisitorInput`, `istDayRange`, `istToday`, `formatIST`, `visitorTypeLabel`, `VISITOR_TYPES`.
- Produces: `updateVisitor(fd)`, `deleteVisitor(id)`, `adminMarkExit(id)` (all `withErrors`); `GET /api/admin/export/visitors?from=YYYY-MM-DD&to=YYYY-MM-DD&flat=&type=&status=`.
- Shared filter: `visitorWhere(buildingId, params)` in `src/lib/visitors-query.ts` (server-only), used by the page and the export so they always match.

- [ ] **Step 1: `src/lib/visitors-query.ts`**

```ts
import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { istDayRange, istToday } from "@/lib/visitors";

export type VisitorFilter = { from: string; to: string; flat?: string; type?: string; status?: "inside" | "left" | "all" };

const DAY = /^\d{4}-\d{2}-\d{2}$/;

// Reads ?from=&to=&flat=&type=&status= (default: today, everyone).
export function visitorFilter(p: Record<string, string | undefined>): VisitorFilter {
  const today = istToday();
  const from = p.from && DAY.test(p.from) ? p.from : today;
  const to = p.to && DAY.test(p.to) && p.to >= from ? p.to : from;
  const status = p.status === "inside" || p.status === "left" ? p.status : "all";
  return { from, to, flat: p.flat || undefined, type: p.type || undefined, status };
}

export function visitorWhere(buildingId: string, f: VisitorFilter): Prisma.VisitorEntryWhereInput {
  return {
    buildingId,
    inAt: { gte: istDayRange(f.from).gte, lt: istDayRange(f.to).lt },
    ...(f.flat && { flatId: f.flat }),
    ...(f.type && { type: f.type as Prisma.VisitorEntryWhereInput["type"] }),
    ...(f.status === "inside" && { outAt: null }),
    ...(f.status === "left" && { outAt: { not: null } }),
  };
}
```

- [ ] **Step 2: Actions.** `src/app/admin/visitors/actions.ts` (`"use server"`, every function starts with `requireAdminContext()`):
  - `updateVisitor(fd)`:
    - `parseVisitorInput(fd)` plus `inAt` (required) and `outAt` (optional) from `datetime-local` values, read as IST: `new Date(value + ":00+05:30")`
    - reject `outAt <= inAt` with "Time out must be after time in."
    - ownership `findFirst({ id, buildingId })`, and the flat must belong to the building
    - update; audit `UPDATE_VISITOR`
  - `deleteVisitor(id)`: ownership check, delete, audit `DELETE_VISITOR` with name/type/inAt.
  - `adminMarkExit(id)`: like `markExit` but scoped by `requireAdminContext`; audit `VISITOR_OUT`.
  - All call `revalidatePath("/admin/visitors")` and `revalidatePath("/gate")`.
- [ ] **Step 3: Page.** `src/app/admin/visitors/page.tsx`:
  - Header "Visitors" plus an "Export Excel" link button → `/api/admin/export/visitors?{same params}` (`<a href download>`).
  - GET filter form: From, To (`type="date"`), Flat (select), Type (select), Status (All / Inside now / Left), and "View".
  - Counts: "{n} visits · {inside} inside now".
  - Table (paged 50 per page via `?page=`, same as the audit log): In, Out (or an "Inside" badge), Duration, Name, Phone, Type, Flat, Vehicle, People, Recorded by (the `recordedBy.name`).
  - Row actions: `ExitButton` (only when inside, `action={adminMarkExit}`), Edit (`VisitorFormDialog` with `showTimes`, `action={updateVisitor}`), Delete (`ConfirmDeleteButton` with `deleteVisitor`, "Delete this visitor entry?").
  - The `datetime-local` default values are IST: `new Date(d.getTime() + 330*60000).toISOString().slice(0,16)`.
- [ ] **Step 4: Export.** `src/app/api/admin/export/visitors/route.ts`:
  - same guard pattern as `dues-report/route.ts` (`try requireAdminContext catch → 403`)
  - `visitorFilter(Object.fromEntries(searchParams))` → `findMany({ where: visitorWhere(...), orderBy: { inAt: "asc" }, include: { flat: { include: { floor: true } }, recordedBy: true }, take: 5000 })`
  - `buildExcelReport([{ sheetName: "Visitors", headers: ["In", "Out", "Duration", "Name", "Phone", "Type", "Flat", "Vehicle", "People", "Note", "Recorded by"], rows }])`
  - filename `visitors-${from}_to_${to}.xlsx`
- [ ] **Step 5: Run.** `npm test && npm run lint && npx tsc --noEmit`.
- [ ] **Step 6: Commit** `"Admin visitor register with filters, corrections and Excel export"`.

---

### Task 7: Member "My Visitors"

**Files:**
- Create: `src/app/member/visitors/page.tsx`

- [ ] **Step 1: Page.**
  - `requireRoleOrRedirect("MEMBER")`, then load the member's flat (`prisma.flat.findFirst({ where: { memberId: profile.id } })`).
  - With no flat: a Card "No flat is assigned to you yet, so there are no visitors to show."
  - Otherwise: entries `where: { flatId, buildingId: profile.buildingId!, inAt: { gte: 90 days ago } }`, newest first, `take: 200`.
  - Table: In, Out / "Inside" badge, Name, Type, Vehicle, People. The phone is not shown (the visitor's privacy; the member knows their own guests).
  - Heading "My Visitors", subtitle "Visitors to your flat in the last 90 days, as recorded at the gate."
- [ ] **Step 2: Run** the checks. **Commit** `"Members see their own flat's visitors"`.

---

### Task 8: End-to-end check, regression pass, handover

Pre-condition: the owner has unpaused `buildinmaint-dev`; `bash scripts/local-db-copy.sh && npx prisma migrate deploy` has run (the copy replaces the schema, so the two local migrations re-apply).

- [ ] **Step 1: Numbers before/after.** Before the copy's migrations re-apply, save the Total Dues totals and dashboard figures per building by running a short `tsx` script with its own pool (`max: 3`) that calls `getFinancialOverview` and `buildDuesReport`. After the migrations, run it again. Expected: identical output.
- [ ] **Step 2: Browser as super admin** (`admin@test.local`):
  - Phase 0 look: login wordmark, favicon, sidebar, Themes page, dark mode
  - Staff page (Role column, add a Watchman-role staff member, pay them)
  - Members → Watchmen tab → create watchman `gate@test.local`
  - Visitors page and Excel export
- [ ] **Step 3: Browser as the watchman**, at phone width (`emulate` 390×844):
  - forced password change
  - add a visitor for a flat, and one without a flat
  - Exit
  - `/admin` and `/member` redirect to `/gate`
  - `/api/admin/export/visitors` returns 403
- [ ] **Step 4: As a member** (`priya.p@test.local`): My Visitors shows only their flat's entries, and `/gate` and `/admin` redirect to `/member`.
- [ ] **Step 5: Regression clicks:** Dashboard, Payments (mark paid / unpaid in a test month), Maintenance, Monthly Report and Total Dues downloads, Analytics.
- [ ] **Step 6: Full checks.** `npm test && npm run lint && npx tsc --noEmit && npm run build`.
- [ ] **Step 7: HANDOVER.md.** A Phase 1 entry, an updated "Where we left off" and "Next session". **Commit.**
