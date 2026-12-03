import { Badge } from "@/components/ui/badge";
import { formatIST } from "@/lib/visitors";
import { categoryLabel, statusLabel } from "@/lib/community";
import type { ComplaintCategory, ComplaintStatus } from "@/generated/prisma/client";

export function StatusBadge({ status }: { status: ComplaintStatus }) {
  const variant = status === "RESOLVED" ? "default" : status === "REJECTED" ? "secondary" : "outline";
  return <Badge variant={variant}>{statusLabel(status)}</Badge>;
}

// The complaint itself followed by its replies, oldest first. Used by the admin and member detail pages.
export function ComplaintThread({
  complaint,
  messages,
  viewerId,
}: {
  complaint: { title: string; body: string; category: ComplaintCategory; status: ComplaintStatus; createdAt: Date; raisedByName: string; flatLabel: string | null };
  messages: { id: string; body: string; createdAt: Date; authorId: string | null; authorName: string; fromAdmin: boolean }[];
  viewerId: string;
}) {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">{complaint.title}</h1>
          <StatusBadge status={complaint.status} />
        </div>
        <p className="text-sm text-muted-foreground">
          {categoryLabel(complaint.category)} · {complaint.raisedByName}
          {complaint.flatLabel && ` · ${complaint.flatLabel}`} · {formatIST(complaint.createdAt)}
        </p>
        <p className="whitespace-pre-line rounded-lg border bg-card p-4 text-sm">{complaint.body}</p>
      </div>
      <div className="space-y-3">
        {messages.length === 0 && <p className="text-sm text-muted-foreground">No replies yet.</p>}
        {messages.map((m) => {
          const mine = m.authorId === viewerId;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm ${mine ? "bg-primary text-primary-foreground" : "border bg-card"}`}>
                <p className={`mb-1 text-xs ${mine ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
                  {mine ? "You" : m.authorName}
                  {m.fromAdmin && !mine && " (admin)"} · {formatIST(m.createdAt)}
                </p>
                <p className="whitespace-pre-line">{m.body}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
