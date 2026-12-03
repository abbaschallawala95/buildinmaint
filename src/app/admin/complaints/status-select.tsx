"use client";

import { useTransition } from "react";
import { succeeded } from "@/lib/toast-result";
import { COMPLAINT_STATUSES } from "@/lib/community";
import type { ComplaintStatus } from "@/generated/prisma/client";
import { setComplaintStatus } from "./actions";

export function StatusSelect({ id, status }: { id: string; status: ComplaintStatus }) {
  const [pending, startTransition] = useTransition();
  return (
    <label className="flex items-center gap-2 text-sm">
      Status
      <select
        defaultValue={status}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.value as ComplaintStatus;
          startTransition(async () => {
            await succeeded(setComplaintStatus(id, next));
          });
        }}
        className="h-9 rounded-md border bg-background px-3 text-sm"
      >
        {COMPLAINT_STATUSES.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
    </label>
  );
}
