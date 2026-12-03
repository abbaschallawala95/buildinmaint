import { redirect } from "next/navigation";
import { requireRoleOrRedirect } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { NavShell } from "@/components/nav-shell";
import { ForcePasswordChangeDialog } from "@/components/force-password-change-dialog";
import { prisma } from "@/lib/prisma";
import { complaintUnreadFor, countUnreadNotices } from "@/lib/community";
import { istToday } from "@/lib/visitors";

export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireRoleOrRedirect("MEMBER");
  if (!profile.buildingId) redirect("/login");
  if (profile.mustChangePassword) return <ForcePasswordChangeDialog />;
  const [settings, notices, complaints] = await Promise.all([
    getSettings(profile.buildingId),
    prisma.notice.findMany({ where: { buildingId: profile.buildingId }, select: { createdAt: true, endsOn: true }, take: 200 }),
    prisma.complaint.findMany({
      where: { raisedById: profile.id },
      select: { lastActivityAt: true, memberSeenAt: true, adminSeenAt: true },
      take: 200,
    }),
  ]);
  const badges = {
    "/member/notices": countUnreadNotices(notices, profile.noticesSeenAt, istToday()),
    "/member/complaints": complaints.filter((c) => complaintUnreadFor("member", c)).length,
  };

  return (
    <NavShell
      role="member"
      title="My Flat"
      userName={profile.name}
      showMonthlyData={settings.allowMembersViewFinancials}
      skin={settings.theme}
      badges={badges}
    >
      {children}
    </NavShell>
  );
}
