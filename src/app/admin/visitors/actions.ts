"use server";

import { revalidatePath } from "next/cache";
import { requireAdminContext } from "@/lib/building-context";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { withErrors } from "@/lib/action-result";
import { parseISTInput, parseVisitorInput } from "@/lib/visitors";

function refresh() {
  revalidatePath("/admin/visitors");
  revalidatePath("/gate");
}

// Admin correction of a gate entry, including its times.
export const updateVisitor = withErrors(async (formData: FormData) => {
  const { profile: actor, buildingId } = await requireAdminContext();
  const id = String(formData.get("id") ?? "");
  const entry = await prisma.visitorEntry.findFirst({ where: { id, buildingId } });
  if (!entry) throw new Error("Visitor entry not found");

  const parsed = parseVisitorInput(formData);
  if (!parsed.ok) throw new Error(parsed.error);
  const inAt = parseISTInput(formData.get("inAt"));
  if (!inAt) throw new Error("Enter the time in.");
  const outAt = parseISTInput(formData.get("outAt"));
  if (outAt && outAt <= inAt) throw new Error("Time out must be after time in.");
  if (parsed.data.flatId && !(await prisma.flat.findFirst({ where: { id: parsed.data.flatId, floor: { buildingId } } }))) {
    throw new Error("That flat is not in this building.");
  }

  await prisma.visitorEntry.update({
    where: { id },
    data: { ...parsed.data, inAt, outAt, ...(outAt && !entry.outAt && { exitedById: actor.id }) },
  });
  await logAudit(actor.id, "UPDATE_VISITOR", "VisitorEntry", id, { name: parsed.data.name, type: parsed.data.type }, buildingId);
  refresh();
});

export const deleteVisitor = withErrors(async (id: string) => {
  const { profile: actor, buildingId } = await requireAdminContext();
  const entry = await prisma.visitorEntry.findFirst({ where: { id, buildingId } });
  if (!entry) throw new Error("Visitor entry not found");
  await prisma.visitorEntry.delete({ where: { id } });
  await logAudit(actor.id, "DELETE_VISITOR", "VisitorEntry", id, {
    name: entry.name,
    type: entry.type,
    inAt: entry.inAt.toISOString(),
  }, buildingId);
  refresh();
});

export const adminMarkExit = withErrors(async (id: string) => {
  const { profile: actor, buildingId } = await requireAdminContext();
  const { count } = await prisma.visitorEntry.updateMany({
    where: { id, buildingId, outAt: null },
    data: { outAt: new Date(), exitedById: actor.id },
  });
  if (!count) throw new Error("This visitor has already left or was removed.");
  await logAudit(actor.id, "VISITOR_OUT", "VisitorEntry", id, undefined, buildingId);
  refresh();
});
