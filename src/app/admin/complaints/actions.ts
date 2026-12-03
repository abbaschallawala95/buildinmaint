"use server";

import { revalidatePath } from "next/cache";
import { requireAdminContext } from "@/lib/building-context";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { withErrors } from "@/lib/action-result";
import { COMPLAINT_STATUSES, parseReply, statusLabel } from "@/lib/community";
import type { ComplaintStatus } from "@/generated/prisma/client";

function refresh(id: string) {
  revalidatePath("/admin/complaints");
  revalidatePath(`/admin/complaints/${id}`);
  revalidatePath("/member", "layout");
}

async function ownComplaint(id: string) {
  const ctx = await requireAdminContext();
  const complaint = await prisma.complaint.findFirst({ where: { id, buildingId: ctx.buildingId } });
  if (!complaint) throw new Error("Complaint not found");
  return { ...ctx, complaint };
}

// A status change also appears in the thread, so the member sees what happened and when.
export const setComplaintStatus = withErrors(async (id: string, status: ComplaintStatus) => {
  if (!COMPLAINT_STATUSES.some((s) => s.value === status)) throw new Error("Unknown status");
  const { profile, buildingId, complaint } = await ownComplaint(id);
  if (complaint.status === status) return;
  const now = new Date();
  await prisma.$transaction([
    prisma.complaint.update({ where: { id }, data: { status, lastActivityAt: now, adminSeenAt: now } }),
    prisma.complaintMessage.create({
      data: { complaintId: id, authorId: profile.id, body: `Status changed to ${statusLabel(status)}.`, createdAt: now },
    }),
  ]);
  await logAudit(profile.id, "COMPLAINT_STATUS", "Complaint", id, { from: complaint.status, to: status }, buildingId);
  refresh(id);
});

export const adminReply = withErrors(async (formData: FormData) => {
  const id = String(formData.get("id") ?? "");
  const { profile, buildingId } = await ownComplaint(id);
  const reply = parseReply(formData);
  if (!reply.ok) throw new Error(reply.error);
  const now = new Date();
  await prisma.$transaction([
    prisma.complaintMessage.create({ data: { complaintId: id, authorId: profile.id, body: reply.body, createdAt: now } }),
    prisma.complaint.update({ where: { id }, data: { lastActivityAt: now, adminSeenAt: now } }),
  ]);
  await logAudit(profile.id, "COMPLAINT_REPLY", "Complaint", id, undefined, buildingId);
  refresh(id);
});
