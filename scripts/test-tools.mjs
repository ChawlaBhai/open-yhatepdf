/**
 * Runs every tool on the site in a real browser with sample files, then opens each result and checks it.
 *   node scripts/test-tools.mjs <site address> <sample folder> <output folder> [tool ids...]
 * Needs qpdf and gs on the PATH, and Google Chrome. `npm test` starts the site and calls this.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, statSync } from "node:fs";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import JSZip from "jszip";
import ExcelJS from "exceljs";
import { loadImage, createCanvas } from "@napi-rs/canvas";
import { chromium } from "playwright-core";
const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");

const [, , site = "http://localhost:3000", files = ".test-files", out = ".test-out", ...only] = process.argv;
mkdirSync(out, { recursive: true });
const f = name => path.resolve(files, name);
const must = (ok, why) => { if (!ok) throw new Error(why); };

async function open(file, password) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(readFileSync(file)), password, verbosity: 0 }).promise; const pages = [];
  for (let i = 1; i <= doc.numPages; i++) { const p = await doc.getPage(i), v = p.getViewport({ scale: 1 }), t = await p.getTextContent(); pages.push({ text: t.items.map(x => x.str + (x.hasEOL ? "\n" : "")).join(" "), items: t.items, w: Math.round(v.width), h: Math.round(v.height), rotate: p.rotate }); }
  return { n: doc.numPages, pages, all: pages.map(p => p.text).join("\n") };
}
async function look(file, page = 1) { // what a reader really sees
  const png = `${file}.p${page}.png`; execFileSync("gs", ["-q", "-dNOPAUSE", "-dBATCH", "-dUseCropBox", "-sDEVICE=png16m", "-r72", `-dFirstPage=${page}`, `-dLastPage=${page}`, `-sOutputFile=${png}`, file]);
  const im = await loadImage(png), c = createCanvas(im.width, im.height), x = c.getContext("2d"); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, im.width, im.height).data;
  return { w: im.width, h: im.height, at: (fx, fy) => { const i = ((fy * im.height | 0) * im.width + (fx * im.width | 0)) * 4; return [d[i], d[i + 1], d[i + 2]]; }, /** ink inside a box given in fractions: how much, and its centre */ ink: (x0, y0, x1, y1, is = (r, g, b) => r + g + b < 700) => { let n = 0, sx = 0, sy = 0, t = 0; for (let y = y0 * im.height | 0; y < y1 * im.height; y++) for (let x = x0 * im.width | 0; x < x1 * im.width; x++) { const i = (y * im.width + x) * 4; t++; if (is(d[i], d[i + 1], d[i + 2])) { n++; sx += x; sy += y; } } return { share: n / t, x: sx / n / im.width, y: sy / n / im.height }; } };
}
const sound = file => { try { execFileSync("qpdf", ["--check", file], { stdio: "pipe" }); } catch (e) { if (e.status !== 3) throw new Error("qpdf says the file is damaged: " + String(e.stderr).slice(0, 160)); } };
const zip = async file => { const z = await JSZip.loadAsync(readFileSync(file)); return { names: Object.keys(z.files), z }; };
const pdf = (n, more) => async file => { sound(file); const d = await open(file); must(n === null || d.n === n, `expected ${n} pages, got ${d.n}`); await more?.(d, file); };
const range = (value) => async p => { await p.getByLabel("Page positions").fill(value); await p.getByRole("button", { name: /^(apply range|pick)$/i }).click(); };
const fill = (label, value) => async p => p.getByLabel(label, { exact: false }).first().fill(value);
const blue = (r, g, b) => b > r + 40;
const drawOn = sel => async p => { const c = p.locator(sel).first(); await c.scrollIntoViewIfNeeded(); const b = await c.boundingBox(); await p.mouse.move(b.x + 40, b.y + b.height / 2); await p.mouse.down(); await p.mouse.move(b.x + b.width / 2, b.y + 15, { steps: 5 }); await p.mouse.move(b.x + b.width - 40, b.y + b.height / 2, { steps: 5 }); await p.mouse.up(); };
const both = (...acts) => async p => { for (const a of acts) await a(p); };
const click = name => async p => p.getByRole("button", { name }).first().click();

const T = [];
const t = (id, use, check, o = {}) => T.push({ id, use: [].concat(use), check, ...o });
t("merge", ["alpha.pdf", "beta.pdf"], pdf(5, d => must(/ALPHA PAGE 1/.test(d.pages[0].text) && /BETA PAGE 2/.test(d.pages[4].text), "wrong order")));
t("merge", ["opens-freely.pdf", "beta.pdf"], pdf(5, (d) => must(/ALPHA PAGE 1/.test(d.pages[0].text), "pages from the encrypted file came out empty")), { note: "one file encrypted, opens without a password" });
t("merge", ["no-changes.pdf", "beta.pdf"], null, { note: "one file locked against changes", refuses: /lock|password|unlock/i });
t("split", "five.pdf", pdf(3, d => must(/PAGE 2/.test(d.pages[0].text), "wrong pages")), { act: range("2-4") });
t("split", "five.pdf", async file => { const { names } = await zip(file); must(names.length === 5, `${names.length} files in zip`); }, { note: "one file per page", act: async p => p.getByLabel(/own pdf|own file/i).check() });
t("organize", "five.pdf", pdf(5, d => must(/PAGE 2/.test(d.pages[0].text), "did not move")), { act: async p => p.getByRole("button", { name: /move page (down|2 earlier|1 later)/i }).first().click() });
t("rotate", "alpha.pdf", pdf(3, d => must(d.pages[0].rotate === 90 && d.pages[0].w === 600, "not turned")), { act: async p => p.getByRole("button", { name: /selected right|turn right/i }).first().click() });
t("rotate", "sideways.pdf", pdf(4, d => must(d.pages[0].rotate === 180, "turn not added to the old one")), { note: "page already stored sideways", act: async p => p.getByRole("button", { name: /selected right|turn right/i }).first().click() });
t("delete-pages", "five.pdf", pdf(3, d => must(/PAGE 3/.test(d.pages[0].text), "wrong pages")), { act: range("1-2") });
/** Everything inside the file, also what no reader shows. */
const inside = file => { const all = execFileSync("qpdf", ["--qdf", "--object-streams=disable", file, "-"], { maxBuffer: 1e9 }).toString("latin1"); return word => all.includes(word) || all.toUpperCase().includes(Buffer.from(word).toString("hex").toUpperCase()) || all.includes([...word].map(c => `\0${c}`).join("")) || all.toUpperCase().includes([...word].map(c => `00${Buffer.from(c).toString("hex")}`).join("").toUpperCase()); };
t("delete-pages", "linked.pdf", pdf(1, (d, file) => { const has = inside(file); must(has("Page to keep"), "test is blind"); must(!has("HIDDENWORD"), "the deleted page is still in the file"); must(!has("HIDDENANSWER"), "an answer from the deleted page is still in the file"); }), { note: "a kept page links to the deleted one", act: range("1") });
t("redact", "linked.pdf", pdf(2, (d, file) => { const has = inside(file); must(!has("HIDDENWORD") && !has("HIDDENANSWER"), "the blacked out page is still in the file"); }), { note: "another page links to the black one", button: ".studio-export button", act: click(/^(redact|black out)/i) });
t("flatten", "answers.pdf", pdf(2, async (d, file) => { const v = await look(file, 2); must(v.ink(.1, .29, .54, .34).share > .005, "the answer is gone"); }), { note: "an answer in Hindi without a drawing" });
t("reverse-pages", "answers.pdf", pdf(2, async (d, file) => { const v = await look(file, 1); must(v.ink(.1, .29, .54, .34).share > .005, "the answer is gone"); }), { note: "an answer in Hindi without a drawing" });
const longTable = pdf(null, d => { must(d.n > 1, "one page only"); must(/Row 90\b/.test(d.all), "last row missing"); must(d.pages.every(p => p.items.every(i => i.transform[5] > 0)), "rows run off the paper"); });
t("csv-to-pdf", "long.csv", longTable, { note: "longer than one page" });
t("excel-to-pdf", "long.xlsx", async file => { await longTable(file); const { all } = await open(file); must(/1,180\.00/.test(all) && /18%/.test(all), "numbers do not look like they do in the sheet"); }, { note: "longer than one page, number formats" });
t("unlock", "alpha.pdf", null, { note: "a file that has no lock", button: ".security-export", refuses: /no lock/i, act: async p => p.locator('input[type="password"]').first().fill("x") });
t("extract-pages", "five.pdf", pdf(2, d => must(/PAGE 1/.test(d.pages[0].text) && /PAGE 5/.test(d.pages[1].text), "wrong pages")), { act: range("1,5") });
t("reverse-pages", "five.pdf", pdf(5, d => must(/PAGE 5/.test(d.pages[0].text), "not reversed")));
t("duplicate-pages", "alpha.pdf", pdf(4, d => must(/PAGE 1/.test(d.pages[1].text), "no copy")), { act: range("1") });
t("odd-pages", "five.pdf", pdf(3, d => must(/PAGE 3/.test(d.pages[1].text), "wrong pages")));
t("even-pages", "five.pdf", pdf(2, d => must(/PAGE 4/.test(d.pages[1].text), "wrong pages")));
t("crop", "alpha.pdf", pdf(3, d => must(d.pages[0].w === 410, `width ${d.pages[0].w}`)), { act: fill(/margin|trim/i, "20") });
t("crop", "sideways.pdf", pdf(4, d => must(d.pages[3].w === 360 && d.pages[3].h === 560, `an already cropped page became ${d.pages[3].w}x${d.pages[3].h}, wanted 360x560`)), { note: "page that was cropped before", act: fill(/margin|trim/i, "20") });
t("resize", "alpha.pdf", pdf(3, d => must(d.pages[0].w === 595 && /PAGE 1/.test(d.pages[0].text), "not A4")));
t("resize", "sideways.pdf", pdf(4, async (d, file) => { const v = await look(file, 1); must(v.h > v.w, `sideways page came out ${v.w}x${v.h}`); const i = v.ink(0, 0, 1, 1); must(i.share > .003, "page is empty"); must(d.pages[3].h > d.pages[3].w, "cropped page wrong"); }), { note: "sideways pages stay the way they are read" });
t("compress", "photos.pdf", pdf(2, (d, file) => { const a = statSync(f("photos.pdf")).size, b = statSync(file).size; must(b < a * .7, `${a} to ${b} bytes`); must(/Selectable caption/.test(d.all), "text was lost"); }), { note: "photos shrink, text stays text" });
t("compress", "alpha.pdf", pdf(3), { note: "nothing to gain" });
t("page-numbers", "alpha.pdf", pdf(3, d => must(/1\s*\/\s*3/.test(d.pages[0].text), "no number")));
t("page-numbers", "sideways.pdf", pdf(4, async (d, file) => { for (let i = 1; i <= 4; i++) { const v = await look(file, i); const k = v.ink(.3, .93, .7, .99, (r, g, b) => r < 140 && g < 140 && b < 140); must(k.share > .001 && Math.abs(k.x - .5) < .06, `page ${i}: number is not at the bottom centre`); } }), { note: "sideways and cropped pages" });
t("watermark", "alpha.pdf", pdf(3, async (d, file) => { must(/HATED/.test(d.pages[0].text), "no words"); const v = await look(file, 1); const k = v.ink(0, .3, 1, .75, (r, g, b) => r < 240 && r === g && g === b && r > 60); must(Math.abs(k.x - .5) < .04 && Math.abs(k.y - .5) < .05, `off centre: ${k.x.toFixed(2)}, ${k.y.toFixed(2)}`); }), { act: fill(/text|word/i, "HATED") });
t("watermark", "alpha.pdf", pdf(3, async (d, file) => { const v = await look(file, 1); must(v.ink(.2, .4, .8, .7, r => r < 240 && r > 60).share > .002, "nothing drawn"); }), { note: "Hindi and rupee sign", act: fill(/text|word/i, "गोपनीय ₹") });
t("headers-footers", "alpha.pdf", pdf(3, async (d, file) => { must(/TOPWORD/.test(d.pages[0].text) && /FOOTWORD/.test(d.pages[0].text), "text missing"); const v = await look(file, 1); must(v.ink(0, .005, 1, .038).share > .001, "header is not at the top"); }), { act: both(fill(/text to add|header/i, "TOPWORD"), fill(/footer/i, "FOOTWORD")) });
t("grayscale", "photos.pdf", pdf(2, async (d, file) => { const v = await look(file, 1); const [r, g, b] = v.at(.5, .45); must(Math.abs(r - g) < 8 && Math.abs(g - b) < 8, `still coloured ${r},${g},${b}`); }));
t("grayscale", "alpha.pdf", pdf(3), { note: "one page chosen: the others must survive", act: range("1") });
t("invert", "alpha.pdf", pdf(3, async (d, file) => { const v = await look(file, 1); must(v.at(.5, .7)[0] < 20, "paper is not dark"); }));
t("flatten", "form.pdf", pdf(1, async (d, file) => { must(/Ada Lovelace/.test(d.all), "value lost"); must((await PDFDocument.load(readFileSync(file))).getForm().getFields().length === 0, "fields still there"); const v = await look(file, 1); must(v.ink(.1, .19, .6, .25).share > .005, "value not visible"); }));
t("metadata", "alpha.pdf", null, { says: /Ada Example/, noFile: true });
t("remove-metadata", "alpha.pdf", pdf(3, async (d, file) => { must(!readFileSync(file).includes("Ada Example"), "author still in file"); const p = await PDFDocument.load(readFileSync(file), { updateMetadata: false }); must(!p.getAuthor() && !p.getTitle(), "still has author or title"); }));
t("pdf-to-jpg", "alpha.pdf", async file => { const { names, z } = await zip(file); must(names.length === 3, "count"); must((await z.file(names[0]).async("nodebuffer"))[0] === 0xff, "not a JPG"); });
t("pdf-to-png", "alpha.pdf", async file => { const im = await loadImage(file); must(im.width >= 700, `only ${im.width}px wide`); }, { act: range("1") });
t("pdf-to-webp", "alpha.pdf", async file => { const { names, z } = await zip(file); must((await z.file(names[0]).async("string")).slice(8, 12) === "WEBP", "not WebP"); });
t("pdf-to-zip", "alpha.pdf", async file => must((await zip(file)).names.length === 3, "count"));
t("pdf-to-text", "alpha.pdf", async file => { const s = readFileSync(file, "utf8"); must(/ALPHA PAGE 1/.test(s) && /secret-3/.test(s), "missing"); must(/Line one of page 1\s*\n/.test(s), "lines were glued together"); });
t("pdf-to-markdown", "alpha.pdf", async file => { const s = readFileSync(file, "utf8"); must(/## Page 1/.test(s) && /secret-1/.test(s), "missing"); must(/Line one of page 1\s*\n/.test(s), "lines were glued together"); });
t("pdf-to-html", "alpha.pdf", async file => must(/ALPHA PAGE 1/.test(readFileSync(file, "utf8")), "missing"));
t("pdf-to-word", "alpha.pdf", async file => { const s = await (await zip(file)).z.file("word/document.xml").async("string"); must(/Line one of page 1<\/w:t>/.test(s), "lines were glued together"); });
t("word-to-pdf", "word.docx", pdf(1, async (d, file) => { must(/Quarterly moaning/.test(d.all.replace(/\s+/g, " ")) && /Ada/.test(d.all), "text missing"); must((await look(file)).ink(0, 0, 1, .5).share > .002, "page looks empty"); }));
t("excel-to-pdf", "sheet.xlsx", pdf(1, d => { must(/Ada/.test(d.all) && /86/.test(d.all), "cells missing"); must(!/\?{2,}/.test(d.all), "Hindi became question marks"); }));
t("pdf-to-excel", "table.pdf", async file => { const w = new ExcelJS.Workbook(); await w.xlsx.load(readFileSync(file)); const s = w.worksheets[0]; must(s.getCell("B2").value === "London", `B2 is ${s.getCell("B2").value}`); must(String(s.getCell("C3").value) === "86", "C3"); });
t("powerpoint-to-pdf", "slides.pptx", pdf(2, d => must(/staples/.test(d.pages[0].text), "text missing")));
t("pdf-to-powerpoint", "alpha.pdf", async file => must((await zip(file)).names.filter(n => /slides\/slide\d+\.xml$/.test(n)).length === 3, "slides"));
t("html-to-pdf", "page.html", pdf(1, d => must(/Heading here/.test(d.all.replace(/\s+/g, " ")) && !/alert/.test(d.all), "text")), { act: async p => { await p.locator(".html-preview h1").waitFor(); await p.waitForTimeout(300); must(await p.evaluate(() => window.ran === undefined && !document.querySelector(".html-preview :is([style],[onerror],[onmouseover],[src],[href],img,a,svg)")), "the preview let something through"); } });
t("markdown-to-pdf", "notes.md", pdf(1, async (d) => { must(/Big heading/.test(d.all) && !/\*\*/.test(d.all), "text"); }));
t("csv-to-pdf", "table.csv", pdf(1, d => must(/likes, commas/.test(d.all), "quoted cell")));
t("images-to-pdf", ["first.png", "second.jpg", "first.webp"], pdf(3, async (d, file) => { const v = await look(file, 1); must(v.at(.1, .1)[2] > 180, "wrong picture first"); }));
t("images-to-pdf", ["phone.jpg"], pdf(1, d => must(d.pages[0].h > d.pages[0].w, "phone photo is lying on its side")), { note: "phone photo with a turn note" });
t("create-pdf", [], pdf(1, d => must(/Dear landlord/.test(d.all), "text")), { act: async p => p.locator("#create-text").fill("Dear landlord,\n\nNo.") });
t("create-pdf", [], pdf(1, async (d, file) => must((await look(file)).ink(0, 0, 1, .3).share > .001, "empty")), { note: "Hindi", act: async p => p.locator("#create-text").fill("नमस्ते, ₹500 दे दो") });
t("scan-to-pdf", ["scan.png", "first.png"], pdf(2, async (d, file) => must((await look(file)).ink(0, 0, 1, .5).share > .002, "empty")), { button: ".studio-export button" });
t("sign", "alpha.pdf", pdf(3, async (d, file) => { const v = await look(file, 1); const k = v.ink(.1, .55, .95, .95, blue); must(k.share > .001, "no signature"); }), { button: ".studio-export button", act: both(p => p.getByLabel(/your signature|your name/i).first().fill("Ada L"), click(/place signature|put it on/i)) });
t("sign", "sideways.pdf", pdf(4, async (d, file) => { const v = await look(file, 1); const k = v.ink(.5, .05, 1, 1, blue); must(k.share > .0008, "signature is not where it was put"); must(v.ink(0, 0, .5, 1, blue).share < .0005, "signature is somewhere else"); }), { note: "sideways page", button: ".studio-export button", act: both(p => p.getByRole("button", { name: /^draw/i }).click(), drawOn(".signature-source-panel canvas"), click(/place signature|put it on/i)) });
t("annotate", "alpha.pdf", pdf(3, async (d, file) => { must(/look here/.test(d.pages[0].text), "note"); const v = await look(file, 1); must(v.ink(0, 0, 1, 1, (r, g, b) => r > 200 && b < 200 && g > 180).share > .003, "no highlight"); }), { act: fill(/note/i, "look here") });
const text = async p => p.locator(".object-inspector textarea").fill("STUDIOWORD");
t("studio", "alpha.pdf", pdf(3, d => must(/STUDIOWORD/.test(d.pages[0].text), "text missing")), { button: ".studio-export button", act: both(click(/^text/i), text) });
t("studio", "sideways.pdf", pdf(4, async (d, file) => { const v = await look(file, 1); must(v.ink(.25, .25, .9, .5, (r, g, b) => r > 200 && b < 200).share > .02, "highlight is not where it was put"); }), { note: "sideways page", button: ".studio-export button", act: click(/^highlight/i) });
t("edit-pdf", "alpha.pdf", pdf(3, d => must(/STUDIOWORD/.test(d.pages[0].text), "text missing")), { button: ".studio-export button", act: both(click(/^text/i), text) });
t("redact", "alpha.pdf", pdf(3, async (d, file) => { must(!/secret-1/.test(d.pages[0].text), "covered words are still in the file"); must(/secret-2/.test(d.pages[1].text), "other pages were flattened too"); const v = await look(file, 1); must(v.at(.45, .46)[0] < 30, "no black box"); }), { button: ".studio-export button", act: click(/^(redact|black out)/i) });
t("redact", "sideways.pdf", pdf(4, async (d, file) => { const v = await look(file, 1); must(v.h > v.w, "page turned over"); must(v.at(.45, .46)[0] < 30, "black box is in the wrong place"); }), { note: "sideways page", button: ".studio-export button", act: click(/^(redact|black out)/i) });
const noBars = { button: ".studio-export button", refuses: /nothing is marked yet/i, noFile: true };
t("redact", "alpha.pdf", null, { ...noBars, note: "no bars: no file" });
t("redact", "alpha.pdf", null, { ...noBars, note: "a white box is not a bar", act: click(/^box$/i) });
t("redact", "alpha.pdf", pdf(3, (d, file) => { const has = inside(file); must(has("secret-2"), "test is blind"); must(!has("secret-1") && !has("ALPHA PAGE 1"), "the covered page is still in the file"); }), { note: "the words are gone from the raw file too", button: ".studio-export button", act: click(/^(redact|black out)/i) });
t("protect", "alpha.pdf", async file => { must(/R = 6/.test(execFileSync("qpdf", ["--password=hunter22", "--show-encryption", file]).toString()), "not AES-256"); let shut = false; try { await open(file); } catch { shut = true; } must(shut, "opens without a password"); }, { button: ".security-export", act: async p => { const i = p.locator('input[type="password"]'); await i.nth(0).fill("hunter22"); await i.nth(1).fill("hunter22"); } });
t("unlock", "locked.pdf", pdf(3, d => must(/PAGE 1/.test(d.all), "text")), { button: ".security-export", act: async p => p.locator('input[type="password"]').first().fill("letmein") });
t("unlock", "locked.pdf", null, { note: "wrong password", button: ".security-export", refuses: /password/i, act: async p => p.locator('input[type="password"]').first().fill("nope") });
t("ocr", "scan.pdf", pdf(1, async (d) => { must(/stapler/i.test(d.all) && /4821/.test(d.all), "words not found"); const w = d.pages[0].items.find(i => /stapler/i.test(i.str)); must(w && Math.abs(w.transform[5] - 698) < 14, `the word sits at height ${w?.transform[5].toFixed(0)}, on the page it is at 698`); }));
const hindi = more => pdf(1, async (d, file) => { const all = d.all.normalize("NFC"); must(/भारत/.test(all) && /रसीद/.test(all) && /किराये/.test(all), `Hindi words not found. It read: ${all.replace(/\s+/g, " ").slice(0, 90)}`); const w = d.pages[0].items.find(i => /भारत/.test(i.str)); must(w && Math.abs(w.transform[5] - 698) < 16, `the word sits at height ${w?.transform[5].toFixed(0)}, on the page it is at 698`); must(inside(file)("GlyphLessFont"), "no font for the unseen words"); more?.(all); });
t("ocr", "scan-hindi.pdf", hindi(), { note: "Hindi", act: async p => p.getByLabel("Hindi").check({ force: true }) });
t("ocr", "scan-hindi.pdf", hindi(all => must(/thank/i.test(all), "the English line was not read")), { note: "Hindi and English on one page", act: async p => p.getByLabel("Both").check({ force: true }) });
t("compare", ["alpha.pdf", "alpha-changed.pdf"], async file => { const s = readFileSync(file, "utf8"); must(/EXTRA WORDS/.test(s) && /Page 2\D+Changed/i.test(s) && /Page 1\D+Same/i.test(s), "report"); });
/** Mended means mended: no complaint from qpdf at all, and Apple's own engine opens it too (Preview, Safari, iPhone). It is pickier than Chrome. */
const mended = (n, more) => async file => { try { execFileSync("qpdf", ["--check", file], { stdio: "pipe" }); } catch (e) { throw new Error("qpdf still complains: " + String(e.stderr).slice(0, 160)); } if (process.platform === "darwin") { const png = `${file}.apple.png`; rmSync(png, { force: true }); try { execFileSync("sips", ["-s", "format", "png", file, "--out", png], { stdio: "pipe" }); } catch { /* the missing picture says it */ } must(existsSync(png), "Apple's engine refuses the file"); } await pdf(n, more)(file); };
const kept = n => mended(n, d => must(d.pages.every((p, i) => p.text.includes(`KEPT PAGE ${i + 1}`)), "words missing"));
t("repair", "broken.pdf", mended(3));
for (const kind of ["old", "now"]) { t("repair", `cut-${kind}.pdf`, kept(4), { note: `cut off at the end, ${kind}` }); t("repair", `junk-first-${kind}.pdf`, kept(4), { note: `junk before the first line, ${kind}` }); t("repair", `bad-index-${kind}.pdf`, kept(4), { note: `startxref points nowhere, ${kind}` }); }
t("repair", "cut-half.pdf", mended(null, d => must(/KEPT PAGE 1/.test(d.all), "page 1 is gone")), { note: "cut off in the middle" });
t("repair", "one-left.pdf", mended(2), { note: "one page of two is empty", says: /1 page recovered[^]*nothing readable on it: 2/ });
t("repair", "gutted.pdf", null, { note: "nothing left on the pages", refuses: /no new file was made/ });
t("repair", "locked.pdf", null, { note: "locked, not broken", refuses: /locked with a password/ });
t("repair", "not-a-pdf.pdf", null, { note: "not a PDF at all", refuses: /nothing readable is left/i });
t("extract-images", "photos.pdf", async file => { const { names, z } = await zip(file); must(names.length >= 1, "none"); must((await loadImage(await z.file(names[0]).async("nodebuffer"))).width === 1600, "not full size"); });
t("remove-blank-pages", "blank.pdf", pdf(2, d => must(/final/.test(d.pages[1].text), "wrong page")), { act: async p => { await p.getByRole("button", { name: /find/i }).click(); await p.waitForTimeout(1500); } });

const browser = await chromium.launch({ channel: "chrome", headless: true }); const rows = []; const sent = [];
for (const [index, c] of T.entries()) {
  if (only.length && !only.includes(c.id)) continue;
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true }); const p = await context.newPage(); const errors = [], refused = []; let result = "pass", ms = 0;
  // Every request of the page and of its service worker. Anything that is not a plain GET to this site is written down.
  p.on("pageerror", e => errors.push(e.message)); p.on("console", m => { if (/Content[- ]Security[- ]Policy/i.test(m.text())) refused.push(m.text().replace(/\s+/g, " ").slice(0, 170)); }); context.on("request", r => { const host = new URL(r.url(), site); if (r.method() !== "GET" || (host.protocol.startsWith("http") && host.origin !== new URL(site).origin)) sent.push(`${c.id}: ${r.method()} ${r.url().slice(0, 110)}`); });
  try {
    await p.goto(`${site}/tools/${c.id}`, { waitUntil: "load" }); await p.waitForTimeout(500);
    if (c.use.length) { await p.locator('input[type="file"]').first().setInputFiles(c.use.map(f)); await p.waitForTimeout(c.id === "scan-to-pdf" ? 800 : 1300); }
    await c.act?.(p); const button = p.locator(c.button || ".export-button").first();
    const download = c.check ? p.waitForEvent("download", { timeout: 60000 }) : null; download?.catch(() => {}); const t0 = Date.now();
    if (c.refuses) { let saved = false; p.on("download", () => { saved = true; }); if (await button.count() && await button.isEnabled()) await button.click({ timeout: 5000 }); await p.waitForTimeout(3500); const s = (await p.locator('.feedback.error, [role="alert"]').allInnerTexts()).join(" "); must(c.refuses.test(s), `it should have said why not. It said: "${s.slice(0, 120)}"`); must(!saved && !await p.locator(".done").count(), "it said no and made a file anyway"); }
    else { await button.click({ timeout: 8000 });
      if (c.says) { await p.waitForTimeout(1500); must(c.says.test(await p.locator("body").innerText()), "did not say it"); }
      if (download) { const stop = p.locator(".feedback.error").first().waitFor({ timeout: 60000 }).then(async () => { throw new Error("the page said: " + (await p.locator(".feedback.error").first().innerText()).slice(0, 170)); }); stop.catch(() => {}); const d = await Promise.race([download, stop]); ms = Date.now() - t0; const file = path.join(out, `${String(index).padStart(2, "0")}-${d.suggestedFilename()}`); await d.saveAs(file); await c.check(file); } }
  } catch (e) { result = "FAIL: " + e.message.split("\n")[0].slice(0, 200); }
  if (errors.length && result === "pass") result = "pass, but the page threw: " + errors[0].slice(0, 100);
  if (refused.length && result === "pass") result = "pass, but the browser refused something the site's own rules forbid: " + refused[0]; // the Content-Security-Policy is part of the product
  rows.push({ tool: c.id, case: c.note || "", result, ms }); console.log(`${result.startsWith("pass") ? "ok  " : "FAIL"} ${c.id.padEnd(20)} ${(c.note || "").padEnd(46)} ${result === "pass" ? ms + " ms" : result}`);
  await context.close();
}
await browser.close();
const bad = rows.filter(r => r.result !== "pass"); const tools = new Set(rows.map(r => r.tool));
console.log(`\n${tools.size} tools, ${rows.length} runs, ${bad.length} failed runs in ${new Set(bad.map(r => r.tool)).size} tools`); console.log("requests that left the site or were not a plain GET:", sent.length ? [...new Set(sent)].join("\n  ") : "none");
writeFileSync(path.join(out, "results.json"), JSON.stringify({ rows, sent }, null, 1)); process.exit(bad.length || sent.length ? 1 : 0);
