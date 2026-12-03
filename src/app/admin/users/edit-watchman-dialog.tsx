"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateWatchman } from "./watchman-actions";

export function EditWatchmanDialog({
  watchman,
}: {
  watchman: { id: string; name: string; email: string; phone: string | null };
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);
  const id = watchman.id;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setError(undefined);
      }}
    >
      <DialogTrigger
        render={
          <Button variant="outline" size="sm">
            Edit
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Watchman</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setPending(true);
            const result = await updateWatchman({ error: undefined }, new FormData(e.currentTarget));
            setPending(false);
            if (result.error) setError(result.error);
            else setOpen(false);
          }}
          className="space-y-4"
        >
          <input type="hidden" name="id" value={id} />
          <div className="space-y-2">
            <Label htmlFor={`wname-${id}`}>Name</Label>
            <Input id={`wname-${id}`} name="name" defaultValue={watchman.name} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`wemail-${id}`}>Email</Label>
            <Input id={`wemail-${id}`} name="email" type="email" defaultValue={watchman.email} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`wphone-${id}`}>Phone</Label>
            <Input id={`wphone-${id}`} name="phone" inputMode="tel" defaultValue={watchman.phone ?? ""} />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
