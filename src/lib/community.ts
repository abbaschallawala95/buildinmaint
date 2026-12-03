// Notices and complaints rules, kept pure so scripts/check-community.ts can test them.
import { z } from "zod";
import type { ComplaintCategory, ComplaintStatus } from "@/generated/prisma/client";

export const COMPLAINT_CATEGORIES: { value: ComplaintCategory; label: string }[] = [
  { value: "PLUMBING", label: "Plumbing" },
  { value: "ELECTRICAL", label: "Electrical" },
  { value: "LIFT", label: "Lift" },
  { value: "CLEANING", label: "Cleaning" },
  { value: "SECURITY", label: "Security" },
  { value: "PARKING", label: "Parking" },
  { value: "NOISE", label: "Noise" },
  { value: "OTHER", label: "Other" },
];

export const COMPLAINT_STATUSES: { value: ComplaintStatus; label: string }[] = [
  { value: "OPEN", label: "Open" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "REJECTED", label: "Rejected" },
];

export const categoryLabel = (c: ComplaintCategory) => COMPLAINT_CATEGORIES.find((x) => x.value === c)?.label ?? "Other";
export const statusLabel = (s: ComplaintStatus) => COMPLAINT_STATUSES.find((x) => x.value === s)?.label ?? s;

// A notice is shown up to and including its last day (an India date stored at 00:00 UTC).
export function noticeVisible(endsOn: Date | null, todayIST: string): boolean {
  return !endsOn || endsOn.toISOString().slice(0, 10) >= todayIST;
}

// Pinned first, then newest first.
export function sortNotices<T extends { pinned: boolean; createdAt: Date }>(notices: T[]): T[] {
  return [...notices].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.getTime() - a.createdAt.getTime());
}

// Visible notices posted after the person last opened Notices (never opened = all of them).
export function countUnreadNotices(
  notices: { createdAt: Date; endsOn: Date | null }[],
  seenAt: Date | null,
  todayIST: string,
): number {
  return notices.filter((n) => noticeVisible(n.endsOn, todayIST) && (!seenAt || n.createdAt > seenAt)).length;
}

// Whoever acts on a complaint also marks it seen for themselves, so only the other side's activity counts.
export function complaintUnreadFor(
  side: "member" | "admin",
  c: { lastActivityAt: Date; memberSeenAt: Date; adminSeenAt: Date | null },
): boolean {
  const seen = side === "member" ? c.memberSeenAt : c.adminSeenAt;
  return !seen || c.lastActivityAt > seen;
}

// Members can't change status freely; they can only reopen a closed complaint.
export function memberCanReopen(status: ComplaintStatus): boolean {
  return status === "RESOLVED" || status === "REJECTED";
}

type Parsed<T> = { ok: true; data: T } | { ok: false; error: string };
const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");
const firstError = (e: z.ZodError) => e.issues[0].message;

const noticeSchema = z.object({
  title: z.string().min(1, "Enter a title.").max(100, "Title is too long (100 letters max)."),
  body: z.string().min(1, "Enter the message.").max(2000, "Message is too long (2000 letters max)."),
  endsOn: z
    .string()
    .regex(/^(\d{4}-\d{2}-\d{2})?$/, "Pick a valid end date.")
    .transform((s) => (s ? new Date(`${s}T00:00:00.000Z`) : null)),
});

export function parseNoticeInput(form: FormData): Parsed<{ title: string; body: string; pinned: boolean; endsOn: Date | null }> {
  const r = noticeSchema.safeParse({ title: text(form.get("title")), body: text(form.get("body")), endsOn: text(form.get("endsOn")) });
  if (!r.success) return { ok: false, error: firstError(r.error) };
  return { ok: true, data: { ...r.data, pinned: form.get("pinned") === "on" || form.get("pinned") === "true" } };
}

const complaintSchema = z.object({
  category: z.enum(["PLUMBING", "ELECTRICAL", "LIFT", "CLEANING", "SECURITY", "PARKING", "NOISE", "OTHER"], {
    error: "Pick a category.",
  }),
  title: z.string().min(1, "Enter a short title.").max(100, "Title is too long (100 letters max)."),
  body: z.string().min(1, "Describe the problem.").max(2000, "Details are too long (2000 letters max)."),
});

export function parseComplaintInput(form: FormData): Parsed<{ category: ComplaintCategory; title: string; body: string }> {
  const r = complaintSchema.safeParse({
    category: text(form.get("category")),
    title: text(form.get("title")),
    body: text(form.get("body")),
  });
  return r.success ? { ok: true, data: r.data } : { ok: false, error: firstError(r.error) };
}

export function parseReply(form: FormData): { ok: true; body: string } | { ok: false; error: string } {
  const body = text(form.get("body"));
  if (!body) return { ok: false, error: "Write a reply first." };
  if (body.length > 2000) return { ok: false, error: "Reply is too long (2000 letters max)." };
  return { ok: true, body };
}
