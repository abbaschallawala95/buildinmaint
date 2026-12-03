"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { withErrors } from "@/lib/action-result";
import { parseVisitorInput } from "@/lib/visitors";

async function watchman() {
  const profile = await requireRole("WATCHMAN").catch(() => null);
  if (!profile?.buildingId) throw new Error("Please sign in again.");
  return { profile, buildingId: profile.buildingId };
}

export const addVisitor = withErrors(async (formData: FormData) => {
  const { profile, buildingId } = await watchman();
  const parsed = parseVisitorInput(formData);
  if (!parsed.ok) throw new Error(parsed.error);
  if (parsed.data.flatId && !(await prisma.flat.findFirst({ where: { id: parsed.data.flatId, floor: { buildingId } } }))) {
    throw new Error("That flat is not in this building.");
  }
  const entry = await prisma.visitorEntry.create({ data: { ...parsed.data, buildingId, recordedById: profile.id } });
  await logAudit(profile.id, "VISITOR_IN", "VisitorEntry", entry.id, { name: entry.name, type: entry.type }, buildingId);
  revalidatePath("/gate");
  revalidatePath("/admin/visitors");
});

export const markExit = withErrors(async (id: string) => {
  const { profile, buildingId } = await watchman();
  const { count } = await prisma.visitorEntry.updateMany({
    where: { id, buildingId, outAt: null },
    data: { outAt: new Date(), exitedById: profile.id },
  });
  if (!count) throw new Error("This visitor has already left or was removed.");
  await logAudit(profile.id, "VISITOR_OUT", "VisitorEntry", id, undefined, buildingId);
  revalidatePath("/gate");
  revalidatePath("/admin/visitors");
});
