# OneCircle Phase 3: wings and unit types (design + plan)

- **Date:** 2026-12-03 · **Branch:** `enhancement` · local DB only · approved by the owner in the session
- **In scope (owner):** wings; bungalows, row houses and plots; per-wing figures and reports.
- **Out of scope:** per-sq-ft maintenance (it stays on the roadmap); committee roles (Phase 4).

## Decisions (owner)
- **One society account, filtered by wing.** `Building` stays and *is* the society; a society without wings behaves exactly as today. The closing balance shows only for "All wings".
- **Units without floors use groups.** `Floor` becomes a general **group** in the UI (floor, lane or sector, named by the admin). Units get a type. Labels stay "Group / Number", with the wing in front when the society has wings.

## Data: one additive migration, `20261203030000_wings_and_unit_types`
```prisma
enum UnitType { FLAT BUNGALOW ROW_HOUSE PLOT SHOP OTHER }
model Wing { id, buildingId → Building (Cascade), name String, sortOrder Int @default(0), createdAt
             floors Floor[], expenses Expense[], electricityBills ElectricityBill[], cleaners Cleaner[]
             @@unique([buildingId, name]) @@map("wings") }          // RLS on
Floor.wingId String? → Wing (Restrict: a wing in use can't be deleted)
Flat.unitType UnitType @default(FLAT)
Expense.wingId?, ElectricityBill.wingId?, Cleaner.wingId?  → Wing (SetNull)   // null = society-wide
```
Every existing row is unchanged: no wing, `unitType` FLAT.

## Pure rules: `src/lib/wings.ts`, checked by `scripts/check-wings.ts`
- **`unitLabel({ wingName?, groupName, number })`:** `"A Wing · 1st Floor / 101"`, or `"1st Floor / 101"` when there is no wing.
- **`wingParam(value, wings)`:** returns a valid wing id, or `null` for "all".
- **`wingFilter(wingId)`:** builds the Prisma `where` pieces.
  - Flats: `{ floor: { wingId } }`.
  - Expenses, bills and staff: `{ wingId }`.
  - With "All", nothing is filtered.
- **`UNIT_TYPES`** labels.

## Screens
1. **`/admin/floors`, titled "Wings & Units"** (the nav label changes):
   - A Wings card: add, rename, delete (refused while in use, with a friendly error).
   - The group dialog gets a Wing select, shown only when wings exist, and the label "Group (floor / lane / sector)".
   - The unit dialog gets a Type select.
   - The listing is grouped by wing, then by group.
2. **Wing filter (`?wing=`)** on:
   - the dashboard (`getFinancialOverview` gets an optional `wingId`; the balance cards are hidden when a wing is picked)
   - `/admin/payments` and `/admin/maintenance` (flat lists)
   - `/admin/visitors` (by flat wing)
   - the monthly and dues exports

   The filter is a shared server component, `components/wing-filter.tsx`, rendered only when the society has wings.
3. **Expenses, Electricity and Staff dialogs:** an optional Wing select, plus a Wing column in their tables, both only when wings exist.
4. **Labels:** use `unitLabel()` on the payments grid, the flat page, maintenance dues, receipts, exports, the member dashboard heading, and the visitor and complaint flat labels.

## Safety and testing
- The **before/after numbers check must be byte-identical** for all existing buildings, which have no wings. Same method as Phase 1, **but do not junction `node_modules` into the worktree**.
- `npm test` gains `check-wings`; lint, `tsc` and the build must pass.
- **Browser:**
  - Create the test society "Green Park CHS" with A Wing and B Wing (1 floor each, 2 flats each) and a "Lane 1" group of 2 Bungalows.
  - Tag one expense to A Wing.
  - Check the wing filter totals add up (A + B + untagged = All).
  - Check that labels show the wing and that receipts still render.

## Task plan (tick in HANDOVER as you go)
- [ ] 1. Schema + migration (`prisma migrate diff`, plus RLS for `wings`), deploy locally, `generate`.
- [ ] 2. `src/lib/wings.ts` + `scripts/check-wings.ts` (TDD), added to `npm test`.
- [ ] 3. "Wings & Units" page: wings CRUD, the group wing select, the unit type select.
- [ ] 4. `unitLabel()` adopted at every label site (grep `` `${f.floor.name} / ${f.flatNumber}` ``).
- [ ] 5. The wing filter: `getFinancialOverview({ wingId })` + dashboard, payments, maintenance, visitors, exports.
- [ ] 6. Optional wing on Expenses, Electricity and Staff.
- [ ] 7. Verify (numbers byte-identical, browser), HANDOVER, commit, ask before Phase 4.
