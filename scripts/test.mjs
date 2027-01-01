/**
 * The whole test run: what the search box answers, then every tool in Chrome on the built site.
 *   npm run build && npm test [-- tool ids...]
 * Needs qpdf, Ghostscript (gs) and Google Chrome on the machine. They only check the results; the site does not use them.
 */
import { spawn, spawnSync } from "node:child_process";

const node = process.execPath, site = "http://localhost:3123", files = ".test-files";
const run = (...args) => { const { status } = spawnSync(node, args, { stdio: "inherit" }); if (status) process.exit(status); };
run("scripts/test-search.mjs");
run("scripts/test-fixtures.mjs", files);
const server = spawn(node, ["node_modules/next/dist/bin/next", "start", "-p", "3123"], { stdio: ["ignore", "ignore", "inherit"] });
process.on("exit", () => server.kill());
for (let tries = 0; ; tries++) {
  if (await fetch(site).then(answer => answer.ok, () => false)) break;
  if (tries > 60 || server.exitCode !== null) { console.error("The site did not start. Run npm run build first."); process.exit(1); }
  await new Promise(done => setTimeout(done, 500));
}
run("scripts/test-tools.mjs", site, files, ".test-out", ...process.argv.slice(2));
process.exit(0); // also stops the site
