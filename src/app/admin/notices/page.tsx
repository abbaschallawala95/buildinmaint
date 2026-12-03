import { prisma } from "@/lib/prisma";
import { requireAdminContext } from "@/lib/building-context";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ConfirmDeleteButton } from "@/components/confirm-delete-button";
import { NoticeList, type NoticeItem } from "@/components/notice-list";
import { noticeVisible, sortNotices } from "@/lib/community";
import { istToday } from "@/lib/visitors";
import { NoticeDialog } from "./notice-dialog";
import { deleteNotice } from "./actions";

export default async function AdminNoticesPage() {
  const { buildingId } = await requireAdminContext();
  const all = sortNotices(await prisma.notice.findMany({ where: { buildingId }, take: 200 }));
  const today = istToday();
  const active = all.filter((n) => noticeVisible(n.endsOn, today));
  const past = all.filter((n) => !noticeVisible(n.endsOn, today));

  const actions = (n: NoticeItem) => (
    <>
      <NoticeDialog
        notice={{ id: n.id, title: n.title, body: n.body, pinned: n.pinned, endsOn: n.endsOn?.toISOString().slice(0, 10) ?? null }}
        trigger={
          <Button variant="outline" size="sm">
            Edit
          </Button>
        }
      />
      <ConfirmDeleteButton id={n.id} action={deleteNotice} confirmMessage={`Delete the notice "${n.title}"?`} />
    </>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Notices</h1>
        <NoticeDialog trigger={<Button>New notice</Button>} />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Showing now ({active.length})</CardTitle>
          <CardDescription>Members see these on their dashboard and Notices page; the watchman sees them at the gate.</CardDescription>
        </CardHeader>
        <CardContent>
          <NoticeList notices={active} empty="No notices yet. Post one for everyone in the building." actions={actions} />
        </CardContent>
      </Card>
      {past.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Past ({past.length})</CardTitle>
            <CardDescription>Their end date has passed, so members no longer see them.</CardDescription>
          </CardHeader>
          <CardContent>
            <NoticeList notices={past} actions={actions} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
