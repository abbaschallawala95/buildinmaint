import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireRoleOrRedirect } from "@/lib/auth";
import { ComplaintThread } from "@/components/complaint-thread";
import { ReplyForm } from "@/components/reply-form";
import { ADMIN_ROLES } from "@/lib/roles";
import { memberCanReopen } from "@/lib/community";
import { ReopenButton } from "./reopen-button";
import { memberReply } from "../actions";

export default async function MyComplaintPage({ params }: { params: Promise<{ id: string }> }) {
  const profile = await requireRoleOrRedirect("MEMBER");
  const { id } = await params;
  const complaint = await prisma.complaint.findFirst({
    where: { id, raisedById: profile.id },
    include: {
      flat: { include: { floor: true } },
      messages: { orderBy: { createdAt: "asc" }, include: { author: { select: { name: true, role: true } } } },
    },
  });
  if (!complaint) notFound();
  await prisma.complaint.update({ where: { id }, data: { memberSeenAt: new Date() } });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/member/complaints" className="text-sm text-primary hover:underline">
          ← My complaints
        </Link>
        {memberCanReopen(complaint.status) && <ReopenButton id={complaint.id} />}
      </div>
      <ComplaintThread
        viewerId={profile.id}
        complaint={{
          title: complaint.title,
          body: complaint.body,
          category: complaint.category,
          status: complaint.status,
          createdAt: complaint.createdAt,
          raisedByName: profile.name,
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
      <ReplyForm id={complaint.id} action={memberReply} />
    </div>
  );
}
