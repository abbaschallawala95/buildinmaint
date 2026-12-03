import { redirect } from "next/navigation";
import { requireRoleOrRedirect } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { NavShell } from "@/components/nav-shell";
import { ForcePasswordChangeDialog } from "@/components/force-password-change-dialog";

// The watchman's area: only the Gate screen, in the building's theme.
export default async function GateLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireRoleOrRedirect("WATCHMAN");
  if (!profile.buildingId) redirect("/login");
  if (profile.mustChangePassword) return <ForcePasswordChangeDialog />;
  const settings = await getSettings(profile.buildingId);

  return (
    <NavShell role="gate" title={settings.buildingName} userName={profile.name} skin={settings.theme}>
      {children}
    </NavShell>
  );
}
