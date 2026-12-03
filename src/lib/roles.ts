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
