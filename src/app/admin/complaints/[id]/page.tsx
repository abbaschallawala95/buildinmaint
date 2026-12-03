import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdminContext } from "@/lib/building-context";
import { ComplaintThread } from "@/components/complaint-thread";
import { ReplyForm } from "@/components/reply-form";
import { ADMIN_ROLES } from "@/lib/roles";
import { StatusSelect } from "../status-select";
import { adminReply } from "../actions";

export default async function AdminComplaintPage({ params }: { params: Promise<{ id: string }> }) {
  const { profile, buildingId } = await requireAdminContext();
  const { id } = await params;
  const complaint = await prisma.complaint.findFirst({
    where: { id, buildingId },
    include: {
      raisedBy: { select: { name: true } },
      flat: { include: { floor: true } },
      messages: { orderBy: { createdAt: "asc" }, include: { author: { select: { name: true, role: true } } } },
    },
  });
  if (!complaint) notFound();
  // Opening it counts as the admin having seen everything so far.
  await prisma.complaint.update({ where: { id }, data: { adminSeenAt: new Date() } });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/complaints" className="text-sm text-primary hover:underline">
          ← All complaints
        </Link>
        <StatusSelect id={complaint.id} status={complaint.status} />
      </div>
      <ComplaintThread
        viewerId={profile.id}
        complaint={{
          title: complaint.title,
          body: complaint.body,
          category: complaint.category,
          status: complaint.status,
          createdAt: complaint.createdAt,
          raisedByName: complaint.raisedBy.name,
          flatLabel: complaint.flat ? `${complaint.flat.floor.name} / ${complaint.flat.flatNumber}` : null,
        }}
        messages={complaint.messages.map((m) => ({
          id: m.id,
          body: m.body,
          createdAt: m.createdAt,
          authorId: m.authorId,
          authorName: m.author?.name ?? "Former user",
          fromAdmin: !!m.author && ADMIN_ROLES.includes(m.author.role),
        }))}
      />
      <ReplyForm id={complaint.id} action={adminReply} />
    </div>
  );
}
