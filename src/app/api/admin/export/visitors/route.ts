import { NextRequest } from "next/server";
import { requireAdminContext } from "@/lib/building-context";
import { prisma } from "@/lib/prisma";
import { buildExcelReport } from "@/lib/export/excel";
import { formatIST, visitorDuration, visitorTypeLabel } from "@/lib/visitors";
import { visitorFilter, visitorWhere } from "@/lib/visitors-query";

// The visitor register as Excel, with the same filters as /admin/visitors.
export async function GET(req: NextRequest) {
  let buildingId: string;
  try {
    ({ buildingId } = await requireAdminContext());
  } catch {
    return new Response("Forbidden", { status: 403 });
  }

  const filter = visitorFilter(Object.fromEntries(new URL(req.url).searchParams));
  const entries = await prisma.visitorEntry.findMany({
    where: visitorWhere(buildingId, filter),
    orderBy: { inAt: "asc" },
    take: 5000,
    include: { flat: { include: { floor: true } }, recordedBy: { select: { name: true } } },
  });

  const buffer = await buildExcelReport([
    {
      sheetName: "Visitors",
      headers: ["In", "Out", "Duration", "Name", "Phone", "Type", "Flat", "Vehicle", "People", "Note", "Recorded by"],
      rows: entries.map((v) => [
        formatIST(v.inAt),
        v.outAt ? formatIST(v.outAt) : "Inside",
        visitorDuration(v.inAt, v.outAt),
        v.name,
        v.phone ?? "",
        visitorTypeLabel(v.type),
        v.flat ? `${v.flat.floor.name} / ${v.flat.flatNumber}` : "",
        v.vehicleNo ?? "",
        v.peopleCount,
        v.note ?? "",
        v.recordedBy?.name ?? "",
      ]),
    },
  ]);

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="visitors-${filter.from}_to_${filter.to}.xlsx"`,
    },
  });
}
