import Link from "next/link";
import { Megaphone } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NoticeList } from "@/components/notice-list";
import { noticeVisible, sortNotices } from "@/lib/community";
import { istToday } from "@/lib/visitors";

// The building's newest visible notices (pinned first). Renders nothing when there are none.
export async function LatestNoticesCard({ buildingId, href, limit = 3 }: { buildingId: string; href?: string; limit?: number }) {
  const today = istToday();
  const notices = sortNotices(
    (await prisma.notice.findMany({ where: { buildingId }, orderBy: { createdAt: "desc" }, take: 50 })).filter((n) =>
      noticeVisible(n.endsOn, today),
    ),
  ).slice(0, limit);
  if (notices.length === 0) return null;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2">
          <Megaphone className="size-4 text-primary" />
          Notices
        </CardTitle>
        {href && (
          <Link href={href} className="text-sm text-primary hover:underline">
            See all
          </Link>
        )}
      </CardHeader>
      <CardContent>
        <NoticeList notices={notices} />
      </CardContent>
    </Card>
  );
}
