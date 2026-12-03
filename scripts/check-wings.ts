// Self-check for wings and unit labels. Usage: npx tsx scripts/check-wings.ts
import assert from "node:assert";
import { UNIT_TYPES, unitLabel, unitTypeLabel, wingParam, wingWhere } from "../src/lib/wings";

// Labels: no wing = exactly today's "Group / Number"; with a wing it goes in front.
assert.equal(unitLabel({ groupName: "first", number: "101" }), "first / 101");
assert.equal(unitLabel({ groupName: "first", number: "101", wingName: null }), "first / 101");
assert.equal(unitLabel({ groupName: "1st Floor", number: "101", wingName: "A Wing" }), "A Wing · 1st Floor / 101");
assert.equal(unitLabel({ groupName: "Lane 1", number: "B-12", wingName: "" }), "Lane 1 / B-12");

// ?wing= only accepts a wing of this society; anything else means "all wings".
const wings = [{ id: "w-a" }, { id: "w-b" }];
assert.equal(wingParam("w-b", wings), "w-b");
assert.equal(wingParam("w-zzz", wings), null);
assert.equal(wingParam(undefined, wings), null);
assert.equal(wingParam("", wings), null);

// Prisma filters: "all" filters nothing (so existing pages are unchanged).
assert.deepEqual(wingWhere.flat(null), {});
assert.deepEqual(wingWhere.flat("w-a"), { floor: { wingId: "w-a" } });
assert.deepEqual(wingWhere.tagged(null), {});
assert.deepEqual(wingWhere.tagged("w-a"), { wingId: "w-a" });

assert.equal(unitTypeLabel("ROW_HOUSE"), "Row House");
assert.equal(UNIT_TYPES[0].value, "FLAT", "Flat is the first/default type");
console.log("OK: wings");
