import "server-only";
import type { Prisma, VisitorType } from "@/generated/prisma/client";
import { istDayRange, istToday, VISITOR_TYPES } from "@/lib/visitors";

// The visitor register's filters, shared by /admin/visitors and its Excel export so both always match.
export type VisitorFilter = {
  from: string; // YYYY-MM-DD, India time
  to: string;
  flat?: string;
  type?: VisitorType;
  status: "inside" | "left" | "all";
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f-]{36}$/i;

// Reads ?from=&to=&flat=&type=&status= (default: today, everyone).
export function visitorFilter(p: Record<string, string | undefined>): VisitorFilter {
  const today = istToday();
  const from = p.from && DAY.test(p.from) ? p.from : today;
  const to = p.to && DAY.test(p.to) && p.to >= from ? p.to : from;
  const status = p.status === "inside" || p.status === "left" ? p.status : "all";
  const type = VISITOR_TYPES.find((t) => t.value === p.type)?.value;
  return { from, to, flat: p.flat && UUID.test(p.flat) ? p.flat : undefined, type, status };
}

export function visitorWhere(buildingId: string, f: VisitorFilter): Prisma.VisitorEntryWhereInput {
  return {
    buildingId,
    inAt: { gte: istDayRange(f.from).gte, lt: istDayRange(f.to).lt },
    ...(f.flat && { flatId: f.flat }),
    ...(f.type && { type: f.type }),
    ...(f.status === "inside" && { outAt: null }),
    ...(f.status === "left" && { outAt: { not: null } }),
  };
}

// The same filters as a query string (for the export link and paging).
export function visitorQuery(f: VisitorFilter, extra: Record<string, string> = {}): string {
  const q = new URLSearchParams({ from: f.from, to: f.to, status: f.status, ...extra });
  if (f.flat) q.set("flat", f.flat);
  if (f.type) q.set("type", f.type);
  return q.toString();
}
