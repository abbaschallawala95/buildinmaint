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
