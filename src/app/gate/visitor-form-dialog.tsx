"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { succeeded } from "@/lib/toast-result";
import { VISITOR_TYPES } from "@/lib/visitors";
import type { VisitorType } from "@/generated/prisma/client";

export type VisitorFormValues = {
  id: string;
  name: string;
  phone: string | null;
  type: VisitorType;
  flatId: string | null;
  vehicleNo: string | null;
  peopleCount: number;
  note: string | null;
  inAt: string; // datetime-local value, India time
  outAt: string | null;
};

const selectClass = "h-10 w-full rounded-md border bg-background px-3 text-sm";

// New visitor at the gate, or an admin correcting an entry (showTimes adds the in/out times).
export function VisitorFormDialog({
  flats,
  action,
  visitor,
  showTimes,
  title,
  trigger,
}: {
  flats: { id: string; label: string }[];
  action: (formData: FormData) => Promise<{ error?: string }>;
  visitor?: VisitorFormValues;
  showTimes?: boolean;
  title: string;
  trigger: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [type, setType] = useState<VisitorType>(visitor?.type ?? "GUEST");
  const key = visitor?.id ?? "new";

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setType(visitor?.type ?? "GUEST");
      }}
    >
      <DialogTrigger render={trigger as React.ReactElement} />
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setPending(true);
            const ok = await succeeded(action(new FormData(e.currentTarget)));
            setPending(false);
            if (ok) {
              setOpen(false);
              toast.success("Saved");
            }
          }}
          className="space-y-4"
        >
          {visitor && <input type="hidden" name="id" value={visitor.id} />}
          <input type="hidden" name="type" value={type} />

          <div className="space-y-2">
            <Label htmlFor={`v-name-${key}`}>Name</Label>
            <Input id={`v-name-${key}`} name="name" defaultValue={visitor?.name} autoFocus required maxLength={80} />
          </div>

          <div className="space-y-2">
            <Label>Type</Label>
            <div className="grid grid-cols-3 gap-2">
              {VISITOR_TYPES.map((t) => (
                <Button
                  key={t.value}
                  type="button"
                  variant={type === t.value ? "default" : "outline"}
                  onClick={() => setType(t.value)}
                  aria-pressed={type === t.value}
                >
                  {t.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor={`v-flat-${key}`}>Visiting flat</Label>
            <select id={`v-flat-${key}`} name="flatId" defaultValue={visitor?.flatId ?? ""} className={selectClass}>
              <option value="">— Not for a flat —</option>
              {flats.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor={`v-phone-${key}`}>Mobile</Label>
              <Input id={`v-phone-${key}`} name="phone" inputMode="tel" defaultValue={visitor?.phone ?? ""} />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`v-people-${key}`}>People</Label>
              <Input
                id={`v-people-${key}`}
                name="peopleCount"
                type="number"
                min={1}
                max={50}
                defaultValue={visitor?.peopleCount ?? 1}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor={`v-vehicle-${key}`}>Vehicle no.</Label>
            <Input
              id={`v-vehicle-${key}`}
              name="vehicleNo"
              placeholder="e.g. MH02AB1234"
              defaultValue={visitor?.vehicleNo ?? ""}
              className="uppercase"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor={`v-note-${key}`}>Note</Label>
            <Input id={`v-note-${key}`} name="note" maxLength={200} defaultValue={visitor?.note ?? ""} />
          </div>

          {showTimes && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor={`v-in-${key}`}>Time in</Label>
                <Input id={`v-in-${key}`} name="inAt" type="datetime-local" defaultValue={visitor?.inAt} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor={`v-out-${key}`}>Time out</Label>
                <Input id={`v-out-${key}`} name="outAt" type="datetime-local" defaultValue={visitor?.outAt ?? ""} />
              </div>
            </div>
          )}

          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
