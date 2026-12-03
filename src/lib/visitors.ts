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
  name: z
    .string({ error: "Enter the visitor's name." })
    .min(1, "Enter the visitor's name.")
    .max(80, "Name is too long (80 letters max)."),
  phone: z
    .string()
    .transform((s) => s.replace(/\D/g, ""))
    .refine((s) => s.length >= 10 && s.length <= 13, "Mobile number should have 10 digits.")
    .optional(),
  type: z.enum(["GUEST", "DELIVERY", "CAB", "SERVICE", "OTHER"], { error: "Pick a visitor type." }).default("GUEST"),
  flatId: z.string().uuid("Pick a flat from the list.").optional(),
  vehicleNo: z
    .string()
    .max(20, "Vehicle number is too long.")
    .transform((s) => s.replace(/\s+/g, "").toUpperCase())
    .optional(),
  peopleCount: z.coerce
    .number({ error: "People must be a number." })
    .int("People must be a whole number.")
    .min(1, "At least 1 person.")
    .max(50, "50 people max.")
    .default(1),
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

// "YYYY-MM-DDTHH:mm" in India time, the value format of <input type="datetime-local">.
export function istInputValue(d: Date): string {
  return new Date(d.getTime() + IST_OFFSET_MS).toISOString().slice(0, 16);
}

// Reads a <input type="datetime-local"> value as India time. Null if blank or not a date.
export function parseISTInput(value: FormDataEntryValue | null): Date | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const d = new Date(`${value}:00+05:30`);
  return Number.isNaN(d.getTime()) ? null : d;
}

// "45 min" / "2 h 5 min"; still inside = time so far.
export function visitorDuration(inAt: Date, outAt: Date | null, now: Date = new Date()): string {
  const mins = Math.max(0, Math.round(((outAt ?? now).getTime() - inAt.getTime()) / 60000));
  const h = Math.floor(mins / 60);
  return h ? `${h} h ${mins % 60} min` : `${mins} min`;
}

// "3 Dec, 10:42 am" in India time.
export function formatIST(d: Date): string {
  return d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}
