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
import { createWatchman } from "./watchman-actions";

export function AddWatchmanDialog() {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setError(undefined);
      }}
    >
      <DialogTrigger render={<Button>Add Watchman</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Watchman Login</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          The watchman signs in on their phone and sees only the Gate screen. They must set their own password on first
          login.
        </p>
        <form
          action={async (formData) => {
            setPending(true);
            const result = await createWatchman({ error: undefined }, formData);
            setPending(false);
            if (result.error) setError(result.error);
            else setOpen(false);
          }}
          className="space-y-4"
        >
          <div className="space-y-2">
            <Label htmlFor="w-name">Name</Label>
            <Input id="w-name" name="name" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="w-email">Email (used to sign in)</Label>
            <Input id="w-email" name="email" type="email" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="w-phone">Phone</Label>
            <Input id="w-phone" name="phone" inputMode="tel" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="w-password">Temporary Password</Label>
            <Input id="w-password" name="password" type="text" minLength={8} required />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Creating…" : "Create Login"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
