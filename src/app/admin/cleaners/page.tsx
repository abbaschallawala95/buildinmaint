import { redirect } from "next/navigation";

// Cleaners became Staff (Phase 1); keep old links and bookmarks working.
export default function CleanersRedirect() {
  redirect("/admin/staff");
}
