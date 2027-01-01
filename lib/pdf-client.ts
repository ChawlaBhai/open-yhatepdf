import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFImage, PDFName, PDFPage, PDFRef, PDFStream, PDFString, TextRenderingMode, beginText, concatTransformationMatrix, degrees, endText, popGraphicsState, pushGraphicsState, rgb, setFontAndSize, setTextMatrix, setTextRenderingMode, showText } from "pdf-lib";
import { movePages } from "@/lib/pdf-forget";
import { drawAnswers, pressForm } from "@/lib/pdf-form";
import { Ink, onPageAsRead, turned } from "@/lib/pdf-ink";
import { READER, fetchReader } from "@/lib/engine";
import type { CompressLevel, ExportOptions, Made, PagePlanItem, PdfPageInfo, PlacedSignature, Say, StudioObject } from "@/lib/pdf-types";

/**
 * The PDF work itself. Everything here runs in the visitor's browser and returns a finished file; saving it is the page's job.
 * This module and its libraries are only fetched when a file shows up (see lib/engine.ts).
 */

// ---- names and small helpers ----
const stem = (name: string) => name.replace(/\.[^.]+$/, "").replace(/[^\p{L}\p{M}\p{N}._-]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 52) || "document";
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
type Named = { name: string };
export const outputName = (operation: string, files: Named[], detail = "", extension = "pdf") => `yhatepdf_${operation}__${files.slice(0, 2).map(file => stem(file.name)).join("-") || "document"}${detail ? `__${detail}` : ""}.${extension}`;
const blobOf = (bytes: Uint8Array, type = "application/pdf") => new Blob([new Uint8Array(bytes)], { type });
const madePdf = async (pdf: PDFDocument, operation: string, files: Named[], detail = "", said?: string): Promise<Made> => ({ blob: blobOf(await pdf.save()), name: outputName(operation, files, detail), said });
const pages = (n: number) => `${n} ${n === 1 ? "page" : "pages"}`;
const newZip = async () => new (await import("jszip")).default();
/** iPhones give back an empty canvas above this many pixels, without saying so. */
const MOST = 16.7e6, within = (width: number, height: number) => Math.min(1, Math.sqrt(MOST / (width * height)));
const canvasBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) => new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("This browser could not turn the page into a picture.")), type, quality));
const PICTURES = "Letters the built-in PDF fonts don't know were added as small pictures, so they look right but can't be selected.";

// ---- opening files ----
export class LockedError extends Error {}
let viewer: Promise<typeof import("pdfjs-dist")> | null = null;
let worker: import("pdfjs-dist").PDFWorker | null = null;
function pdfjs() { return viewer ??= import("pdfjs-dist").then(async library => { library.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs"; worker = new library.PDFWorker(); await worker.promise; return library; }).catch(cause => { viewer = worker = null; throw cause; }); }
/** One worker for the whole visit, so a file can still be opened after the connection is gone. The extra parts are for old Asian fonts and for scans saved as JPEG 2000 or JBIG2. */
const reading = () => ({ worker: worker!, useSystemFonts: true, cMapUrl: "/pdfjs/cmaps/", standardFontDataUrl: "/pdfjs/standard_fonts/", wasmUrl: "/pdfjs/wasm/", iccUrl: "/pdfjs/iccs/" });
async function view(file: File, password?: string) {
  if (!file.size) throw new Error(`${file.name} is empty: 0 bytes. The copy or download went wrong, so get it again.`);
  const library = await pdfjs(); const loading = library.getDocument({ data: new Uint8Array(await file.arrayBuffer()), ...reading(), password });
  try { return { library, pdf: await loading.promise, close: () => loading.destroy() }; }
  catch (cause) { await loading.destroy(); if (cause instanceof Error && cause.name === "PasswordException") throw new LockedError(`${file.name} is locked. Take the password off with Unlock PDF first, then come back.`); if (cause instanceof Error && cause.name === "InvalidPDFException") throw new Error(`${file.name} is damaged or isn't really a PDF. Repair PDF may be able to save it.`); throw cause; }
}
let qpdf: Promise<import("pdfstudio").PdfToolkit> | null = null;
export function toolkit() { return qpdf ??= import("pdfstudio").then(module => module.createPdfToolkit({ wasmUrl: "/wasm/qpdf.wasm" })).catch(cause => { qpdf = null; throw cause; }); }

const readable = new WeakMap<File, Promise<Uint8Array>>();
/** The file's bytes, ready to be edited. Files that open without a password are decrypted first, if their owner allows changes. */
function bytesFor(file: File) {
  let ready = readable.get(file);
  if (!ready) { ready = (async () => {
    const raw = new Uint8Array(await file.arrayBuffer()); let locked = false;
    try { locked = (await PDFDocument.load(raw, { ignoreEncryption: true, updateMetadata: false })).isEncrypted; } catch { return raw; }
    if (!locked) return raw;
    const { library, pdf, close } = await view(file);
    try { const allowed = await pdf.getPermissions(); if (allowed && !allowed.has(library.PermissionFlag.MODIFY_CONTENTS)) throw new LockedError(`${file.name} opens, but its owner locked it against changes. If you have the owner password, use Unlock PDF first.`); } finally { await close(); }
    return (await toolkit()).unlock(file, { password: "" });
  })(); readable.set(file, ready); ready.catch(() => readable.delete(file)); }
  return ready;
}
async function edit(file: File) {
  const bytes = await bytesFor(file);
  try { return await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false }); } catch { throw new Error(`${file.name} is damaged in a way this tool can't read. Try Repair PDF first.`); }
}
/** Throws a readable error if one of these files can't be changed. */
export async function checkEditable(files: File[]) { for (const file of files) await bytesFor(file); }

export async function appendPagePlan(files: File[], startIndex = 0): Promise<PagePlanItem[]> {
  const counts = await Promise.all(files.slice(startIndex).map(async file => { const { pdf, close } = await view(file); try { return pdf.numPages; } finally { await close(); } }));
  return counts.flatMap((count, i) => Array.from({ length: count }, (_, pageIndex) => ({ id: crypto.randomUUID(), fileIndex: startIndex + i, pageIndex, rotation: 0 })));
}

// ---- looking at pages ----
async function drawPage(page: import("pdfjs-dist").PDFPageProxy, scale: number, rotation?: number) {
  const { width, height } = page.getViewport({ scale }), viewport = page.getViewport({ scale: scale * within(width, height), rotation }); const canvas = document.createElement("canvas"); canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
  const context = canvas.getContext("2d", { alpha: false, willReadFrequently: true }); if (!context) throw new Error("This browser would not give us a canvas to draw the page on.");
  await page.render({ canvas, canvasContext: context, viewport, background: "white" }).promise; return canvas;
}
async function eachPage(file: File, indices: number[] | null, visit: (page: import("pdfjs-dist").PDFPageProxy, index: number) => Promise<void>) {
  const { pdf, close } = await view(file);
  try { for (const index of indices ?? Array.from({ length: pdf.numPages }, (_, i) => i)) { const page = await pdf.getPage(index + 1); await visit(page, index); page.cleanup(); } } finally { await close(); }
}
export async function createThumbnails(files: File[], startIndex: number, onPage: (info: PdfPageInfo) => void) {
  for (let fileIndex = startIndex; fileIndex < files.length; fileIndex++) await eachPage(files[fileIndex], null, async (page, pageIndex) => {
    const { width, height } = page.getViewport({ scale: 1 }); const canvas = await drawPage(page, Math.min(1.5, 320 / width, 460 / height)); onPage({ fileIndex, pageIndex, thumbnail: canvas.toDataURL("image/jpeg", .8), width, height });
  });
}
export async function renderFullPreview(file: File, pageIndex: number) { let url = ""; await eachPage(file, [pageIndex], async page => { url = (await drawPage(page, Math.min(2.5, 1100 / page.getViewport({ scale: 1 }).width))).toDataURL("image/jpeg", .9); }); return url; }
/** Start the viewer before the first file arrives. */
export const warmViewer = () => pdfjs();
/** One page as a canvas, for the front page of the site. */
export async function pageCanvas(file: File, pageIndex: number, width: number) { let result: HTMLCanvasElement | null = null; await eachPage(file, [pageIndex], async page => { result = await drawPage(page, width / page.getViewport({ scale: 1 }).width); }); return result! as HTMLCanvasElement; }

// ---- moving pages around ----
/** Fonts are only added to a file that turns out to need them. */
function once(pdf: PDFDocument) { let ink: Promise<Ink> | null = null; return () => ink ??= Ink.for(pdf); }
/** The same page once more, sharing its fonts and pictures instead of carrying them twice. */
function again(pdf: PDFDocument, page: PDFPage) { const node = page.node.clone(pdf.context); for (const name of ["Contents", "Annots"]) { const list = node.lookup(PDFName.of(name)); if (list instanceof PDFArray) node.set(PDFName.of(name), list.clone(pdf.context)); } return PDFPage.of(node, pdf.context.register(node), pdf); }
/** One untouched file keeps its bookmarks, links and form fields; anything rearranged is built fresh from the pages. */
async function assemble(files: File[], plan: PagePlanItem[], fresh = false) {
  if (!plan.length) throw new Error("There are no pages left to export.");
  const used = [...new Set(plan.map(item => item.fileIndex))]; const sources = new Map<number, PDFDocument>(); for (const index of used) { if (!files[index]) throw new Error("A file is missing. Please load it again."); sources.set(index, await edit(files[index])); }
  const only = used.length === 1 ? sources.get(used[0])! : null;
  if (!fresh && only && only.getPageCount() === plan.length && plan.every((item, i) => item.pageIndex === i)) { plan.forEach((item, i) => { if (item.rotation) { const page = only.getPage(i); page.setRotation(degrees((page.getRotation().angle + item.rotation) % 360)); } }); return only; }
  for (const source of sources.values()) await drawAnswers(source, once(source));
  const output = await PDFDocument.create(); const copies = new Map<string, Awaited<ReturnType<PDFDocument["copyPages"]>>[number]>();
  for (const [index, source] of sources) { const wanted = [...new Set(plan.filter(item => item.fileIndex === index).map(item => item.pageIndex))]; if (wanted.some(p => p >= source.getPageCount())) throw new Error("A page is no longer there. Please load the file again."); (await movePages(output, source, wanted)).forEach((page, i) => copies.set(`${index}:${wanted[i]}`, page)); }
  const seen = new Set<string>();
  for (const item of plan) { const id = `${item.fileIndex}:${item.pageIndex}`, angle = sources.get(item.fileIndex)!.getPage(item.pageIndex).getRotation().angle; let page = copies.get(id)!; if (seen.has(id)) page = again(output, page); seen.add(id); page.setRotation(degrees((angle + item.rotation) % 360)); output.addPage(page); }
  return output;
}
export async function exportPagePlan(files: File[], plan: PagePlanItem[], operation: string) { return madePdf(await assemble(files, plan), operation, files, pages(plan.length).replace(" ", "-")); }
export async function exportSplit(files: File[], plan: PagePlanItem[], separate: boolean): Promise<Made> {
  if (!plan.length) throw new Error("Pick at least one page.");
  if (!separate) return exportPagePlan(files, plan, "split");
  const zip = await newZip(), width = String(plan.length).length;
  for (const [i, item] of plan.entries()) zip.file(outputName("split", [files[item.fileIndex]], `part-${String(i + 1).padStart(width, "0")}__source-page-${item.pageIndex + 1}`), await (await assemble(files, [item], true)).save());
  return { blob: await zip.generateAsync({ type: "blob" }), name: outputName("split", files, `${plan.length}-individual-pages`, "zip"), said: `${plan.length} separate PDFs, in one ZIP.` };
}

// ---- drawing on pages ----
export async function exportAdjusted(files: File[], plan: PagePlanItem[], operation: "crop" | "resize" | "page-numbers" | "watermark" | "headers-footers" | "flatten", options: ExportOptions): Promise<Made> {
  const pdf = await assemble(files, plan), all = pdf.getPages(), targets = new Set(options.selectedIds ?? plan.map(item => item.id)); const mine = (index: number) => targets.has(plan[index].id); let said: string | undefined;
  if (operation === "flatten") { await drawAnswers(pdf, once(pdf)); const n = pressForm(pdf); return madePdf(pdf, "flattened", files, "", n ? `${n} form ${n === 1 ? "field is" : "fields are"} now plain ink on the page.` : "There were no form fields in it. Nothing needed flattening."); }
  if (operation === "resize") return resize(files, plan, pdf, options.paper ?? "A4", mine);
  if (operation === "crop") {
    const margin = Number(options.margin ?? 18);
    all.forEach((page, i) => { if (!mine(i)) return; const box = page.getCropBox(); if (margin * 2 >= Math.min(box.width, box.height)) throw new Error("That trim is bigger than the page."); page.setCropBox(box.x + margin, box.y + margin, box.width - margin * 2, box.height - margin * 2); });
    said = "The edges are hidden, not deleted: someone with a PDF editor could bring them back. Use Redact for secrets.";
  } else {
    const ink = await Ink.for(pdf, "regular", "bold"), words = options.text?.trim() ?? "", foot = options.secondaryText?.trim() ?? ""; if (operation === "watermark" && !words) throw new Error("Type the watermark first."); if (operation === "headers-footers" && !words && !foot) throw new Error("Type a header or a footer first.");
    const grey = rgb(.2, .2, .2);
    for (const [i, page] of all.entries()) if (mine(i)) await onPageAsRead(page, async (width, height) => {
      const centred = (text: string, y: number) => { const size = clamp(10 * (width - 24) / ink.width(text, 10), 4, 10); return ink.text(page, text, { x: Math.max(12, (width - ink.width(text, size)) / 2), y, size, color: grey }); };
      if (operation === "page-numbers") await centred(`${i + 1} / ${all.length}`, options.position === "top" ? height - 24 : 18);
      else if (operation === "headers-footers") { if (words) await centred(words, height - 22); if (foot) await centred(foot, 18); }
      else { const span = Math.hypot(width, height) * .62, size = clamp(100 * span / ink.width(words, 100, "bold"), 14, 96); await turned(page, width / 2, height / 2, -Math.atan2(height, width) * 180 / Math.PI, () => ink.text(page, words, { x: -ink.width(words, size, "bold") / 2, y: -size * .35, size, style: "bold", color: rgb(.4, .4, .4), opacity: options.opacity ?? .3 })); }
    });
    if (ink.drew) said = PICTURES;
  }
  return madePdf(pdf, operation, files, pages(all.length).replace(" ", "-"), said);
}
async function resize(files: File[], plan: PagePlanItem[], pdf: PDFDocument, paper: "A4" | "Letter" | "A5", mine: (index: number) => boolean) {
  const [short, long] = paper === "Letter" ? [612, 792] : paper === "A5" ? [420, 595] : [595, 842], rest = plan.filter((_, i) => !mine(i)); const output = rest.length ? await assemble(files, rest, true) : await PDFDocument.create();
  for (const [i, page] of pdf.getPages().entries()) {
    if (!mine(i)) continue;
    const box = page.getCropBox(), turn = ((page.getRotation().angle % 360) + 360) % 360, side = turn === 90 || turn === 270, w = side ? box.height : box.width, h = side ? box.width : box.height; const [W, H] = w > h ? [long, short] : [short, long], scale = Math.min(W / w, H / h);
    const embedded = await output.embedPage(page, { left: box.x, bottom: box.y, right: box.x + box.width, top: box.y + box.height }); const target = output.insertPage(i, [W, H]); const straight: [number, number, number, number, number, number] = turn === 90 ? [0, -1, 1, 0, 0, box.width] : turn === 180 ? [-1, 0, 0, -1, box.width, box.height] : turn === 270 ? [0, 1, -1, 0, box.height, 0] : [1, 0, 0, 1, 0, 0];
    target.pushOperators(pushGraphicsState(), concatTransformationMatrix(scale, 0, 0, scale, (W - w * scale) / 2, (H - h * scale) / 2), concatTransformationMatrix(...straight)); target.drawPage(embedded, { x: 0, y: 0, width: box.width, height: box.height }); target.pushOperators(popGraphicsState());
  }
  return madePdf(output, "resized", files, paper, "Wide pages were put on wide paper. Links and form fields don't survive resizing.");
}
const hexRgb = (value = "#111111") => { const v = value.replace("#", "").padEnd(6, "0").slice(0, 6); return rgb(parseInt(v.slice(0, 2), 16) / 255, parseInt(v.slice(2, 4), 16) / 255, parseInt(v.slice(4, 6), 16) / 255); };
const embedAny = (pdf: PDFDocument, image: string) => image.startsWith("data:image/jpeg") ? pdf.embedJpg(image) : pdf.embedPng(image);

export async function exportPlacedSignatures(files: File[], plan: PagePlanItem[], placements: PlacedSignature[]) {
  if (!placements.length) throw new Error("Put at least one signature on a page first.");
  const pdf = await assemble(files, plan), images = new Map<string, PDFImage>();
  for (const mark of placements) {
    const index = plan.findIndex(item => item.id === mark.pageId); if (index < 0) continue; const page = pdf.getPage(index); let image = images.get(mark.image); if (!image) { image = await embedAny(pdf, mark.image); images.set(mark.image, image); }
    await onPageAsRead(page, (w, h) => { const width = Math.max(12, w * mark.width / 100), height = width * image.height / image.width; return turned(page, w * mark.x / 100 + width / 2, h - h * mark.top / 100 - height / 2, mark.rotation, () => page.drawImage(image, { x: -width / 2, y: -height / 2, width, height, opacity: mark.opacity })); });
  }
  const on = new Set(placements.map(item => item.pageId)).size;
  return madePdf(pdf, "signed", files, `${placements.length}-signatures__${on}-pages`, "Signed. It's ink on the page, not a certificate, so check that whoever asked for it is fine with that.");
}
export async function exportAnnotation(files: File[], plan: PagePlanItem[], selectedIds: string[], note: { text: string; x: number; top: number; highlight: boolean }) {
  if (!selectedIds.length) throw new Error("Pick at least one page."); if (!note.text.trim() && !note.highlight) throw new Error("Type a note or turn the highlight on.");
  const pdf = await assemble(files, plan), ink = await Ink.for(pdf), targets = new Set(selectedIds), size = 11;
  for (const [i, page] of pdf.getPages().entries()) if (targets.has(plan[i].id)) await onPageAsRead(page, async (w, h) => {
    const x = clamp(w * note.x / 100, 8, w - 60), max = Math.min(260, w - x - 12), lines = note.text.trim() ? ink.wrap(note.text.trim(), size, max - 12) : [], width = lines.length ? Math.max(40, ...lines.map(l => ink.width(l, size))) + 12 : Math.min(160, max), height = Math.max(1, lines.length) * size * 1.3 + 8, y = clamp(h - h * note.top / 100 - height, 6, h - height - 6);
    if (note.highlight) page.drawRectangle({ x, y, width, height, color: rgb(1, .86, .1), opacity: lines.length ? .55 : .38 });
    for (const [n, line] of lines.entries()) await ink.text(page, line, { x: x + 6, y: y + height - 4 - size * (1 + n * 1.3), size, color: rgb(.1, .14, .3) });
  });
  return madePdf(pdf, "annotated", files, `${selectedIds.length}-pages`, ink.drew ? PICTURES : undefined);
}
export async function exportStudio(files: File[], plan: PagePlanItem[], objects: StudioObject[], operation = "studio") {
  if (!plan.length) throw new Error("Keep at least one page.");
  const touches = (o: StudioObject) => o.x < 100 && o.top < 100 && o.x + o.width > 0 && o.top + o.height > 0; // a bar pushed off the paper hides nothing
  const blackout = plan.map(item => objects.filter(o => o.type === "redaction" && touches(o) && (o.pageId === item.id || o.allPages))); const secret = blackout.some(b => b.length); let pdf: PDFDocument;
  if (operation === "redacted" && !secret) throw new Error("Nothing is marked yet, so no file was made. Press Black out, drag the bar over the words that have to go, then burn it in.");
  if (!secret) pdf = await assemble(files, plan);
  else { // a page with something blacked out becomes a picture of itself, and the original never goes into the new file
    const clean = plan.filter((_, i) => !blackout[i].length); pdf = clean.length ? await assemble(files, clean, true) : await PDFDocument.create();
    for (const [i, item] of plan.entries()) {
      if (!blackout[i].length) continue;
      await checkEditable([files[item.fileIndex]]);
      await eachPage(files[item.fileIndex], [item.pageIndex], async source => { const { width, height } = source.getViewport({ scale: 1 }), canvas = await drawPage(source, Math.min(2.6, 4000 / Math.max(width, height))), c = canvas.getContext("2d")!; c.fillStyle = "#000"; for (const o of blackout[i]) { c.save(); c.translate(canvas.width * (o.x + o.width / 2) / 100, canvas.height * (o.top + o.height / 2) / 100); c.rotate(o.rotation * Math.PI / 180); c.fillRect(-canvas.width * o.width / 200, -canvas.height * o.height / 200, canvas.width * o.width / 100, canvas.height * o.height / 100); c.restore(); } const page = pdf.insertPage(i, [width, height]); page.drawImage(await pdf.embedJpg(await (await canvasBlob(canvas, "image/jpeg", .9)).arrayBuffer()), { x: 0, y: 0, width, height }); page.setRotation(degrees(item.rotation)); });
    }
  }
  const ink = await Ink.for(pdf, "regular", "signature", "bold"), images = new Map<string, PDFImage>();
  for (const [i, item] of plan.entries()) {
    const page = pdf.getPage(i), mine = objects.filter(o => o.type !== "redaction" && (o.pageId === item.id || o.allPages)); if (!mine.length) continue;
    // Marks are placed on the page before it is turned in the Studio, so they turn with it.
    const final = page.getRotation().angle; page.setRotation(degrees((final - item.rotation + 360) % 360));
    await onPageAsRead(page, async (w, h) => { for (const o of mine) {
      const width = Math.max(4, w * o.width / 100), height = Math.max(4, h * o.height / 100);
      await turned(page, w * o.x / 100 + width / 2, h - h * o.top / 100 - height / 2, o.rotation, async () => {
        if (o.image) { let image = images.get(o.image); if (!image) { image = await embedAny(pdf, o.image); images.set(o.image, image); } const fit = Math.min(width / image.width, height / image.height), a = image.width * fit, b = image.height * fit; page.drawImage(image, { x: -a / 2, y: -b / 2, width: a, height: b, opacity: o.opacity }); }
        else if (o.type === "highlight" || o.type === "shape") page.drawRectangle({ x: -width / 2, y: -height / 2, width, height, color: hexRgb(o.color), opacity: o.opacity, borderColor: o.type === "shape" ? hexRgb("#111111") : undefined, borderWidth: o.type === "shape" ? 1 : 0, borderOpacity: o.opacity });
        else { const text = (o.text || (o.type === "watermark" ? "DRAFT" : "")).replace(/\{\{page\}\}/g, String(i + 1)).replace(/\{\{pages\}\}/g, String(plan.length)), size = clamp(o.fontSize ?? 18, 5, 200), style = o.type === "signature" ? "signature" : o.type === "watermark" ? "bold" : "regular"; for (const [n, line] of ink.wrap(text, size, width, style).entries()) await ink.text(page, line, { x: -width / 2, y: height / 2 - size * (.95 + n * 1.2), size, style, color: hexRgb(o.color), opacity: o.opacity }); }
      });
    } });
    page.setRotation(degrees(final));
  }
  const n = blackout.filter(b => b.length).length; return madePdf(pdf, operation, files, `${plan.length}-pages__${objects.length}-edits`, n ? `${pages(n)} with black bars ${n === 1 ? "is" : "are"} now a picture. The words under the bars are gone from the file.` : ink.drew ? PICTURES : undefined);
}

// ---- metadata ----
export async function readMetadata(file: File) {
  const { pdf, close } = await view(file);
  try {
    const { info, metadata } = await pdf.getMetadata() as { info: Record<string, unknown>; metadata: unknown }; const { width, height } = (await pdf.getPage(1)).getViewport({ scale: 1 }); const when = (v: unknown) => { const m = /^D:(\d{4})(\d\d)?(\d\d)?(\d\d)?(\d\d)?/.exec(String(v ?? "")); return m ? `${m[1]}-${m[2] ?? "01"}-${m[3] ?? "01"}${m[4] ? ` ${m[4]}:${m[5] ?? "00"}` : ""}` : ""; };
    return ([["Title", info.Title], ["Author", info.Author], ["Subject", info.Subject], ["Keywords", info.Keywords], ["Made with", info.Creator], ["Written by", info.Producer], ["Created", when(info.CreationDate)], ["Last changed", when(info.ModDate)], ["PDF version", info.PDFFormatVersion], ["Pages", pdf.numPages], ["First page", `${Math.round(width * .3528)} x ${Math.round(height * .3528)} mm`], ["Encrypted", info.EncryptFilterName ? "Yes" : "No"], ["Fillable form", info.IsAcroFormPresent ? "Yes" : "No"], ["Extra XMP record", metadata ? "Yes" : "No"]] as [string, unknown][]).map(([k, v]) => [k, String(v ?? "").trim() || "Not set"] as const);
  } finally { await close(); }
}
export async function removeMetadata(file: File) {
  const pdf = await edit(file), { context } = pdf; let found = 0; const drop = (dict: PDFDict, key: string) => { const id = PDFName.of(key), value = dict.get(id); if (!value) return; dict.delete(id); if (value instanceof PDFRef) context.delete(value); found++; };
  const info = context.trailerInfo.Info; if (info instanceof PDFRef) { context.delete(info); found++; } context.trailerInfo.Info = undefined; context.trailerInfo.ID = undefined;
  const people = new Set(["Text", "FreeText", "Highlight", "Underline", "StrikeOut", "Squiggly", "Ink", "Stamp", "Square", "Circle", "Line", "Popup", "Caret", "Polygon", "PolyLine", "FileAttachment"]);
  for (const [, object] of context.enumerateIndirectObjects()) { const dict = object instanceof PDFDict ? object : object instanceof PDFStream ? object.dict : null; if (!dict) continue; drop(dict, "Metadata"); drop(dict, "PieceInfo"); drop(dict, "LastModified"); const kind = dict.get(PDFName.of("Subtype")); if (kind instanceof PDFName && people.has(kind.decodeText())) for (const key of ["T", "CreationDate", "M"]) drop(dict, key); }
  return madePdf(pdf, "remove-metadata", [file], pages(pdf.getPageCount()).replace(" ", "-"), found ? "Author, title, dates, program names and the names on comments are gone. Pictures inside the file were not opened." : "There was nothing to remove. It was already anonymous.");
}

// ---- turning pages into pictures ----
export async function exportImages(file: File, indices: number[], format: "jpeg" | "png" | "webp", scale = 2, forceZip = false, say?: Say): Promise<Made> {
  if (!indices.length) throw new Error("Pick at least one page."); const mime = `image/${format}`, extension = format === "jpeg" ? "jpg" : format, blobs: [number, Blob][] = [];
  await eachPage(file, indices, async (page, index) => { say?.(`Drawing page ${blobs.length + 1} of ${indices.length}`); const { width, height } = page.getViewport({ scale: 1 }); const blob = await canvasBlob(await drawPage(page, Math.min(scale, 8000 / Math.max(width, height))), mime, .9); if (blob.type !== mime) throw new Error(`This browser can't write ${format.toUpperCase()} files. JPG and PNG will work.`); blobs.push([index + 1, blob]); });
  if (blobs.length === 1 && !forceZip) return { blob: blobs[0][1], name: outputName("page", [file], String(blobs[0][0]), extension) };
  const zip = await newZip(), pad = String(blobs.length).length; for (const [i, [page, blob]] of blobs.entries()) zip.file(outputName("page", [file], `image-${String(i + 1).padStart(pad, "0")}__source-page-${page}`, extension), await blob.arrayBuffer());
  return { blob: await zip.generateAsync({ type: "blob" }), name: outputName("pages", [file], `${blobs.length}-${extension}`, "zip"), said: `${blobs.length} ${extension.toUpperCase()} pictures, in one ZIP.` };
}
async function pictured(file: File, pdf: PDFDocument, indices: Set<number>, change: "grayscale" | "invert" | "plain", scale: number, quality: number, say?: Say) {
  let done = 0; const output = await PDFDocument.create(); const kept = await movePages(output, pdf, pdf.getPageIndices().filter(i => !indices.has(i)));
  await eachPage(file, null, async (page, index) => {
    if (!indices.has(index)) { output.addPage(kept.shift()!); return; } say?.(`Page ${++done} of ${indices.size}`);
    const { width, height } = page.getViewport({ scale: 1 }), canvas = await drawPage(page, scale), c = canvas.getContext("2d")!;
    if (change !== "plain") { const image = c.getImageData(0, 0, canvas.width, canvas.height), d = image.data; for (let i = 0; i < d.length; i += 4) { if (change === "grayscale") d[i] = d[i + 1] = d[i + 2] = Math.round(d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114); else { d[i] = 255 - d[i]; d[i + 1] = 255 - d[i + 1]; d[i + 2] = 255 - d[i + 2]; } } c.putImageData(image, 0, 0); }
    const picture = await output.embedJpg(await (await canvasBlob(canvas, "image/jpeg", quality)).arrayBuffer()); output.addPage([width, height]).drawImage(picture, { x: 0, y: 0, width, height });
  }); return output;
}
export async function exportRasterPdf(file: File, indices: number[], mode: "grayscale" | "invert", say?: Say) { if (!indices.length) throw new Error("Pick at least one page."); return madePdf(await pictured(file, await edit(file), new Set(indices), mode, 2, .85, say), mode, [file], `${indices.length}-pages`, `${pages(indices.length)} changed. Those pages are pictures now, so their text can't be selected.`); }
export async function compressPdf(file: File, level: CompressLevel, say?: Say): Promise<Made & { before: number; after: number }> {
  const original = new Uint8Array(await file.arrayBuffer()); let best = original, how = "";
  const attempt = (bytes: Uint8Array, method: string) => { if (bytes.length < best.length * .995) { best = new Uint8Array(bytes); how = method; } };
  const pdf = await edit(file); say?.("Repacking"); attempt(await pdf.save(), "Repacked. Nothing in it was changed.");
  if (level === "pictures") attempt(await (await pictured(file, pdf, new Set(pdf.getPageIndices()), "plain", 1.4, .55, say)).save(), "Every page is a picture now. The text can't be selected any more.");
  else { const { shrinkPictures } = await import("@/lib/pdf-compress"); const [longest, quality] = { gentle: [2400, .82], normal: [1500, .66], hard: [1000, .45] }[level] as [number, number]; const n = await shrinkPictures(pdf, longest, quality, say); if (n) attempt(await pdf.save(), `Squashed ${n} ${n === 1 ? "picture" : "pictures"}. Text, links and forms were left alone.`); }
  const saved = Math.round((1 - best.length / original.length) * 100);
  return { blob: blobOf(best), name: outputName(saved ? "compressed" : "optimized", [file], saved ? `${saved}-percent-smaller` : "no-size-gain"), said: how || "It won't go any smaller at this setting, so you get the original back, byte for byte.", before: original.length, after: best.length };
}

// ---- reading words ----
type Line = { text: string; size: number; x: number; right: number; y: number };
async function linesOf(page: import("pdfjs-dist").PDFPageProxy) {
  const lines: Line[] = []; let line: Line | null = null;
  for (const item of (await page.getTextContent()).items) { if (!("str" in item)) continue; const size = Math.hypot(item.transform[2], item.transform[3]) || item.height, x = item.transform[4], y = item.transform[5]; if (line && Math.abs(line.y - y) > size * .6 && item.str.trim()) { lines.push(line); line = null; } if (item.str) { if (!line) line = { text: "", size, x, right: x, y }; line.text += item.str; line.size = Math.max(line.size, item.str.trim() ? size : 0); line.right = x + item.width; } if (item.hasEOL && line) { lines.push(line); line = null; } }
  if (line) lines.push(line); return lines.map(l => ({ ...l, text: l.text.replace(/[ \u00a0]+/g, " ").trim() })).filter(l => l.text);
}
/** Lines that ran to the right edge belong to the same paragraph as the next one. */
function paragraphs(lines: Line[]) {
  const edge = Math.max(0, ...lines.map(l => l.right)), sizes = lines.map(l => l.size).sort((a, b) => a - b), body = sizes[sizes.length >> 1] || 11; const out: { text: string; heading: boolean }[] = []; let last: Line | null = null;
  for (const l of lines) { const joins = last && Math.abs(last.size - l.size) < 1 && last.right > edge * .86 && last.y - l.y > 0 && last.y - l.y < l.size * 1.9 && !/^[\u2022\-*\d]+[.)]?\s/.test(l.text); if (joins) { const p = out.at(-1)!; p.text = /[a-z]-$/.test(p.text) && /^[a-z]/.test(l.text) ? p.text.slice(0, -1) + l.text : `${p.text} ${l.text}`; } else out.push({ text: l.text, heading: l.size > body * 1.25 && l.text.length < 120 }); last = l; }
  return out;
}
export async function readParagraphs(file: File, indices: number[]) { const all: { page: number; parts: { text: string; heading: boolean }[] }[] = []; await eachPage(file, indices, async (page, index) => { all.push({ page: index + 1, parts: paragraphs(await linesOf(page)) }); }); return all; }
/** Hindi and its neighbours join letters, and most PDFs do not note down what the joined shapes stand for. No reader can get those back. */
export const JOINED = /[\u0600-\u06ff\u0900-\u0dff]/, LOSSY = "Joined letters, as in Hindi, are often missing from a PDF's text, so read it through.";
export const NO_TEXT = "There is no selectable text in these pages, so they are probably scans. Run them through Searchable PDF first.";
export async function extractText(file: File, markdown: boolean, indices: number[]): Promise<Made> {
  if (!indices.length) throw new Error("Pick at least one page."); let content = "";
  if (markdown) { const all = await readParagraphs(file, indices); if (!all.some(p => p.parts.length)) throw new Error(NO_TEXT); content = all.map(p => `## Page ${p.page}\n\n${p.parts.map(x => x.heading ? `### ${x.text}` : x.text.replace(/^[\u2022\u25cf\u25aa]\s*/, "- ")).join("\n\n")}`).join("\n\n---\n\n") + "\n"; }
  else { const all: string[] = []; await eachPage(file, indices, async page => { all.push((await linesOf(page)).map(l => l.text).join("\n")); }); if (!all.some(Boolean)) throw new Error(NO_TEXT); content = all.join("\n\n\f\n") + "\n"; }
  return { blob: new Blob([content], { type: "text/plain;charset=utf-8" }), name: outputName(markdown ? "markdown" : "text", [file], `${indices.length}-pages`, markdown ? "md" : "txt"), said: `${content.split(/\s+/).filter(Boolean).length.toLocaleString("en")} words, line by line.${JOINED.test(content) ? ` ${LOSSY}` : ""}` };
}
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export async function exportHtml(file: File, indices: number[]): Promise<Made> {
  if (!indices.length) throw new Error("Pick at least one page."); const all = await readParagraphs(file, indices); if (!all.some(p => p.parts.length)) throw new Error(NO_TEXT);
  const sections = all.map(p => `<section aria-label="Page ${p.page}">\n${p.parts.map(x => x.heading ? `<h2>${escapeHtml(x.text)}</h2>` : `<p>${escapeHtml(x.text)}</p>`).join("\n")}\n</section>`).join("\n<hr>\n");
  const html = `<!doctype html>\n<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(file.name)}</title><style>body{font:17px/1.6 system-ui,sans-serif;max-width:720px;margin:3rem auto;padding:0 1rem;color:#111}hr{border:0;border-top:1px solid #ccc;margin:2rem 0}</style></head><body>\n${sections}\n</body></html>\n`;
  return { blob: new Blob([html], { type: "text/html;charset=utf-8" }), name: outputName("html", [file], `${indices.length}-pages`, "html"), said: JOINED.test(sections) ? LOSSY : undefined };
}
export async function readTextRows(file: File, indices: number[]) {
  const result: string[][][] = [];
  await eachPage(file, indices, async page => { const cells = (await page.getTextContent()).items.flatMap(item => "str" in item && item.str.trim() ? [{ text: item.str.trim(), x: item.transform[4] as number, y: item.transform[5] as number }] : []).sort((a, b) => b.y - a.y || a.x - b.x); const lines: { y: number; cells: { x: number; text: string }[] }[] = []; for (const cell of cells) { let line = lines.find(row => Math.abs(row.y - cell.y) < 3); if (!line) { line = { y: cell.y, cells: [] }; lines.push(line); } line.cells.push(cell); } result.push(lines.map(line => line.cells.sort((a, b) => a.x - b.x).map(cell => cell.text))); });
  return result;
}
export async function renderPageImages(file: File, indices: number[], scale = 1.25) { const images: { page: number; data: string; width: number; height: number }[] = []; await eachPage(file, indices, async (page, index) => { const { width, height } = page.getViewport({ scale: 1 }); images.push({ page: index + 1, data: (await drawPage(page, scale)).toDataURL("image/jpeg", .9), width, height }); }); return images; }

/**
 * A font for words nobody sees. The fonts built into a PDF only know Latin letters, so the words read from a Hindi scan
 * need one that can name any letter. This is the one Tesseract itself uses for the job: 572 bytes, no shapes in it at all
 * (Apache 2.0). Every letter is half an em wide, and the file says which Unicode letter each code stands for, so search and copy work.
 */
const NO_SHAPES = "AAEAAAAKAIAAAwAgT1MvMlbeyJQAAAEoAAAAYGNtYXAACgA0AAABkAAAAB5nbHlmFSJBJAAAAbgAAAAYaGVhZAt48WUAAACsAAAANmhoZWEMAgQCAAAA5AAAACRobXR4BAAAAAAAAYgAAAAIbG9jYQAMAAAAAAGwAAAABm1heHAABAAFAAABCAAAACBuYW1l8usW2gAAAdAAAABLcG9zdAABAAEAAAIcAAAAIAABAAAAAQAAsJRxEF8PPPUEBwgAAAAAAM+a/G4AAAAA1MOn8gAAAAAEAAgAAAAAEAACAAAAAAAAAAEAAAgA//8AAAQAAAAAAAQAAAEAAAAAAAAAAAAAAAAAAAACAAEAAAACAAQAAQAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAwAAAZAABQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUAAQABAAAAAAAAAAAAAAAAAAAAAAAAAAAAR09PRwBAAAAAAAAB//8AAAABAAGAAAAAAAAAAAAAAAAAAAABAAAAAAAABAAAAAAAAAIAAQAAAAAAFAADAAAAAAAUAAYACgAAAAAAAAAAAAAAAAAMAAAAAQAAAAAEAAgAAAMAADEhESEEAPwACAAAAAADACoAAAADAAAABQAWAAAAAQAAAAAABQALABYAAwABBAkABQAWAAAAVgBlAHIAcwBpAG8AbgAgADEALgAwVmVyc2lvbiAxLjAAAAEAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAA=";
function unseenFont(pdf: PDFDocument) {
  const c = pdf.context, map = new Uint8Array(131072); for (let i = 1; i < map.length; i += 2) map[i] = 1;
  const file = c.register(c.flateStream(Uint8Array.from(atob(NO_SHAPES), ch => ch.charCodeAt(0)), { Length1: 572 }));
  const about = c.register(c.obj({ Type: "FontDescriptor", FontName: "GlyphLessFont", Flags: 5, FontBBox: [0, 0, 500, 1000], ItalicAngle: 0, Ascent: 1000, Descent: -1, CapHeight: 1000, StemV: 80, FontFile2: file }));
  const inner = c.register(c.obj({ Type: "Font", Subtype: "CIDFontType2", BaseFont: "GlyphLessFont", CIDSystemInfo: { Registry: PDFString.of("Adobe"), Ordering: PDFString.of("Identity"), Supplement: 0 }, FontDescriptor: about, DW: 500, CIDToGIDMap: c.register(c.flateStream(map)) }));
  const letters = c.register(c.flateStream("/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n1 beginbfrange\n<0000> <FFFF> <0000>\nendbfrange\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend\n"));
  return c.register(c.obj({ Type: "Font", Subtype: "Type0", BaseFont: "GlyphLessFont", Encoding: "Identity-H", DescendantFonts: [inner], ToUnicode: letters }));
}
const hex16 = (text: string) => PDFHexString.of([...text].map(ch => ch.charCodeAt(0).toString(16).padStart(4, "0")).join(""));
/** The languages the scan reader knows. Each is one file in public/tesseract, fetched from this site the first time it is chosen. */
export const READS: Record<string, string> = { eng: "English", hin: "Hindi" };

export async function ocrPdf(file: File, indices: number[], say?: Say, languages: string[] = ["eng"]) {
  if (!indices.length) throw new Error("Pick at least one page."); const pdf = await edit(file), ink = await pdf.embedFont("Helvetica"); let unseen: PDFRef | null = null; say?.(`Fetching the reading glasses (about ${languages.includes("hin") ? 8 : 7} MB, once)`);
  await fetchReader(languages); // if a part is missing and there is no connection, this says so. The reader itself would wait forever.
  const { createWorker, OEM } = await import("tesseract.js"); let at = 0, words = 0;
  const worker = await createWorker(languages, OEM.LSTM_ONLY, { ...READER, gzip: true, workerBlobURL: false, cacheMethod: "none", logger: m => { if (m.status === "recognizing text") say?.(`Reading page ${at} of ${indices.length}: ${Math.round(m.progress * 100)}%`); } });
  try {
    await eachPage(file, indices, async (source, index) => {
      at++; const natural = source.getViewport({ scale: 1 }), scale = clamp(2200 / Math.max(natural.width, natural.height), 1, 4), canvas = await drawPage(source, scale); const { data } = await worker.recognize(canvas, {}, { text: false, blocks: true });
      const page = pdf.getPage(index), key = page.node.newFontDictionary("Read", ink.ref); let other: PDFName | null = null;
      await onPageAsRead(page, (_, height) => { for (const line of (data.blocks ?? []).flatMap(b => b.paragraphs.flatMap(p => p.lines))) { const size = clamp((line.bbox.y1 - line.bbox.y0) / scale * .8, 3, 200); for (const word of line.words) {
        // Letters outside the first Unicode plane (emoji, mostly) and control signs have no business in a scan's text. The two joiners Hindi uses stay.
        const text = word.text.replace(/[^\P{C}\u200c\u200d]|[\u{10000}-\u{10ffff}]/gu, "").trim(); if (!text) continue; words++; const plain = !/[^\x20-\x7e]/.test(text);
        if (!plain) other ??= page.node.newFontDictionary("Unseen", unseen ??= unseenFont(pdf));
        const wide = (word.bbox.x1 - word.bbox.x0) / scale, natural = plain ? ink.widthOfTextAtSize(text, size) : text.length * size / 2, stretch = clamp(wide / natural, .2, 5), base = line.baseline ? line.baseline.y0 + (line.baseline.y1 - line.baseline.y0) * ((word.bbox.x0 - line.baseline.x0) / Math.max(1, line.baseline.x1 - line.baseline.x0)) : word.bbox.y1;
        page.pushOperators(beginText(), setTextRenderingMode(TextRenderingMode.Invisible), setFontAndSize(plain ? key : other!, size), setTextMatrix(stretch, 0, 0, 1, word.bbox.x0 / scale, height - base / scale), showText(plain ? ink.encodeText(`${text} `) : hex16(`${text} `)), endText()); } } });
    });
  } finally { await worker.terminate(); }
  const named = languages.map(code => READS[code] ?? code).join(" or ");
  return madePdf(pdf, "searchable", [file], `${indices.length}-ocr-pages`, words ? `Found ${words.toLocaleString("en")} words and laid them, invisible, over the picture. You can search and copy them now.` : `Looked hard, found no ${named} words. The file is unchanged otherwise.`);
}

// ---- pictures inside ----
export async function extractEmbeddedImages(file: File, indices: number[], say?: Say): Promise<Made> {
  if (!indices.length) throw new Error("Pick at least one page."); const { library, pdf, close } = await view(file), zip = await newZip(), seen = new Set<string>(); let count = 0, skipped = 0;
  try { for (const index of indices) {
    const page = await pdf.getPage(index + 1); await drawPage(page, .1); const operations = await page.getOperatorList(); say?.(`Looking at page ${index + 1}`);
    for (const [i, code] of operations.fnArray.entries()) {
      if (code !== library.OPS.paintImageXObject && code !== library.OPS.paintInlineImageXObject) continue; const argument = operations.argsArray[i]?.[0]; const id = typeof argument === "string" ? argument : `inline-${index}-${i}`; if (seen.has(id)) continue; seen.add(id);
      const asset = typeof argument !== "string" ? argument : await new Promise<unknown>(resolve => { const late = window.setTimeout(() => resolve(null), 4000); (argument.startsWith("g_") ? page.commonObjs : page.objs).get(argument, (value: unknown) => { window.clearTimeout(late); resolve(value); }); });
      const source = asset as { width?: number; height?: number; data?: Uint8Array; bitmap?: ImageBitmap } | null; const w = source?.width ?? 0, h = source?.height ?? 0; if (!source || !w || !h || w * h > 1e8) { skipped++; continue; }
      const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h; const c = canvas.getContext("2d")!; const bitmap = asset instanceof ImageBitmap ? asset : source.bitmap;
      if (bitmap) c.drawImage(bitmap, 0, 0); else if (source.data) { const out = c.createImageData(w, h), raw = source.data, n = raw.length / (w * h); if (n === 4) out.data.set(raw); else if (n === 3 || n === 1) for (let p = 0, q = 0; q < out.data.length; p += n, q += 4) { out.data[q] = raw[p]; out.data[q + 1] = raw[n === 3 ? p + 1 : p]; out.data[q + 2] = raw[n === 3 ? p + 2 : p]; out.data[q + 3] = 255; } else if (raw.length >= ((w + 7) >> 3) * h) for (let y = 0, q = 0; y < h; y++) for (let x = 0; x < w; x++, q += 4) { const on = raw[y * ((w + 7) >> 3) + (x >> 3)] >> (7 - (x & 7)) & 1 ? 255 : 0; out.data[q] = out.data[q + 1] = out.data[q + 2] = on; out.data[q + 3] = 255; } else { skipped++; continue; } c.putImageData(out, 0, 0); } else { skipped++; continue; }
      count++; zip.file(outputName("embedded-image", [file], `page-${index + 1}__image-${count}`, "png"), await (await canvasBlob(canvas, "image/png")).arrayBuffer());
    } page.cleanup();
  } } finally { await close(); }
  if (!count) throw new Error("No pictures inside these pages. Drawings made of lines don't count; use PDF to PNG for those.");
  return { blob: await zip.generateAsync({ type: "blob" }), name: outputName("embedded-images", [file], `${count}-images`, "zip"), said: `${count} ${count === 1 ? "picture" : "pictures"}, full size${skipped ? `. ${skipped} could not be read` : ""}.` };
}
/** Pages with no words and almost nothing but white. A suggestion, never a deletion. */
export async function findBlankPages(file: File) {
  const blank: number[] = [];
  await eachPage(file, null, async (page, index) => { if ((await page.getTextContent()).items.some(item => "str" in item && item.str.trim())) return; const canvas = await drawPage(page, Math.min(.5, 300 / page.getViewport({ scale: 1 }).width)), d = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data; let dirty = 0; for (let p = 0; p < d.length; p += 16) if (d[p] < 235 || d[p + 1] < 235 || d[p + 2] < 235) dirty++; if (dirty / (d.length / 16) < .0005) blank.push(index); });
  return blank;
}
export async function comparePdfs(files: File[]): Promise<Made> {
  if (files.length !== 2) throw new Error("Compare needs exactly two PDFs."); const [a, b] = await Promise.all(files.map(file => view(file))); const results: { number: number; first: string; second: string; visual: string; status: string }[] = [];
  try { for (let number = 1; number <= Math.max(a.pdf.numPages, b.pdf.numPages); number++) {
    const both = await Promise.all([a, b].map(async d => { if (number > d.pdf.numPages) return null; const page = await d.pdf.getPage(number), text = (await linesOf(page)).map(l => l.text).join("\n"), canvas = await drawPage(page, Math.min(.8, 480 / page.getViewport({ scale: 1 }).width)); page.cleanup(); return { text, w: canvas.width, h: canvas.height, d: canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data }; })); const [p, q] = both; let visual = "Only in one of the files", looks = true;
    if (p && q) { if (p.w !== q.w || p.h !== q.h) visual = "Different page size"; else { let changed = 0; for (let i = 0; i < p.d.length; i += 4) if (Math.abs(p.d[i] - q.d[i]) + Math.abs(p.d[i + 1] - q.d[i + 1]) + Math.abs(p.d[i + 2] - q.d[i + 2]) > 48) changed++; looks = changed > 2; visual = looks ? `${Math.max(.01, changed / (p.d.length / 4) * 100).toFixed(2)}% of the page looks different` : "Looks the same"; } }
    results.push({ number, first: p?.text ?? "", second: q?.text ?? "", visual, status: !p ? "Added" : !q ? "Removed" : p.text === q.text && !looks ? "Same" : "Changed" });
  } } finally { await a.close(); await b.close(); }
  const mark = (mine: string, other: string) => { const theirs = new Set(other.split("\n")); return mine.split("\n").filter(Boolean).map(line => theirs.has(line) ? escapeHtml(line) : `<mark>${escapeHtml(line)}</mark>`).join("\n") || "(no text)"; };
  const changed = results.filter(r => r.status !== "Same").length; const rows = results.map(r => `<article><h2>Page ${r.number}: ${r.status}</h2><p>${r.visual}</p>${r.status === "Same" ? "" : `<div><section><h3>First file</h3><pre>${mark(r.first, r.second)}</pre></section><section><h3>Second file</h3><pre>${mark(r.second, r.first)}</pre></section></div>`}</article>`).join("");
  const report = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PDF comparison</title><style>body{font:16px/1.5 system-ui;margin:3rem auto;padding:0 1rem;max-width:1100px;color:#161616}article{border-top:1px solid #bbb;padding:1rem 0}article div{display:grid;grid-template-columns:1fr 1fr;gap:1rem}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f4f4f4;padding:1rem}mark{background:#ffd84a}@media(max-width:650px){article div{grid-template-columns:1fr}}</style></head><body><h1>PDF comparison</h1><p>${escapeHtml(files[0].name)} and ${escapeHtml(files[1].name)}: ${changed} of ${results.length} pages differ. Lines that are only on one side are marked.</p>${rows}</body></html>`;
  return { blob: new Blob([report], { type: "text/html;charset=utf-8" }), name: outputName("comparison", files, `${results.length}-pages`, "html"), said: changed ? `${changed} of ${pages(results.length)} differ. The report shows where.` : "They are the same, page for page." };
}

// ---- making PDFs ----
export async function imagesToPdf(files: File[]): Promise<Made> {
  if (!files.length) throw new Error("Add at least one picture."); const pdf = await PDFDocument.create(); let reduced = 0;
  for (const file of files) {
    let turn = 0, bytes = new Uint8Array(await file.arrayBuffer()), jpeg = bytes[0] === 0xff && bytes[1] === 0xd8; const png = bytes[0] === 0x89 && bytes[1] === 0x50;
    if (jpeg) { const way = sideways(bytes); turn = { 3: 180, 6: 90, 8: 270 }[way] ?? 0; if (way > 1 && !turn) turn = -1; } // -1: mirrored, which a page cannot do
    if (!png && (!jpeg || turn < 0)) { const photo = jpeg || /heic|heif/i.test(file.type + file.name); turn = 0; let bitmap: ImageBitmap; try { bitmap = await createImageBitmap(file); } catch { throw new Error(`${file.name} is not a picture this browser can open. JPG, PNG and WebP work.`); } const canvas = document.createElement("canvas"); const fit = within(bitmap.width, bitmap.height); if (fit < 1) reduced++; canvas.width = Math.floor(bitmap.width * fit); canvas.height = Math.floor(bitmap.height * fit); canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close(); bytes = new Uint8Array(await (await canvasBlob(canvas, photo ? "image/jpeg" : "image/png", .93)).arrayBuffer()); jpeg = photo; }
    else if (png) jpeg = false; const image = jpeg ? await pdf.embedJpg(bytes) : await pdf.embedPng(bytes), scale = Math.min(1, 842 / Math.max(image.width, image.height)), size: [number, number] = [image.width * scale, image.height * scale]; const page = pdf.addPage(size); page.drawImage(image, { x: 0, y: 0, width: size[0], height: size[1] }); if (turn) page.setRotation(degrees(turn));
  }
  return madePdf(pdf, "images", files, `${files.length}-images`, reduced ? "One picture per page. Very large ones were made a little smaller." : "One picture per page, kept at full quality.");
}
/** Phones store photos lying down plus a note (EXIF) saying which way is up. PDFs ignore the note. */
function sideways(b: Uint8Array) { let i = 2; while (i < b.length - 12 && b[i] === 0xff) { const size = b[i + 2] << 8 | b[i + 3]; if (b[i + 1] === 0xe1 && b[i + 4] === 0x45 && b[i + 5] === 0x78) { const t = i + 10, little = b[t] === 0x49, u16 = (o: number) => little ? b[o] | b[o + 1] << 8 : b[o] << 8 | b[o + 1], u32 = (o: number) => little ? u16(o) | u16(o + 2) << 16 : u16(o) << 16 | u16(o + 2), dir = t + u32(t + 4); for (let n = u16(dir), e = dir + 2; n-- > 0 && e < i + size; e += 12) if (u16(e) === 0x112) return u16(e + 8); return 0; } if (b[i + 1] === 0xda) return 0; i += 2 + size; } return 0; }
export async function scannedPagesToPdf(scans: string[]) {
  if (!scans.length) throw new Error("Add at least one page."); const pdf = await PDFDocument.create();
  for (const data of scans) { const image = await embedAny(pdf, data), wide = image.width > image.height, [W, H] = wide ? [842, 595] : [595, 842], m = 14, scale = Math.min((W - m * 2) / image.width, (H - m * 2) / image.height), width = image.width * scale, height = image.height * scale; pdf.addPage([W, H]).drawImage(image, { x: (W - width) / 2, y: (H - height) / 2, width, height }); }
  return madePdf(pdf, "scanned", [], pages(scans.length).replace(" ", "-"));
}
async function flowed(blocks: import("@/lib/pdf-flow").Block[], operation: string, files: Named[], options?: { size?: [number, number]; margin?: number; text?: number }) { const { flowToPdf } = await import("@/lib/pdf-flow"); const { pdf, drew } = await flowToPdf(blocks, options); return madePdf(pdf, operation, files, pages(pdf.getPageCount()).replace(" ", "-"), drew ? PICTURES : undefined); }
export async function createPdf(text: string) { if (!text.trim()) throw new Error("Write something first."); return flowed(text.replace(/\r/g, "").split("\n").map(line => line.trim() ? { kind: "text", runs: [{ text: line }] } : { kind: "space" }), "created", [], { text: 12 }); }
export async function markdownToPdf(text: string, files: File[]) { if (!text.trim()) throw new Error("There's no Markdown here yet."); const { markdownBlocks } = await import("@/lib/pdf-flow"); return flowed(markdownBlocks(text), "markdown", files); }
export async function htmlToPdf(value: string, files: File[], operation = "html") { const { htmlBlocks } = await import("@/lib/pdf-flow"); const blocks = htmlBlocks(safeHtmlMarkup(value)); if (!blocks.length) throw new Error("There are no words in this file. Pictures, scripts and styling are left out on purpose."); return flowed(blocks, operation, files); }
export function parseCsv(value: string) {
  const text = value.replace(/^\ufeff/, ""), first = text.slice(0, text.search(/[\r\n]|$/)), comma = [",", ";", "\t"].map(c => [first.split(c).length, c] as const).sort((a, b) => b[0] - a[0])[0][1]; const rows: string[][] = []; let row: string[] = [], field = "", quoted = false; const end = () => { row.push(field); field = ""; if (row.some(cell => cell.trim())) rows.push(row); row = []; };
  for (let i = 0; i < text.length; i++) { const c = text[i]; if (c === '"') { if (quoted && text[i + 1] === '"') { field += '"'; i++; } else quoted = !quoted; } else if (c === comma && !quoted) { row.push(field); field = ""; } else if ((c === "\n" || c === "\r") && !quoted) { if (c === "\r" && text[i + 1] === "\n") i++; end(); } else field += c; }
  end(); return rows;
}
export async function csvToPdf(value: string, files: File[]) { const rows = parseCsv(value); if (!rows.length) throw new Error("There are no rows in this CSV."); const wide = Math.max(...rows.map(r => r.length)); if (wide > 24) throw new Error(`${wide} columns won't fit on paper. Keep it to 24.`); return flowed([{ kind: "table", rows }], "csv", files, wide > 5 ? { size: [842, 595], margin: 30 } : { margin: 40 }); }
export async function sheetsToPdf(sheets: { name: string; rows: string[][] }[], file: File) { const blocks = sheets.flatMap((s): import("@/lib/pdf-flow").Block[] => [{ kind: "page" }, { kind: "heading", level: 3, runs: [{ text: s.name }] }, { kind: "table", rows: s.rows }]); return flowed(blocks, "spreadsheet", [file], { size: [842, 595], margin: 30 }); }

/** Keeps headings, lists, tables and words. Never loads anything from outside and never runs a script. */
export { safeHtmlMarkup } from "@/lib/safe-html";
import { safeHtmlMarkup } from "@/lib/safe-html";

// ---- locks and repairs ----
export async function protectPdf(file: File, o: { userPassword: string; ownerPassword?: string; print: "full" | "low" | "none"; modify: "all" | "annotate" | "form" | "assembly" | "none"; extract: boolean }): Promise<Made> {
  if (!o.userPassword) throw new Error("Type a password first."); await checkEditable([file]);
  // If both passwords were the same, everyone who can open the file would be its owner and the limits would mean nothing.
  const owner = o.ownerPassword || Array.from(crypto.getRandomValues(new Uint8Array(18)), n => n.toString(36)).join("");
  return { blob: blobOf(await (await toolkit()).lock(new Uint8Array(await bytesFor(file)), { userPassword: o.userPassword, ownerPassword: owner, keyLength: 256, permissions: { print: o.print, modify: o.modify, extract: o.extract } })), name: outputName("protected", [file], "aes-256"), said: "Locked with AES-256. There is no way back in without the password, not even for us." };
}
export async function unlockPdf(file: File, password: string): Promise<Made> {
  let locked = true; if (!file.size) throw new Error(`${file.name} is empty: 0 bytes. The copy or download went wrong, so get it again.`); const raw = new Uint8Array(await file.arrayBuffer()); if (!new TextDecoder("latin1").decode(raw).includes("/Encrypt")) try { await PDFDocument.load(raw, { updateMetadata: false }); locked = false; } catch { /* qpdf will say what is wrong with it */ }
  if (!locked) throw new Error(`${file.name} has no lock on it. It opens without a password already.`);
  try { return { blob: blobOf(await (await toolkit()).unlock(file, { password })), name: outputName("unlocked", [file], "password-removed"), said: "No password, no limits. This copy opens for anyone." }; }
  catch (cause) { if (cause instanceof Error && /trailer|damaged|not a PDF|header/i.test(cause.message)) throw new Error(`${file.name} is damaged or isn't really a PDF. Repair PDF may be able to save it.`); if (cause instanceof Error && /password/i.test(`${cause.name} ${cause.message}`)) throw new Error("That's not the password. We can't guess it either."); throw cause; }
}
/** qpdf leaves /Size out when the damaged file had lost it. PDF.js doesn't mind, but Preview, Safari and iPhones then refuse the whole file. The index right before it knows the number. */
function withSize(bytes: Uint8Array) {
  const text = new TextDecoder("latin1").decode(bytes), at = text.lastIndexOf("trailer <<"), tail = at < 0 ? "" : text.slice(at), index = Number(/startxref\s+(\d+)/.exec(tail)?.[1] ?? -1), count = /^xref\s+0 (\d+)\s/.exec(text.slice(index, index + 40))?.[1];
  if (index < 0 || !count || /\/Size\s+\d/.test(tail)) return bytes;
  const cut = at + "trailer <<".length, extra = new TextEncoder().encode(` /Size ${count}`), whole = new Uint8Array(bytes.length + extra.length); whole.set(bytes.subarray(0, cut)); whole.set(extra, cut); whole.set(bytes.subarray(cut), cut + extra.length); return whole;
}
/** Opens a repaired file the way a reader would. Gives the number of pages, which of them have nothing readable on them, and which lost some words because the font was in the missing part. */
async function examine(bytes: Uint8Array) {
  const { OPS } = await pdfjs(), codes = (names: RegExp) => new Set(Object.entries(OPS).filter(([name]) => names.test(name) && !/^set/.test(name)).map(([, code]) => code as number)), pictures = codes(/paint(Image|Inline|Solid)/), paints = codes(/showText|showSpacedText|constructPath|fill|stroke|paint(Image|Inline|Solid)|beginAnnotation/i); const empty: number[] = [], hurt: number[] = []; let count = 0;
  await eachPage(new File([new Uint8Array(bytes)], "repaired.pdf"), null, async (page, index) => {
    count++; const drawn = await page.getOperatorList().then(list => list.fnArray, () => [] as number[]), words = await page.getTextContent().then(text => text.items.flatMap(item => "str" in item && item.str.trim() ? [item] : []), () => []);
    // Without its font a word is a row of glyph numbers. PDF.js then puts Helvetica in its place and shows junk, Preview shows nothing.
    const junk = words.filter(({ str, fontName }) => { const font = page.commonObjs.has(fontName) ? page.commonObjs.get(fontName) : null; return font?.name === "Helvetica" && font.missingFile && str.split("\0").length - 1 > str.length * .3; }).length;
    if (!drawn.some(code => paints.has(code)) || junk && junk === words.length && !drawn.some(code => pictures.has(code))) empty.push(index + 1); else if (junk) hurt.push(index + 1);
  });
  return { bytes, count, empty, hurt };
}
export async function repairPdf(file: File): Promise<Made> {
  if (!file.size) throw new Error(`${file.name} is empty: 0 bytes. There is nothing in it to save.`);
  if (await toolkit().then(kit => kit.requiresPassword(file)).catch(() => false)) throw new Error(`${file.name} is locked with a password. Take it off with Unlock PDF first, then come back.`);
  const doctors = [
    async () => withSize(await (await toolkit()).repair(file)),
    async () => { const raw = new Uint8Array(await file.arrayBuffer()), last = new TextDecoder("latin1").decode(raw).lastIndexOf("endobj"); if (last < 0) throw new Error("nothing"); const pdf = await PDFDocument.load(raw.slice(0, last + 7), { ignoreEncryption: true, updateMetadata: false, throwOnInvalidObject: false }); if (pdf.isEncrypted) throw new Error("locked"); return pdf.save(); },
  ];
  let best: Awaited<ReturnType<typeof examine>> | null = null; const full = (one: typeof best) => one ? one.count - one.empty.length : -1;
  for (const doctor of doctors) { try { const one = await examine(await doctor()); if (one.count && full(one) > full(best)) best = one; } catch { /* the next doctor */ } if (best && !best.empty.length && !best.hurt.length) break; }
  if (!best) throw new Error("Sorry. Nothing readable is left in this file, or it is locked with a password.");
  const { bytes, count, empty, hurt } = best, saved = full(best); if (!saved) throw new Error(`Sorry. The file still knows it had ${pages(count)}, but nothing on them can be read any more, so no new file was made. Ask for the file again. If it had a password, that can be the reason too.`);
  const which = (list: number[]) => list.length > 12 ? "" : `: ${list.join(", ")}`;
  return { blob: blobOf(bytes), name: outputName("repaired", [file], `${saved}-recovered-pages`), said: `${pages(saved)} recovered and written into a clean file.${empty.length ? ` ${pages(empty.length)} in it ${empty.length === 1 ? "has" : "have"} nothing readable on ${empty.length === 1 ? "it" : "them"}${which(empty)}.` : ""}${hurt.length ? ` The font for some words is gone, so they are blank or junk on ${pages(hurt.length)}${which(hurt)}.` : ""} Whatever was missing from the file is still missing.` };
}
