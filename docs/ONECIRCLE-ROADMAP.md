# OneCircle — Product Roadmap

> **One Platform | One Community**
>
> OneCircle (formerly *Build Maintain*) manages buildings, housing societies, multi-wing complexes and bungalow societies in one place: maintenance, accounts, staff, and the gate.

| | |
|---|---|
| **Status** | Draft for review |
| **Date** | 3 December 2026 |
| **Branch** | `enhancement` (local only, nothing is pushed to the live site) |
| **Technical spec** | `docs/superpowers/specs/2026-12-03-onecircle-rebrand-gate-staff-design.md` |

---

## Contents

1. [Where we are today](#1-where-we-are-today)
2. [Where we want to go](#2-where-we-want-to-go)
3. [The golden rule: nothing that works today breaks](#3-the-golden-rule-nothing-that-works-today-breaks)
4. [The phases at a glance](#4-the-phases-at-a-glance)
5. [Phase-by-phase plan](#5-phase-by-phase-plan)
6. [How every phase is built and released](#6-how-every-phase-is-built-and-released)
7. [Decisions already made](#7-decisions-already-made)
8. [Open questions for later](#8-open-questions-for-later)
9. [Glossary](#9-glossary)

---

## 1. Where we are today

The app is live at **https://buildinmaint.vercel.app** (web) and as an Android app.

**It already does:**

- **Several buildings:** each building's data is kept separate. The Super Admin switches between buildings, and every building has one Building Admin.
- **Floors and flats:** each flat has a maintenance rate, and a rate change applies only from the month it takes effect.
- **Maintenance:** monthly payments, part payments, advances, previous dues and extra charges. Dues carry forward month to month from January 2026.
- **Receipts:** numbered, printable, and sent on WhatsApp with the image already attached in the Android app.
- **Expenses:** expenses, electricity bills (each with categories) and an opening/closing balance.
- **Cleaners:** salary history, payment in instalments, advances.
- **Reports and analytics:** Monthly Report and Total Dues as PDF/Excel. Analytics can be shared with members.
- **Members:** their own dues, history and building finances (if the admin allows it).
- **Look:** 8 themes per building, light/dark mode, audit log, and forced password change on first login.

**What's missing:** anything *above* a building (a society with several wings) and anything *beside* the money (the gate, notices, complaints, bookings). Every building is treated as a separate, stand-alone apartment block.

---

## 2. Where we want to go

One product that any residential community can use:

| Type of community | Example | What it needs |
|---|---|---|
| Single building | "Noor E Qutbi" | Everything we have today |
| Housing society with wings | "Green Park CHS: A, B, C Wing" | Society-level accounts, per-wing figures, one committee |
| Bungalow / row-house society | "Palm Villas" | Units with no floors; maintenance by size (per sq. ft.) |
| Plotted layout | "Sunrise Plots Phase 2" | Plots, gate security, shared amenities |

Every community also needs **people other than residents**: watchmen at the gate, cleaners, gardeners and lift operators. Many also want a **gate register** (who came in, when, to which flat, and when they left).

---

## 3. The golden rule: nothing that works today breaks

Every phase follows these rules:

1. **Add, don't rewrite.** New features get new tables and new pages. Existing tables are only ever *extended* (a new column with a safe default), never renamed or removed.
2. **Existing numbers stay identical.** Dues, balances, receipts and reports must show exactly the same figures before and after each phase. Automated checks compare them.
3. **Dev first, then production.** Everything is built and tested against the **dev database** on this computer. The live site changes only after you have tried it and said "push".
4. **One branch per round of work.** This round lives on `enhancement`, and `main` stays as it is until you approve.
5. **Every role sees only what it should.** Each new role gets an explicit allow-list, so a new role can never stumble into the admin panel (see Phase 1, step 1).

---

## 4. The phases at a glance

| # | Phase | What you get | Size | Risk to current app |
|---|---|---|---|---|
| **0** | **Rebrand to OneCircle** | New name, tagline, logo, favicon, OneCircle blue theme | Small | Very low |
| **1** | **Gate register + Staff** | Watchman login, visitor in/out register, Cleaners becomes Staff with roles | Medium | Low |
| 1b | Smarter gate | Visitor photo, member approves a visitor, pre-approved guest passes, regular visitors (maid, milkman) | Medium | Low |
| 2 | Community | Notices & announcements, complaints & requests | Medium | Very low |
| 3 | **Society → Wing → Unit** | Societies with wings; bungalows/row houses/plots; per-sq.-ft. maintenance | **Large** | **Medium** (the big one) |
| 4 | Committee roles | Chairman, Secretary, Treasurer across all wings; wing admins under them | Medium | Low |
| 5 | Payments & reminders | UPI online payment with automatic receipt; due reminders | Medium | Low |
| 6 | Residents & amenities | Owner/tenant records, amenity booking (clubhouse, hall) | Medium | Very low |
| 7 | OneCircle for everyone | Societies sign up themselves, their own branding, subscription billing | Large | Medium |

### Is every requirement covered?

| Requirement | Covered in | Notes |
|---|---|---|
| Single building (as today) | Today + Phase 0/1 | Keeps working exactly as now |
| New name, tagline, logo, favicon, colours | **Phase 0** | |
| Watchman with own login | **Phase 1** | One building can have several watchmen (shifts) |
| Gate visitor in/out record | **Phase 1** | Photos, approvals, passes and regular visitors in 1b |
| Cleaners, watchmen, gardeners, lift operators (paid staff) | **Phase 1** | "Staff" with roles |
| Several gates (main gate, back gate) | Phase 1b | Each entry records which gate |
| Housing society with several wings (A, B, C Wing) | Phase 3 | Until then, each wing can be added as its own building (separate accounts) |
| Society-level accounts, shared expenses and staff | Phase 3 | |
| Bungalow society, row houses | Phase 3 | Unit types without floors |
| Plots | Phase 3 | |
| Maintenance by size (per sq. ft.) | Phase 3 | |
| Committee: chairman, secretary, treasurer | Phase 4 | |
| Notices and announcements | Phase 2 | |
| Member complaints and requests | Phase 2 | |
| UPI online payment with automatic receipt | Phase 5 | |
| Payment reminders | Phase 5 | |
| Owner and tenant records | Phase 6 | |
| Amenity booking | Phase 6 | |
| Sell to other societies with their own branding | Phase 7 | Optional |

**This round builds Phase 0 and Phase 1.** Phases 1b–7 are planned here so we know where we are heading, and each gets its own design and approval before it's built.

**Why this order?**

- Phases 0–2 add value straight away without touching the money logic.
- Phase 3 (the data-model change) is the foundation for 4–7, so it comes before them. It also comes *after* the quick wins, so the gate and notices are already in use while we do the heavy lifting carefully.
- Online payments (5) only make sense once units and committees (3, 4) are settled, otherwise we'd build them twice.

---

## 5. Phase-by-phase plan

### Phase 0: Rebrand to OneCircle

**Goal:** the app looks and reads as OneCircle everywhere.

| Step | What changes | Where |
|---|---|---|
| 0.1 | Keep the brand source files in the repo | `brand/` folder: the 4 logo PNGs and the colour sheet |
| 0.2 | App name becomes **OneCircle**, tagline **One Platform \| One Community** | Browser tab, login page, sidebar header, install manifest, Excel author |
| 0.3 | New favicon and app icons made from the "C1" mark | `src/app/icon.png`, `public/icons/*` (192, 512, maskable) |
| 0.4 | Login page shows the full OneCircle wordmark with the tagline | `src/app/login/page.tsx` |
| 0.5 | New **OneCircle** theme in the brand blues, with light and dark versions | `src/lib/themes.ts`, `src/app/globals.css` |
| 0.6 | OneCircle becomes the default theme for new buildings; dev buildings switch to it | DB default + dev data only |
| 0.7 | Android app: new name and launcher icon. Same package and signing key, so it installs over the old app | `android/` (version 1.2) |

**Brand colours**

| Name | Hex | Used for |
|---|---|---|
| Deep Navy | `#013584` | Sidebar, headings |
| Royal Blue | `#01459A` | Sidebar hover / active |
| Ocean Blue | `#0252AE` | Secondary buttons |
| Primary Blue | `#015ECB` | Main buttons, links, accents |
| Bright Blue | `#0371E2` | Focus rings, charts |
| Sky Blue | `#269AF9` | Charts, dark-mode accent |
| Soft Blue | `#38A9FC` | Charts |
| Light Blue | `#4DB6FD` | Badges |
| Ice Blue | `#B9E5FC` | Highlights, selected rows |

**Not changing:** the web address (`buildinmaint.vercel.app`), the Android package ID and the database. Changing the web address needs a new domain and is listed under open questions.

**Done when:** no page says "Build Maintain"; the favicon, login page and sidebar show OneCircle; all 8 old themes still work.

---

### Phase 1: Gate register + Staff

**Goal:** the watchman records visitors on a phone, admins see the full register, members see their own visitors, and staff of every kind are paid in one place.

#### Step 1.1: Make roles safe (do this first)

Today the app assumes "not a member and not a building admin = super admin". A new role would slip into the admin panel. We change every check to an **allow-list**:

| Role | Can open | Home page |
|---|---|---|
| Super Admin | `/admin/**` (all buildings) | `/admin` |
| Building Admin | `/admin/**` (own building) | `/admin` |
| Member | `/member/**` | `/member` |
| **Watchman** (new) | `/gate/**` only | `/gate` |

An automated check tries every role against every area and fails if anyone gets in where they shouldn't.

#### Step 1.2: Watchman logins

- Admin → Members gets a **Watchmen** tab: add, edit, reset password, deactivate.
- Same rules as members: the watchman must set their own password on first login.
- A watchman belongs to exactly one building.

#### Step 1.3: Gate screen for the watchman (`/gate`)

Designed for a phone, with big buttons and few words.

```
┌──────────────────────────────┐
│  OneCircle · Sunrise Apts    │
│                              │
│  [ + New visitor ]           │
│                              │
│  Inside now (3)              │
│  Ramesh · Delivery · A-101   │
│  10:42 AM        [ Exit ]    │
│  Cab MH02AB1234 · B-204      │
│  10:55 AM        [ Exit ]    │
│  ...                         │
│                              │
│  Today (14)  ▸               │
└──────────────────────────────┘
```

**New visitor form:** name, mobile, type (Guest / Delivery / Cab / Service / Other), flat visiting (optional), vehicle number (optional), number of people, note. The time in is recorded automatically, and the watchman's name is saved with the entry.

**Mark exit:** one tap records the time out.

#### Step 1.4: Visitor register for admins

- New menu item **Admin → Visitors**.
- Filters: date range, flat, type, "inside now".
- Admin can correct or delete an entry; every change goes to the audit log.
- **Export to Excel** for a date range.

#### Step 1.5: Members see their own visitors

- New **My visitors** page: visitors to the member's own flat only, read-only.

#### Step 1.6: Cleaners becomes Staff

- The menu item **Cleaners** becomes **Staff**.
- Each staff member has a **role**: Cleaner, Watchman, Gardener, Lift Operator, Other.
- Salary history, instalments and advances work exactly as they do today, for every role.
- All existing cleaners automatically become role "Cleaner". Their numbers do not change.
- The old `/admin/cleaners` link still works (it redirects to `/admin/staff`).

#### Database changes (all additive)

| Change | Effect on existing data |
|---|---|
| New role value `WATCHMAN` | None |
| New column `role` on staff (default `CLEANER`) | Existing rows get "Cleaner" |
| New table `visitor_entries` (row-level security on, like every other table) | None |

**Done when:** a watchman can log in on a phone, add a visitor and mark the exit; the admin sees and exports the register; the member sees their flat's visitors; staff pay works for every role; and every existing report shows the same numbers as before.

---

### Phase 1b: Smarter gate (later)

- **Visitor photo** taken by the watchman's phone camera (needs file storage).
- **Member approval:** the watchman asks, and the member taps Allow or Deny on their phone (needs push notifications).
- **Pre-approved passes:** the member creates a guest pass with a code, and the watchman enters the code.
- **Regular visitors:** maid, driver, milkman; one tap to check them in and out each day, with an attendance record.
- **Staff attendance:** staff in and out at the gate, linked to the Staff page.
- **Several gates:** name the gates (Main Gate, Back Gate); each entry records which gate.

> In Phase 3 the gate register's "flat visiting" becomes "unit visiting", so it works the same for bungalows, row houses and plots. Existing entries keep their flat.

### Phase 2: Community (later)

- **Notices and announcements:** admin posts, members see them on the dashboard; optional "pin to top" and expiry date.
- **Complaints and requests:** member raises one (plumbing, lift, security…), admin assigns it and changes the status (Open → In progress → Resolved), and the member sees updates.

### Phase 3: Society → Wing → Unit (the big change, later)

Today: **Building → Floor → Flat**. Tomorrow: **Society → Wing/Building → Unit**.

| Today | Tomorrow |
|---|---|
| Building | **Society** (can have one or many wings) |
| (none) | **Wing** (A Wing, B Wing…; a single building = a society with one wing) |
| Floor + Flat | **Unit** with a **type**: Flat, Row House, Bungalow, Plot, Shop |
| Fixed monthly amount | Fixed amount **or** rate × area (per sq. ft.) |

- **Society accounts:** shared expenses and shared staff at society level, plus each wing's own figures, one combined balance, and reports for one wing or the whole society.
- **How we keep today's app safe:** today's buildings become "a society with one wing" automatically. Floors stay as an optional grouping inside a wing. Reports are compared number-for-number before and after the move. This phase gets its own detailed design, a dry-run on a copy of production data, and a rollback plan.

### Phase 4: Committee roles (later)

- **Society Committee:** Chairman, Secretary, Treasurer, with access to every wing and different permissions (e.g. only the Treasurer records payments).
- **Wing Admin:** today's Building Admin, limited to one wing.

### Phase 5: Payments & reminders (later)

- **UPI online payment:** the member pays from the app, and the payment is recorded with a receipt automatically (through a payment gateway such as Razorpay or Cashfree; fees apply).
- **Reminders:** automatic dues reminders (WhatsApp via the paid API, SMS or email).

### Phase 6: Residents & amenities (later)

- **Owner and tenant records:** who owns a unit, who lives there, lease dates, documents.
- **Amenity booking:** clubhouse, hall, guest parking; calendar, rules, optional charges.

### Phase 7: OneCircle for everyone (optional, later)

- Societies **sign up by themselves**.
- **Their own branding:** logo, colours, name on receipts.
- **Subscription plans** and billing.
- Optionally our own domain (e.g. `onecircle.app`).

---

## 6. How every phase is built and released

```
Design  →  Your approval  →  Plan  →  Build on a branch  →  Test on dev DB
   →  You try it locally  →  You say "push"  →  Production migration (if any)
   →  Push to main  →  Vercel deploys  →  Check the live site
```

**Before anything is pushed, every time:**

- `npm test`: all automated checks (dues, rates, receipts, themes, roles, visitors…)
- `npm run lint` and `npx tsc --noEmit`: no code errors
- Click through as every role in the browser
- Re-check existing pages: Payments, Maintenance dues, Dashboard, Monthly Report, Total Dues

---

## 7. Decisions already made

| Question | Decision |
|---|---|
| New name | **OneCircle**: "One Platform \| One Community" |
| How the brand colours reach the app | A new **OneCircle** theme, made the default; the other 8 themes stay |
| Who records visitors | The **watchman**, with their own login, on a phone |
| Watchman salary | **Cleaners becomes Staff** with roles; same pay logic |
| Order of work | Rebrand and gate first; society/wing/unit later as its own phase |
| Where this round lives | Branch `enhancement`, local only, nothing pushed live |

## 8. Open questions for later

- Should the web address change to something like `onecircle.app`? (It needs a domain purchase; existing app users would need the new link.)
- Should the Android app be published on the Play Store under the OneCircle name?
- Visitor photos (Phase 1b): how long should photos be kept?
- Online payments (Phase 5): which gateway, and who pays the fee: the society or the member?
- Selling to other societies (Phase 7): pricing and plans.

## 9. Glossary

| Term | Meaning |
|---|---|
| **Society** | The whole community (one or more wings/buildings) |
| **Wing** | One building inside a society |
| **Unit** | Anything a member owns or rents: flat, bungalow, row house, plot, shop |
| **Super Admin** | Runs OneCircle across all societies |
| **Building Admin** | Manages one building (later: one wing) |
| **Watchman** | Gate staff; can only use the Gate screen |
| **Dev DB** | The test database used on this computer; never the live data |
| **Migration** | A controlled change to the database structure |
