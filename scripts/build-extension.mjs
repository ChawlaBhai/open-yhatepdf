/** Packs extension/ into public/downloads/yhatepdf-extension.zip and writes the address of your site into it. npm run extension */
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import JSZip from "jszip";

const site = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, ""), folder = new URL("../extension/", import.meta.url), zip = new JSZip();
for (const name of readdirSync(folder, { recursive: true }).sort()) {
  const file = new URL(name, folder); if (!statSync(file).isFile() || name.split("/").pop().startsWith(".")) continue;
  zip.file(name, name === "config.js" ? `const BASE = ${JSON.stringify(site)};\n` : readFileSync(file));
}
const out = new URL("../public/downloads/", import.meta.url); mkdirSync(out, { recursive: true });
writeFileSync(new URL("yhatepdf-extension.zip", out), await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
console.log(`extension packed for ${site}`);
