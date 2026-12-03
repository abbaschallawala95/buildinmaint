// Wings and unit types (Phase 3), kept pure so scripts/check-wings.ts can test them.
import type { UnitType } from "@/generated/prisma/client";

export const UNIT_TYPES: { value: UnitType; label: string }[] = [
  { value: "FLAT", label: "Flat" },
  { value: "BUNGALOW", label: "Bungalow" },
  { value: "ROW_HOUSE", label: "Row House" },
  { value: "PLOT", label: "Plot" },
  { value: "SHOP", label: "Shop" },
  { value: "OTHER", label: "Other" },
];

export const unitTypeLabel = (t: UnitType) => UNIT_TYPES.find((u) => u.value === t)?.label ?? "Unit";

// "Group / Number", with the wing in front when the unit's group belongs to one.
export function unitLabel(u: { groupName: string; number: string; wingName?: string | null }): string {
  const base = `${u.groupName} / ${u.number}`;
  return u.wingName ? `${u.wingName} · ${base}` : base;
}

// A ?wing= value is used only if it is one of this society's wings; otherwise null = all wings.
export function wingParam(value: string | null | undefined, wings: { id: string }[]): string | null {
  return value && wings.some((w) => w.id === value) ? value : null;
}

// Prisma `where` pieces for the wing filter. null (all wings) adds nothing, so unfiltered queries are unchanged.
export const wingWhere = {
  flat: (wingId: string | null) => (wingId ? { floor: { wingId } } : {}),
  tagged: (wingId: string | null) => (wingId ? { wingId } : {}),
};
