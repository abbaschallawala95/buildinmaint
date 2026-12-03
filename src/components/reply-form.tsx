"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { succeeded } from "@/lib/toast-result";

// Reply box under a complaint thread; clears itself after a successful send.
export function ReplyForm({ id, action }: { id: string; action: (fd: FormData) => Promise<{ error?: string }> }) {
  const ref = useRef<HTMLFormElement>(null);
  const [pending, setPending] = useState(false);
  return (
    <form
      ref={ref}
      onSubmit={async (e) => {
        e.preventDefault();
        setPending(true);
        const ok = await succeeded(action(new FormData(e.currentTarget)));
        setPending(false);
        if (ok) ref.current?.reset();
      }}
      className="space-y-2"
    >
      <input type="hidden" name="id" value={id} />
      <Textarea name="body" rows={3} maxLength={2000} placeholder="Write a reply…" required />
      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Send reply"}
      </Button>
    </form>
  );
}
