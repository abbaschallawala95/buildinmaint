import { prisma } from "@/lib/prisma";
import { requireRoleOrRedirect } from "@/lib/auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatIST, visitorTypeLabel } from "@/lib/visitors";

const DAYS = 90;
const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

// Visitors to the member's own flat, as recorded at the gate. The visitor's phone isn't shown.
export default async function MyVisitorsPage() {
  const profile = await requireRoleOrRedirect("MEMBER");
  const flat = await prisma.flat.findFirst({ where: { memberId: profile.id } });
  const since = daysAgo(DAYS);
  const entries = flat
    ? await prisma.visitorEntry.findMany({
        where: { flatId: flat.id, buildingId: profile.buildingId!, inAt: { gte: since } },
        orderBy: { inAt: "desc" },
        take: 200,
      })
    : [];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">My Visitors</h1>
      <Card>
        <CardHeader>
          <CardTitle>Last {DAYS} days</CardTitle>
          <CardDescription>Visitors to your flat, as recorded at the gate.</CardDescription>
        </CardHeader>
        <CardContent>
          {!flat ? (
            <p className="text-sm text-muted-foreground">No flat is assigned to you yet, so there are no visitors to show.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>In</TableHead>
                  <TableHead>Out</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Vehicle</TableHead>
                  <TableHead>People</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground">
                      No visitors recorded for your flat.
                    </TableCell>
                  </TableRow>
                )}
                {entries.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell className="whitespace-nowrap">{formatIST(v.inAt)}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {v.outAt ? formatIST(v.outAt) : <Badge variant="secondary">Inside</Badge>}
                    </TableCell>
                    <TableCell>{v.name}</TableCell>
                    <TableCell>{visitorTypeLabel(v.type)}</TableCell>
                    <TableCell>{v.vehicleNo ?? "—"}</TableCell>
                    <TableCell>{v.peopleCount}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
