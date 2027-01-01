/** Draws the app icons from the mark in public/favicon.svg. Run it again when the mark changes: node scripts/make-icons.mjs */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createCanvas, loadImage } from "@napi-rs/canvas";

const mark = readFileSync(new URL("../public/favicon.svg", import.meta.url), "utf8"), out = name => new URL(`../public/${name}`, import.meta.url), GREEN = "#14664f";
/** The mark at `share` of a square of `size` pixels, on green or on nothing. */
async function draw(size, share, paper = GREEN) {
  const canvas = createCanvas(size, size), c = canvas.getContext("2d"), side = Math.round(size * share);
  if (paper) { c.fillStyle = paper; c.fillRect(0, 0, size, size); }
  const image = await loadImage(Buffer.from(mark.replace("<svg ", `<svg width="${side}" height="${side}" `)));
  c.drawImage(image, (size - side) / 2, (size - side) / 2, side, side); return canvas.toBuffer("image/png");
}
mkdirSync(out("icons"), { recursive: true });
writeFileSync(out("icons/icon-192.png"), await draw(192, .74));
writeFileSync(out("icons/icon-512.png"), await draw(512, .74));
writeFileSync(out("icons/maskable-192.png"), await draw(192, .56)); // launchers cut a circle out of these, so the mark stays inside it
writeFileSync(out("icons/maskable-512.png"), await draw(512, .56));
writeFileSync(out("apple-touch-icon.png"), await draw(180, .72));
// favicon.ico: three PNGs in one file, for the browsers and tools that still ask for it by name.
const sizes = [16, 32, 48], pictures = await Promise.all(sizes.map(size => draw(size, 1, ""))), head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4); let at = head.length;
sizes.forEach((size, i) => { const o = 6 + 16 * i; head[o] = size; head[o + 1] = size; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(pictures[i].length, o + 8); head.writeUInt32LE(at, o + 12); at += pictures[i].length; });
writeFileSync(out("favicon.ico"), Buffer.concat([head, ...pictures]));
console.log("icons written to public/");
