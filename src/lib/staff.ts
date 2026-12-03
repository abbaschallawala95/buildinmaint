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
