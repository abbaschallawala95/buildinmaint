# OneCircle Phase 0 (Rebrand + Local DB) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rename the app to OneCircle (name, tagline, logo, favicon, app icons, a default brand theme) and move local development onto a Docker Postgres, without changing any behaviour or number.

**Architecture:**
- A single `postgres:17-alpine` container holds the app data, copied from the dev Supabase DB. Login keeps using the cloud dev Supabase project.
- Brand assets are generated once from the source PNGs in `brand/` by a committed `sharp` script.
- The brand colours are a new `onecircle` theme in the existing theme system (`src/lib/themes.ts` + `globals.css`), made the default.

**Tech Stack:** Next.js 16.4.3, Prisma 7.10 (`@prisma/adapter-pg`), Docker 29, `sharp` (bundled with Next), `tsx` checks with `node:assert`, Android Gradle (Java, JDK 17).

**Spec:** `docs/superpowers/specs/2026-12-03-onecircle-rebrand-gate-staff-design.md` (Part 0). Phase 1 (gate + staff) gets its own plan after this one is done.

## Global Constraints

- Branch `enhancement`, **local only, never push.** Never run a migration against production.
- Name: `OneCircle`. Tagline: `One Platform | One Community`.
- Brand colours: Deep Navy `#013584`, Royal Blue `#01459A`, Ocean Blue `#0252AE`, Primary Blue `#015ECB`, Bright Blue `#0371E2`, Sky Blue `#269AF9`, Soft Blue `#38A9FC`, Light Blue `#4DB6FD`, Ice Blue `#B9E5FC`.
- Do **not** rename: the JS bridge object `window.BuildMaintain` (`src/app/admin/payments/receipt-buttons.tsx`, exposed by the Android app), the Android package `app.buildmaintain`, the URL `buildinmaint.vercel.app`, or `assetlinks.json`.
- Existing 8 themes keep working. Existing numbers do not change.
- Before each commit: `npm test`, `npm run lint`, `npx tsc --noEmit` all pass.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>`.
- Keep `standalone.html` / `standalone-current.html` out of commits.

---

### Task 1: Local Docker database

**Files:**
- Create: `docker-compose.yml`
- Create: `scripts/local-db-copy.sh`
- Modify (gitignored, not committed): `.env`. The current file is backed up first to `.env.dev-supabase-backup`.

**Interfaces:**
- Produces: a local DB at `postgresql://postgres:postgres@localhost:5433/onecircle` holding a full copy of the dev DB's `public` schema (including `_prisma_migrations`), so `npx prisma migrate deploy` works against it.

- [ ] **Step 1: Pre-condition.** The owner unpauses `buildinmaint-dev` in the Supabase dashboard. Check:
  `docker run --rm postgres:17-alpine psql "$DEV_URL" -Atc "select count(*) from buildings"` prints a number (not `ENOTFOUND tenant/user`).

- [ ] **Step 2: Write `docker-compose.yml`**

```yaml
# Local database for development (app data only; login still uses the dev Supabase project).
# Start: docker compose up -d   Stop: docker compose stop   Copy dev data in: bash scripts/local-db-copy.sh
services:
  db:
    image: postgres:17-alpine
    container_name: onecircle-db
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: onecircle
    ports:
      - "5433:5432"
    volumes:
      - onecircle_pgdata:/var/lib/postgresql/data
    restart: unless-stopped
volumes:
  onecircle_pgdata:
```

- [ ] **Step 3: Write `scripts/local-db-copy.sh`**

```bash
#!/usr/bin/env bash
# Copies the dev Supabase DB's public schema (tables, data, migration history) into the local
# Docker DB, replacing what is there. Source URL: .env.dev-supabase-backup's DATABASE_URL.
set -euo pipefail
cd "$(dirname "$0")/.."
SRC=$(node -e 'require("dotenv").config({path:".env.dev-supabase-backup",quiet:true}); process.stdout.write(process.env.DATABASE_URL||"")')
[ -n "$SRC" ] || { echo "No DATABASE_URL in .env.dev-supabase-backup"; exit 1; }
DUMP=$(mktemp)
docker run --rm postgres:17-alpine pg_dump "$SRC" --schema=public --no-owner --no-privileges > "$DUMP"
docker exec -i onecircle-db psql -U postgres -d onecircle -v ON_ERROR_STOP=1 -q \
  -c "DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;"
grep -v '^CREATE SCHEMA public;' "$DUMP" | docker exec -i onecircle-db psql -U postgres -d onecircle -v ON_ERROR_STOP=1 -q
rm -f "$DUMP"
docker exec onecircle-db psql -U postgres -d onecircle -Atc \
  "select 'buildings', count(*) from buildings union all select 'profiles', count(*) from profiles union all select 'migrations', count(*) from _prisma_migrations"
```

- [ ] **Step 4: Start and copy**

Run: `cp .env .env.dev-supabase-backup && docker compose up -d && bash scripts/local-db-copy.sh`
Expected: three lines with counts, where `buildings` and `profiles` match the dev DB counts from Step 1, and `migrations` equals the number of folders in `prisma/migrations` (excluding `migration_lock.toml`).

- [ ] **Step 5: Point the app at it.** Replace both `DATABASE_URL` lines in `.env` with one:

```
# LOCAL Docker DB (docker compose up -d). Dev Supabase values: .env.dev-supabase-backup
DATABASE_URL=postgresql://postgres:postgres@localhost:5433/onecircle
```

- [ ] **Step 6: Verify**

Run: `npx prisma migrate status`
Expected: `Database schema is up to date!`

Run: `npm test`
Expected: every check prints `OK`.

- [ ] **Step 7: Commit**

```bash
git add docker-compose.yml scripts/local-db-copy.sh
git commit -m "Local dev: Docker Postgres with a copy of the dev DB"
```

---

### Task 2: OneCircle default theme

**Files:**
- Modify: `scripts/check-themes.ts`
- Modify: `src/lib/themes.ts` (add the first entry of `THEMES`; `DEFAULT_THEME`)
- Modify: `src/app/globals.css` (add two blocks before `[data-skin="indigo"]`)
- Modify: `prisma/schema.prisma` (`Settings.theme` default)
- Create: `prisma/migrations/20261203000000_settings_theme_default_onecircle/migration.sql`

**Interfaces:**
- Produces: theme key `"onecircle"`; `DEFAULT_THEME === "onecircle"`. Pages with no building theme (login) use `data-skin="onecircle"`.

- [ ] **Step 1: Failing test.** In `scripts/check-themes.ts`, after the `"default theme exists"` assert, add:

```ts
assert.equal(DEFAULT_THEME, "onecircle", "OneCircle is the default theme");
assert.equal(THEMES[0].key, "onecircle", "OneCircle is listed first");
```

- [ ] **Step 2: Run it.** `npx tsx scripts/check-themes.ts`. Expected: FAIL (TypeScript/assert: `"indigo"` vs `"onecircle"`).

- [ ] **Step 3: Theme entry.** In `src/lib/themes.ts`, insert as the first element of `THEMES`:

```ts
  {
    key: "onecircle",
    name: "OneCircle",
    description: "The OneCircle brand: deep navy sidebar, bright blue accents, ice-blue highlights.",
    font: "Plus Jakarta Sans",
    fontVar: "--font-jakarta",
    swatches: ["#013584", "#015ECB", "#F4F8FD"],
    darkMode: true,
    widgets: [],
  },
```

and change `export const DEFAULT_THEME: ThemeKey = "indigo";` to `"onecircle"`.

- [ ] **Step 4: CSS blocks.** In `src/app/globals.css`, insert before `[data-skin="indigo"] {`:

```css
[data-skin="onecircle"] {
  --background: #F4F8FD;
  --foreground: #0A1F44;
  --card: #FFFFFF;
  --card-foreground: #0A1F44;
  --popover: #FFFFFF;
  --popover-foreground: #0A1F44;
  --primary: #015ECB;
  --primary-foreground: #FFFFFF;
  --secondary: #E8F1FC;
  --secondary-foreground: #013584;
  --muted: #EEF3FA;
  --muted-foreground: #5B6B85;
  --accent: #B9E5FC;
  --accent-foreground: #013584;
  --border: #DCE6F2;
  --input: #DCE6F2;
  --ring: #0371E2;
  --chart-1: #015ECB;
  --chart-2: #269AF9;
  --chart-3: #38A9FC;
  --chart-4: #0252AE;
  --chart-5: #4DB6FD;
  --sidebar: #013584;
  --sidebar-foreground: #C7DCF7;
  --sidebar-primary: #269AF9;
  --sidebar-primary-foreground: #FFFFFF;
  --sidebar-accent: #01459A;
  --sidebar-accent-foreground: #FFFFFF;
  --sidebar-border: rgb(255 255 255 / 10%);
  --sidebar-ring: #4DB6FD;
  --radius: 1rem;
  --font-sans: var(--font-jakarta);
  --font-heading: var(--font-jakarta);
}
[data-skin="onecircle"]:is(.dark, .dark *) {
  --background: #06142B;
  --foreground: #E6EEFA;
  --card: #0B1E3D;
  --card-foreground: #E6EEFA;
  --popover: #0B1E3D;
  --popover-foreground: #E6EEFA;
  --primary: #38A9FC;
  --primary-foreground: #06142B;
  --secondary: #11284D;
  --secondary-foreground: #E6EEFA;
  --muted: #0F2445;
  --muted-foreground: #93A7C6;
  --accent: #13325F;
  --accent-foreground: #B9E5FC;
  --border: #1A3358;
  --input: #22406A;
  --ring: #38A9FC;
  --chart-1: #38A9FC;
  --chart-2: #4DB6FD;
  --chart-3: #269AF9;
  --chart-4: #B9E5FC;
  --chart-5: #0371E2;
  --sidebar: #041530;
  --sidebar-foreground: #C7DCF7;
  --sidebar-primary: #38A9FC;
  --sidebar-primary-foreground: #041530;
  --sidebar-accent: #0B2A57;
  --sidebar-accent-foreground: #FFFFFF;
  --sidebar-border: rgb(255 255 255 / 8%);
  --sidebar-ring: #4DB6FD;
}

```

- [ ] **Step 5: Run it.** `npx tsx scripts/check-themes.ts`. Expected: `OK: 9 themes`.

- [ ] **Step 6: DB default.** In `prisma/schema.prisma`, change `theme String @default("indigo")` to `@default("onecircle")`. Create `prisma/migrations/20261203000000_settings_theme_default_onecircle/migration.sql`:

```sql
-- New buildings start on the OneCircle theme. Existing rows keep whatever theme they have.
ALTER TABLE "settings" ALTER COLUMN "theme" SET DEFAULT 'onecircle';
```

Run: `npx prisma migrate deploy && npx prisma generate`
Expected: `1 migration applied`. Then switch the **local** copies to the new theme (dev data only):
`docker exec onecircle-db psql -U postgres -d onecircle -c "update settings set theme='onecircle'"`

- [ ] **Step 7: Full checks.** `npm test && npm run lint && npx tsc --noEmit`. Expected: all pass.

- [ ] **Step 8: Commit**

```bash
git add scripts/check-themes.ts src/lib/themes.ts src/app/globals.css prisma/schema.prisma prisma/migrations/20261203000000_settings_theme_default_onecircle
git commit -m "Add the OneCircle brand theme and make it the default"
```

---

### Task 3: Brand assets (logo, favicon, PWA and Android icons)

**Files:**
- Move: repo-root PNGs to `brand/`:
  - `brand/onecircle-logo.png` (was `OneCircle Platform Logo.png`)
  - `brand/onecircle-mark.png` (was `Blue Ribbon C with Centered One.png`)
  - `brand/onecircle-mark-transparent.png` (was `Layered Blue C with Bold Number 1.png`)
  - `brand/brand-colours.png` (was `brand hex code.png`)
- Create: `scripts/make-brand-icons.mjs`
- Generate:
  - `src/app/icon.png`, `src/app/apple-icon.png`
  - `public/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`
  - `public/brand/onecircle-mark.png`, `public/brand/onecircle-logo.png`
  - `android/app/src/main/res/drawable-nodpi/ic_launcher_fg.png`
- Delete: `src/app/icon.svg`

**Interfaces:**
- Produces: `/brand/onecircle-mark.png` (square, white background, 256 px) and `/brand/onecircle-logo.png` (trimmed wordmark, 1200 px wide), used in Task 4.

- [ ] **Step 1: Move the sources.** They are untracked, so use plain `mv` (`git mv` only works on tracked files):

```bash
mkdir -p brand public/brand
mv "OneCircle Platform Logo.png" brand/onecircle-logo.png
mv "Blue Ribbon C with Centered One.png" brand/onecircle-mark.png
mv "Layered Blue C with Bold Number 1.png" brand/onecircle-mark-transparent.png
mv "brand hex code.png" brand/brand-colours.png
```

- [ ] **Step 2: Write `scripts/make-brand-icons.mjs`**

```js
// Regenerates every app icon and logo from the sources in brand/. Run: node scripts/make-brand-icons.mjs
// Icons use the white-background mark: the "1" is dark navy, so it needs a light backdrop.
import sharp from "sharp";

const MARK = "brand/onecircle-mark.png";
const LOGO = "brand/onecircle-logo.png";
const WHITE = { r: 255, g: 255, b: 255, alpha: 1 };

// The mark trimmed to its own edges, on white, as a square buffer.
const trimmed = await sharp(MARK).flatten({ background: WHITE }).trim({ threshold: 20 }).toBuffer();

// `size` canvas with the mark scaled to `fill` of it, centred; `radius` rounds the corners (transparent outside).
async function icon(out, size, fill, radius = 0) {
  const inner = Math.round(size * fill);
  const mark = await sharp(trimmed).resize(inner, inner, { fit: "contain", background: WHITE }).toBuffer();
  let img = sharp({ create: { width: size, height: size, channels: 4, background: WHITE } })
    .composite([{ input: mark, gravity: "centre" }]);
  if (radius) {
    const r = Math.round(size * radius);
    const mask = Buffer.from(`<svg width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${r}" ry="${r}"/></svg>`);
    img = sharp(await img.png().toBuffer()).composite([{ input: mask, blend: "dest-in" }]);
  }
  await img.png().toFile(out);
  console.log("wrote", out);
}

await icon("src/app/icon.png", 64, 0.84, 0.22);     // favicon (browsers downscale to 16/32)
await icon("src/app/apple-icon.png", 180, 0.72);
await icon("public/icons/icon-192.png", 192, 0.78);
await icon("public/icons/icon-512.png", 512, 0.78);
await icon("public/icons/icon-maskable-512.png", 512, 0.6); // inside the 80% safe zone
await icon("public/brand/onecircle-mark.png", 256, 0.86);
await icon("android/app/src/main/res/drawable-nodpi/ic_launcher_fg.png", 432, 0.9);

await sharp(LOGO).flatten({ background: WHITE }).trim({ threshold: 20 }).resize({ width: 1200 }).png().toFile("public/brand/onecircle-logo.png");
console.log("wrote public/brand/onecircle-logo.png");
```

- [ ] **Step 3: Run it.** `node scripts/make-brand-icons.mjs`. Expected: 8 `wrote ...` lines.

- [ ] **Step 4: Remove the old favicon.** `git rm src/app/icon.svg`. (Next uses `src/app/icon.png` via the file convention. Two icon files would both be linked.)

- [ ] **Step 5: Check by eye.** Open `src/app/icon.png`, `public/icons/icon-maskable-512.png` and `public/brand/onecircle-logo.png` with the Read tool. Expected: the mark is centred and uncropped; the maskable icon has a clear margin; the wordmark is trimmed with the tagline intact.

- [ ] **Step 6: Commit**

```bash
git add brand scripts/make-brand-icons.mjs src/app/icon.png src/app/apple-icon.png public/icons public/brand android/app/src/main/res/drawable-nodpi/ic_launcher_fg.png
git commit -m "OneCircle logo sources and generated icons"
```

---

### Task 4: Name and tagline across the web app

**Files:**
- Create: `scripts/check-brand.ts`, `src/lib/brand.ts`
- Modify: `package.json` (`test` script)
- Modify: `src/app/layout.tsx:27-30`, `src/app/manifest.ts`, `src/app/login/page.tsx`, `src/components/nav-shell.tsx:110-115`, `src/lib/export/dues-workbook.ts:72`, `README.md:1`

**Interfaces:**
- Consumes: `/brand/onecircle-mark.png`, `/brand/onecircle-logo.png` (Task 3); `data-skin="onecircle"` (Task 2).
- Produces: `APP_NAME = "OneCircle"`, `APP_TAGLINE = "One Platform | One Community"` from `src/lib/brand.ts`.

- [ ] **Step 1: Failing test.** Create `scripts/check-brand.ts`:

```ts
// Self-check: the old name is gone from the app, and the brand constants are what the owner chose.
// The Android bridge object `window.BuildMaintain` is an API name, not the brand, so it is allowed.
// Usage: npx tsx scripts/check-brand.ts
import assert from "node:assert";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { APP_NAME, APP_TAGLINE } from "../src/lib/brand";

assert.equal(APP_NAME, "OneCircle");
assert.equal(APP_TAGLINE, "One Platform | One Community");

const files: string[] = [];
const walk = (dir: string) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (name === "generated") continue;
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(ts|tsx|css)$/.test(name)) files.push(p);
  }
};
walk("src");
for (const f of files) {
  assert.ok(!/Build Maintain/i.test(readFileSync(f, "utf8")), `${f} still says "Build Maintain"`);
}
console.log(`OK: brand (${files.length} files scanned)`);
```

Add ` && tsx scripts/check-brand.ts` to the end of `"test"` in `package.json`, before the closing quote and after the `check-analytics-pdf.ts` part.

- [ ] **Step 2: Run it.** `npx tsx scripts/check-brand.ts`. Expected: FAIL, `Cannot find module '../src/lib/brand'`.

- [ ] **Step 3: Brand constants.** Create `src/lib/brand.ts`:

```ts
// The product name and tagline, in one place.
export const APP_NAME = "OneCircle";
export const APP_TAGLINE = "One Platform | One Community";
```

- [ ] **Step 4: Root metadata.** `src/app/layout.tsx`:

```ts
import { APP_NAME, APP_TAGLINE } from "@/lib/brand";
...
export const metadata: Metadata = {
  title: APP_NAME,
  description: APP_TAGLINE,
};
```

Also change the font comment `only the default is preloaded` (it stays true: Jakarta is OneCircle's font).

- [ ] **Step 5: Manifest.** `src/app/manifest.ts`: `name: APP_NAME`, `short_name: APP_NAME`, `description: APP_TAGLINE`, `background_color: "#013584"`, `theme_color: "#013584"` (import from `@/lib/brand`). Update the comment to "Makes the site installable (the Chrome "Install app" fallback)."

- [ ] **Step 6: Login page.** In `src/app/login/page.tsx`:
  - Remove the `Building2` import and add `import Image from "next/image";` and `import { APP_NAME, APP_TAGLINE } from "@/lib/brand";`.
  - Give the outer `<div>` `data-skin="onecircle"`.
  - Replace the icon `<div>` and `<CardTitle>` with:

```tsx
          <Image
            src="/brand/onecircle-logo.png"
            alt={`${APP_NAME}: ${APP_TAGLINE}`}
            width={1200}
            height={415}
            priority
            className="mb-1 h-auto w-full max-w-64"
          />
          <CardTitle className="sr-only">{APP_NAME}</CardTitle>
```

  The `height` must be the real ratio: read it from `sharp('public/brand/onecircle-logo.png').metadata()` after Task 3 and put the actual number in. `CardDescription` stays "Sign in to your account".

- [ ] **Step 7: Sidebar.** In `src/components/nav-shell.tsx`, replace the `<div className={... bg-sidebar-primary ...}><Building2 className="size-5" /></div>` tile with:

```tsx
          <div className={`flex size-9 items-center justify-center overflow-hidden rounded-xl bg-white ${rail("md:size-11.5 md:rounded-2xl")}`}>
            <Image src="/brand/onecircle-mark.png" alt="" width={256} height={256} className="size-full" />
          </div>
```

  Replace `Build Maintain` with `{APP_NAME}`. Add the imports `Image` from `next/image` and `APP_NAME` from `@/lib/brand`. Keep `Building2` in the lucide import: the "Floors & Flats" nav item still uses it.

- [ ] **Step 8: Excel author.** `src/lib/export/dues-workbook.ts:72`: `wb.creator = APP_NAME;` (import it).

- [ ] **Step 9: README.** First line: `# OneCircle`, then a blank line, then `One Platform | One Community. Maintenance, accounts, staff and gate management for buildings and housing societies.`

- [ ] **Step 10: Run checks.** `npm test && npm run lint && npx tsc --noEmit`. Expected: `OK: brand (...)` and all other checks pass.

- [ ] **Step 11: See it.** With `docker compose up -d` and `npm run dev`, open `http://localhost:3000/login` in Chrome DevTools MCP. Expected: the tab title is "OneCircle", the favicon is the C1 mark, and the login card shows the wordmark on the blue background. Log in as `admin@test.local`. Expected: the sidebar shows the mark and "OneCircle", the colours are navy/blue, the Themes page lists OneCircle first, and switching to Indigo still works (then switch back). Check dark mode via the toggle. Take a screenshot of each for the owner.

- [ ] **Step 12: Commit**

```bash
git add scripts/check-brand.ts src/lib/brand.ts package.json src/app/layout.tsx src/app/manifest.ts src/app/login/page.tsx src/components/nav-shell.tsx src/lib/export/dues-workbook.ts README.md
git commit -m "Rename the app to OneCircle: name, tagline, logo on login and sidebar"
```

---

### Task 5: Android app 1.2 (OneCircle name and icon)

**Files:**
- Modify: `android/app/src/main/AndroidManifest.xml:6`, `android/app/src/main/res/values/colors.xml`, `android/app/build.gradle:18-19`, `android/app/src/main/java/app/buildmaintain/MainActivity.java:28,149,179,218,225`

**Interfaces:**
- Consumes: `ic_launcher_fg.png` (Task 3).
- Keeps: package `app.buildmaintain`, the bridge name `BuildMaintain` (the JS side depends on it), and the signing key.

- [ ] **Step 1: Label.** `android:label="OneCircle"`.
- [ ] **Step 2: Colours.** `colors.xml`: `<color name="bar">#013584</color>` and `<color name="icon_bg">#FFFFFF</color>`.
- [ ] **Step 3: Version.** `versionCode 3`, `versionName '1.2'`.
- [ ] **Step 4: Text in `MainActivity.java`.**
  - Line 28 comment: "the OneCircle site".
  - Line 149: `"OneCircle receipt"`.
  - Lines 179/218/225: `Pictures/OneCircle` and `"/OneCircle"`.
  - Do not touch `addJavascriptInterface(..., "BuildMaintain")`.
- [ ] **Step 5: Unit tests + debug build**

Run: `cd android && JAVA_HOME="/c/Program Files/JAVA/jdk-17.0.12" ./gradlew test assembleDebug`
Expected: `BUILD SUCCESSFUL`, with the 9 JUnit tests passing.

- [ ] **Step 6: Commit**

```bash
git add android
git commit -m "Android app 1.2: OneCircle name, icon and colours"
```

(The release APK is built only when the owner asks. It uses the same key in `%USERPROFILE%\BuildMaintain-keys` and installs over 1.1.)

---

### Task 6: Regression pass and handover

**Files:**
- Modify: `HANDOVER.md` (session log entry + "Where we left off" + local DB note)

- [ ] **Step 1: Numbers unchanged.** With the dev server on the local DB, as `admin@test.local` for each building, check that the Dashboard (Outstanding Dues, Closing Balance), Admin → Maintenance totals, and a Total Dues Excel download show the same figures as before the rebrand. Expected: the Total Dues total for Sunrise Apartments matches the value recorded in HANDOVER (₹45,200 at the time it was recorded; if the dev data changed since, compare against a download from `main` run on the same DB).
- [ ] **Step 2: Roles.** Log in as `ba@test.local` and `priya.p@test.local`. Expected: each lands on its normal page with the OneCircle look; the member pages work.
- [ ] **Step 3: Full checks.** `npm test && npm run lint && npx tsc --noEmit && npm run build`. Expected: all pass.
- [ ] **Step 4: HANDOVER.md.** Add a 2026-12-03 entry covering:
  - the rebrand
  - the local Docker DB: how to start it, `.env` now pointing at `localhost:5433`, dev Supabase values in `.env.dev-supabase-backup`, re-copying with `scripts/local-db-copy.sh`, and that login still needs the cloud dev project unpaused
  - the theme default migration (local only; production not migrated)
  - Android 1.2 built as debug only
  - nothing pushed
- [ ] **Step 5: Commit**

```bash
git add HANDOVER.md
git commit -m "Update HANDOVER.md: OneCircle rebrand and local Docker DB"
```
