# OneCircle Phase 2: notices and complaints (design)

- **Date:** 2026-12-03 · **Branch:** `enhancement` · local DB only · approved by the owner in the session
- **Roadmap:** `docs/ONECIRCLE-ROADMAP.md` (Phase 2)

## Decisions (owner)
- **Complaints:** a status plus a reply thread inside the app (free, using our own DB). There are no instant alerts; unread badges stand in for them. A member can reopen a resolved complaint.
- **Notices:** every member and watchman sees them; the admin can pin a notice and give it an end date; new notices show an unread badge.
- **Out of scope:**
  - complaint photos (need file storage)
  - WhatsApp or push alerts (Phase 5)
  - notices for one floor or wing only (Phase 3)

## Data: one additive migration, `20261203020000_notices_and_complaints`
```prisma
enum ComplaintStatus { OPEN IN_PROGRESS RESOLVED REJECTED }
enum ComplaintCategory { PLUMBING ELECTRICAL LIFT CLEANING SECURITY PARKING NOISE OTHER }

model Notice {            // @@map("notices"), RLS on
  id, buildingId → Building (Cascade), title String, body String, pinned Boolean @default(false),
  endsOn DateTime? (last day shown, IST date at 00:00 UTC), postedById → Profile? (SetNull), createdAt, updatedAt
  @@index([buildingId, createdAt])
}
model Complaint {         // @@map("complaints"), RLS on
  id, buildingId → Building (Cascade), raisedById → Profile (Cascade), flatId → Flat? (SetNull),
  category ComplaintCategory, title String, body String, status ComplaintStatus @default(OPEN),
  createdAt, updatedAt, lastActivityAt DateTime @default(now()),
  memberSeenAt DateTime @default(now()), adminSeenAt DateTime?   // drive the unread badges
  messages ComplaintMessage[]
  @@index([buildingId, status]) @@index([raisedById])
}
model ComplaintMessage {  // @@map("complaint_messages"), RLS on
  id, complaintId → Complaint (Cascade), authorId → Profile? (SetNull), body String, createdAt
}
Profile.noticesSeenAt DateTime?
```

## Rules (pure, in `src/lib/community.ts`, checked by `scripts/check-community.ts`)
- **A notice is visible** when `endsOn` is null, or today's IST date is on or before `endsOn`. Order: pinned first, then newest.
- **Unread notices** for a person: visible notices created after their `noticesSeenAt`, or every visible notice if they've never looked.
- **Unread complaints:**
  - For the member: `lastActivityAt > memberSeenAt`, where the activity was not caused by the member.
  - For the admin: `adminSeenAt` is null, or `lastActivityAt > adminSeenAt`.
  - Implementation: each action sets `lastActivityAt` and also sets the actor's own seen time to the same value, so your own actions never count as unread.
- **Status changes:** the admin can set any status. The member can only reopen (RESOLVED or REJECTED → OPEN).
- **Validation:** a title is 1–100 characters, a body is 1–2000 characters, and a reply is 1–2000 characters.

## Pages
- **Admin:**
  - `/admin/notices`: active and past lists; add/edit dialog (title, message, pinned, end date); delete.
  - `/admin/complaints`: list with status, category and flat filters, newest activity first; a "new" dot.
  - `/admin/complaints/[id]`: details, status select, thread, reply box.
  - The nav shows "Complaints (n)" for unread.
- **Member:**
  - `/member/notices`.
  - `/member/complaints`: list plus a "Raise complaint" dialog.
  - `/member/complaints/[id]`: thread, reply, and Reopen when resolved or rejected.
  - A dashboard card with the latest 3 visible notices.
  - Nav items "Notices" and "My Complaints", with unread counts.
- **Gate:** a notices card (the latest 3 visible notices) on `/gate`. Opening `/gate` doesn't mark them seen; it's read-only.
- **Badges:** counts are passed from the layouts to `NavShell` as plain numbers (`badges` prop). Opening a list or detail page updates the matching seen time.

## Safety
- Admin actions use `requireAdminContext()` with a `buildingId` ownership check, plus `withErrors()` and the audit log (`CREATE_NOTICE`, `UPDATE_NOTICE`, `DELETE_NOTICE`, `COMPLAINT_STATUS`, `COMPLAINT_REPLY`).
- Member actions use `requireRole("MEMBER")`; a complaint must have `raisedById === profile.id`.
- Watchmen have no complaint access.
- `resetAllData` deletes the building's notices and complaints. Building delete cascades.

## Testing
- `npm test` gains `check-community`; lint, `tsc` and build must pass.
- The before/after numbers check must be identical.
- Browser: as admin, post a notice, reply and change status. As a member, see the notice badge, raise a complaint, reply, reopen. As the watchman, see the notice card and be denied complaints.
