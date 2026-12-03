import { Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireRoleOrRedirect } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatIST, istDayRange, istToday, visitorDuration, visitorTypeLabel } from "@/lib/visitors";
import { VisitorFormDialog } from "./visitor-form-dialog";
import { ExitButton } from "./exit-button";
import { addVisitor, markExit } from "./actions";
import { LatestNoticesCard } from "@/components/latest-notices-card";

const withFlat = { flat: { include: { floor: true } } } as const;

export default async function GatePage() {
  const profile = await requireRoleOrRedirect("WATCHMAN");
  const buildingId = profile.buildingId!;

  const [inside, today, flats] = await Promise.all([
    prisma.visitorEntry.findMany({
      where: { buildingId, outAt: null },
      orderBy: { inAt: "desc" },
      take: 200,
      include: withFlat,
    }),
    prisma.visitorEntry.findMany({
      where: { buildingId, inAt: istDayRange(istToday()) },
      orderBy: { inAt: "desc" },
      take: 100,
      include: withFlat,
    }),
    prisma.flat.findMany({
      where: { floor: { buildingId } },
      include: { floor: true },
      orderBy: [{ floor: { sortOrder: "asc" } }, { flatNumber: "asc" }],
    }),
  ]);

  const detail = (v: (typeof inside)[number]) =>
    [visitorTypeLabel(v.type), v.flat && `${v.flat.floor.name} / ${v.flat.flatNumber}`, v.vehicleNo, v.peopleCount > 1 && `${v.peopleCount} people`]
      .filter(Boolean)
      .join(" · ");

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <VisitorFormDialog
        title="New visitor"
        action={addVisitor}
        flats={flats.map((f) => ({ id: f.id, label: `${f.floor.name} / ${f.flatNumber}` }))}
        trigger={
          <Button size="lg" className="h-14 w-full text-base">
            <Plus className="size-5" />
            New visitor
          </Button>
        }
      />

      <LatestNoticesCard buildingId={buildingId} />

      <Card>
        <CardHeader>
          <CardTitle>Inside now ({inside.length})</CardTitle>
        </CardHeader>
        <CardContent className="divide-y">
          {inside.length === 0 && <p className="py-2 text-sm text-muted-foreground">Nobody is inside.</p>}
          {inside.map((v) => (
            <div key={v.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate font-semibold">{v.name}</p>
                <p className="truncate text-sm text-muted-foreground">{detail(v)}</p>
                <p className="text-xs text-muted-foreground">
                  In {formatIST(v.inAt)} · {visitorDuration(v.inAt, null)}
                </p>
              </div>
              <ExitButton id={v.id} action={markExit} />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Today ({today.length})</CardTitle>
        </CardHeader>
        <CardContent className="divide-y">
          {today.length === 0 && <p className="py-2 text-sm text-muted-foreground">No visitors yet today.</p>}
          {today.map((v) => (
            <div key={v.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate font-medium">{v.name}</p>
                <p className="truncate text-sm text-muted-foreground">{detail(v)}</p>
              </div>
              <div className="shrink-0 text-right text-xs text-muted-foreground">
                <p>In {formatIST(v.inAt)}</p>
                {v.outAt ? <p>Left {formatIST(v.outAt)}</p> : <Badge variant="secondary">Inside</Badge>}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
