/**
 * Films the running site. The site sits in a browser window drawn around it, a pointer shows where the mouse is,
 * and Chrome hands over every frame it paints. The frames become an animated WebP.
 * Needs Google Chrome, ffmpeg and the WebP tools (brew install ffmpeg webp).
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const BAR = 38, FPS = 20;
const wait = ms => new Promise(done => setTimeout(done, ms));
const frame = ({ width, height, bar, title }) => `<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}body{width:${width}px;height:${height}px;overflow:hidden;background:${bar}}
.bar{height:${BAR}px;display:flex;align-items:center;gap:8px;padding:0 16px;font:500 14px -apple-system,system-ui,sans-serif;color:#fffc}
.bar i{width:12px;height:12px;border-radius:50%;background:#fff3}.bar span{margin:0 auto;padding:4px 18px;border-radius:7px;background:#ffffff1a;transform:translateX(-26px)}
iframe{display:block;border:0;width:${width}px;height:${height - BAR}px;background:#fff}
#hand{position:fixed;left:0;top:0;width:30px;height:30px;z-index:9;pointer-events:none;filter:drop-shadow(0 2px 3px #0007);transition:scale .12s;transform-origin:4px 4px}#hand.down{scale:.8}
</style><div class="bar"><i></i><i></i><i></i><span>${title}</span></div><iframe name="site"></iframe>
<svg id="hand" viewBox="0 0 24 24"><path d="M4 2v17l4.6-4.1 2.9 6.6 3.2-1.4-2.9-6.5H18z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>`;

export async function open(site, options = {}) {
  const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", ...(options.args ?? [])] });
  return { browser, film: (name, settings, play) => film(browser, site, name, settings, play), close: () => browser.close() };
}

async function film(browser, site, file, { width = 1200, height = 760, bar = "#17191b", title = "localhost:3000", at = "/", quality = 78, poster = false }, play) {
  const context = await browser.newContext({ viewport: { width, height }, acceptDownloads: true }), page = await context.newPage(), cdp = await context.newCDPSession(page);
  await page.route("**/__film", route => route.fulfill({ contentType: "text/html", body: frame({ width, height, bar, title }) }));
  await page.goto(`${site}/__film`);
  const view = page.frame({ name: "site" }); await view.goto(site + at); await view.waitForTimeout(600);
  const dir = path.join(".media", path.basename(file)); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  let on = false, clock = 0, since = 0, last = null; const shots = [];
  const now = () => clock + (on ? performance.now() - since : 0);
  cdp.on("Page.screencastFrame", ({ data, sessionId }) => { last = Buffer.from(data, "base64"); if (on) shots.push({ t: now(), data: last }); cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {}); });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 96, everyNthFrame: 1 });
  let mouse = { x: width * .5, y: height * .6 };
  const hand = {
    async to(x, y, ms = 500) { const from = mouse, steps = Math.max(2, Math.round(ms / 16)); for (let i = 1; i <= steps; i++) { const t = i / steps, k = t * t * (3 - 2 * t), px = from.x + (x - from.x) * k, py = from.y + (y - from.y) * k; await page.mouse.move(px, py); await page.evaluate(([a, b]) => { document.getElementById("hand").style.transform = `translate(${a - 4}px,${b - 2}px)`; }, [px, py]); await wait(6); } mouse = { x, y }; },
    /** The middle of something on the page, or a point inside it given in fractions. */
    async over(target, ms, fx = .5, fy = .5) { const box = await target.boundingBox(); await hand.to(box.x + box.width * fx, box.y + box.height * fy, ms); },
    async down() { await page.evaluate(() => document.getElementById("hand").classList.add("down")); await page.mouse.down(); },
    async up() { await page.mouse.up(); await page.evaluate(() => document.getElementById("hand").classList.remove("down")); },
    async click(target, ms, fx, fy) { await hand.over(target, ms, fx, fy); await hand.down(); await wait(90); await hand.up(); },
  };
  const roll = { /** Film from here. */ start() { if (!on) { on = true; since = performance.now(); if (last) shots.push({ t: clock, data: last }); } }, /** Leave out what comes now. */ stop() { if (on) { clock = now(); on = false; } }, seconds: () => now() / 1000 };
  await hand.to(mouse.x, mouse.y, 30);
  await play({ page, view, hand, roll, wait });
  roll.stop(); await cdp.send("Page.stopScreencast");

  // One picture per tick, then the same pictures in a row become one that stays longer.
  const ticks = []; for (let t = 0, i = 0; t <= clock; t += 1000 / FPS) { while (i + 1 < shots.length && shots[i + 1].t <= t) i++; const tick = ticks.at(-1); if (tick?.data === shots[i].data) tick.ms += 1000 / FPS; else ticks.push({ data: shots[i].data, ms: 1000 / FPS }); }
  ticks.forEach((tick, i) => writeFileSync(path.join(dir, `f${String(i).padStart(4, "0")}.jpg`), tick.data));
  const end = String(ticks.length - 1).padStart(4, "0"), quiet = ["-hide_banner", "-loglevel", "error", "-y"];
  // The end melts into the beginning, so the loop has no jump.
  const MELT = 8; execFileSync("ffmpeg", [...quiet, "-loop", "1", "-i", `${dir}/f${end}.jpg`, "-loop", "1", "-i", `${dir}/f0000.jpg`, "-filter_complex", `[0][1]blend=all_expr='A*(1-(N+1)/${MELT + 1})+B*((N+1)/${MELT + 1})'`, "-frames:v", String(MELT), "-q:v", "1", `${dir}/m%04d.jpg`]);
  const all = [...ticks.map((tick, i) => [`f${String(i).padStart(4, "0")}`, tick.ms]), ...Array.from({ length: MELT }, (_, i) => [`m${String(i + 1).padStart(4, "0")}`, 50])];
  // Round corners, so it sits well on a light and on a dark page.
  const mask = `${dir}/mask.png`, round = await context.newPage(); await round.setViewportSize({ width, height }); await round.setContent(`<body style="margin:0;background:#000"><div style="width:${width}px;height:${height}px;border-radius:14px;background:#fff">`); await round.screenshot({ path: mask }); await context.close();
  for (const kind of ["f", "m"]) execFileSync("ffmpeg", [...quiet, "-i", `${dir}/${kind}%04d.jpg`, "-loop", "1", "-i", mask, "-filter_complex", "[1]format=gray[a];[0]format=rgb24[c];[c][a]alphamerge=shortest=1", "-start_number", kind === "f" ? "0" : "1", `${dir}/${kind}%04d.png`]);
  execFileSync("img2webp", ["-loop", "0", "-lossy", "-q", String(quality), "-m", "4", ...all.flatMap(([name, ms]) => ["-d", String(Math.round(ms)), `${dir}/${name}.png`]), "-o", file]);
  if (poster) execFileSync("cwebp", ["-quiet", "-q", "88", `${dir}/f${end}.png`, "-o", file.replace(".webp", "-still.webp")]);
  console.log(`${file}: ${(all.reduce((sum, [, ms]) => sum + ms, 0) / 1000).toFixed(1)} s, ${all.length} pictures, ${(statSync(file).size / 1e6).toFixed(2)} MB`);
}
