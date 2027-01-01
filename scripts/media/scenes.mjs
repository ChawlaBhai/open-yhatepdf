/** What happens in each film. Every hit, merge and black bar is the real tool working on a real file. */

/** The front page: tear a page out, stamp it, crush it, and the PDF locks itself. */
export const hero = ({ film }, to) => film(to, { width: 1240, height: 830, quality: 68 }, async ({ view, hand, roll, wait }) => {
  const tool = name => view.getByRole("toolbar").getByRole("button", { name }), free = () => view.waitForFunction(() => !document.querySelector(".rage-tools [aria-disabled]"));
  await hand.over(tool("Tear"), 300); await wait(3500);
  await hand.over(view.locator("canvas"), 300, .5, .75); await wait(600);
  roll.start(); await wait(500);
  await hand.click(tool("Tear"), 600); await wait(700); await free(); await wait(900);
  await hand.click(tool("Stamp"), 600); await free(); await wait(1000);
  await hand.over(tool("Crush"), 500); await hand.down(); await wait(1000); await hand.up(); await wait(400); await free();
  await view.locator(".lock").waitFor(); await wait(1900);
});

export const merge = ({ film }, to, paper) => film(to, { width: 1240, height: 760, at: "/tools/merge" }, async ({ page, view, hand, roll, wait }) => {
  await hand.to(900, 560, 200); await wait(500); roll.start(); await wait(500);
  const asked = page.waitForEvent("filechooser"); await hand.click(view.getByRole("button", { name: "Choose PDFs" }), 600); await (await asked).setFiles(["Plan.pdf", "Costs.pdf", "Map.pdf"].map(paper));
  const cards = view.locator(".page-card"); await cards.nth(3).locator("img").waitFor(); await wait(900);
  // the map goes to second place
  const second = await cards.nth(1).boundingBox(); await hand.over(cards.nth(3), 500, .5, .35); await hand.down(); await hand.to(second.x + second.width * .3, second.y + second.height * .35, 900); await wait(250); await hand.up(); await wait(700);
  await hand.click(view.getByRole("button", { name: "Merge", exact: true }), 700); await view.getByText("saved to your downloads").waitFor(); await wait(2300);
});

export const redact = ({ film }, to, paper) => film(to, { width: 1240, height: 760, at: "/tools/redact" }, async ({ view, hand, roll, wait }) => {
  await view.locator("input[type=file]").first().setInputFiles(paper("Flat application.pdf")); await view.locator(".live-page img").first().waitFor(); await wait(1200);
  await view.evaluate(() => scrollTo(0, 215)); await hand.to(700, 560, 200); await wait(700); roll.start(); await wait(500);
  await hand.click(view.getByRole("toolbar").getByRole("button", { name: "Black out" }), 700); await wait(900);
  const bar = view.locator(".studio-object.redaction"), line = await view.locator(".live-page").first().boundingBox(), from = await bar.boundingBox();
  const spot = { x: line.x + line.width * .61, y: line.y + line.height * .3895 }; // the phone and the account number
  await hand.over(bar, 500); await hand.down(); await hand.to(spot.x + from.width / 2, spot.y + from.height / 2, 1000); await hand.up(); await wait(800);
  await hand.click(view.getByRole("button", { name: "Burn the bars in" }), 700); await view.getByText("saved to your downloads").waitFor(); await wait(2300);
});
