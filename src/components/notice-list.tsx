import { Pin } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export type NoticeItem = { id: string; title: string; body: string; pinned: boolean; createdAt: Date; endsOn: Date | null };

const dateIN = (d: Date) => d.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" });

// Read-only list of notices, shared by the member pages, the dashboard card, the gate and the admin page.
export function NoticeList({
  notices,
  empty = "No notices right now.",
  isNew,
  actions,
}: {
  notices: NoticeItem[];
  empty?: string;
  isNew?: (n: NoticeItem) => boolean;
  actions?: (n: NoticeItem) => React.ReactNode;
}) {
  if (notices.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="divide-y">
      {notices.map((n) => (
        <li key={n.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 font-semibold">
              {n.pinned && <Pin className="size-3.5 text-primary" aria-label="Pinned" />}
              {n.title}
              {isNew?.(n) && <Badge>New</Badge>}
            </p>
            <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{n.body}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Posted {dateIN(n.createdAt)}
              {n.endsOn && ` · until ${n.endsOn.toLocaleDateString("en-IN", { timeZone: "UTC", day: "numeric", month: "short" })}`}
            </p>
          </div>
          {actions && <div className="flex shrink-0 gap-2">{actions(n)}</div>}
        </li>
      ))}
    </ul>
  );
}
