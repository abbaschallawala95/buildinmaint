import Link from "next/link";
import { FileDown } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAdminContext } from "@/lib/building-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDeleteButton } from "@/components/confirm-delete-button";
import { formatIST, istInputValue, VISITOR_TYPES, visitorDuration, visitorTypeLabel } from "@/lib/visitors";
import { visitorFilter, visitorQuery, visitorWhere } from "@/lib/visitors-query";
import { VisitorFormDialog } from "@/app/gate/visitor-form-dialog";
import { ExitButton } from "@/app/gate/exit-button";
import { adminMarkExit, deleteVisitor, updateVisitor } from "./actions";

const PAGE_SIZE = 50;
const selectClass = "h-9 rounded-md border bg-background px-3 text-sm";

export default async function VisitorsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { buildingId } = await requireAdminContext();
  const params = await searchParams;
  const filter = visitorFilter(params);
  const where = visitorWhere(buildingId, filter);

  const [total, insideCount, flats] = await Promise.all([
    prisma.visitorEntry.count({ where }),
    prisma.visitorEntry.count({ where: { ...where, outAt: null } }),
    prisma.flat.findMany({
      where: { floor: { buildingId } },
      include: { floor: true },
      orderBy: [{ floor: { sortOrder: "asc" } }, { flatNumber: "asc" }],
    }),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(pageCount, Math.max(1, Math.floor(Number(params.page)) || 1));
  const entries = await prisma.visitorEntry.findMany({
    where,
    orderBy: { inAt: "desc" },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    include: { flat: { include: { floor: true } }, recordedBy: { select: { name: true } } },
  });
  const flatOptions = flats.map((f) => ({ id: f.id, label: `${f.floor.name} / ${f.flatNumber}` }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Visitors</h1>
        <a
          href={`/api/admin/export/visitors?${visitorQuery(filter)}`}
          download
          className={buttonVariants({ variant: "outline" })}
        >
          <FileDown className="size-4" />
          Export Excel
        </a>
      </div>

      <Card>
        <CardHeader className="space-y-4">
          <form method="get" className="flex flex-wrap items-end gap-2">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">From</label>
              <Input name="from" type="date" defaultValue={filter.from} className="w-40" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">To</label>
              <Input name="to" type="date" defaultValue={filter.to} className="w-40" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Flat</label>
              <select name="flat" defaultValue={filter.flat ?? ""} className={selectClass}>
                <option value="">All flats</option>
                {flatOptions.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Type</label>
              <select name="type" defaultValue={filter.type ?? ""} className={selectClass}>
                <option value="">All types</option>
                {VISITOR_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Status</label>
              <select name="status" defaultValue={filter.status} className={selectClass}>
                <option value="all">All</option>
                <option value="inside">Inside now</option>
                <option value="left">Left</option>
              </select>
            </div>
            <Button type="submit" variant="outline">
              View
            </Button>
          </form>
          <CardTitle>
            {total} {total === 1 ? "visit" : "visits"} · {insideCount} inside now
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>In</TableHead>
                <TableHead>Out</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Flat</TableHead>
                <TableHead>Vehicle</TableHead>
                <TableHead>People</TableHead>
                <TableHead>Recorded by</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.length === 0 && (
                <TableRow>
                  <TableCell colSpan={11} className="text-center text-muted-foreground">
                    No visitors for these filters.
                  </TableCell>
                </TableRow>
              )}
              {entries.map((v) => (
                <TableRow key={v.id}>
                  <TableCell className="whitespace-nowrap">{formatIST(v.inAt)}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    {v.outAt ? formatIST(v.outAt) : <Badge variant="secondary">Inside</Badge>}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{visitorDuration(v.inAt, v.outAt)}</TableCell>
                  <TableCell>
                    {v.name}
                    {v.note && <span className="block text-xs text-muted-foreground">{v.note}</span>}
                  </TableCell>
                  <TableCell>{v.phone ?? "—"}</TableCell>
                  <TableCell>{visitorTypeLabel(v.type)}</TableCell>
                  <TableCell>{v.flat ? `${v.flat.floor.name} / ${v.flat.flatNumber}` : "—"}</TableCell>
                  <TableCell>{v.vehicleNo ?? "—"}</TableCell>
                  <TableCell>{v.peopleCount}</TableCell>
                  <TableCell>{v.recordedBy?.name ?? "—"}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      {!v.outAt && <ExitButton id={v.id} action={adminMarkExit} />}
                      <VisitorFormDialog
                        title="Edit visitor"
                        action={updateVisitor}
                        flats={flatOptions}
                        showTimes
                        visitor={{
                          id: v.id,
                          name: v.name,
                          phone: v.phone,
                          type: v.type,
                          flatId: v.flatId,
                          vehicleNo: v.vehicleNo,
                          peopleCount: v.peopleCount,
                          note: v.note,
                          inAt: istInputValue(v.inAt),
                          outAt: v.outAt ? istInputValue(v.outAt) : null,
                        }}
                        trigger={
                          <Button variant="outline" size="sm">
                            Edit
                          </Button>
                        }
                      />
                      <ConfirmDeleteButton id={v.id} action={deleteVisitor} confirmMessage="Delete this visitor entry?" />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {pageCount > 1 && (
            <div className="mt-4 flex items-center justify-between gap-2 text-sm text-muted-foreground">
              <span>
                Page {page} of {pageCount}
              </span>
              <div className="flex gap-2">
                {page > 1 && (
                  <Link
                    href={`/admin/visitors?${visitorQuery(filter, { page: String(page - 1) })}`}
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    Previous
                  </Link>
                )}
                {page < pageCount && (
                  <Link
                    href={`/admin/visitors?${visitorQuery(filter, { page: String(page + 1) })}`}
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    Next
                  </Link>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
