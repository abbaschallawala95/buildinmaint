"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminContext } from "@/lib/building-context";
import { prisma } from "@/lib/prisma";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAudit } from "@/lib/audit";
import { withErrors } from "@/lib/action-result";

// Watchman logins (the "Watchmen" tab on Members). Same rules as member logins, but every
// lookup is pinned to role WATCHMAN so these actions can never touch a member or an admin.

const createSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().optional(),
  password: z.string().min(8, "Password must be at least 8 characters."),
});

export async function createWatchman(_prev: { error?: string }, formData: FormData) {
  const { profile: actor, buildingId } = await requireAdminContext();

  const parsed = createSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    phone: formData.get("phone") || undefined,
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email: parsed.data.email,
    password: parsed.data.password,
    email_confirm: true,
  });
  if (error || !data.user) return { error: error?.message ?? "Could not create account" };

  const profile = await prisma.profile
    .create({
      data: {
        authUserId: data.user.id,
        name: parsed.data.name,
        email: parsed.data.email,
        phone: parsed.data.phone,
        role: "WATCHMAN",
        buildingId,
        mustChangePassword: true,
      },
    })
    .catch(async (e: { code?: string }) => {
      // Don't leave a login with no profile behind — it would block this email forever.
      await admin.auth.admin.deleteUser(data.user.id);
      return e.code === "P2002" ? ("duplicate" as const) : null;
    });
  if (profile === "duplicate") return { error: "That email is already used by another account." };
  if (!profile) return { error: "Could not save the watchman. Please try again." };
  await logAudit(actor.id, "CREATE_WATCHMAN", "Profile", profile.id, { name: profile.name, email: profile.email }, buildingId);

  revalidatePath("/admin/users");
  return { error: undefined };
}

const updateSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().optional(),
});

export async function updateWatchman(_prev: { error?: string }, formData: FormData) {
  const { profile: actor, buildingId } = await requireAdminContext();

  const parsed = updateSchema.safeParse({
    id: formData.get("id"),
    name: formData.get("name"),
    email: formData.get("email"),
    phone: formData.get("phone") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const profile = await prisma.profile.findFirst({ where: { id: parsed.data.id, buildingId, role: "WATCHMAN" } });
  if (!profile) return { error: "Watchman not found" };

  const emailChanged = parsed.data.email !== profile.email;
  if (emailChanged && (await prisma.profile.findFirst({ where: { email: parsed.data.email } }))) {
    return { error: "That email is already used by another account." };
  }

  const admin = createAdminClient();
  if (emailChanged) {
    const { error } = await admin.auth.admin.updateUserById(profile.authUserId, {
      email: parsed.data.email,
      email_confirm: true,
    });
    if (error) return { error: error.message };
  }

  try {
    await prisma.profile.update({
      where: { id: profile.id },
      data: { name: parsed.data.name, email: parsed.data.email, phone: parsed.data.phone ?? null },
    });
  } catch {
    // Keep the login email in step with the profile if the save failed.
    if (emailChanged) {
      await admin.auth.admin.updateUserById(profile.authUserId, { email: profile.email, email_confirm: true });
    }
    return { error: "Could not save the watchman. Please try again." };
  }

  await logAudit(actor.id, "UPDATE_WATCHMAN", "Profile", profile.id, { name: parsed.data.name, email: parsed.data.email }, buildingId);
  revalidatePath("/admin/users");
  return { error: undefined };
}

export const setWatchmanActive = withErrors(async (id: string, isActive: boolean) => {
  const { profile: actor, buildingId } = await requireAdminContext();
  const watchman = await prisma.profile.findFirst({ where: { id, buildingId, role: "WATCHMAN" } });
  if (!watchman) throw new Error("Watchman not found");
  await prisma.profile.update({ where: { id }, data: { isActive } });
  await logAudit(actor.id, isActive ? "ACTIVATE" : "DEACTIVATE", "Profile", id, undefined, buildingId);
  revalidatePath("/admin/users");
});

export const deleteWatchman = withErrors(async (id: string) => {
  const { profile: actor, buildingId } = await requireAdminContext();

  const profile = await prisma.profile.findFirst({ where: { id, buildingId, role: "WATCHMAN" } });
  if (!profile) throw new Error("Watchman not found");

  const admin = createAdminClient();
  await admin.auth.admin.deleteUser(profile.authUserId).catch(() => {
    // Auth user may already be gone; still remove the profile below.
  });

  // Their gate entries stay; recordedBy/exitedBy become empty (onDelete: SetNull).
  await prisma.profile.delete({ where: { id } });
  await logAudit(actor.id, "DELETE_WATCHMAN", "Profile", id, { name: profile.name, email: profile.email }, buildingId);
  revalidatePath("/admin/users");
});

const resetPasswordSchema = z.object({
  id: z.string().uuid(),
  password: z.string().min(8, "Password must be at least 8 characters."),
});

export async function resetWatchmanPassword(_prev: { error?: string }, formData: FormData) {
  const { profile: actor, buildingId } = await requireAdminContext();

  const parsed = resetPasswordSchema.safeParse({
    id: formData.get("id"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const profile = await prisma.profile.findFirst({ where: { id: parsed.data.id, buildingId, role: "WATCHMAN" } });
  if (!profile) return { error: "Watchman not found" };

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(profile.authUserId, {
    password: parsed.data.password,
  });
  if (error) return { error: error.message };

  await prisma.profile.update({ where: { id: profile.id }, data: { mustChangePassword: true } });
  await logAudit(actor.id, "RESET_PASSWORD", "Profile", profile.id, undefined, buildingId);
  return { error: undefined };
}
