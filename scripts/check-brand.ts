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
