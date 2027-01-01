import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";

const webp = (png, to, quality = 86) => { execFileSync("cwebp", ["-quiet", "-q", String(quality), png, "-o", to]); rmSync(png); console.log(to); };

/** Chrome's own developer tools, attached to the tab that merges the files. */
export async function network({ browser }, site, port, to, paper) {
  const context = await browser.newContext({ viewport: { width: 1000, height: 1180 }, serviceWorkers: "block" }), page = await context.newPage();
  await page.goto(`${site}/tools/merge`);
  const { id } = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(tab => tab.url.endsWith("/tools/merge"));
  const sharp = await browser.newContext({ viewport: { width: 1240, height: 740 }, deviceScaleFactor: 2 }), tools = await sharp.newPage();
  await tools.goto(`devtools://devtools/bundled/inspector.html?ws=127.0.0.1:${port}/devtools/page/${id}&panel=network`); await tools.getByText("Disable cache").click();
  await tools.mouse.move(940, 300); await tools.mouse.down(); await tools.mouse.move(540, 300, { steps: 8 }); await tools.mouse.up(); // more room for the list
  await page.bringToFront(); await page.reload(); await page.waitForTimeout(1500);
  await page.locator("input[type=file]").first().setInputFiles(["Plan.pdf", "Costs.pdf", "Map.pdf"].map(paper)); await page.waitForTimeout(1800);
  await page.getByRole("button", { name: "Merge", exact: true }).click(); await page.getByText("saved to your downloads").waitFor(); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(1200);
  await tools.bringToFront(); await tools.waitForTimeout(800);
  await tools.screenshot({ path: ".media/network.png" });
  await tools.mouse.click(800, 67); await tools.keyboard.type("-method:GET"); await tools.waitForTimeout(800); await tools.screenshot({ path: ".media/no-uploads.png" }); // the README says the list is empty then: look at it
  await sharp.close(); await context.close(); webp(".media/network.png", to);
}

/** All 52, from the page that lists them, without the sentences under the names. */
export async function tools({ browser }, site, port, to) {
  const page = await browser.newPage({ viewport: { width: 1240, height: 900 }, deviceScaleFactor: 2, bypassCSP: true }); await page.goto(`${site}/tools`);
  await page.addStyleTag({ content: `header,footer,.filter,.tool-head p,.drawers h2,.drawers small{display:none!important}
    main{padding:34px 40px 40px!important;margin:0!important;max-width:none!important;min-height:0!important}.tool-head{margin:0 0 22px!important;padding:0!important}.drawers{display:grid!important;grid-template-columns:repeat(6,1fr)!important;gap:8px 12px!important;margin:0!important;padding:0!important}
    .drawers section,.drawers ul{display:contents!important}.drawers li{display:block!important;margin:0!important;border:0!important}.drawers a{display:flex!important;align-items:center;gap:8px;padding:5px 0!important}.drawers b{font-size:15px!important;line-height:1.15!important}.drawers a>span{display:flex!important;align-items:center;min-height:40px}.drawers .glyph{width:40px;height:40px;flex:none}` });
  await page.waitForTimeout(600); await page.locator("main").screenshot({ path: ".media/tools.png" }); await page.close(); webp(".media/tools.png", to);
}

/** The name, for the top of the README. */
export async function logo({ browser }, site) {
  const page = await browser.newPage({ viewport: { width: 1240, height: 800 }, deviceScaleFactor: 3, bypassCSP: true }); await page.goto(site);
  await page.addStyleTag({ content: "*{transition:none!important}html,body{background:none!important}html::before,html::after,body::before,body::after{display:none!important}" });
  await page.evaluate(() => document.body.replaceChildren(document.querySelector("header .brand-mark"))); await page.waitForTimeout(300);
  await page.locator(".brand-mark").first().screenshot({ path: "docs/media/logo.png", omitBackground: true }); await page.close(); console.log("docs/media/logo.png");
}

/** The picture people see when they share the repository. */
export async function social({ browser }, site) {
  const page = await browser.newPage({ viewport: { width: 1400, height: 700 }, deviceScaleFactor: 1280 / 1400 }); await page.goto(site); const tool = name => page.getByRole("toolbar").getByRole("button", { name });
  await page.mouse.move(600, 300); await page.waitForTimeout(3500);
  for (const name of ["Tear", "Stamp"]) { await tool(name).click(); await page.waitForTimeout(3000); }
  await page.mouse.move(700, 300); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(1500);
  await page.screenshot({ path: "docs/media/social.png" }); await page.close(); console.log("docs/media/social.png");
}
