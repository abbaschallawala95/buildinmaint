"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { withErrors } from "@/lib/action-result";
import { memberCanReopen, parseComplaintInput, parseReply } from "@/lib/community";

async function member() {
  const profile = await requireRole("MEMBER").catch(() => null);
  if (!profile?.buildingId) throw new Error("Please sign in again.");
  return { profile, buildingId: profile.buildingId };
}

// Members can only ever touch complaints they raised themselves.
async function ownComplaint(id: string) {
  const ctx = await member();
  const complaint = await prisma.complaint.findFirst({ where: { id, raisedById: ctx.profile.id, buildingId: ctx.buildingId } });
  if (!complaint) throw new Error("Complaint not found");
  return { ...ctx, complaint };
}

function refresh(id?: string) {
  revalidatePath("/member/complaints");
  if (id) revalidatePath(`/member/complaints/${id}`);
  revalidatePath("/admin", "layout");
}

export const raiseComplaint = withErrors(async (formData: FormData) => {
  const { profile, buildingId } = await member();
  const parsed = parseComplaintInput(formData);
  if (!parsed.ok) throw new Error(parsed.error);
  const flat = await prisma.flat.findFirst({ where: { memberId: profile.id } });
  const complaint = await prisma.complaint.create({
    data: { ...parsed.data, buildingId, raisedById: profile.id, flatId: flat?.id ?? null },
  });
  await logAudit(profile.id, "RAISE_COMPLAINT", "Complaint", complaint.id, { title: complaint.title, category: complaint.category }, buildingId);
  refresh();
});

export const memberReply = withErrors(async (formData: FormData) => {
  const { profile, complaint } = await ownComplaint(String(formData.get("id") ?? ""));
  const reply = parseReply(formData);
  if (!reply.ok) throw new Error(reply.error);
  const now = new Date();
  await prisma.$transaction([
    prisma.complaintMessage.create({ data: { complaintId: complaint.id, authorId: profile.id, body: reply.body, createdAt: now } }),
    prisma.complaint.update({ where: { id: complaint.id }, data: { lastActivityAt: now, memberSeenAt: now } }),
  ]);
  refresh(complaint.id);
});

export const reopenComplaint = withErrors(async (id: string) => {
  const { profile, buildingId, complaint } = await ownComplaint(id);
  if (!memberCanReopen(complaint.status)) throw new Error("Only a resolved or rejected complaint can be reopened.");
  const now = new Date();
  await prisma.$transaction([
    prisma.complaint.update({ where: { id }, data: { status: "OPEN", lastActivityAt: now, memberSeenAt: now } }),
    prisma.complaintMessage.create({ data: { complaintId: id, authorId: profile.id, body: "Reopened: the problem is back.", createdAt: now } }),
  ]);
  await logAudit(profile.id, "COMPLAINT_STATUS", "Complaint", id, { from: complaint.status, to: "OPEN" }, buildingId);
  refresh(id);
});
