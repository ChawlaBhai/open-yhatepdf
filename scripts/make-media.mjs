/**
 * Makes the pictures in docs/media again, from the site as it runs.
 *   npm run build && npm start -- -p 3123
 *   node scripts/make-media.mjs [http://localhost:3123] [hero merge redact network tools social logo]
 * Needs Google Chrome, ffmpeg and the WebP tools (brew install ffmpeg webp).
 */
import { mkdirSync, rmSync } from "node:fs";
import { makePapers } from "./media/papers.mjs";
import { open } from "./media/record.mjs";
import * as scenes from "./media/scenes.mjs";
import * as stills from "./media/stills.mjs";

const args = process.argv.slice(2), site = args[0]?.startsWith("http") ? args.shift() : "http://localhost:3123", to = "docs/media", PORT = 9347;
const wanted = name => !args.length || args.includes(name);
mkdirSync(to, { recursive: true }); mkdirSync(".media", { recursive: true });
const studio = await open(site, { args: [`--remote-debugging-port=${PORT}`, "--remote-allow-origins=*"] });
try {
  const paper = await makePapers(studio.browser, ".media/papers");
  for (const [name, scene] of Object.entries(scenes)) if (wanted(name)) await scene(studio, `${to}/${name}.webp`, paper);
  for (const [name, still] of Object.entries(stills)) if (wanted(name)) await still(studio, site, PORT, `${to}/${name}.webp`, paper);
} finally { await studio.close(); }
if (!process.env.KEEP) rmSync(".media", { recursive: true, force: true });
