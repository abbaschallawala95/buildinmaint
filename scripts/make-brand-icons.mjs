// Regenerates every app icon and logo from the sources in brand/. Run: node scripts/make-brand-icons.mjs
// Icons use the white-background mark: the "1" is dark navy, so it needs a light backdrop.
import sharp from "sharp";

const MARK = "brand/onecircle-mark.png";
const LOGO = "brand/onecircle-logo.png";
const WHITE = { r: 255, g: 255, b: 255, alpha: 1 };

// The mark trimmed to its own edges, on white.
const trimmed = await sharp(MARK).flatten({ background: WHITE }).trim({ threshold: 20 }).toBuffer();

// `size` canvas with the mark scaled to `fill` of it, centred; `radius` rounds the corners (transparent outside).
async function icon(out, size, fill, radius = 0) {
  const inner = Math.round(size * fill);
  const mark = await sharp(trimmed).resize(inner, inner, { fit: "contain", background: WHITE }).toBuffer();
  let png = await sharp({ create: { width: size, height: size, channels: 4, background: WHITE } })
    .composite([{ input: mark, gravity: "centre" }])
    .png()
    .toBuffer();
  if (radius) {
    const r = Math.round(size * radius);
    const mask = Buffer.from(`<svg width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${r}" ry="${r}"/></svg>`);
    png = await sharp(png).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
  }
  await sharp(png).toFile(out);
  console.log("wrote", out);
}

await icon("src/app/icon.png", 64, 0.84, 0.22); // favicon (browsers downscale to 16/32)
await icon("src/app/apple-icon.png", 180, 0.72);
await icon("public/icons/icon-192.png", 192, 0.78);
await icon("public/icons/icon-512.png", 512, 0.78);
await icon("public/icons/icon-maskable-512.png", 512, 0.6); // inside the 80% safe zone
await icon("public/brand/onecircle-mark.png", 256, 0.86);
await icon("android/app/src/main/res/drawable-nodpi/ic_launcher_fg.png", 432, 0.78); // adaptive icon: drawn with a 12% inset, must fit the 66% safe circle

const logo = await sharp(LOGO).flatten({ background: WHITE }).trim({ threshold: 20 }).resize({ width: 1200 }).png().toFile("public/brand/onecircle-logo.png");
console.log("wrote public/brand/onecircle-logo.png", `${logo.width}x${logo.height}`);
