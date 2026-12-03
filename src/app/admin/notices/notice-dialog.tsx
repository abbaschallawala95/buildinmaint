"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { succeeded } from "@/lib/toast-result";
import { saveNotice } from "./actions";

export function NoticeDialog({
  notice,
  trigger,
}: {
  notice?: { id: string; title: string; body: string; pinned: boolean; endsOn: string | null };
  trigger: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const key = notice?.id ?? "new";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger as React.ReactElement} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{notice ? "Edit notice" : "New notice"}</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setPending(true);
            const ok = await succeeded(saveNotice(new FormData(e.currentTarget)));
            setPending(false);
            if (ok) setOpen(false);
          }}
          className="space-y-4"
        >
          {notice && <input type="hidden" name="id" value={notice.id} />}
          <div className="space-y-2">
            <Label htmlFor={`n-title-${key}`}>Title</Label>
            <Input id={`n-title-${key}`} name="title" defaultValue={notice?.title} maxLength={100} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`n-body-${key}`}>Message</Label>
            <Textarea id={`n-body-${key}`} name="body" defaultValue={notice?.body} maxLength={2000} rows={5} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`n-ends-${key}`}>Show until (optional)</Label>
            <Input id={`n-ends-${key}`} name="endsOn" type="date" defaultValue={notice?.endsOn ?? ""} />
            <p className="text-xs text-muted-foreground">Members stop seeing it after this day. Leave empty to keep it up.</p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="pinned" defaultChecked={notice?.pinned} className="size-4" />
            Pin to the top
          </label>
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Saving…" : notice ? "Save" : "Post notice"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
