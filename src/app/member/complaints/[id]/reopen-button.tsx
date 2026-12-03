"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { succeeded } from "@/lib/toast-result";
import { reopenComplaint } from "../actions";

export function ReopenButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="outline"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await succeeded(reopenComplaint(id));
        })
      }
    >
      {pending ? "Reopening…" : "Reopen: problem is back"}
    </Button>
  );
}
