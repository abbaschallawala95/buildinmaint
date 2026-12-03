import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireRoleOrRedirect } from "@/lib/auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/complaint-thread";
import { categoryLabel, complaintUnreadFor } from "@/lib/community";
import { formatIST } from "@/lib/visitors";
import { RaiseComplaintDialog } from "./raise-dialog";

export default async function MyComplaintsPage() {
  const profile = await requireRoleOrRedirect("MEMBER");
  const complaints = await prisma.complaint.findMany({
    where: { raisedById: profile.id },
    orderBy: { lastActivityAt: "desc" },
    take: 100,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">My Complaints</h1>
        <RaiseComplaintDialog />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Your complaints and requests</CardTitle>
          <CardDescription>Open one to see the admin&apos;s replies or add more details.</CardDescription>
        </CardHeader>
        <CardContent className="divide-y">
          {complaints.length === 0 && <p className="text-sm text-muted-foreground">You haven&apos;t raised anything yet.</p>}
          {complaints.map((c) => (
            <Link key={c.id} href={`/member/complaints/${c.id}`} className="flex items-center justify-between gap-3 py-3 hover:bg-muted/40">
              <div className="min-w-0">
                <p className="truncate font-medium">
                  {c.title}
                  {complaintUnreadFor("member", c) && (
                    <span className="ml-2 rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground">New reply</span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  {categoryLabel(c.category)} · {formatIST(c.lastActivityAt)}
                </p>
              </div>
              <StatusBadge status={c.status} />
            </Link>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
