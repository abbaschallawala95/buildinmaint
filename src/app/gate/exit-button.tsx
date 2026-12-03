"use client";

import { useTransition } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { succeeded } from "@/lib/toast-result";

// Records the time a visitor left.
export function ExitButton({ id, action }: { id: string; action: (id: string) => Promise<{ error?: string }> }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="outline"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await succeeded(action(id));
        })
      }
    >
      <LogOut className="size-4" />
      {pending ? "Saving…" : "Exit"}
    </Button>
  );
}
