// Self-check for the gate register rules. Usage: npx tsx scripts/check-visitors.ts
import assert from "node:assert";
import { istDayRange, istInputValue, istToday, parseISTInput, parseVisitorInput, visitorDuration, visitorTypeLabel } from "../src/lib/visitors";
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

// Admin time edits: the datetime-local value is India time and round-trips.
assert.equal(istInputValue(new Date("2026-12-03T05:12:00Z")), "2026-12-03T10:42");
assert.equal(parseISTInput("2026-12-03T10:42")?.toISOString(), "2026-12-03T05:12:00.000Z");
assert.equal(parseISTInput(""), null);
assert.equal(parseISTInput("yesterday"), null);

assert.equal(visitorTypeLabel("CAB"), "Cab");
assert.equal(staffRoleLabel("CLEANER"), "Cleaner");
assert.equal(staffRoleLabel("LIFT_OPERATOR"), "Lift Operator");
console.log("OK: visitors");
