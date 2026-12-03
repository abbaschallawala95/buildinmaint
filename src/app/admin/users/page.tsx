import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAdminContext } from "@/lib/building-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { AddMemberDialog } from "./add-member-dialog";
import { EditMemberDialog } from "./edit-member-dialog";
import { MemberRowActions } from "./member-row-actions";
import { AddWatchmanDialog } from "./add-watchman-dialog";
import { EditWatchmanDialog } from "./edit-watchman-dialog";

function Tabs({ active, members, watchmen }: { active: "members" | "watchmen"; members: number; watchmen: number }) {
  const tab = (key: "members" | "watchmen", href: string, label: string) => (
    <Link
      href={href}
      className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
        active === key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {label}
    </Link>
  );
  return (
    <div className="inline-flex gap-1 rounded-lg border bg-card p-1">
      {tab("members", "/admin/users", `Members (${members})`)}
      {tab("watchmen", "/admin/users?tab=watchmen", `Watchmen (${watchmen})`)}
    </div>
  );
}

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { buildingId } = await requireAdminContext();
  const active = (await searchParams).tab === "watchmen" ? "watchmen" : "members";

  const [members, flats, watchmen] = await Promise.all([
    prisma.profile.findMany({
      where: { role: "MEMBER", buildingId },
      include: { flat: { include: { floor: true } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.flat.findMany({
      where: { floor: { buildingId } },
      include: { floor: true },
      orderBy: [{ floor: { sortOrder: "asc" } }, { flatNumber: "asc" }],
    }),
    prisma.profile.findMany({ where: { role: "WATCHMAN", buildingId }, orderBy: { createdAt: "asc" } }),
  ]);

  if (active === "watchmen") {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold">Members</h1>
          <AddWatchmanDialog />
        </div>
        <Tabs active={active} members={members.length} watchmen={watchmen.length} />

        <Card>
          <CardHeader>
            <CardTitle>Watchman Logins</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {watchmen.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-muted-foreground">
                      No watchman logins yet. Add one so the gate can record visitors.
                    </TableCell>
                  </TableRow>
                )}
                {watchmen.map((w) => (
                  <TableRow key={w.id}>
                    <TableCell>{w.name}</TableCell>
                    <TableCell>{w.email}</TableCell>
                    <TableCell>{w.phone ?? "—"}</TableCell>
                    <TableCell>
                      <Badge variant={w.isActive ? "default" : "secondary"}>{w.isActive ? "Active" : "Inactive"}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <EditWatchmanDialog watchman={{ id: w.id, name: w.name, email: w.email, phone: w.phone }} />
                        <MemberRowActions id={w.id} isActive={w.isActive} kind="watchman" />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Members</h1>
        <AddMemberDialog />
      </div>
      <Tabs active={active} members={members.length} watchmen={watchmen.length} />

      <Card>
        <CardHeader>
          <CardTitle>All Members</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Flat</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground">
                    No members yet.
                  </TableCell>
                </TableRow>
              )}
              {members.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>{m.name}</TableCell>
                  <TableCell>{m.email}</TableCell>
                  <TableCell>{m.phone ?? "—"}</TableCell>
                  <TableCell>
                    {m.flat ? `${m.flat.floor.name} / ${m.flat.flatNumber}` : "Unassigned"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={m.isActive ? "default" : "secondary"}>
                      {m.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <EditMemberDialog
                        member={{ id: m.id, name: m.name, email: m.email, phone: m.phone, flatId: m.flat?.id ?? null }}
                        flatOptions={flats
                          .filter((f) => !f.memberId || f.memberId === m.id)
                          .map((f) => ({ id: f.id, label: `${f.floor.name} / ${f.flatNumber}` }))}
                      />
                      <MemberRowActions id={m.id} isActive={m.isActive} />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
