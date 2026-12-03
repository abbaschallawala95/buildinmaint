import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAdminContext } from "@/lib/building-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/complaint-thread";
import { COMPLAINT_CATEGORIES, COMPLAINT_STATUSES, categoryLabel, complaintUnreadFor } from "@/lib/community";
import { formatIST } from "@/lib/visitors";
import type { ComplaintCategory, ComplaintStatus } from "@/generated/prisma/client";

const selectClass = "h-9 rounded-md border bg-background px-3 text-sm";

export default async function AdminComplaintsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; category?: string }>;
}) {
  const { buildingId } = await requireAdminContext();
  const p = await searchParams;
  // Default view: everything still needing attention.
  const status = p.status === "all" ? undefined : COMPLAINT_STATUSES.find((s) => s.value === p.status)?.value;
  const openOnly = !p.status;
  const category = COMPLAINT_CATEGORIES.find((c) => c.value === p.category)?.value;

  const complaints = await prisma.complaint.findMany({
    where: {
      buildingId,
      ...(openOnly && { status: { in: ["OPEN", "IN_PROGRESS"] as ComplaintStatus[] } }),
      ...(status && { status }),
      ...(category && { category: category as ComplaintCategory }),
    },
    orderBy: { lastActivityAt: "desc" },
    take: 200,
    include: { raisedBy: { select: { name: true } }, flat: { include: { floor: true } }, _count: { select: { messages: true } } },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Complaints</h1>
      <Card>
        <CardHeader className="space-y-4">
          <form method="get" className="flex flex-wrap items-end gap-2">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Status</label>
              <select name="status" defaultValue={p.status ?? ""} className={selectClass}>
                <option value="">Needs attention</option>
                <option value="all">All</option>
                {COMPLAINT_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Category</label>
              <select name="category" defaultValue={category ?? ""} className={selectClass}>
                <option value="">All categories</option>
                {COMPLAINT_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <Button type="submit" variant="outline">
              View
            </Button>
          </form>
          <CardTitle>{complaints.length} {complaints.length === 1 ? "complaint" : "complaints"}</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Complaint</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Member</TableHead>
                <TableHead>Flat</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last activity</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {complaints.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground">
                    No complaints here.
                  </TableCell>
                </TableRow>
              )}
              {complaints.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>
                    <Link href={`/admin/complaints/${c.id}`} className="font-medium text-primary hover:underline">
                      {c.title}
                    </Link>
                    {complaintUnreadFor("admin", c) && (
                      <span className="ml-2 rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground">New</span>
                    )}
                    <span className="block text-xs text-muted-foreground">{c._count.messages} replies</span>
                  </TableCell>
                  <TableCell>{categoryLabel(c.category)}</TableCell>
                  <TableCell>{c.raisedBy.name}</TableCell>
                  <TableCell>{c.flat ? `${c.flat.floor.name} / ${c.flat.flatNumber}` : "—"}</TableCell>
                  <TableCell>
                    <StatusBadge status={c.status} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{formatIST(c.lastActivityAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
