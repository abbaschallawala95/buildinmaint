"use server";

import { revalidatePath } from "next/cache";
import { requireAdminContext } from "@/lib/building-context";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { withErrors } from "@/lib/action-result";
import { parseNoticeInput } from "@/lib/community";

function refresh() {
  revalidatePath("/admin/notices");
  revalidatePath("/member", "layout");
  revalidatePath("/gate");
}

// Creates a notice, or updates one when the form carries an id.
export const saveNotice = withErrors(async (formData: FormData) => {
  const { profile: actor, buildingId } = await requireAdminContext();
  const parsed = parseNoticeInput(formData);
  if (!parsed.ok) throw new Error(parsed.error);

  const id = String(formData.get("id") ?? "");
  if (id) {
    const notice = await prisma.notice.findFirst({ where: { id, buildingId } });
    if (!notice) throw new Error("Notice not found");
    await prisma.notice.update({ where: { id }, data: parsed.data });
    await logAudit(actor.id, "UPDATE_NOTICE", "Notice", id, { title: parsed.data.title }, buildingId);
  } else {
    const notice = await prisma.notice.create({ data: { ...parsed.data, buildingId, postedById: actor.id } });
    await logAudit(actor.id, "CREATE_NOTICE", "Notice", notice.id, { title: notice.title }, buildingId);
  }
  refresh();
});

export const deleteNotice = withErrors(async (id: string) => {
  const { profile: actor, buildingId } = await requireAdminContext();
  const notice = await prisma.notice.findFirst({ where: { id, buildingId } });
  if (!notice) throw new Error("Notice not found");
  await prisma.notice.delete({ where: { id } });
  await logAudit(actor.id, "DELETE_NOTICE", "Notice", id, { title: notice.title }, buildingId);
  refresh();
});
