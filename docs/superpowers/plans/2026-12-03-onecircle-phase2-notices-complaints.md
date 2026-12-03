# OneCircle Phase 2 (Notices + Complaints) Implementation Plan

> Compact plan; the spec `docs/superpowers/specs/2026-12-03-onecircle-phase2-notices-complaints-design.md` has the details. Patterns to copy are from Phase 1: `src/app/gate/actions.ts` (role-checked actions), `src/app/admin/visitors/*` (admin list + dialogs), `scripts/check-visitors.ts` (pure checks). Branch `enhancement`, local DB only. Tick each task as it's done, and update HANDOVER.md if the session is near its limit.

**Global constraints:**
- Scope everything to the building.
- Members can only reach their own complaints; watchmen are read-only for notices.
- Use `withErrors()` + `succeeded()`, and audit every change.
- Run `npm test`, lint and `tsc` before each commit.
- Commit messages end with the Co-Authored-By line.

- [ ] **Task 1: Schema + migration** `20261203020000_notices_and_complaints`.
  - Generate it with `prisma migrate diff --from-config-datasource --to-schema`, then append RLS for the 3 tables.
  - Deploy locally and run `prisma generate`.
- [ ] **Task 2: Pure rules.** `src/lib/community.ts`:
  - `COMPLAINT_CATEGORIES` / `COMPLAINT_STATUSES` labels
  - `noticeVisible(endsOn, todayIST)`, `sortNotices`
  - `countUnreadNotices(notices, seenAt, todayIST)`
  - `complaintUnreadFor("member" | "admin", c)`
  - `memberCanSetStatus(from, to)`
  - `parseNoticeInput(fd)`, `parseComplaintInput(fd)`, `parseReply(fd)`

  Write `scripts/check-community.ts` first (TDD) and add it to `npm test`.
- [ ] **Task 3: Admin notices.**
  - `src/app/admin/notices/{page,actions,notice-dialog}.tsx`
  - Actions: `saveNotice` (create/update), `deleteNotice`.
  - Nav "Notices" (Megaphone icon).
- [ ] **Task 4: Admin complaints.**
  - `src/app/admin/complaints/{page,actions}.tsx` and `[id]/page.tsx`, plus a `thread.tsx` client component shared with members.
  - Actions: `setComplaintStatus`, `adminReply`.
  - Opening a complaint sets `adminSeenAt`.
  - Nav "Complaints" (MessageSquareWarning icon) with an unread badge.
- [ ] **Task 5: Member side.**
  - `src/app/member/notices/page.tsx` (sets `noticesSeenAt`)
  - `src/app/member/complaints/{page,actions,raise-dialog}.tsx` and `[id]/page.tsx`
  - Actions: `raiseComplaint`, `memberReply`, `reopenComplaint`
  - A dashboard notices card.
  - Nav "Notices" and "My Complaints" with badges.
- [ ] **Task 6: Gate notices card**, plus the `NavShell` `badges` prop, and adding notices and complaints to `resetAllData` and the danger-zone wording.
- [ ] **Task 7: Verify.**
  - Run `npm test`, lint, `tsc` and the build.
  - Repeat the before/after numbers check (the main-worktree method; **do not junction `node_modules`**, use a plain `npm ci` copy or skip it, since Phase 2 doesn't touch money code).
  - Click through in the browser as admin, member and watchman.
  - Update HANDOVER.md and commit. Do not push without the owner's say-so.
