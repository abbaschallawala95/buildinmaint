import { prisma } from "@/lib/prisma";
import { requireRoleOrRedirect } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NoticeList } from "@/components/notice-list";
import { noticeVisible, sortNotices } from "@/lib/community";
import { istToday } from "@/lib/visitors";

export default async function MemberNoticesPage() {
  const profile = await requireRoleOrRedirect("MEMBER");
  const today = istToday();
  const notices = sortNotices(
    (await prisma.notice.findMany({ where: { buildingId: profile.buildingId! }, take: 100 })).filter((n) => noticeVisible(n.endsOn, today)),
  );
  // "New" = posted since the last visit; this visit then marks them all as read.
  const seenAt = profile.noticesSeenAt;
  await prisma.profile.update({ where: { id: profile.id }, data: { noticesSeenAt: new Date() } });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Notices</h1>
      <Card>
        <CardHeader>
          <CardTitle>From your building admin</CardTitle>
        </CardHeader>
        <CardContent>
          <NoticeList notices={notices} isNew={(n) => !seenAt || n.createdAt > seenAt} />
        </CardContent>
      </Card>
    </div>
  );
}
