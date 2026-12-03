// Self-check for notices and complaints rules. Usage: npx tsx scripts/check-community.ts
import assert from "node:assert";
import {
  complaintUnreadFor,
  countUnreadNotices,
  memberCanReopen,
  noticeVisible,
  parseComplaintInput,
  parseNoticeInput,
  parseReply,
  sortNotices,
} from "../src/lib/community";

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const d = (s: string) => new Date(s);

// A notice shows until the end of its last day (India date); no end date = always.
assert.equal(noticeVisible(null, "2026-12-03"), true);
assert.equal(noticeVisible(d("2026-12-03T00:00:00Z"), "2026-12-03"), true, "last day still shown");
assert.equal(noticeVisible(d("2026-12-02T00:00:00Z"), "2026-12-03"), false, "past end date hidden");

// Pinned first, then newest first.
const sorted = sortNotices([
  { id: "old", pinned: false, createdAt: d("2026-12-01T00:00:00Z") },
  { id: "pin", pinned: true, createdAt: d("2026-11-01T00:00:00Z") },
  { id: "new", pinned: false, createdAt: d("2026-12-02T00:00:00Z") },
]);
assert.deepEqual(sorted.map((n) => n.id), ["pin", "new", "old"]);

// Unread notices: visible and newer than when the person last looked (never looked = all visible).
const notices = [
  { createdAt: d("2026-12-01T10:00:00Z"), endsOn: null },
  { createdAt: d("2026-12-03T10:00:00Z"), endsOn: null },
  { createdAt: d("2026-12-03T11:00:00Z"), endsOn: d("2026-12-01T00:00:00Z") }, // expired: never counts
];
assert.equal(countUnreadNotices(notices, null, "2026-12-03"), 2);
assert.equal(countUnreadNotices(notices, d("2026-12-02T00:00:00Z"), "2026-12-03"), 1);
assert.equal(countUnreadNotices(notices, d("2026-12-04T00:00:00Z"), "2026-12-03"), 0);

// Complaint unread: activity after the side's last look; the admin has never looked = unread.
const c = { lastActivityAt: d("2026-12-03T10:00:00Z"), memberSeenAt: d("2026-12-03T09:00:00Z"), adminSeenAt: null };
assert.equal(complaintUnreadFor("member", c), true);
assert.equal(complaintUnreadFor("admin", c), true);
assert.equal(complaintUnreadFor("member", { ...c, memberSeenAt: d("2026-12-03T10:00:00Z") }), false, "own action = seen");
assert.equal(complaintUnreadFor("admin", { ...c, adminSeenAt: d("2026-12-03T11:00:00Z") }), false);

// Members may only reopen a closed complaint.
assert.equal(memberCanReopen("RESOLVED"), true);
assert.equal(memberCanReopen("REJECTED"), true);
assert.equal(memberCanReopen("OPEN"), false);
assert.equal(memberCanReopen("IN_PROGRESS"), false);

// Notice input: trimmed, pinned checkbox, optional end date stored as the India date at 00:00 UTC.
const n = parseNoticeInput(form({ title: " Water cut ", body: " 10 to 12 tomorrow ", pinned: "on", endsOn: "2026-12-05" }));
assert.ok(n.ok);
if (n.ok) {
  assert.equal(n.data.title, "Water cut");
  assert.equal(n.data.body, "10 to 12 tomorrow");
  assert.equal(n.data.pinned, true);
  assert.equal(n.data.endsOn?.toISOString(), "2026-12-05T00:00:00.000Z");
}
const plain = parseNoticeInput(form({ title: "AGM", body: "Sunday 6 pm" }));
assert.ok(plain.ok && plain.data.pinned === false && plain.data.endsOn === null);
assert.ok(!parseNoticeInput(form({ title: "", body: "x" })).ok, "title required");
assert.ok(!parseNoticeInput(form({ title: "x".repeat(101), body: "x" })).ok, "title max 100");
assert.ok(!parseNoticeInput(form({ title: "x", body: "x", endsOn: "soon" })).ok, "bad date");

// Complaint input.
const ci = parseComplaintInput(form({ category: "LIFT", title: " Lift stuck ", body: " Since morning " }));
assert.ok(ci.ok && ci.data.category === "LIFT" && ci.data.title === "Lift stuck" && ci.data.body === "Since morning");
assert.ok(!parseComplaintInput(form({ category: "GHOSTS", title: "x", body: "x" })).ok, "unknown category");
assert.ok(!parseComplaintInput(form({ category: "LIFT", title: "x", body: "" })).ok, "details required");

// Reply input.
const r = parseReply(form({ body: "  Plumber coming at 4  " }));
assert.ok(r.ok && r.body === "Plumber coming at 4");
assert.ok(!parseReply(form({ body: "   " })).ok);
assert.ok(!parseReply(form({ body: "x".repeat(2001) })).ok);

console.log("OK: community");
