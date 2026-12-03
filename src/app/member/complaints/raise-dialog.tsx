"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { succeeded } from "@/lib/toast-result";
import { COMPLAINT_CATEGORIES } from "@/lib/community";
import { raiseComplaint } from "./actions";

export function RaiseComplaintDialog() {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button>Raise complaint</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Raise a complaint or request</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setPending(true);
            const ok = await succeeded(raiseComplaint(new FormData(e.currentTarget)));
            setPending(false);
            if (ok) setOpen(false);
          }}
          className="space-y-4"
        >
          <div className="space-y-2">
            <Label htmlFor="c-category">Category</Label>
            <select id="c-category" name="category" defaultValue="OTHER" className="h-9 w-full rounded-md border bg-background px-3 text-sm">
              {COMPLAINT_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="c-title">Title</Label>
            <Input id="c-title" name="title" maxLength={100} placeholder="e.g. Water leaking in bathroom" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="c-body">Details</Label>
            <Textarea id="c-body" name="body" rows={4} maxLength={2000} required />
          </div>
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Sending…" : "Send to admin"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
